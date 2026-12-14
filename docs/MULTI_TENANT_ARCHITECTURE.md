# TOC Studios Multi-Tenant Platform — Architecture Foundation

## Decision
TOC Studios is a multi-business retail operations platform. BrightDay Florals is the first tenant and initial pilot customer.
The marketing website and its existing production Vercel project are out of scope. Work is limited to the dedicated application branch and Preview deployment.

## Non-negotiable isolation rules
1. Tenant identity comes from the authenticated user's active membership. Never trust a tenant ID supplied by a browser request, query string, form field, or local storage.
2. Every business-owned database query is scoped by tenant ID. Fetch-then-filter in application memory is not an isolation boundary.
3. Store access is an additional scope inside a tenant. Tenant owners/admins can administer their tenant; store operators are restricted to assigned stores.
4. Tenant-local unique constraints include tenant scope, such as tenant slug, membership, store code, and record ID.
5. Audit events carry tenant ID, actor ID, action, timestamp, and safe metadata. Never log passwords, tokens, connection strings, or payment secrets.
6. Missing membership or inactive tenant fails closed.
7. Automated tests prove cross-tenant reads, writes, user administration, and store access are denied.

## Target domain model
- tenants: business identity, slug, status, plan, timestamps.
- users: global login identity (normalized unique email), password hash, active state, timestamps.
- memberships: user ID, tenant ID, role, status, optional default store; unique tenantId + userId.
- stores: tenant ID, name, normalized code, status, address metadata; unique tenantId + code.
- business records: tenant ID plus store ID where relevant, record ID, ordinal/data or normalized domain fields.
- tenantSettings: tenant ID, version, business preferences and settings.
- auditLogs: tenant ID, actor ID, action, safe metadata, created timestamp.

## Authentication and authorization
- Login resolves a global user by normalized email, verifies password, and issues an HttpOnly, Secure-in-production, SameSite cookie.
- Session claims identify the user. On each authenticated request, the server loads active membership(s) and establishes server-controlled tenant context.
- If a user belongs to multiple tenants, switching is an authenticated operation. The server validates membership; the browser cannot nominate an arbitrary tenant.
- Roles are tenant-scoped: owner, admin, manager, operator, and optional viewer. Existing BrightDay manager/florist roles need explicit migration mapping.
- Store-scoped operators are restricted in both read and write paths.

## Data migration strategy
1. Keep the existing BrightDay database and current single-tenant app unchanged during the initial build.
2. Create a separate database/project or separately credentialed database for the TOC Studios platform. Do not point the new platform at brightday_florals by default.
3. Create the BrightDay tenant, stores, memberships, and business records in the new platform only after verified export, backup, and reconciliation.
4. Preserve source IDs where safe; record migration batch IDs and counts. Verify record counts and business totals before cutover.
5. No destructive migration, source deletion, or production domain cutover without explicit approval.

## Required acceptance tests
- Tenant A cannot read Tenant B records by changing path, query, body, IDs, or headers.
- Tenant A cannot update/delete Tenant B records or users.
- A user with no active membership receives 401/403 and no data.
- A user deactivated after login loses access on the next request.
- A store operator cannot read or write another store in the same tenant.
- Tenant-local uniqueness permits the same store code in different tenants but prevents duplicates inside one tenant.
- Optimistic concurrency/version checks are tenant-scoped.
- Audit logs cannot be read across tenant boundaries.
- Unauthenticated API requests never return business data.
- Preview smoke tests cover login, logout, tenant resolution, CRUD, and authorization.

## Existing implementation constraints discovered
The current application is a BrightDay-specific single-workspace system. Its database defaults to brightday_florals; session cookie and JWT issuer/audience are BrightDay-specific; users have one global role and optional store with no tenant membership model; business records use the literal workspace key default; and state read/write operates on one workspace.
The dashboard HTML contains demo-only localStorage interactions, hard-coded sample KPIs, and non-persistent forms. It cannot safely become multi-tenant by merely adding a tenant selector. Tenant-aware data access and authorization must precede live dashboard integration.

## Delivery sequence
### Phase 0 — Isolation boundary and architecture
- Dedicated branch and Preview environment.
- Confirm separate database credentials and environment configuration.
- Define tenant, membership, store, and audit contracts.
- Keep marketing site and BrightDay legacy data untouched.

### Phase 1 — Tenant-aware identity
- Global users and tenant memberships.
- Tenant onboarding/bootstrap with first owner.
- Server-derived tenant context and role checks.
- Authentication and membership tests.

### Phase 2 — Tenant-scoped data layer
- Tenant-aware repository/query helpers and indexes.
- Store-level access enforcement.
- Tenant-scoped optimistic concurrency and audit logs.
- Cross-tenant negative tests for every data route.

### Phase 3 — BrightDay first tenant
- Verified export/import into the new platform database.
- Reconcile stores, users, catalogue, stock, receipts, movements, sales, and payments.
- Obtain business owner sign-off before cutover.

### Phase 4 — Dashboard integration
- Replace demo data and localStorage-only actions with authenticated APIs.
- Tenant-aware business/store switcher.
- Live operational modules and loading/error/empty states.
- Responsive and accessibility checks.

### Phase 5 — Hardening and release
- Security review, rate limits, CSRF strategy, session invalidation, backup/restore drill, observability, and dependency checks.
- Preview acceptance tests.
- Production deployment only after explicit approval.

## Current status
Architecture decision confirmed. Dedicated branch created from tocstudios-platform. No production data, production domain, or existing BrightDay database has been changed. Implementation and automated isolation tests are still pending.