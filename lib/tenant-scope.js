import { HttpError } from './state-rules.js';

/**
 * Build a database predicate from server-authenticated context.
 * Never pass request.body/query/header tenant identifiers into this function.
 */
export function tenantFilter(context, extra = {}) {
  const tenantId = String(context?.tenantId || '').trim();
  if (!tenantId) {
    throw new HttpError(403, 'An active tenant membership is required.', 'TENANT_CONTEXT_REQUIRED');
  }
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    throw new HttpError(400, 'Invalid tenant query filter.', 'INVALID_TENANT_FILTER');
  }
  return { ...extra, tenantId };
}

/**
 * Add the authenticated store boundary for store-scoped operators.
 * Tenant administrators may query any store within their own tenant.
 */
export function tenantStoreFilter(context, extra = {}) {
  const filter = tenantFilter(context, extra);
  if (context.role === 'operator') {
    const storeId = String(context.storeId || '').trim();
    if (!storeId) {
      throw new HttpError(403, 'An assigned store is required.', 'STORE_CONTEXT_REQUIRED');
    }
    if (extra.storeId && String(extra.storeId) !== storeId) {
      throw new HttpError(403, 'This account cannot access another store.', 'STORE_FORBIDDEN');
    }
    filter.storeId = storeId;
  }
  return filter;
}

/**
 * Resolve tenant context only from a membership already loaded and validated
 * by the authentication layer. This function deliberately accepts no request.
 */
export function membershipContext(membership) {
  if (!membership || membership.status !== 'active' || !membership.tenantId || !membership.userId) {
    throw new HttpError(403, 'An active tenant membership is required.', 'TENANT_MEMBERSHIP_REQUIRED');
  }
  return Object.freeze({
    tenantId: String(membership.tenantId),
    userId: String(membership.userId),
    role: String(membership.role || ''),
    storeId: membership.storeId ? String(membership.storeId) : null
  });
}
