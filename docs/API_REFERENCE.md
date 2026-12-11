# Local API reference

All routes are same-origin under `/api`. API responses are `application/json`, use a same-site `HttpOnly` session cookie, and are not cached. The app includes no public registration route.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/status` | Public | Reports local/Mongo mode and whether a MongoDB ping has succeeded. Never returns credentials. |
| `GET` | `/api/health` | Public | Basic readiness status. |
| `POST` | `/api/auth/login` | Public, rate-limited | Verifies email/password and issues an 8-hour `HttpOnly`, `SameSite=Strict` session cookie. |
| `POST` | `/api/auth/logout` | Public | Clears the session cookie. |
| `GET` | `/api/auth/me` | Signed in | Returns the current account profile. |
| `GET` | `/api/state` | Signed in | Gets workspace state and its concurrency version; florist responses are store-scoped. |
| `PUT` | `/api/state` | Signed in | Saves state with required `version`; stale versions return 409. Manager can save the whole workspace; florist saves are permission-checked and merged by store. |
| `POST` | `/api/migrate` | Manager | Imports local browser state into a version-0 empty workspace exactly once. |
| `GET` | `/api/users` | Manager | Lists accounts without password hashes. |
| `POST` | `/api/users` | Manager | Creates a florist account assigned to a supported store. |
| `PATCH` | `/api/users/:id/status` | Manager | Activates/deactivates a florist account. |
| `GET` | `/api/audit?limit=100` | Manager | Reads recent audit events (up to 200). |

The backend binds to `127.0.0.1` by default, has no CORS allowlist because the UI and API are served from the same origin, applies request size limits, security headers, input validation for state records and rate limiting to login. `JWT_SECRET` must be at least 32 characters. For public hosting, review CSP/XSS protection, cookie configuration, CSRF threat model, session invalidation, Atlas access, secrets, backups and operational monitoring before exposing the service.
