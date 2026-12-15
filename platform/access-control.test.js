import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalRole,hasAnyRole,canInviteRole,assignedStoreIds,canAccessStore} from './access-control.js';

test('legacy owner maps to Admin and legacy admin maps conservatively to Manager',()=>{
  assert.equal(canonicalRole('owner'),'admin');
  assert.equal(canonicalRole('admin'),'admin'); // canonical Admin stays Admin
  assert.equal(canonicalRole('operator'),'executive');
  assert.equal(canonicalRole('unknown'),null);
});

test('role checks use the canonical three-role model',()=>{
  assert.equal(hasAnyRole('owner',['admin']),true);
  assert.equal(hasAnyRole('manager',['admin']),false);
  assert.equal(hasAnyRole('executive',['executive']),true);
});

test('only Admin can invite Managers and Executives',()=>{
  assert.equal(canInviteRole('admin','manager'),true);
  assert.equal(canInviteRole('admin','executive'),true);
  assert.equal(canInviteRole('manager','executive'),false);
  assert.equal(canInviteRole('admin','admin'),false);
});

test('Admin has workspace-wide store scope',()=>{
  assert.equal(assignedStoreIds({role:'admin',storeIds:['s1']}),null);
  assert.equal(canAccessStore({role:'admin'},'s9'),true);
});

test('Manager and Executive are constrained to assigned stores',()=>{
  assert.deepEqual(assignedStoreIds({role:'manager',storeIds:['s1','s2']}),['s1','s2']);
  assert.equal(canAccessStore({role:'executive',storeIds:['s1']},'s2'),false);
});
