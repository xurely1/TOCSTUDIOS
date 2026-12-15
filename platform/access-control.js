export const TOC_ROLES = Object.freeze(['admin','manager','executive']);

// Conservative migration mapping: legacy owners remain Admins, legacy admins
// become Managers, and legacy operators become Executives. Unknown roles fail closed.
export function canonicalRole(value) {
  const role=String(value||'').trim().toLowerCase();
  if(role==='owner') return 'admin';
  if(role==='admin'||role==='manager'||role==='executive') return role;
  if(role==='operator') return 'executive';
  return null;
}

export function hasAnyRole(actorRole, allowedRoles=[]) {
  const actor=canonicalRole(actorRole);
  if(!actor) return false;
  return allowedRoles.some(role=>canonicalRole(role)===actor);
}

export function canInviteRole(actorRole, targetRole) {
  return canonicalRole(actorRole)==='admin' && ['manager','executive'].includes(canonicalRole(targetRole));
}

export function assignedStoreIds(context) {
  const role=canonicalRole(context?.role);
  if(role==='admin') return null;
  const ids=Array.isArray(context?.storeIds)?context.storeIds.filter(Boolean):[];
  if(ids.length) return [...new Set(ids.map(String))];
  return context?.storeId?[String(context.storeId)]:[];
}

export function canAccessStore(context, storeId) {
  const scope=assignedStoreIds(context);
  return scope===null || scope.includes(String(storeId));
}
