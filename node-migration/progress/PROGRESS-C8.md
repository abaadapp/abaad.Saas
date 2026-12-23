# PROGRESS C8 — orders, preparation, customers, coupons, templates, portal

> **C1 update merged (INBOX 19:58): `3c9e3e935`.** `orderDetail.update` and `preparation.invoiceDetails` now receive the shop's own `custom_occasions`; my hand-made rule override is gone. Whole suite rerun after it: 826 scenarios, 1,614 page comparisons, 1,325 access decisions, 31,561 vectors, 0 differences. TypeScript still lists callers in files that are not mine, in the C6 and C14 copies merged here: `invoices/credit_note.ts:122`, `products/catalog.ts:81`, `composition.ts:55`, `products.ts:105` and `:236`; possibly more, the list was cut.
> **The 1 access decision that differed (INBOX 20:10), most likely:** `GET /admin/customers/export/xlsx` for the suspended user. That was the one difference in my own run at the same route count. The matrix sent no `expected_business_id`, so the file guard answered 409 before the suspension check. Fixed in `09a9a22fd`. C13's log was not available to me to confirm it is the same one.
> **Not done from the INBOX:** `my/` on a shop host waits for C9; main v6.747 is not merged here yet, so the Laravel reference is still base-2's.

1. **Updated:** 2026-12-23 20:32 UTC · head: last commit of `migration/c8-orders` · actual work: not metered; the branch's commits run from 2026-12-23 afternoon to this checkpoint, with one container restart in between.

2. **Done (verified)** — every number below is from a real run against live Laravel.

| Unit | How verified | Counts |
|---|---|---|
| Route table `c8/routes.md` | generated from the manifest | 94 rows, **58 registered in Node** |
| Coupons 4, templates 4, customers 19 (list, profile, writes, restore/purge, portal, import 4, Excel export), orders 13, board 13, customer portal `/my` 5 | `c8/writes.mjs`: Laravel then Node from one snapshot; reply (JSON bodies included), session, every table and column, LiveStamp | 825 scenarios on the clean slot, 0 differences (one more added since; see the note at the top). 4 of them assert a named 501 with nothing written, not equality |
| Screens and files | `c8/pages.mjs`: 24 actors × 2 languages × HTML/XHR | 1,614 comparisons, 0 differences |
| Access | `c8/ACCESS-MATRIX.md` | 1,325 decisions, 0 different |
| Pure functions | `c8/services.mjs`, vectors from PHP | 31,561 vectors, 0 differences |
| Seeds | `c8/seed.php`: orders, invoices, payments, points through Laravel's own routes | 116 orders, 218 requests, ledger balanced |

   **Clean slot (INBOX 15:50):** `setup.sh`, then `c8/hooks.py`, then `c8/run.sh` on a new directory and a new database `abaad_c8_fresh`: **exit 0**, 15 minutes. `run.sh` takes its own snapshot (`c8/db.sh`), seeds C2 and C8, and restores the database.

   **Mutants** (three lists):

| Set | Killed | Survived |
|---|---|---|
| Hand-written, `c8/mutate_http.mjs` | 350 of 351, summed over the full run and the targeted reruns that followed it | 1: the `23505` branch of `Portal.grant`. Five simultaneous first logins did not reach the race |
| Automatic, `--auto` | 95 of 104 | 9: 6 in `support/scope.ts` (moved to the read list), 2 in `support/print_jobs.ts`, 1 in `support/portal.ts` (`ribbon_portal_staff` key) |
| Read list, `c8/mutate_pages.mjs`, full rerun | 164 of 198 | 34. Most drop a tenant condition beside ids that already came from this tenant, or a tie-break with no tie in the data; some are real data gaps (`board.ts:136/142/320`, `arrangement.ts:21`, `collect_offer.ts:44`, `scope.ts:23/29/49`). **None is claimed equivalent** |

