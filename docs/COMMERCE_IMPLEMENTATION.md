# BrightDay Unified Commerce — Implementation Notes

## Business rules captured
- Multiple flower vendors send invoices in different formats.
- Purchases are consolidated for BrightDay; first receiving/consolidation point is Narasingi.
- Inbound transport may be by bike, auto, bus or other local transport.
- Allocate inbound transport equally across invoice line items. Add each allocation to that line's purchase cost.
- Divide landed line cost by usable quantity/stems; retain purchased, usable and discarded quantities separately.
- Stock is subsequently distributed from Narasingi to other stores.
- Track discards both on arrival and later at individual stores.
- CPQ dynamically calculates bouquet/product cost for fast customer quotations.
- Customer lifecycle includes enquiry, quotation, payment, preparation, dispatch and delivery communication.

## Backend increment
- `lib/commerce-domain.js`: pure landed-cost and CPQ calculations plus authenticated APIs.
- Collections: `supplierPurchases`, `stockWasteEvents`, `cpqRecipes`, `cpqQuotes`.
- API prefix: `/api/commerce`.
- Purchase receipts begin pending verification. Verification records central receipt only; it does not modify the legacy stock ledger.
- Recipe component costs are currently explicit snapshots; live inventory and stock binding is a next phase.
- WhatsApp OCR, payment links, delivery-partner booking and outbound messaging are not connected.

## Cost policy
- Equal transport allocation by invoice line; final line absorbs cent rounding to reconcile.
- Landed cost per usable unit = (line purchase cost + allocated inbound transport) / usable quantity.
- CPQ product price = product cost / (1 - target gross margin); delivery and discount remain separate.
- Preview is labelled indicative until live stock, recipe and approved price rules are connected.
