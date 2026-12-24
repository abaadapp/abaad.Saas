# PROGRESS C8 — orders, preparation, customers, coupons, templates, portal

> **INBOX, newest first — all lines handled:**
> - **24 Dec, round 4 (payment links):** agreed split, written so C2 need change nothing: **C2 owns the links of its own payments** (it collects them through a signed notice, truer than my rows). C8 now links only payments that have no link (`c8/world.mjs`, `links()`) and stops with an error if shop 1 has fewer than 6 of them. No existing row is touched, reused or skipped over. C2's new seed is merged here and the suite passes on it: `setup.sh`, `c8/hooks.py`, `c8/run.sh` on the new database `abaad_c8_fresh`: 919 scenarios, 1,634 pages, 1,500 decisions and 31,561 vectors, 0 differences. That run exited 1 for one reason: the committed `c8/routes.md` was out of date. It is regenerated and committed since; the whole `run.sh` was not repeated for it.
> - **The two C1 callers:** done in `3c9e3e935` (`order_detail.ts`, `task_details.ts` pass the shop's own occasions). TypeScript over the whole tree now lists none of mine; it lists `invoices/credit_note.ts:122` (C6), and `sharp` missing from `server/package.json` (C14).
> - **`my/` on a shop host after C9's fix:** C9 merged, `routes_c9.js` wired beside mine: 74 of 74 equal. C9's note about missing headers is fixed too: the portal now runs on C9's visitor session and throttle, and `nosniff`, `referrer-policy`, `x-frame-options`, `vary`, `x-ratelimit-*`, and the session and XSRF cookies are compared in every `my/` scenario.
> - **One reverse:** cancel uses C7's `Ledger::reverse`. `CustomerPayments::record` is not called by cancel.
> - **main v6.747:** merged (through C5), `laravel-ref` rebuilt before comparing. It changed the customer purge: a customer with invoices, receipts or links is now refused with a message. Ported.
> - **The 1 access decision (round 3):** most likely the Excel export for the suspended user, fixed in `09a9a22fd`; not confirmed against C13's log.

1. **Updated:** 2026-12-24 07:27 UTC · head: last commit of `migration/c8-orders` · actual work: not metered; the branch's commits run from 2026-12-23 afternoon to this checkpoint, with one container restart in between.

2. **Done (verified)** — every number below is from a real run against live Laravel.

| Unit | How verified | Counts |
|---|---|---|
| Route table `c8/routes.md` | generated from the manifest | 94 rows, **65 registered in Node** |
| Coupons 4, templates 4, customers 19, orders 20, board 13, customer portal `/my` 5 | `c8/writes.mjs`: Laravel then Node from one snapshot; reply (JSON bodies included), session, every table and column, LiveStamp | 919 scenarios, 0 differences. 4 of them assert a named 501 with nothing written, not equality |
| **Order edits from the admin page, 7 routes** (line quantity, add-on quantity, add, replace, note, payment method, collect balance) | `order_edit.ts` is only the panel's door; the service is C5's `pos/order_edit.ts` and `pos/support/correction.ts`, not a second port | 94 `edit/` scenarios through my door, 0 differences. Boutique lines and most mutants of the service are proven in C5's suite, not here |
| Screens and files | `c8/pages.mjs`: 24 actors × 2 languages × HTML/XHR | 1,634 comparisons, 0 differences |
| Access | `c8/ACCESS-MATRIX.md` | 1,500 decisions, 0 different |
| Pure functions | `c8/services.mjs`, vectors from PHP | 31,561 vectors, 0 differences |
| Seeds | `c8/seed.php`: orders, invoices, payments, points through Laravel's own routes | 116 orders, 218 requests, ledger balanced |

   **Clean slot (INBOX 15:50):** `setup.sh`, then `c8/hooks.py`, then `c8/run.sh` on a new directory and a new database `abaad_c8_fresh`: **exit 0**, 15 minutes. `run.sh` takes its own snapshot (`c8/db.sh`), seeds C2 and C8, and restores the database.

   **Mutants** (three lists):

| Set | Killed | Survived |
|---|---|---|
| Hand-written, `c8/mutate_http.mjs` (359) | last full run was on the list as it stood before this checkpoint. Since then the files that changed were rerun: 66 of 66 killed (`order_edit`, `customers`, `customer_portal`). `support/cancel.ts` after its reverse changed: 15 of 15 | 1 known: the `23505` branch of `Portal.grant`, a race not reached |
| Automatic, `--auto` | 95 of 104 | 9: 6 in `support/scope.ts` (moved to the read list), 2 in `support/print_jobs.ts`, 1 in `support/portal.ts` (`ribbon_portal_staff` key) |
| Read list, `c8/mutate_pages.mjs`, full rerun | 164 of 198 | 34. Most drop a tenant condition beside ids that already came from this tenant, or a tie-break with no tie in the data; some are real data gaps (`board.ts:136/142/320`, `arrangement.ts:21`, `collect_offer.ts:44`, `scope.ts:23/29/49`). **None is claimed equivalent** |

3. **In progress:** nothing half-written. **Next, by money impact:** `collectOnDelivery`; then boutique pieces, returns and checks, which also closes the 501 in cancel (C5 and C6 now hold most of `BoutiqueDues`/`BoutiqueReturns`; check there first); then `orders.show` on C15's sale paper.

4. **Not complete / debt**
   - **The backlog is not finished: 29 of 94 rows are not registered from this branch.** 5 are other workers' (C2 two, C6 one, C9 two); 24 are left: `orders.show`, `collectOnDelivery`, 3 boutique actions, `my.index`, and the PDF/paper routes (C15).
   - **Partial routes (a reachable 501, nothing written):**
     - `orders.status`, `orders.destroy`, `preparation.move`, both `cancelQuestion`: an order with a boutique piece. For the first three also: points returned by a credit note; an order named on a credit note; the invoice cases `t3d/billed.ts` excludes; a chosen till cashier.
     - `orders.status`, `preparation.move`: a shop with WhatsApp on and that status notice on (`WhatsAppAutomation::handle`, T11). The check is conservative: it refuses even where Laravel would only record a skipped message.
     - `preparation.invoiceMove`: the same for the shops named in `whatsapp.invoice_task_notices_businesses`.
     - `customers.export.xlsx`: a cell starting with `=` (security finding below).
     - `customers.import.upload`: file kinds C14's reader names as not ported (ODS, HTML, SYLK, Gnumeric, formulas).
   - `admin.orders.destroy` replaces T3C's partial route and `admin.orders.items.update` replaces T3D's. Their suites against mine: **T3C 1,762 of 1,762.** **T3D 2,546 of 2,550**; the 4 I did not touch: (a) 2 in group N, «invoice-edits feature is on (not ported)»: only the id of a new `transactions` row differs, 311 and 312; that suite runs Laravel then Node without giving the sequence back, which explains it, but I did not prove it; (b) 2 in group X, «two lines of one order together, shop 2»: a real, rare race, see §6.
   - `run-all.sh` has **not** been run in full on this branch.
   - 422 for an invalid period: status compared, body is a generated constant.
   - Shared props in `auto/known-gaps.json` stay excluded.
   - Fixtures: descriptive columns of seeded orders (date, recipient, card) are updated directly, and links, tasks, print jobs and portal links are inserted. No amount, status or point is, except inside single scenarios that change one value to reach a branch.
   - `support/workbook.ts` has its own small zip writer; C2's is not exported.

5. **Measured speed:** not measured reliably; no figure given.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C8)
   - **Security, ج٨-١:** a customer name starting with `=` becomes a live formula in the exported Excel file. Not reproduced; Node answers 501 until it is decided.
   - ج٨-٢ an international number in a CSV loses its `+` and is refused; ج٨-٣ zero points are exported as an empty cell; ج٨-٤ `2026-02-31` is read as 3 March in the customer portal.

   - **Two people correcting two lines of one order within a few milliseconds:** the second can be refused with «the tax setting changed since this sale», which is untrue. The tax is compared before the order is locked, against an order read earlier. Seen on Node in 2 of 60 staggered pairs, never on Laravel in 60; but Laravel's own service refuses with the same message when called with an order read before the other correction, so the window is Laravel's. Nothing wrong is written: the ledger balances and the total equals the lines. Not changed.

7. **Needs from others / questions**
   - **All workers using `auto/lib.mjs`: JSON replies are not compared for Inertia requests.** `fetchPage(xhr: true)` puts any JSON in `page`, and `compareResponses` then compares only `props`, so a JSON body with no `props` always passes. Mutants exposed it here; `c8/world.mjs` wraps `fetchPage` to fix it for C8. The shared file needs the same line.
   - **Files sent to an Inertia request:** Laravel's Inertia middleware sees a streamed file as an empty reply and redirects back. C8 matches this (`Raw.stream` in `orders/gate.ts`). C2's exports answer 200 there; not checked further.
   - C2: export `staleExport` (`reports/http.ts`) and `zip` (`reports/xlsx.ts`) so C8 can drop its two small copies.
   - Decision needed: how to treat ج٨-١ (write the cell as text?).

8. **Hooks needed in shared files** (`c8/hooks.py` applies them to a test copy)
   - `server/start/routes.ts`: add `import './routes_c8.js'`; remove `router.delete('/admin/orders/:number', [T3cController, 'destroyOrder'])` and `router.put('/admin/orders/:number/items/:item', [T3dController, 'returnLine'])`.
   - `server/vite.config.ts`: `server: { allowedHosts: ['ribbon.abaadapp.om'] }`. Development only: Vite's dev server answers 403 to the portal host before the routes.
   - `run-all.sh`: step `c8` → `bash c8/run.sh`.

