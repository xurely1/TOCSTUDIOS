import { randomUUID } from 'node:crypto';

const ORDER_STATUSES = new Set([
  'received', 'needs_review', 'approved', 'publishing', 'published',
  'in_progress', 'ready', 'out_for_delivery', 'completed',
  'rejected', 'cancelled', 'publish_failed'
]);
const TERMINAL = new Set(['completed', 'rejected', 'cancelled']);
const MAX_TEXT = 500;

function cleanText(value, max = MAX_TEXT) {
  return String(value ?? '').trim().slice(0, max);
}
function money(value, field) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) {
    const error = new Error(`Invalid ${field} amount.`);
    error.status = 400; error.code = 'INVALID_AMOUNT'; throw error;
  }
  return Math.round(amount * 100) / 100;
}
function orderInput(body, user, stores) {
  const customerName = cleanText(body?.customer?.name, 120);
  const phone = cleanText(body?.customer?.phone, 30);
  const address = cleanText(body?.delivery?.address, 1000);
  const items = Array.isArray(body?.items) ? body.items.slice(0, 100).map((item, i) => ({
    name: cleanText(item?.name, 160),
    quantity: Math.max(0, Math.min(10000, Number(item?.quantity) || 0)),
    unit: cleanText(item?.unit || 'unit', 30),
    unitPrice: money(item?.unitPrice ?? 0, `items[${i}].unitPrice`),
    notes: cleanText(item?.notes, 300)
  })) : [];
  if (!customerName || !phone || !items.length || items.some(x => !x.name || !Number.isInteger(x.quantity) || x.quantity < 1)) {
    const error = new Error('Customer name, phone and at least one valid order item are required.');
    error.status = 400; error.code = 'ORDER_FIELDS_REQUIRED'; throw error;
  }
  const store = user.role === 'manager' ? cleanText(body?.store) : user.store;
  if (!stores.includes(store)) {
    const error = new Error('Select a valid BrightDay store.'); error.status = 400; error.code = 'INVALID_STORE'; throw error;
  }
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const deliveryCharge = money(body?.amounts?.deliveryCharge ?? 0, 'delivery charge');
  const discount = money(body?.amounts?.discount ?? 0, 'discount');
  const total = Math.max(0, Math.round((subtotal + deliveryCharge - discount) * 100) / 100);
  const advance = money(body?.amounts?.advance ?? 0, 'advance');
  if (advance > total) {
    const error = new Error('Advance cannot exceed the order total.'); error.status = 400; error.code = 'ADVANCE_EXCEEDS_TOTAL'; throw error;
  }
  return {
    customer: { name: customerName, phone, email: cleanText(body?.customer?.email, 200) },
    delivery: { address, date: cleanText(body?.delivery?.date, 20), instructions: cleanText(body?.delivery?.instructions, 500) },
    items,
    amounts: { subtotal: Math.round(subtotal * 100) / 100, deliveryCharge, discount, total, advance, balance: Math.round((total - advance) * 100) / 100 },
    cardMessage: cleanText(body?.cardMessage, 1000),
    source: ['whatsapp', 'website', 'phone', 'walk_in', 'manual'].includes(body?.source) ? body.source : 'manual',
    store
  };
}

