# BrightDay Florals MongoDB data model

Database: `brightday_florals` (change with `MONGODB_DB` if required). Business records are partitioned by `workspaceId: "default"` and retain the app's current string `id` as `recordId`. Each business document contains a `data` object that mirrors the v41 browser-state record plus `ordinal` and `updatedAt` fields for compatibility ordering.

| Collection | App state field | Purpose |
|---|---|---|
| `users` | Authentication table, separate from app state | Email, display name, bcrypt password hash, active flag, role, assigned store and login timestamps. Passwords are never returned by API responses. |
| `suppliers` | `suppliers` | Supplier directory. |
| `items` | `flowers` | Flower/non-flower catalogue and stock units. |
| `stockReceipts` | `receipts` | Invoice header, manually entered item-line count, freight, unloading and attachment filename reference. |
| `stockEntries` | `stock` | Store/item stock balances and item cost values. |
| `flowerRequests` | `requests` | Florist requests and manager decisions. |
| `stockMovements` | `movements` | Sold/used, waste and transfer events. |
| `pricingHistory` | `prices` | Saved supplier cost and margin prices. |
| `paymentRecords` | `payments` | Store/day totals split by cash, UPI, card and other. |
| `dailySales` | `dailySales` | Store/day revenue record used in reporting. |
| `stockAllocations` | `allotments` | Manager's dated allocation plan and applied quantities. |
| `appSettings` | `date`, `bunchSizes`, workspace version | A single `_id: "workspace"` settings record with optimistic-concurrency version. |
| `auditLogs` | No direct v41 array | Sign-in, workspace save/migration and account management events. |

## Atomic save strategy

The compatibility adapter saves the v41 state snapshot across the mapped collections within a MongoDB transaction. `appSettings.version` is compared before every save. A stale client receives HTTP 409 instead of overwriting newer shared data. This snapshot approach makes early migration straightforward but rewrites the workspace collections on every save; it is appropriate for a low-volume local pilot, not an unlimited scale target. Move to fine-grained CRUD APIs and transactional stock commands before high-volume production.

## Role boundaries enforced by the server

- **Manager:** may read/write the full workspace and manage florist accounts.
- **Florist:** receives the assigned store's stock, requests, movements, payment closes and daily sales, plus active catalogue/supplier display data and prices marked `All stores` or for the assigned store. The current API hides supplier invoice headers and other stores' stock balances from florist responses.
- Florist writes are merged into the full snapshot only for the assigned store. Server validation prevents changing invoice/catalogue/pricing data, editing manager request decisions, directly changing received quantities/costs, and changing stock movement balances without a matching movement record.
- Manager/Florist UI switching is disabled in MongoDB mode. The backend, not the UI, is the authority.

## Known domain limitations

The current state model is carried forward from v41. It stores an invoice attachment filename only (not binary file content), and the entered invoice total is not reconciled automatically against item-line costs. Dashboard profit calculations remain indicative estimates rather than accounting-grade COGS. These domain rules should be designed and tested before live financial reliance.
