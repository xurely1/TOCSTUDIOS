import test from 'node:test';
import assert from 'node:assert/strict';
import { membershipContext, tenantFilter, tenantStoreFilter } from '../lib/tenant-scope.js';

test('tenantFilter always applies authenticated tenant scope', () => {
  assert.deepEqual(tenantFilter({ tenantId: 'tenant-a' }, { recordId: 'r1' }), {
    recordId: 'r1', tenantId: 'tenant-a'
  });
});

test('tenantFilter rejects missing tenant context', () => {
  assert.throws(() => tenantFilter(null), { code: 'TENANT_CONTEXT_REQUIRED' });
  assert.throws(() => tenantFilter({ tenantId: ' ' }), { code: 'TENANT_CONTEXT_REQUIRED' });
});

test('tenantStoreFilter constrains operators to their assigned store', () => {
  assert.deepEqual(tenantStoreFilter({
    tenantId: 'tenant-a', role: 'operator', storeId: 'store-1'
  }, { status: 'active' }), {
    status: 'active', tenantId: 'tenant-a', storeId: 'store-1'
  });
});

test('tenantStoreFilter blocks operator attempts to select another store', () => {
  assert.throws(() => tenantStoreFilter({
    tenantId: 'tenant-a', role: 'operator', storeId: 'store-1'
  }, { storeId: 'store-2' }), { code: 'STORE_FORBIDDEN' });
});

test('tenantStoreFilter fails closed when operator has no assigned store', () => {
  assert.throws(() => tenantStoreFilter({
    tenantId: 'tenant-a', role: 'operator'
  }), { code: 'STORE_CONTEXT_REQUIRED' });
});

test('membershipContext rejects inactive or incomplete memberships', () => {
  assert.throws(() => membershipContext({
    tenantId: 'tenant-a', userId: 'user-1', status: 'disabled', role: 'owner'
  }), { code: 'TENANT_MEMBERSHIP_REQUIRED' });
});

test('membershipContext returns a frozen server-side context', () => {
  const context = membershipContext({
    tenantId: 'tenant-a', userId: 'user-1', status: 'active',
    role: 'operator', storeId: 'store-1'
  });
  assert.equal(context.tenantId, 'tenant-a');
  assert.equal(context.storeId, 'store-1');
  assert.equal(Object.isFrozen(context), true);
});
