# OneTeam Digital — Central Product Architecture

## Product definition

OneTeam Digital is an industry-agnostic, multi-tenant Business Operations Platform. It is not a florist app, retail ERP, WhatsApp CRM, or a collection of unrelated vertical products.

The platform provides a shared foundation for organisations to configure their own operating environment. Business category is metadata and may guide onboarding templates; it must not dictate the platform's core schema or navigation.

## Product principles

1. **One platform core:** identity, tenancy, permissions, audit, workflow, records, files, notifications, integrations and analytics are shared capabilities.
2. **Configurable workspaces:** every client controls its business profile, logo, terminology, locations, teams, fields, forms, statuses, approval rules and enabled modules.
3. **Composable modules:** organisations enable only the capabilities they need. Modules share canonical records and events.
4. **Industry-neutral data model:** do not hard-code florist, hospital, retail, or other vertical assumptions into core entities or routes.
5. **Templates, not forks:** industry starter kits seed configuration and sample workflows. They must not create separate product codebases or tenant-specific schema branches.
6. **Tenant isolation by design:** every tenant-owned record is scoped by tenantId; no client may read or mutate another tenant's data.
7. **Configuration is data:** workflow definitions, custom fields, statuses, layouts and permissions are versioned configuration records, not client-specific code changes.
8. **Integration boundaries:** provider credentials remain server-side; inbound events are authenticated, idempotent and auditable.

## Shared platform capabilities

- Identity and access: users, teams, roles, permissions, invitations, session management and audit trail.
- Workspace administration: client profile, logo, domains, locale, timezone, currency, business units and locations.
- CRM and engagement: organisations, contacts, leads, enquiries, cases, interactions and communication history.
- Work management: tasks, queues, assignments, forms, SLAs, approvals, escalations and workflow automation.
- Transaction management: configurable business records and lifecycle stages; orders are one supported pattern, not the universal record.
- Resource management: inventory, catalogues, suppliers, assets, capacity and locations as optional modules.
- Documents and files: secure uploads, metadata, access policies, retention and version history.
- Integrations: API credentials, webhooks, event subscriptions, retries, idempotency, logs and connector health.
- Analytics: tenant dashboards, configurable KPIs, reports, exports and cross-module operational insights.
- Platform administration: tenant provisioning, plan entitlements, module catalogue, usage, support and platform audit.

## Recommended information architecture

### Platform shell
- Workspace switcher
- Home / Overview
- Work
- Customers
- Records / Transactions
- Resources
- Analytics
- Automations
- Integrations
- Workspace settings

Navigation is entitlement- and role-aware. Enabled modules and client terminology may alter labels and ordering without changing the underlying capability.

### Workspace settings
- Business profile and client logo
- Business units and locations
- Teams, users, roles and access
- Custom fields and record types
- Workflow and approval configuration
- Enabled modules and templates
- Integrations and API credentials
- Notifications, locale and data policies

### Platform administration (OneTeam Digital only)
- Tenant provisioning and suspension
- Module catalogue and entitlements
- Platform-wide health and usage
- Support access with audited, time-bound elevation
- Billing and subscription controls
- Platform-level security and audit

## Tenant data model (target)

Use explicit tenant ownership in all tenant-scoped collections and records:

- tenants: legal/business identity, status, plan, locale and configuration version
- workspaces: tenant-owned workspace instances and preferences
- users: identity references and tenant membership; global identity may belong to multiple tenants
- memberships: tenantId, userId, role, team and scope
- moduleEntitlements: tenantId, moduleKey, enabled, limits and configuration
- customObjectDefinitions: tenantId, objectKey, schema and version
- customFieldDefinitions: tenantId, objectKey, fieldKey, type, validation and visibility
- workflowDefinitions: tenantId, workflowKey, trigger, stages, transitions, rules and version
- businessRecords: tenantId, objectKey, recordId, data, status, owner and audit metadata
- files: tenantId, object reference, storage key, content type, size and access policy
- integrationConnections: tenantId, provider, encrypted secret reference, scopes and health
- webhookEvents: tenantId, provider event ID, idempotency key, receivedAt, processedAt and status
- auditEvents: tenantId, actor, action, target, timestamp and immutable details

All reads, writes, updates, deletes, exports, background jobs and webhook handlers must enforce tenant scope server-side. A tenantId supplied by the browser is never trusted without checking the authenticated membership.

## Workflow engine

Model workflows as versioned state machines:
- triggers: record created/updated, inbound event, schedule, manual action
- conditions: typed predicates over allowed fields
- actions: assign, update, notify, create linked record, call approved integration
- approvals: named approvers, quorum/sequence, due dates and escalation
- transitions: explicit source and destination states with permission checks
- execution log: input event, selected rule version, actions, retries and outcome

Start with deterministic rules and transparent execution logs. AI may assist with classification, extraction or recommendations, but it must not bypass permission checks or silently commit high-impact transactions.

## Client template model

Templates are optional configuration packages:
- General operations starter
- Sales and customer service
- Inventory and procurement
- Project and service delivery
- Healthcare administration (only with appropriate privacy/compliance design)
- Education administration
- Retail and multi-location operations
- Hospitality and field service

BrightDay Florals is the first client implementation and a florist/retail template candidate. Its flower catalogue, stem/bunch units, store allocation and flower request workflows belong to its tenant configuration or optional industry module. They must not define the platform's universal data model.

## Current implementation gap — do not misrepresent

The current Preview is a branded OneTeam Digital shell and marketing site, but the existing application backend is not yet multi-tenant. The current state adapter uses a shared default workspace scope and the current UI retains BrightDay-specific inventory and florist workflows. The client logo/profile preview is browser-local only. These are not production-grade multi-tenant capabilities.

Before onboarding a second client or storing real client data, implement and test:
1. Tenant provisioning and tenant-scoped authentication/membership.
2. TenantId enforcement on every database query and mutation.
3. Migration of BrightDay's current records into a dedicated BrightDay tenant.
4. Platform admin versus tenant admin separation.
5. Server-side client profile/logo storage and access controls.
6. Configurable module entitlements, fields and workflow definitions.
7. Automated cross-tenant isolation tests (including exports, files, APIs and webhooks).
8. Backups, restore drills, retention policies and security review.

Do not expose a client switcher that implies isolation until these controls are implemented and verified.

## Competitor lessons from public research

- Modular ERP products such as Odoo show the value of composable applications sharing core records.
- Business suites such as Zoho One show the value of centralized identity, administration and cross-function workflows.
- Work management platforms such as monday.com and Process Street show the value of configurable process execution, ownership, approvals and automation.
- The differentiation opportunity for OneTeam Digital is a coherent tenant-configurable operating layer with shared data, workflow orchestration and implementation flexibility—not a claim to replace every specialist ERP on day one.

## Delivery sequence

### Foundation
Tenant isolation, identity/membership, workspace profile, module catalogue, audit and platform administration.

### Core operating capabilities
Customers, work queues, configurable records, workflow engine, notifications, files and analytics.

### Integrations
API/webhook framework, communication channels, payment and accounting connectors, import/export and integration observability.

### Client templates
Migrate BrightDay into a dedicated tenant and deliver its configured florist operations as the first template. Onboard other categories only after tenant isolation is proven.

### Commercial readiness
Plans and entitlements, onboarding, support tooling, usage metering, documentation, security review and backup/restore validation.