export function registerOrderRoutes(app, { getDb, requireUser, requireManager, audit, stores }) {
  let indexesReady;
  const orders = () => getDb().collection('orders');
  const events = () => getDb().collection('orderEvents');
  async function ensureIndexes() {
    if (!indexesReady) indexesReady = Promise.all([
      orders().createIndex({ orderId: 1 }, { unique: true, name: 'order_id_unique' }),
      orders().createIndex({ store: 1, createdAt: -1 }, { name: 'orders_by_store_recent' }),
      orders().createIndex({ status: 1, createdAt: -1 }, { name: 'orders_by_status_recent' }),
      events().createIndex({ orderId: 1, createdAt: 1 }, { name: 'order_events_timeline' })
    ]).catch(error => { indexesReady = null; throw error; });
    return indexesReady;
  }
  async function appendEvent(orderId, actor, type, details = {}) {
    await events().insertOne({
      eventId: randomUUID(), orderId, type,
      actor: { userId: String(actor?._id || 'system'), name: actor?.displayName || actor?.email || 'System', role: actor?.role || 'system' },
      details, createdAt: new Date().toISOString()
    });
  }
  function scope(user) { return user.role === 'manager' ? {} : { store: user.store }; }

  app.get('/api/orders', requireUser, async (req, res, next) => {
    try {
      await ensureIndexes();
      const filter = { ...scope(req.user) };
      if (ORDER_STATUSES.has(String(req.query.status || ''))) filter.status = String(req.query.status);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
      const rows = await orders().find(filter).sort({ createdAt: -1 }).limit(limit).toArray();
      res.json({ orders: rows.map(({ _id, ...row }) => row) });
    } catch (error) { next(error); }
  });

  app.post('/api/orders', requireUser, async (req, res, next) => {
    try {
      await ensureIndexes();
      const fields = orderInput(req.body, req.user, stores);
      const now = new Date().toISOString();
      const order = {
        ...fields, orderId: `BD-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${randomUUID().slice(0,8).toUpperCase()}`,
        status: 'needs_review', review: { state: 'pending', notes: '' },
        approval: null, publishing: { state: 'not_configured' },
        createdBy: String(req.user._id), createdAt: now, updatedAt: now
      };
      await orders().insertOne(order);
      await appendEvent(order.orderId, req.user, 'order.created', { source: order.source });
      await audit(undefined, req.user, 'order.create', { orderId: order.orderId, store: order.store, source: order.source });
      res.status(201).json({ order });
    } catch (error) { next(error); }
  });

  app.get('/api/orders/:orderId', requireUser, async (req, res, next) => {
    try {
      await ensureIndexes();
      const order = await orders().findOne({ orderId: cleanText(req.params.orderId, 80), ...scope(req.user) });
      if (!order) return res.status(404).json({ error: 'Order not found.', code: 'ORDER_NOT_FOUND' });
      const timeline = await events().find({ orderId: order.orderId }).sort({ createdAt: 1 }).toArray();
      delete order._id;
      res.json({ order, timeline: timeline.map(({ _id, ...event }) => event) });
    } catch (error) { next(error); }
  });

  app.post('/api/orders/:orderId/review', requireUser, async (req, res, next) => {
    try {
      await ensureIndexes();
      const filter = { orderId: cleanText(req.params.orderId, 80), ...scope(req.user), status: 'needs_review' };
      const current = await orders().findOne(filter);
      if (!current) return res.status(404).json({ error: 'Reviewable order not found.', code: 'ORDER_NOT_REVIEWABLE' });
      const fields = orderInput({ ...current, ...req.body, customer: req.body?.customer ?? current.customer, delivery: req.body?.delivery ?? current.delivery, items: req.body?.items ?? current.items, amounts: req.body?.amounts ?? current.amounts, store: current.store, cardMessage: req.body?.cardMessage ?? current.cardMessage, source: current.source }, req.user, stores);
      const now = new Date().toISOString();
      await orders().updateOne(filter, { $set: { ...fields, review: { state: 'reviewed', notes: cleanText(req.body?.notes, 1000), reviewedBy: String(req.user._id), reviewedAt: now }, updatedAt: now } });
      await appendEvent(current.orderId, req.user, 'order.reviewed');
      await audit(undefined, req.user, 'order.review', { orderId: current.orderId });
      const updated = await orders().findOne({ orderId: current.orderId });
      delete updated._id;
      res.json({ order: updated });
    } catch (error) { next(error); }
  });

  app.post('/api/orders/:orderId/approve', requireUser, requireManager, async (req, res, next) => {
    try {
      await ensureIndexes();
      const orderId = cleanText(req.params.orderId, 80);
      const now = new Date().toISOString();
      const result = await orders().findOneAndUpdate(
        { orderId, status: 'needs_review' },
        { $set: { status: 'approved', approval: { approvedBy: String(req.user._id), approvedAt: now, note: cleanText(req.body?.note, 500) }, updatedAt: now } },
        { returnDocument: 'after' }
      );
      const order = result?.value ?? result;
      if (!order) return res.status(409).json({ error: 'Only an order awaiting review can be approved.', code: 'ORDER_NOT_APPROVABLE' });
      await appendEvent(orderId, req.user, 'order.approved');
      await audit(undefined, req.user, 'order.approve', { orderId });
      delete order._id;
      res.json({ order });
    } catch (error) { next(error); }
  });

  app.post('/api/orders/:orderId/reject', requireUser, requireManager, async (req, res, next) => {
    try {
      await ensureIndexes();
      const orderId = cleanText(req.params.orderId, 80);
      const reason = cleanText(req.body?.reason, 500);
      if (!reason) return res.status(400).json({ error: 'A rejection reason is required.', code: 'REJECTION_REASON_REQUIRED' });
      const now = new Date().toISOString();
      const result = await orders().findOneAndUpdate(
        { orderId, status: 'needs_review' },
        { $set: { status: 'rejected', rejection: { reason, rejectedBy: String(req.user._id), rejectedAt: now }, updatedAt: now } },
        { returnDocument: 'after' }
      );
      const order = result?.value ?? result;
      if (!order) return res.status(409).json({ error: 'Only an order awaiting review can be rejected.', code: 'ORDER_NOT_REJECTABLE' });
      await appendEvent(orderId, req.user, 'order.rejected', { reason });
      await audit(undefined, req.user, 'order.reject', { orderId });
      delete order._id;
      res.json({ order });
    } catch (error) { next(error); }
  });

  app.patch('/api/orders/:orderId/status', requireUser, async (req, res, next) => {
    try {
      await ensureIndexes();
      const allowed = new Set(['in_progress', 'ready', 'out_for_delivery', 'completed', 'cancelled']);
      const nextStatus = cleanText(req.body?.status, 40);
      if (!allowed.has(nextStatus)) return res.status(400).json({ error: 'Unsupported operational status.', code: 'INVALID_ORDER_STATUS' });
      const orderId = cleanText(req.params.orderId, 80);
      const filter = { orderId, ...scope(req.user), status: { $in: ['approved', 'published', 'in_progress', 'ready', 'out_for_delivery'] } };
      const current = await orders().findOne(filter);
      if (!current) return res.status(409).json({ error: 'This order cannot move to that status.', code: 'ORDER_TRANSITION_NOT_ALLOWED' });
      const transitions = {
        approved: ['in_progress', 'cancelled'],
        published: ['in_progress', 'cancelled'],
        in_progress: ['ready', 'cancelled'],
        ready: ['out_for_delivery', 'completed', 'cancelled'],
        out_for_delivery: ['completed', 'cancelled']
      };
      if (!(transitions[current.status] || []).includes(nextStatus)) return res.status(409).json({ error: 'That status transition is not allowed.', code: 'ORDER_TRANSITION_NOT_ALLOWED' });
      if (req.user.role !== 'manager' && nextStatus === 'cancelled') return res.status(403).json({ error: 'Manager permission is required to cancel an order.', code: 'MANAGER_REQUIRED' });
      const now = new Date().toISOString();
      await orders().updateOne({ _id: current._id, status: current.status }, { $set: { status: nextStatus, updatedAt: now } });
      await appendEvent(orderId, req.user, 'order.status_changed', { from: current.status, to: nextStatus });
      await audit(undefined, req.user, 'order.status', { orderId, from: current.status, to: nextStatus });
      const updated = await orders().findOne({ _id: current._id });
      delete updated._id;
      res.json({ order: updated });
    } catch (error) { next(error); }
  });

  app.post('/api/orders/webhooks/whatsapp', async (_req, res) => {
    res.status(503).json({ error: 'WhatsApp integration is not configured. No inbound messages are accepted yet.', code: 'WHATSAPP_NOT_CONFIGURED' });
  });
}
