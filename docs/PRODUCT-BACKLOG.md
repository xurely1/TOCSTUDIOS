# TOC Studios — Product Backlog

Prioritised working backlog. Items are candidates until refined and pulled into a sprint.

| Priority | Epic / story | Business value | Status | Dependencies |
|---|---|---|---|---|
| P0 | Complete Sprint 01 UAT and fix defects | Reliable baseline | Ready for PM testing | Preview access |
| P0 | Provision dedicated MongoDB Atlas deployment | Enables persistence | Approved / setup pending | PM/Atlas access |
| P0 | Admin authentication and server-side authorisation | Protect business data | Backlog | Identity and DB design |
| P0 | Workspace and store data model | Tenant-safe structure | Backlog | Atlas design |
| P0 | Persistent store CRUD | Real store management | Backlog | Auth, schema, API |
| P0 | Persistent product and inventory CRUD | Core retail operations | Backlog | Store model |
| P0 | Customer directory and history | Customer continuity | Backlog | Workspace and order model |
| P0 | Quotations, invoices and order lifecycle | Revenue workflow | Backlog | Customer/product/tax models |
| P1 | Payment capture and reconciliation | Close sales loop | Backlog | Order lifecycle, provider |
| P1 | RichAutomate inbound webhook | Capture conversations | Backlog | Provider event/signature contract |
| P1 | WhatsApp inbox and outbound messaging | Operate conversations | Backlog | Webhook and provider credentials |
| P1 | Iba AI draft and human approval | Faster, safer responses | Backlog | Conversation data and AI service |
| P1 | Tasks and follow-up automation | Reduce missed opportunities | Backlog | Orders/conversations |
| P1 | Analytics and operational reports | Management visibility | Backlog | Reliable transaction data |
| P1 | Usage ledger and credit controls | Cost governance | Backlog | Provider usage integration |
| P0 | Security, performance, regression and release readiness | Safe production launch | Backlog | Core product complete |

## Story refinement checklist
- User story: As a [role], I want [capability], so that [outcome].
- Acceptance criteria:
- Data entities / API changes:
- Permissions and audit requirements:
- Validation and failure states:
- Mobile/accessibility considerations:
- Dependencies:
- Estimate:
- Test approach:
- Definition of Done:
