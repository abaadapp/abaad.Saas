---
paths:
  - "app/Support/{Order,Sale,Pos,Till,Print,Receipt,Document,Paper,Pdf}*.php"
  - "app/Support/{Pos,Document}/**"
  - "app/Http/Controllers/Pos/**"
  - "app/Http/Controllers/Admin/Order*.php"
  - "resources/js/Pages/Pos/**"
  - "resources/js/Pages/Admin/Orders/**"
  - "resources/views/**"
  - "mobile/**"
  - "node-migration/server/app/{pos,orders,pdf,t3,t3c}/**"
---
# Till, orders, printing: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domains `sales-pos printing`, the first also with `--pg`.

- One idempotency key gives one sale, held by the database: `T:SaleHappensOnce`.
- Till and website share one number sequence per shop: `S/OrderNumbers.php`. An invoice draft takes no number; a cancelled number is never used again.
- Lines are corrected on the same day only (Asia/Muscat); later it is a cancellation. A correction keeps the tax the sale was sold with, and is refused if the tax settings changed: `S/OrderCorrection.php`.
- A cancelled sale returns only what left the shelf. Delivery fee is rounded to 3 decimals before anything is computed.
- Only a closed-books refusal lets a sale through without its entry; any other posting failure fails the sale: `T:OnlyABooksRefusalLetsASaleThroughWithoutItsEntry`.
- A credit sale needs a customer allowed to owe, within the limit. Cash on delivery is collected once and is not new income.
- Shifts are not a feature: `T:PosWithoutShifts`.
- A print job is unique, claimed by one till, never reprinted silently: `S/PrintJobs.php`. An opened print dialog is not a printed paper.
- Papers are drawn by mpdf on the server: a good preview in a browser proves nothing about the PDF. Figures on paper are Western digits. A paper prints in its customer's language.
- What the till shows is what the server writes; both compute, and tests compare them (`T:PosTaxParity`).
- Native printing contract: `mobile/PROTOCOL.md`. A real printer can only be checked by the owner; say so.

## On Node

A sale is `N/t3/sale.ts`; the till's screens and corrections `N/pos/`; orders, customers, preparation `N/orders/`. Print jobs: `N/pos/support/print_jobs.ts` and `N/orders/support/print_jobs.ts`.
Papers are drawn by Chromium, not mpdf: HTML generated from the same templates (`N/pdf/generated`), engine in `N/pdf/engine/`. HTML is equal byte for byte; page breaks may differ from mpdf (accepted by the owner). It is the heaviest use of memory on the server. **Printing on a real printer was not tried on Node before the switch.**
