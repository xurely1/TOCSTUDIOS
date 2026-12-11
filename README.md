# BrightDay Florals v42 — Local app + MongoDB Atlas connector

**Connection status: prepared, not connected.** This package contains the current v41 UI, a local Node.js API, MongoDB Atlas collection/index setup, authentication, role/store checks, optimistic-concurrency saves, a browser-data migration flow, and test scripts. No database URI, password or secret is included. The app does **not** claim live sync until you configure `.env`, pass a database ping, sign in and verify saved data.

This requested setup is **local hosting for now**. The app runs at `http://127.0.0.1:4173`; MongoDB Atlas is the remote database. Vercel deployment is not included in this package.

## 1. Prerequisites

- Node.js 20 or later and npm.
- A MongoDB Atlas cluster.
- An Atlas database user with least-privilege read/write access to `brightday_florals`.
- Atlas Network Access must allow the public IP address of the computer running Node.js. Prefer allowing your current IP, not `0.0.0.0/0`.

## 2. Prepare MongoDB Atlas

1. In Atlas, create/select the cluster and open **Database Access**.
2. Create a dedicated database user. This is different from your Atlas website login. Use a unique strong password.
3. In **Network Access**, add your current public IP address.
4. Choose **Connect → Drivers → Node.js** and copy the connection URI. Replace the username/password placeholders. URL-encode special characters in the credentials if required.
5. Keep the connection string secret. Do not paste it into the HTML, commit it, or send it through chat.

The code will create the collections and indexes on first successful connection. You do not have to create collections manually.

## 3. Configure the local app

Open Terminal and change to this extracted project folder:

```bash
cp .env.example .env
```

On Windows Command Prompt:

```bat
copy .env.example .env
```

Edit `.env` and set:

- `MONGODB_URI`: the Atlas driver URI.
- `MONGODB_DB=brightday_florals`: the database name.
- `JWT_SECRET`: a random secret, not your database password.
- `INITIAL_MANAGER_EMAIL`: the first BrightDay manager email.
- `INITIAL_MANAGER_PASSWORD`: a unique password of at least 14 characters.
- `INITIAL_MANAGER_NAME`: optional display name.

Generate a JWT secret locally:

```bash
npm run secret
```

Copy the generated value into `JWT_SECRET`. Do not put credentials in source files. The `.env` file is ignored by Git.

## 4. Install and start

Run these commands from the project folder:

```bash
npm install
npm run check:syntax
npm run test:rules
npm run check:db
npm start
```

Then open **http://127.0.0.1:4173** in Chrome or Edge. Do not double-click `public/index.html` to use the connector. The local Node server serves the app and API from the same origin.

- With an empty `MONGODB_URI`, the app operates in **local demo mode**, with browser-local storage only.
- With a valid URI and `JWT_SECRET`, the server attempts a real Atlas ping. Sign-in becomes available only when the database ping and authentication configuration are ready.
- If Atlas is unreachable, the UI says it is unavailable; it does not represent a failed save as cloud-synced.
- On the first connection, a manager account is created only if the `users` collection is empty and valid `INITIAL_MANAGER_*` values are present. Existing users are never overwritten by those values.

To verify the database independently, `npm run check:db` must report a successful ping. This check has **not** been run with your Atlas credentials in this prepared package.

## 5. Sign in and create florist accounts

1. Sign in using the manager email and password set in `.env`.
2. If the workspace is empty, choose **Migrate this browser's data** or **Start with clean catalogue**.
3. If your old demo was opened as `file://` or from a different site/origin, browser local storage will not be accessible from `http://127.0.0.1:4173`. Export JSON from the old demo and choose it under **Migrate an exported demo backup** on the initialization screen.
4. After initialization, use **Manage accounts** to create a florist account for Narsingi, Gachibowli or Kokapet. Use a unique 14+ character password and deliver it securely.
5. Open a separate browser or private window and sign in as the florist. Confirm that the account sees only its assigned store's writable stock, movements, payment records and requests.

Migration is permitted only into an empty workspace at version 0. It runs as a transaction and will be refused if another session has already initialized the workspace. The browser state is copied to local backup storage before migration; also keep the original exported JSON file until you have verified the migrated records.

## 6. Collections

The compatibility adapter maps v41 state into these MongoDB collections:

- `users`: hashed credentials and role/store assignments.
- `suppliers`: supplier directory.
- `items`: flower/non-flower catalogue.
- `stockReceipts`: supplier invoice headers.
- `stockEntries`: store/item stock balances.
- `flowerRequests`: requests and manager decisions.
- `stockMovements`: sold/used, waste and transfer entries.
- `pricingHistory`: costs and margin-based prices.
- `paymentRecords`: daily payment breakdown.
- `dailySales`: store/day revenue records.
- `stockAllocations`: manager allotment plans and applied quantities.
- `appSettings`: workspace date, bunch sizes and optimistic-concurrency version.
- `auditLogs`: sign-in, save, migration and account-management events.

See [`docs/MONGODB_DATA_MODEL.md`](docs/MONGODB_DATA_MODEL.md) and [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md).

## 7. Authentication and data safety

- Passwords use bcrypt hashes; public sign-up is disabled.
- Sessions use an 8-hour `HttpOnly`, `SameSite=Strict` cookie.
- Manager accounts can create/deactivate florist accounts. Florist writes are restricted server-side to the assigned store's daily operational records; catalogue, receipts, pricing and manager decisions are read-only to florists.
- Every workspace save carries a version. If another session changed the database, the API returns a conflict (409) rather than silently replacing the newer workspace.
- App changes are still kept in `localStorage` as a recovery cache. The UI shows whether a database save has been confirmed. A local backup is not proof of cloud persistence.
- Before moving from local demo to real operation, verify that invoice details, pricing history, allocations, daily movements and payment totals are present in MongoDB after reload and on a second browser.

## 8. What is not production-ready yet

1. The UI is a compatibility adapter that writes the full state snapshot to mapped collections on each successful save. This is acceptable for a low-volume local pilot; before scaling, replace it with fine-grained CRUD routes and transactional stock commands.
2. Invoice file content is not uploaded or parsed. Only the chosen filename is stored. Add protected object storage before using real invoice attachments.
3. The manually entered invoice total is not automatically reconciled against item-line costs.
4. Dashboard profit figures remain indicative estimates, not accounting-grade statements. Formalize inventory valuation, wastage/COGS and closing-stock rules before relying on live profit reports.
5. There is no formal security audit, password-reset flow or production backup/restore drill. Do not expose this local server directly to the public internet.
6. This package is local-hosted + Atlas. It is not a Vercel deployment. Vercel should be a separate deployment task after this local integration is verified.

## 9. Troubleshooting

- **Local demo mode:** `MONGODB_URI` is empty. Edit `.env`, restart the server and refresh.
- **Atlas unavailable:** check URI, URL-encoded password, database user permissions, cluster status and Atlas Network Access.
- **JWT configuration error:** generate a random secret and set `JWT_SECRET` to at least 32 characters.
- **No manager can sign in:** set the initial manager email/password in `.env` and restart. Bootstrap only runs when no users already exist.
- **Sync conflict:** click **Reload latest database data**. The browser cache is backed up before replacing it; re-enter any change that was not saved.
- **No old browser data appears:** export a JSON file from the old demo and use the file migration control. Browser storage is isolated by origin; file URLs and hosted sandboxes do not share local storage with localhost.


## Vercel deployment adapter (v43)

This recovered v42 source has been adapted to run as a Vercel Express Function. `index.js` exports the Express app for Vercel, `server.js` only starts a local listener when run directly, and `vercel.json` includes the static `public/` assets in the Express function.

Configure these Vercel Production and Preview environment variables before enabling real authentication: `MONGODB_URI`, `MONGODB_DB` (normally `brightday_florals`), `JWT_SECRET` (32+ random characters), `INITIAL_MANAGER_EMAIL`, `INITIAL_MANAGER_PASSWORD` (14+ characters), and optionally `INITIAL_MANAGER_NAME`. Never commit `.env` or database credentials.

The original v42 validation caveats still apply: Atlas connectivity, manager login, migration, and remote persistence must be verified in the deployed environment before the application is treated as production-ready.
