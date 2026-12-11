import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeState, filterStateForUser, validateFloristChanges, HttpError } from '../lib/state-rules.js';

const manager = { role: 'manager', store: null };
const florist = { role: 'florist', store: 'Gachibowli' };
const baseState = () => normalizeState({
  date: '2026-10-16', bunchSizes: { f1: 20 },
  flowers: [
    { id: 'f1', name: 'Rose - Red', category: 'Rose', unit: 'stem', active: true },
    { id: 'f2', name: 'Carnation - Pink', category: 'Carnation', unit: 'stem', active: true }
  ],
  suppliers: [{ id: 'sup1', name: 'Demo Supplier', category: 'Flowers', active: true }],
  receipts: [{ id: 'rec1', supplierId: 'sup1', supplierName: 'Demo Supplier', invoice: 'INV-1', invoiceTotal: 1000, invoiceItemCount: 2 }],
  prices: [
    { id: 'p1', flower: 'Rose - Red', store: 'All stores', unitCost: 5, prices: [{ margin: 0.5, price: 10 }] },
    { id: 'p2', flower: 'Carnation - Pink', store: 'Narsingi', unitCost: 4, prices: [{ margin: 0.5, price: 8 }] },
    { id: 'p3', flower: 'Carnation - Pink', store: 'Gachibowli', unitCost: 4, prices: [{ margin: 0.5, price: 8 }] }
  ],
  stock: [
    { id: 's1', store: 'Narsingi', flowerId: 'f1', received: 15, rejected: 1, waste: 0, sold: 2, transferIn: 0, transferOut: 0, purchaseSpend: 75, avgCost: 5, opening: 0 },
    { id: 's2', store: 'Gachibowli', flowerId: 'f1', received: 12, rejected: 0, waste: 0, sold: 3, transferIn: 0, transferOut: 0, purchaseSpend: 60, avgCost: 5, opening: 0 }
  ],
  requests: [{ id: 'r1', store: 'Gachibowli', flowerId: 'f1', qty: 5, date: '2026-10-17', status: 'pending', created: '2026-10-16', managerJustification: null, decided: null }],
  movements: [{ id: 'm1', store: 'Gachibowli', flowerId: 'f1', type: 'sold', qty: 3, date: '2026-10-16' }],
  payments: [{ id: 'pay1', store: 'Gachibowli', date: '2026-10-16', cash: 80, upi: 20, card: 0, other: 0, total: 100, notes: '' }],
  dailySales: [{ id: 'sales1', store: 'Gachibowli', date: '2026-10-16', revenue: 100 }],
  allotments: [{ id: 'a1', date: '2026-10-16', items: [{ key: 'p1', flowerId: 'f1', qty: 10, allocations: { Narsingi: 5, Gachibowli: 5, Kokapet: 0 } }], receiptLines: [{ id: 'line1', store: 'Gachibowli', flowerId: 'f1', qty: 5 }] }]
});
function throwsRule(fn, code) { assert.throws(fn, error => error instanceof HttpError && error.code === code); }

test('normalization fills missing arrays and canonical stock fields', () => {
  const normalized = normalizeState({ flowers: [{ id: 'f1', name: 'Rose' }], stock: [{ id: 's1', store: 'Kokapet', flowerId: 'f1', qty: 4 }] });
  assert.deepEqual(normalized.requests, []);
  assert.equal(normalized.stock[0].received, 4);
  assert.equal(normalized.stock[0].opening, 0);
  assert.equal(normalized.flowers[0].unit, 'stem');
});

test('normalization rejects duplicate ids and malformed record arrays', () => {
  throwsRule(() => normalizeState({ flowers: [{ id: 'same' }, { id: 'same' }] }), 'DUPLICATE_RECORD_ID');
  throwsRule(() => normalizeState({ flowers: {}, stock: [] }), 'INVALID_STATE');
});

test('florist view hides invoice details and other stores stock while retaining shared prices', () => {
  const filtered = filterStateForUser(baseState(), florist);
  assert.equal(filtered.receipts.length, 0);
  assert.deepEqual(filtered.stock.map(row => row.store), ['Gachibowli']);
  assert.deepEqual(filtered.prices.map(row => row.id), ['p1', 'p3']);
  assert.deepEqual(filtered.allotments[0].items[0].allocations, { Gachibowli: 5 });
  assert.deepEqual(filterStateForUser(baseState(), manager), baseState());
});

test('florist may append a valid assigned-store request', () => {
  const full = baseState();
  const visible = filterStateForUser(full, florist);
  visible.requests.push({ id: 'r2', store: 'Gachibowli', flowerId: 'f1', qty: 4, date: '2026-10-18', status: 'pending', created: '2026-10-16', managerJustification: null, decided: null });
  const merged = validateFloristChanges(full, visible, florist);
  assert.equal(merged.requests.length, 2);
  assert.equal(merged.requests[1].store, 'Gachibowli');
  assert.equal(merged.stock.find(row => row.store === 'Narsingi').received, 15);
});

test('florist may save stock movement only when balance change matches movement ledger', () => {
  const full = baseState();
  const visible = filterStateForUser(full, florist);
  visible.movements.push({ id: 'm2', store: 'Gachibowli', flowerId: 'f1', type: 'waste', qty: 1, date: '2026-10-16', note: 'Wilted' });
  visible.stock.find(row => row.flowerId === 'f1').waste = 1;
  const merged = validateFloristChanges(full, visible, florist);
  assert.equal(merged.stock.find(row => row.store === 'Gachibowli').waste, 1);
});

test('florist cannot directly change received quantity or cost', () => {
  const full = baseState();
  const visible = filterStateForUser(full, florist);
  visible.stock.find(row => row.flowerId === 'f1').received = 999;
  throwsRule(() => validateFloristChanges(full, visible, florist), 'STOCK_FIELD_FORBIDDEN');
});

test('florist cannot write records for another store', () => {
  const full = baseState();
  const visible = filterStateForUser(full, florist);
  visible.requests.push({ id: 'r2', store: 'Kokapet', flowerId: 'f1', qty: 4, date: '2026-10-18', status: 'pending', created: '2026-10-16' });
  throwsRule(() => validateFloristChanges(full, visible, florist), 'STORE_FORBIDDEN');
});

test('florist cannot approve or alter an existing request', () => {
  const full = baseState();
  const visible = filterStateForUser(full, florist);
  visible.requests[0].status = 'approved';
  throwsRule(() => validateFloristChanges(full, visible, florist), 'EDIT_FORBIDDEN');
});

test('florist cannot modify shared pricing or invoice data', () => {
  const full = baseState();
  const visible = filterStateForUser(full, florist);
  visible.prices[0].unitCost = 0.01;
  throwsRule(() => validateFloristChanges(full, visible, florist), 'READ_ONLY_DATA');
});

test('florist payment close totals must equal component amounts', () => {
  const full = baseState();
  const visible = filterStateForUser(full, florist);
  visible.payments[0].cash = 90;
  throwsRule(() => validateFloristChanges(full, visible, florist), 'INVALID_PAYMENT_TOTAL');
});
