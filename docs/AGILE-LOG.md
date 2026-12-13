# TOC Studios — Agile Ceremony & Decision Log

Append dated entries. Preserve history; do not overwrite previous stand-ups or decisions.

## Daily stand-up format
- Sprint goal
- Engineering: completed since last sync
- Plan: next work
- Blockers / dependencies
- PM update: priorities, business decisions and acceptance feedback
- Impediment owner and sprint impact (none / at risk / blocked)

Stand-ups are for coordination and impediment removal, not lengthy status presentations.

## 2026-12-13 — Delivery baseline / Sprint 01
**Sprint goal:** Stabilise dashboard demo interactions and responsive navigation.

**Engineering update**
- Add Store modal implemented with required name, optional area, duplicate-name check and local browser storage.
- Dashboard search implemented for supported elements in the current section.
- Document validation and single-line subtotal/GST/total calculation implemented.
- Mobile navigation and More-menu behaviour improved.
- Latest preview deployment reached READY.

**Plan**
- PM acceptance testing of Add Store, search, document calculations and mobile navigation.
- Fix defects discovered during UAT.
- Prepare Sprint 02 technical design for MongoDB Atlas: deployment, database user, network access, collections, indexes and secret handling.

**Blockers / dependencies**
- Dashboard remains a front-end demo. Browser-local data is not shared across devices or server-persisted.
- Automated regression tests are not yet in place.
- MongoDB Atlas project/cluster, database user, network allowlist and application secrets need configuration.
- Apex DNS cleanup remains pending owner action / propagation; no DNS changes made.

**PM update**
- PM requested corporate-style Agile delivery management, phase-wise documentation and a production-live objective.
- PM selected MongoDB Atlas for TOC Studios.
- PM asked to defer apex record deletion until DNS propagation completes.

**Release status:** Preview only; not an RC and not production live. PM UAT sign-off pending.

## Decision log

### ADR-001 — Application database
- Status: Approved by PM.
- Decision: Use MongoDB Atlas for TOC Studios application data.
- Rationale: PM selected Atlas. Engineering will design collections, indexes and transaction boundaries around the product's access patterns.
- Isolation: Dedicated TOC Studios database; do not reuse SutoHealth or other product databases.
- Pending: Atlas project/cluster, database name, database user, network access and secret configuration. Credentials must remain in environment variables / secret manager, never source control.

### ADR-002 — Production release authority
- Status: Agreed operating rule.
- Decision: No production deployment without explicit PM go/no-go approval.
- Reason: Preview validation and production release are separate gates.

## Sprint review template
- Sprint / date:
- Sprint goal:
- Stories demonstrated:
- Acceptance criteria passed:
- Defects / carry-over:
- PM decision: Accepted / Accepted with actions / Rejected
- Next sprint implications:

## Retrospective template
- Sprint / date:
- What went well:
- What did not:
- What should change:
- Action items / owners / target sprint:

## Release readiness checklist
- [ ] Scope and release notes approved.
- [ ] Critical/high defects resolved or formally accepted.
- [ ] Automated regression and manual smoke tests passed.
- [ ] Security and access-control checks passed.
- [ ] Data migration and backup/restore plan validated.
- [ ] Monitoring, alerting and support ownership established.
- [ ] Rollback plan tested or rehearsed.
- [ ] UAT acceptance recorded.
- [ ] PM explicitly approved go/no-go.
- [ ] Production smoke test passed after deployment.
