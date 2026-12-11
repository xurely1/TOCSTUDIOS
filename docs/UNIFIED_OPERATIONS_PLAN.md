# BrightDay Unified Operations — Implementation Plan

## Goal
Extend the existing BrightDay Florals Inventory Manager with a separate WhatsApp Order Desk and a unified manager view. Preserve the current inventory workflows and data model.

## Verified starting point
- Existing app: Node.js 20+, Express 4, MongoDB driver 6, vanilla HTML/CSS/JavaScript.
- Entry points: `server.js` (local listener and Express app), `index.js` (Vercel export).
- UI: `public/index.html`; MongoDB/session connector: `public/connector.js`.
- Existing database: `brightday_florals`.
- Existing collections include `users`, `items`, `stockEntries`, `stockReceipts`, `flowerRequests`, `stockMovements`, `pricingHistory`, `paymentRecords`, `dailySales`, `stockAllocations`, `appSettings`, and `auditLogs`.
- Existing app saves inventory state as a compatibility snapshot across mapped collections. The Order Desk must not be added to that snapshot.

## Non-breaking architecture
Create an independent order domain with dedicated collections:
- `orders`: canonical order, customer details, source, status, amounts, delivery details, assigned store, timestamps.
- `orderEvents`: append-only status and workflow history.
- `orderMessages`: inbound/outbound message metadata and provider IDs; avoid storing unnecessary message content.
- `orderApprovals`: staff review, edits, decisions and approver identity.
- `orderInvoices`: invoice number, totals, tax breakdown and generated document reference.
- `whatsappWebhookEvents`: provider event IDs and idempotency status.

Use the existing authenticated user/session middleware. Manager can view and manage all orders; florist access is restricted to the assigned store. Add explicit permissions for order review, approval, publishing and invoice issuance rather than relying on UI visibility.

## Order lifecycle
1. Receive WhatsApp webhook event and verify provider signature.
2. Persist the event idempotently before processing.
3. Extract order fields using a provider-agnostic AI adapter (Gemini Flash-Lite can be configured if selected); validate amounts and required fields.
4. Create an order in `needs_review` state. AI must never publish or confirm an order.
5. Staff reviews customer, items, quantities, price, advance, balance, delivery charge, card message and complete delivery address.
6. Staff approves or rejects. Only an authorised approval action can publish to the configured WhatsApp destination.
7. Record every transition in `orderEvents`; use an outbox/retry mechanism for outbound delivery so transient provider failures do not lose approvals.
8. Generate invoice only from the approved order snapshot and record invoice status/reference.
9. Website orders use the same canonical order service and status model; do not create a second source of truth.

## Initial order statuses
`received`, `needs_review`, `approved`, `publishing`, `published`, `in_progress`, `ready`, `out_for_delivery`, `completed`, `rejected`, `cancelled`, `publish_failed`.

## API modules to add
- `POST /api/orders/webhooks/whatsapp` — provider-verified inbound webhook.
- `GET /api/orders` and `GET /api/orders/:id` — role/store-scoped order inbox and detail.
- `POST /api/orders/:id/review` — save staff corrections.
- `POST /api/orders/:id/approve` and `POST /api/orders/:id/reject` — manager/authorised staff actions.
- `POST /api/orders/:id/publish` — enqueue approved order for WhatsApp publishing.
- `PATCH /api/orders/:id/status` — controlled operational status transitions.
- `GET /api/orders/:id/invoice` — retrieve generated invoice metadata/document.

All mutation routes require authentication and server-side permission checks except the signed webhook. Validate payloads, apply rate limits where appropriate, and write audit events.

## UI additions
Add an Order Desk navigation section with:
- Inbox / needs review queue.
- Order detail and editable extraction review.
- Approve / reject / publish controls with clear confirmation.
- Status board and searchable order history.
- Invoice view and customer communication history.
- Manager settings for WhatsApp provider, destinations and permissions (secrets stored only in deployment environment variables).

Keep inventory screens and their current connector behaviour unchanged.

## Integrations and configuration
Use environment variables for WhatsApp provider credentials, webhook verification secret, destination/group IDs, AI API key/model, invoice settings and public base URL. Never commit secrets. The precise WhatsApp provider/API and group-publishing capability must be confirmed before implementation; do not assume that a personal WhatsApp account or arbitrary group can be automated.

AI cost is controlled by invoking extraction only on qualifying inbound messages, limiting input size, avoiding repeated calls through idempotency, and allowing manual entry when AI is unavailable. A ₹100/month target is a budget constraint to measure, not a guaranteed provider cost.

## Delivery phases and acceptance gates
1. **Foundation audit** — confirm current UI navigation, API middleware, tests, deployment env and database availability. No production writes.
2. **Order domain foundation** — collections/indexes, schemas, status transitions, store/role permissions, tests. No live WhatsApp calls.
3. **Order Desk UI** — inbox, review, approval and history using test fixtures.
4. **Website order adapter** — route website-originated orders into the same order service.
5. **WhatsApp sandbox** — signed webhook, deduplication, AI extraction and test destination. No customer-facing publishing until explicitly enabled.
6. **Invoices and operations** — invoice generation, delivery statuses, audit and reporting.
7. **Release** — backup, staging verification, regression tests for inventory, then production rollout with rollback plan.

## Safety and release constraints
- Do not change the current production alias or Vercel project settings during development.
- Work only on the `brightday-unified-ops` branch until reviewed.
- Do not connect to or modify live MongoDB records until the environment and backup are verified.
- Do not publish or send customer messages without staff approval.
- Do not automatically synchronise inventory stock with order quantities in the first release. Keep order fulfilment and inventory movements separate until a later, explicitly designed reconciliation workflow.
- Before production, add security review for webhook verification, CSRF/session protections, secrets, rate limits, data retention, backups and invoice/tax correctness.
