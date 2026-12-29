---
paths:
  - "app/Support/{Boutique,Loyalty,TillRedemption,InvoiceLoyalty,EarnedPoints}*.php"
  - "app/Http/Controllers/Admin/Boutique*.php"
  - "app/Models/Boutique*.php"
  - "resources/js/Pages/Admin/Boutiques/**"
  - "config/boutiques.php"
  - "node-migration/server/app/products/{boutiques.ts,support/boutique_*.ts}"
  - "node-migration/server/app/pos/support/{boutique_item,dues,loyalty}.ts"
  - "node-migration/server/app/t3/loyalty.ts"
  - "node-migration/server/app/invoices/boutique.ts"
---
# Boutiques (consignment) and loyalty: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domain `boutiques-loyalty`, also with `--pg`.

- The commission rate is frozen on the sold line. Consigned goods cost the shop nothing: `T:ConsignedGoodsCostTheShopNothing`.
- `S/BoutiqueMoney.php` is the only rule that splits money; the shop's discounts are the shop's.
- By default the boutique's share is recognised on the settlement sheet; a line is settled once. A return after the sheet is a note, never an edit: `S/BoutiqueReturns.php`.
- A boutique with money records is stopped, not deleted.
- Off unless opted in: per-line rounding, boutique pieces inside bouquets.
- `S/Loyalty.php::quote` is the one rule of redemption for till and invoice. Every door that touches points locks the shop, then the customer. A partial return gives points back in proportion to the original sale (owner's decision).

## Not approved

- Loyalty accounting is today's behaviour, not a decision: earning posts nothing, redemption is a discount. The choice is open in `docs/LOYALTY_POINTS_ACCOUNTING_REVIEW.md`.
- Sale-day accrual, invoice dues, agreed price, commission before VAT, partial returns, netting: switches with `available => false` (PRs #368, #369, #397 and #425 are drafts waiting for the accountant).

## On Node

The money split is `N/products/support/boutique_money.ts` and four generated copies of `BoutiqueMoney`: all five must agree. Sheets: `N/products/support/boutique_sheets.ts`, `N/purchases/expenses/sheets.ts`. Redemption: `N/t3/loyalty.ts::quote`, `N/pos/support/loyalty.ts`.