9. **Ported services** (`server/app/orders/support/` unless noted)

| PHP | TypeScript |
|---|---|
| `OrderCorrection::cancel` and its stock, coupon, points and ledger parts | `cancel.ts`, `line_stock.ts` (reverse from C7, billed invoices from T3D) |
| `OrderTransition::apply`, `OrderStatus::canMove`, `WebsiteConfirmPrint` | `../transition.ts` |
| `CustomerImportExportController`, `CustomerFlags::parseBirthday/formatBirthday`, `FILTER_VALIDATE_EMAIL` | `../customer_import.ts`, `import_plan.ts`, `filter_email.ts` (reader from C14) |
| PhpSpreadsheet writer, one sheet | `workbook.ts`, generated `workbook_parts.ts` |
| `RibbonPortal\Portal/Access/Account` | `portal.ts`, `portal_account.ts` |
| `CustomerPhone`, `CustomerPurchases`, `CustomerCollections`, `SalesRegister` (customer part) | `customer_phone.ts`, `purchases.ts`, `collections.ts`, `register.ts` |
| `OrderPaymentState`, `PaymentLinks::panel/row`, `OrdersList`, `PaidLinksList`, `AllSalesList`, `SaleCells` | `payment_state.ts`, `payment_links.ts`, `orders_list.ts`, `sale_cells.ts` |
| `OrderNotice`, `ReviewInvite`, `BranchGoogle::reviewUrl`, `FlowerOrder` (parts) | `order.ts`, `../order_detail.ts` |
| `PreparationScope`, `PrepChecklist`, `PrintJobs` (board side), `CustomerInvoicePreparations` (board, next, move, save) | `scope.ts`, `board.ts`, `print_jobs.ts`, `../preparation.ts`, `../task_details.ts` |
| `CollectOnDelivery::offer/options`, `CustomArrangement::view`, `CardIdentity::reveals`, `NameTransliterator::toArabic`, throttle middleware | `collect_offer.ts`, `arrangement.ts`, `card_identity.ts`, `../names.ts`, `throttle.ts` |
