# TOC Studios — Phase-wise Delivery Tracker

**North-star:** Make TOC Studios live in production with secure, persistent retail workflows.
**Last updated:** 2026-12-13 | **Branch:** tocstudios-platform

## Executive status
- Lifecycle: MVP build-out / pre-release.
- Current increment: Sprint 01 — Dashboard stabilisation.
- Latest known deployment: Vercel Preview only; not production.
- Production: Not declared live.
- Apex DNS: Pending owner action / propagation. No DNS changes made in this work.
- Database: MongoDB Atlas selected by PM; dedicated TOC Studios deployment and credentials are still to be configured.

## Phase gates

| Phase | Scope | Status | Exit criteria |
|---|---|---|---|
| 0. Product definition & delivery setup | Scope, roles, backlog, environments, governance | In progress | Charter, backlog, architecture decisions and release criteria agreed |
| 1. Dashboard stabilisation | Store UI, search, document calculations, responsive navigation | Implemented — QA pending | Desktop/mobile acceptance tests pass; limitations documented |
| 2. Application foundation | MongoDB Atlas, authentication, admin access, workspace model, secure APIs | Not started | Dedicated Atlas deployment, schema/index strategy, secure login and server-side authorisation |
| 3. Retail master data | Stores, products, inventory, customers | Not started | CRUD persists and enforces workspace boundaries |
| 4. Sales operations | Quotes, invoices, orders, payments, fulfilment | Not started | End-to-end sales workflows and document outputs tested |
| 5. WhatsApp integration | RichAutomate webhook, inbox, message persistence, outbound | Not started | Verified inbound events, idempotency and delivery tests |
| 6. Iba AI & automation | AI drafts, human approvals, follow-ups, tasks | Not started | Guardrailed assistance and traceable approvals |
| 7. Analytics & billing | Reports, usage ledger, credit controls, billing | Not started | Reconciled usage and tested billing |
| 8. Release hardening | Security, performance, regression, backups, monitoring | Not started | RC accepted; rollback and operational runbook ready |
| 9. Production launch | Go/no-go, deployment, smoke tests, monitoring | Not started | PM approval and verified production operation |

## Sprint 01 — Dashboard stabilisation

**Goal:** Make the dashboard demo interactions usable and responsive before backend integration.

| Story | Status | Notes |
|---|---|---|
| Add Store modal and validation | Implemented — QA pending | Browser localStorage only; no database sync |
| Dashboard search | Implemented — QA pending | Filters supported items in active section |
| Document validation | Implemented — QA pending | Required fields, date, quantity and price |
| Document calculations | Implemented — QA pending | Single-line subtotal, GST and total |
| Mobile navigation | Implemented — QA pending | Horizontal nav, tap targets and More menu |
| Automated regression suite | Backlog | Not yet implemented |
| Cross-device persistence | Backlog | Requires backend and authentication |

**Preview:** https://tocstudios-kdhxjh15w-hello-36712138.vercel.app  
**Deployment:** dpl_Sm4YdLdrTm7VVa2WRCVfSin9946z (READY, Preview)  
**Commit:** f54a428d69177e688b3bbbe8f8f168d6fcfcbec0  
**Production:** Unchanged.

### Sprint 01 UAT checklist
- [ ] Add Store accepts valid input.
- [ ] Duplicate store names are rejected case-insensitively.
- [ ] Store list persists after refresh on the same browser/device.
- [ ] Search filters active section and clears correctly.
- [ ] Document form blocks missing/invalid values.
- [ ] GST and totals match agreed test examples.
- [ ] Mobile navigation and More menu work at narrow viewport.
- [ ] No critical console errors or layout regressions.
- [ ] PM UAT sign-off recorded.

## Upcoming sprint sequence
1. Sprint 02 — Application foundation: provision dedicated MongoDB Atlas deployment, define collections/indexes, admin authentication, authorisation and secure API conventions.
2. Sprint 03 — Retail master data: persistent stores, products, inventory and customers.
3. Sprint 04 — Sales operations: quotes, invoices, orders, payments and fulfilment.
4. Sprint 05 — WhatsApp integration: RichAutomate contract, secure webhook, inbox and outbound messages.
5. Sprint 06 — Iba AI & automation: drafts, approval workflow and follow-ups.
6. Sprint 07 — Analytics & billing: usage ledger, reporting and credit controls.
7. Sprint 08 — Release hardening: regression, security, performance, monitoring, backup and rollback.
8. Launch increment — RC, UAT, PM go/no-go and production release.

Sprint duration and capacity will be agreed in planning; no dates are committed yet.

## Open decisions and dependencies
| ID | Item | Owner | Status |
|---|---|---|---|
| ADR-001 | MongoDB Atlas selected as application database | PM | Approved |
| DEP-001 | MongoDB Atlas project/cluster, DB user, network allowlist and secrets | PM / Engineering | To configure |
| DEP-002 | Apex DNS cleanup / propagation | PM / domain owner | Pending |
| DEP-003 | RichAutomate outbound event and signature contract | Engineering / provider | Open |
| SEC-001 | Admin identity and access model (initial admin hello@xurely.co) | PM / Engineering | To validate |

## Change control
New requests enter the backlog first. Engineering assesses value, effort, risk and dependencies. PM approves priority and sprint-scope changes. Expedited production work must include an impact statement.
