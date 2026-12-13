# TOC Studios — Product Delivery Charter

**Product outcome:** Take TOC Studios from demo to a secure, usable, production-live retail operations platform.
**Delivery approach:** Agile / Scrum with SAFe-inspired Program Increment (PI) planning.
**Repository:** xurely1/TOCSTUDIOS | **Working branch:** tocstudios-platform

## Roles and governance
- **Project Manager / Product Owner (you):** Business priorities, scope decisions, acceptance and release approval.
- **Technical Manager / Engineering Lead (me):** Technical analysis, architecture recommendations, implementation planning, engineering quality, risk tracking and delivery reporting.
- Production releases require explicit PM go/no-go approval.

## Delivery principles
1. Deliver in small, demonstrable increments.
2. Maintain a prioritised product backlog and visible sprint scope.
3. Distinguish implementation complete, QA passed, UAT accepted and production released.
4. Never label browser-local demo behaviour as backend functionality.
5. Keep TOC Studios data and credentials isolated from unrelated products.
6. Preview deployments are for validation, not live releases.
7. Record decisions, blockers, dependencies, risks and scope changes.

## Definition of Ready
A story is ready when its business outcome, testable acceptance criteria, priority, dependencies, data/security impact and rough estimate are understood.

## Definition of Done
Implementation and review are complete; acceptance criteria and regression tests pass; error, empty, loading and mobile states are addressed; security/privacy impact is assessed; documentation and known limitations are updated. “Implemented — QA pending” is not Done.

## Release gates
- **Preview / pre-release:** Non-production deployment for validation.
- **Release Candidate (RC):** Scope frozen; critical/high defects resolved; regression, security and UAT evidence recorded.
- **Production release:** Explicit PM approval, deployment, smoke tests, monitoring and rollback plan.
- **Live:** Production smoke tests pass and operation is verified.

## Ceremonies
Daily stand-up; sprint planning; backlog refinement; technical design review; sprint review; retrospective; release readiness / go-no-go.

## Status vocabulary
Backlog, Ready, In Progress, Blocked, Implemented — QA Pending, QA Passed, UAT Accepted, Release Candidate, Production Released.

Sprint completion is not the same as production launch.
