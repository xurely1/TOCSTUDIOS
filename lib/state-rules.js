const STORES = ['Narsingi', 'Gachibowli', 'Kokapet'];
const MAP = [
  ['suppliers', 'suppliers'], ['flowers', 'items'], ['receipts', 'stockReceipts'], ['stock', 'stockEntries'],
  ['requests', 'flowerRequests'], ['movements', 'stockMovements'], ['prices', 'pricingHistory'],
  ['payments', 'paymentRecords'], ['dailySales', 'dailySales'], ['allotments', 'stockAllocations']
];
const ARRAY_KEYS = MAP.map(([key]) => key);
const FLOIST_WRITABLE = ['stock', 'requests', 'movements', 'payments', 'dailySales'];
export { STORES, MAP, ARRAY_KEYS, FLOIST_WRITABLE };

export class HttpError extends Error {
  constructor(status, message, code = 'REQUEST_FAILED') {
    super(message); this.status = status; this.code = code;
  }
}
export function clone(value) { return JSON.parse(JSON.stringify(value)); }
export function emailKey(value) { return String(value || '').trim().toLowerCase(); }
export function isEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '')) && String(value).length <= 200; }
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
export function deepEqual(a, b) { return stableStringify(a) === stableStringify(b); }
export function emptyState() { return { receipts: [], flowers: [], suppliers: [], stock: [], requests: [], movements: [], prices: [], payments: [], dailySales: [], allotments: [], bunchSizes: {}, date: new Date().toISOString().slice(0, 10) }; }
export function normalizeState(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'State payload must be a JSON object.', 'INVALID_STATE');
  if (!Array.isArray(input.flowers)) throw new HttpError(400, 'State payload must include a flowers/items array.', 'INVALID_STATE');
  const output = emptyState();
  for (const key of ARRAY_KEYS) {
    const list = input[key] == null && key !== 'flowers' ? [] : input[key];
    if (!Array.isArray(list)) throw new HttpError(400, `State field "${key}" must be an array.`, 'INVALID_STATE');
    if (list.length > 15000) throw new HttpError(413, `State field "${key}" has too many records.`, 'STATE_TOO_LARGE');
    const ids = new Set();
    output[key] = list.map((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new HttpError(400, `A record in "${key}" is invalid.`, 'INVALID_STATE');
      const id = String(record.id || '').trim();
      if (!id || id.length > 180) throw new HttpError(400, `Every "${key}" record needs a valid id.`, 'INVALID_STATE');
      if (ids.has(id)) throw new HttpError(400, `Duplicate id in "${key}".`, 'DUPLICATE_RECORD_ID');
      ids.add(id);
      return clone(record);
    });
  }
  output.bunchSizes = input.bunchSizes && typeof input.bunchSizes === 'object' && !Array.isArray(input.bunchSizes) ? clone(input.bunchSizes) : {};
  output.date = /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || '')) ? String(input.date) : new Date().toISOString().slice(0, 10);
  // Align legacy/partial stock rows with the canonical fields used in the v41 UI.
  for (const record of output.stock) {
    if (record.received == null) record.received = Number(record.qty) || 0;
    for (const key of ['rejected', 'waste', 'sold', 'transferIn', 'transferOut', 'purchaseSpend', 'opening']) if (record[key] == null) record[key] = 0;
    if (record.avgCost == null) record.avgCost = Number(record.unitCost) || 0;
  }
  for (const record of output.flowers) {
    if (record.supplierId == null) record.supplierId = '';
    if (!record.unit) record.unit = 'stem';
    if (!record.category) record.category = String(record.name || '').split(' - ')[0];
    if (record.active == null) record.active = true;
  }
  return output;
}
export function filterStateForUser(full, user) {
  if (user.role === 'manager') return clone(full);
  const store = user.store;
  const visible = clone(full);
  visible.receipts = [];
  visible.stock = clone(full.stock.filter(row => row.store === store));
  visible.requests = clone(full.requests.filter(row => row.store === store));
  visible.movements = clone(full.movements.filter(row => row.store === store));
  visible.payments = clone(full.payments.filter(row => row.store === store));
  visible.dailySales = clone(full.dailySales.filter(row => row.store === store));
  visible.prices = clone(full.prices.filter(row => row.store === 'All stores' || row.store === store));
  visible.allotments = full.allotments.filter(a => (a.receiptLines || []).some(line => line.store === store) || (a.items || []).some(item => Number(item.allocations?.[store] || 0) > 0)).map(a => ({
    ...clone(a),
    items: (a.items || []).filter(item => Number(item.allocations?.[store] || 0) > 0).map(item => ({ ...clone(item), allocations: { [store]: Number(item.allocations?.[store] || 0) } })),
    receiptLines: (a.receiptLines || []).filter(line => line.store === store),
    storeSummary: `${store}: ${(a.items || []).reduce((sum, item) => sum + Number(item.allocations?.[store] || 0), 0)}`
  }));
  return visible;
}
function assertStoreList(list, store, name) {
  if (!Array.isArray(list)) throw new HttpError(400, `The ${name} records are invalid.`, 'INVALID_STATE');
  for (const row of list) if (row.store !== store) throw new HttpError(403, `Florist accounts may only change ${name} for their assigned store.`, 'STORE_FORBIDDEN');
  const ids = list.map(row => String(row.id));
  if (new Set(ids).size !== ids.length) throw new HttpError(400, `Duplicate ${name} record ids.`, 'DUPLICATE_RECORD_ID');
}
export function validateFloristChanges(full, incomingRaw, user) {
  const store = user.store;
  const incoming = normalizeState(incomingRaw);
  const visible = filterStateForUser(full, user);
  for (const key of ['flowers', 'suppliers', 'receipts', 'prices', 'allotments', 'bunchSizes', 'date']) {
    if (!deepEqual(incoming[key], visible[key])) throw new HttpError(403, `Florist accounts cannot edit the ${key} data.`, 'READ_ONLY_DATA');
  }
  for (const key of FLOIST_WRITABLE) assertStoreList(incoming[key], store, key);

  // Existing requests and movements are append-only for florists. Decisions are manager-only.
  for (const key of ['requests', 'movements']) {
    const oldById = new Map(visible[key].map(row => [String(row.id), row]));
    const newById = new Map(incoming[key].map(row => [String(row.id), row]));
    for (const [id, old] of oldById) {
      if (!newById.has(id)) throw new HttpError(403, `Existing ${key} records cannot be deleted.`, 'DELETE_FORBIDDEN');
      if (!deepEqual(newById.get(id), old)) throw new HttpError(403, `Existing ${key} records cannot be edited by a florist.`, 'EDIT_FORBIDDEN');
    }
    for (const [id, row] of newById) if (!oldById.has(id)) {
      if (!Number.isInteger(Number(row.qty)) || Number(row.qty) <= 0) throw new HttpError(400, `New ${key} records require a positive whole-number quantity.`, 'INVALID_QUANTITY');
      if (key === 'requests') {
        if (row.status !== 'pending' || row.managerJustification || row.decided) throw new HttpError(403, 'Florist-submitted requests must remain pending manager review.', 'REQUEST_STATUS_FORBIDDEN');
        if (!row.flowerId || !/^\d{4}-\d{2}-\d{2}$/.test(String(row.date || ''))) throw new HttpError(400, 'A flower request needs a valid item and delivery date.', 'INVALID_REQUEST');
      } else if (!['waste', 'sold', 'transferIn', 'transferOut'].includes(row.type)) {
        throw new HttpError(400, 'Unsupported stock movement type.', 'INVALID_MOVEMENT');
      }
    }
  }

  // Payment records can be corrected for the assigned store, but not deleted or moved to another date/store.
  const oldPayments = new Map(visible.payments.map(row => [String(row.id), row]));
  const nextPayments = new Map(incoming.payments.map(row => [String(row.id), row]));
  for (const [id, old] of oldPayments) {
    const row = nextPayments.get(id);
    if (!row) throw new HttpError(403, 'Payment records cannot be deleted through the florist app.', 'DELETE_FORBIDDEN');
    if (row.store !== old.store || row.date !== old.date) throw new HttpError(403, 'A payment record cannot be moved to another store or date.', 'PAYMENT_SCOPE_FORBIDDEN');
  }
  const paymentDates = new Set();
  for (const row of incoming.payments) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(row.date || ''))) throw new HttpError(400, 'Payment date is invalid.', 'INVALID_PAYMENT');
    const key = `${row.store}|${row.date}`;
    if (paymentDates.has(key)) throw new HttpError(400, 'Only one payment close per store and date is allowed.', 'DUPLICATE_PAYMENT_CLOSE');
    paymentDates.add(key);
    const amounts = ['cash', 'upi', 'card', 'other'].map(k => Number(row[k] || 0));
    if (amounts.some(value => !Number.isFinite(value) || value < 0) || !Number.isFinite(Number(row.total)) || Math.abs(Number(row.total) - amounts.reduce((a, b) => a + b, 0)) > 0.01) throw new HttpError(400, 'Payment totals must equal cash + UPI + card + other, with no negative amounts.', 'INVALID_PAYMENT_TOTAL');
  }
  const oldSales = new Map(visible.dailySales.map(row => [String(row.id), row]));
  const nextSales = new Map(incoming.dailySales.map(row => [String(row.id), row]));
  for (const [id, old] of oldSales) {
    const row = nextSales.get(id);
    if (!row) throw new HttpError(403, 'Daily sales records cannot be deleted through the florist app.', 'DELETE_FORBIDDEN');
    if (row.store !== old.store || row.date !== old.date) throw new HttpError(403, 'Sales records cannot be moved to another store or date.', 'SALES_SCOPE_FORBIDDEN');
  }
  const salesDates = new Set();
  for (const row of incoming.dailySales) {
    const key = `${row.store}|${row.date}`;
    if (salesDates.has(key)) throw new HttpError(400, 'Only one daily sales record per store and date is allowed.', 'DUPLICATE_DAILY_SALES');
    salesDates.add(key);
    if (!Number.isFinite(Number(row.revenue)) || Number(row.revenue) < 0) throw new HttpError(400, 'Sales revenue must be a valid non-negative amount.', 'INVALID_REVENUE');
  }

  // Stock balances cannot be edited directly. Changes must match newly appended movement entries.
  const oldStockByKey = new Map(visible.stock.map(row => [`${row.store}|${row.flowerId}`, row]));
  const nextStockByKey = new Map(incoming.stock.map(row => [`${row.store}|${row.flowerId}`, row]));
  if (nextStockByKey.size !== incoming.stock.length) throw new HttpError(400, 'Duplicate stock rows for a store/item pair are not allowed.', 'DUPLICATE_STOCK_ROW');
  for (const [key, old] of oldStockByKey) if (!nextStockByKey.has(key)) throw new HttpError(403, 'Stock rows cannot be deleted through the florist app.', 'DELETE_FORBIDDEN');
  const oldMoveIds = new Set(visible.movements.map(row => String(row.id)));
  const deltas = new Map();
  for (const row of incoming.movements) {
    if (oldMoveIds.has(String(row.id))) continue;
    const key = `${row.store}|${row.flowerId}`;
    const d = deltas.get(key) || { waste: 0, sold: 0, transferIn: 0, transferOut: 0 };
    const field = row.type;
    d[field] += Number(row.qty);
    deltas.set(key, d);
  }
  for (const [key, row] of nextStockByKey) {
    const old = oldStockByKey.get(key);
    const delta = deltas.get(key) || { waste: 0, sold: 0, transferIn: 0, transferOut: 0 };
    const staticFields = ['received', 'rejected', 'opening', 'purchaseSpend', 'avgCost'];
    for (const field of staticFields) {
      const before = Number(old?.[field] || 0), after = Number(row[field] || 0);
      if (before !== after) throw new HttpError(403, 'Florist users cannot change received stock, opening stock, rejected quantity or inventory cost.', 'STOCK_FIELD_FORBIDDEN');
    }
    for (const field of ['waste', 'sold', 'transferIn', 'transferOut']) {
      const before = Number(old?.[field] || 0), after = Number(row[field] || 0);
      if (!Number.isFinite(after) || after !== before + delta[field]) throw new HttpError(400, `Stock ${field} must match the newly saved stock movement entries.`, 'STOCK_MOVEMENT_MISMATCH');
    }
  }
  for (const [key, delta] of deltas) {
    if (!nextStockByKey.has(key) && Object.values(delta).some(value => value !== 0)) throw new HttpError(400, 'A movement is missing its corresponding stock row.', 'STOCK_MOVEMENT_MISMATCH');
  }

  const merged = clone(full);
  for (const key of FLOIST_WRITABLE) {
    merged[key] = full[key].filter(row => row.store !== store).concat(incoming[key]);
  }
  return normalizeState(merged);
}
