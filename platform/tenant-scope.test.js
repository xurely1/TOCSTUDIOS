import test from 'node:test';
import assert from 'node:assert/strict';
import {tenantFilter,scopedStoreFilter} from './tenant-scope.js';

test('tenant filters always override a caller-supplied tenant ID',()=>{
  assert.deepEqual(tenantFilter({tenantId:'tenant-a'},{tenantId:'tenant-b',recordId:'r1'}),{tenantId:'tenant-a',recordId:'r1'});
});
test('missing tenant context fails closed',()=>{
  assert.throws(()=>tenantFilter(null),{code:'TENANT_CONTEXT_REQUIRED'});
});
test('tenant A query cannot be widened to tenant B',()=>{
  const filter=tenantFilter({tenantId:'tenant-a'},{type:'order'});
  assert.equal(filter.tenantId,'tenant-a');
  assert.equal(filter.type,'order');
});
test('operator is restricted to assigned store',()=>{
  assert.deepEqual(scopedStoreFilter({tenantId:'tenant-a',role:'operator',storeId:'store-1'},{type:'product'}),{tenantId:'tenant-a',type:'product',storeId:'store-1'});
});
test('operator cannot request another store',()=>{
  assert.throws(()=>scopedStoreFilter({tenantId:'tenant-a',role:'operator',storeId:'store-1'},{storeId:'store-2'}),{code:'STORE_FORBIDDEN'});
});
test('operator without store assignment is denied',()=>{
  assert.throws(()=>scopedStoreFilter({tenantId:'tenant-a',role:'operator'},{type:'order'}),{code:'STORE_CONTEXT_REQUIRED'});
});
test('tenant administrators remain within tenant while selecting a store',()=>{
  assert.deepEqual(scopedStoreFilter({tenantId:'tenant-a',role:'admin'},{storeId:'store-2'}),{tenantId:'tenant-a',storeId:'store-2'});
});
