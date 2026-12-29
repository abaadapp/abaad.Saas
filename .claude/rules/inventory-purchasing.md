---
paths:
  - "app/Support/{Stock,GoodsReceipts,Purchase,Supplier,Branch,Waste}*.php"
  - "app/Http/Controllers/Admin/{Inventory,Purchasing}/**"
  - "app/Http/Controllers/Admin/{Inventory,Purchase,Supplier}*.php"
  - "resources/js/Pages/Admin/{Inventory,Purchases,Suppliers,Products}/**"
  - "node-migration/server/app/{products,purchases,t5,t5a,t5b,t5f}/**"
---
# Stock, purchases, suppliers: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domains `inventory purchasing`, also with `--pg`.

- Every movement goes through `S/StockLedger.php::move`: total, branch and movement together. Branch stock always sums to the product: `T:StockStaysBalanced`.
- Whole units only; fractions are refused. No branch goes below zero by hand, nor by a sale unless the shop set `allow_negative_stock`.
- Cost is a moving weighted average, updated at receipt. A past sale keeps its cost. Cost is read **after** the shelf lock: `T:ASaleReadsItsCostUnderTheShelfLock`.
- A receipt debits inventory and credits 2150; the bill clears 2150; nothing is booked twice: `T:AReceiptReachesTheBooksOnceAndAtItsRealCost`.
- Purchase tax joins the cost only if the shop is not VAT-registered at approval: `S/GoodsReceipts.php`.
- Supplier debt starts at the bill's approval, asked again under the lock before payment. A mismatch needs its own permission and a reason; an approved unpaid bill is cancelled by reversal: `S/SupplierInvoices.php`.
- Settlement modes `direct` and `monthly` are opt-in and frozen on the bill at approval; a shop that did not choose keeps the old behaviour: `S/SupplierBillMode.php`.
- A stocktake shortage is an expense, a surplus is not income. A transfer moves stock only when it leaves and when it arrives.

## Open, waiting for the owner or accountant

`AI_COMMAND_CENTER/specs/receipt-cost-open-cases.md` (tax seen only on the bill, supplier discount and freight, price variance, returns to a supplier): the test `T:ReceiptCostOpenCasesAreMeasuredNotJudged` records today's behaviour, it does not approve it. Also `invoice_stock`, and selling by weight.

## On Node

Shelves, movements and stock: `N/t5/stock.ts` (`lockShelves`, `move`, `draw`, `attempt` for a unique collision), with `N/products/support/stock.ts` for a saved product. Transfers and supply: `N/t5f/transfers.ts`, `N/products/supply.ts`. Stocktake: `N/t5b/stockcount.ts`. Receipts and cost: `N/purchases/support/goods_receipts.ts`; bills, modes, payments: `N/purchases/support/`. The till draws stock in `N/t3/sale.ts`.