3. **In progress:** nothing half-written. **Next, by money impact:** order edits (`items.store/update/addons/note/replace`, `payment.update`, `balance.collect`) on `OrderCorrection`; then `collectOnDelivery`; then boutique pieces/returns/checks with `BoutiqueDues` and `BoutiqueReturns` (≈ 1,500 stripped PHP lines), which also closes the 501 in cancel; then `orders.show` (needs C15's sale paper).

4. **Not complete / debt**
   - **The backlog is not finished: 36 of 94 rows are not registered from this branch.** 5 are other workers' (C2 two, C6 one, C9 two). The rest: 7 order edits, `orders.show`, `collectOnDelivery`, 3 boutique actions, `my.index`, and the PDF/paper routes (C15).
   - **Partial routes (a reachable 501, nothing written):**
     - `orders.status`, `orders.destroy`, `preparation.move`, both `cancelQuestion`: an order with a boutique piece. For the first three also: points returned by a credit note; an order named on a credit note; the invoice cases `t3d/billed.ts` excludes; a chosen till cashier.
     - `orders.status`, `preparation.move`: a shop with WhatsApp on and that status notice on (`WhatsAppAutomation::handle`, T11). The check is conservative: it refuses even where Laravel would only record a skipped message.
     - `preparation.invoiceMove`: the same for the shops named in `whatsapp.invoice_task_notices_businesses`.
     - `customers.export.xlsx`: a cell starting with `=` (security finding below).
     - `customers.import.upload`: file kinds C14's reader names as not ported (ODS, HTML, SYLK, Gnumeric, formulas).
   - `admin.orders.destroy` replaces T3C's partial route. T3C's suite run against mine: 1,750 of 1,752. The 2 failures (group N, «cancel with piece answers») expect T3C's old 501; mine performs the cancel as Laravel does (scenario `cancel/حذفٌ بإجاباتٍ لا قطعَ لها`). I did not edit that expectation: **its owner should update it when the hook is wired.**
   - `run-all.sh` has **not** been run in full on this branch.
   - 422 for an invalid period: status compared, body is a generated constant.
   - Shared props in `auto/known-gaps.json` stay excluded.
   - Fixtures: descriptive columns of seeded orders (date, recipient, card) are updated directly, and links, tasks, print jobs and portal links are inserted. No amount, status or point is, except inside single scenarios that change one value to reach a branch.
   - `support/workbook.ts` has its own small zip writer; C2's is not exported.

5. **Measured speed:** not measured reliably; no figure given.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C8)
   - **Security, ج٨-١:** a customer name starting with `=` becomes a live formula in the exported Excel file. Not reproduced; Node answers 501 until it is decided.
   - ج٨-٢ an international number in a CSV loses its `+` and is refused; ج٨-٣ zero points are exported as an empty cell; ج٨-٤ `2026-02-31` is read as 3 March in the customer portal.

7. **Needs from others / questions**
   - **All workers using `auto/lib.mjs`: JSON replies are not compared for Inertia requests.** `fetchPage(xhr: true)` puts any JSON in `page`, and `compareResponses` then compares only `props`, so a JSON body with no `props` always passes. Mutants exposed it here; `c8/world.mjs` wraps `fetchPage` to fix it for C8. The shared file needs the same line.
   - **Files sent to an Inertia request:** Laravel's Inertia middleware sees a streamed file as an empty reply and redirects back. C8 matches this (`Raw.stream` in `orders/gate.ts`). C2's exports answer 200 there; not checked further.
   - C2: export `staleExport` (`reports/http.ts`) and `zip` (`reports/xlsx.ts`) so C8 can drop its two small copies.
   - Decision needed: how to treat ج٨-١ (write the cell as text?).

8. **Hooks needed in shared files** (`c8/hooks.py` applies them to a test copy)
   - `server/start/routes.ts`: add `import './routes_c8.js'`; remove `router.delete('/admin/orders/:number', [T3cController, 'destroyOrder'])`.
   - `server/vite.config.ts`: `server: { allowedHosts: ['ribbon.abaadapp.om'] }`. Development only: Vite's dev server answers 403 to the portal host before the routes.
   - `run-all.sh`: step `c8` → `bash c8/run.sh`.

9. **Ported services** (`server/app/orders/support/` unless noted)

| PHP | TypeScript |
|---|---|
| `OrderCorrection::cancel` and its stock, coupon, points and ledger parts | `cancel.ts`, `line_stock.ts` (reverse from C6, billed invoices from T3D) |
| `OrderTransition::apply`, `OrderStatus::canMove`, `WebsiteConfirmPrint` | `../transition.ts` |
| `CustomerImportExportController`, `CustomerFlags::parseBirthday/formatBirthday`, `FILTER_VALIDATE_EMAIL` | `../customer_import.ts`, `import_plan.ts`, `filter_email.ts` (reader from C14) |
| PhpSpreadsheet writer, one sheet | `workbook.ts`, generated `workbook_parts.ts` |
| `RibbonPortal\Portal/Access/Account` | `portal.ts`, `portal_account.ts` |
| `CustomerPhone`, `CustomerPurchases`, `CustomerCollections`, `SalesRegister` (customer part) | `customer_phone.ts`, `purchases.ts`, `collections.ts`, `register.ts` |
| `OrderPaymentState`, `PaymentLinks::panel/row`, `OrdersList`, `PaidLinksList`, `AllSalesList`, `SaleCells` | `payment_state.ts`, `payment_links.ts`, `orders_list.ts`, `sale_cells.ts` |
| `OrderNotice`, `ReviewInvite`, `BranchGoogle::reviewUrl`, `FlowerOrder` (parts) | `order.ts`, `../order_detail.ts` |
| `PreparationScope`, `PrepChecklist`, `PrintJobs` (board side), `CustomerInvoicePreparations` (board, next, move, save) | `scope.ts`, `board.ts`, `print_jobs.ts`, `../preparation.ts`, `../task_details.ts` |
| `CollectOnDelivery::offer/options`, `CustomArrangement::view`, `CardIdentity::reveals`, `NameTransliterator::toArabic`, throttle middleware | `collect_offer.ts`, `arrangement.ts`, `card_identity.ts`, `../names.ts`, `throttle.ts` |
