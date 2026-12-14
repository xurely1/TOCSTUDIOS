export class TenantScopeError extends Error {
  constructor(status,message,code) { super(message); this.status=status; this.code=code; }
}
export function tenantFilter(context,extra={}) {
  const tenantId=String(context?.tenantId||'').trim();
  if(!tenantId) throw new TenantScopeError(403,'Active tenant membership required','TENANT_CONTEXT_REQUIRED');
  if(!extra||typeof extra!=='object'||Array.isArray(extra)) throw new TenantScopeError(400,'Invalid tenant filter','INVALID_TENANT_FILTER');
  return {...extra,tenantId};
}
export function scopedStoreFilter(context,extra={}) {
  const filter=tenantFilter(context,extra);
  if(context.role==='operator') {
    const storeId=String(context.storeId||'').trim();
    if(!storeId) throw new TenantScopeError(403,'Store assignment required','STORE_CONTEXT_REQUIRED');
    if(extra.storeId&&String(extra.storeId)!==storeId) throw new TenantScopeError(403,'Access to this store is not allowed','STORE_FORBIDDEN');
    filter.storeId=storeId;
  }
  return filter;
}
