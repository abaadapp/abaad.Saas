# PROGRESS C8 — orders, preparation, customers, coupons, templates, portal

> **INBOX, newest first:**
> - **24 Dec, again (C2's new seed on shop 5):** C2 now turns tax, points and the rounding policy on for shop 5, which stopped C8's seed on the merged tree. C8's seed now sets those settings itself, inside its own snapshot; C2's data is untouched after `db.sh restore`.
> - **24 Dec 09:51 (test data collides with C2's seed):** two parts. (1) Round 5 measured C8 at `dd4984f7a`; the payment-link collision was fixed after it, in `c0356cc3c`. (2) The seed was still tied to others, and no longer is, since `b9711c172`: C8 makes its own 12 receipts and links only those, its own taxed boutique sales, its own WhatsApp numbers (they were the same strings as C16's), and rows keyed by shop and name are taken over inside C8's snapshot instead of inserted twice. Nothing belonging to others is deleted. Proof: `c8/foreign.sql` writes rows as other seeds would, with the same keys and with ids moved forward, before C8's seed (`C8_FOREIGN=1`). Result: the whole suite on that database, twice: three slots, then a clean slot. Writes, pages, races and access: no difference that comes from data
>   Still a dependency, on purpose: C8 runs on the base shops 1, 2, 3, 5 and on C2's large shop 7. `c8/db.sh` seeds C2 itself when shop 7 is missing.
> - **24 Dec, round 4 (payment links), the two C1 callers, `my/` on a shop host, one reverse, main v6.747:** done; details in this file's history (`4a8287204`).

1. **Updated:** 2026-12-24 19:05 UTC · head: last commit of `migration/c8-orders`.

2. **Done (verified)** — each number is from a real run against live Laravel.

| Unit | How verified | Counts |
|---|---|---|
| Route table `c8/routes.md` | generated from the manifest | 94 rows: **70 registered by C8**, 24 by their owners (C15 papers 17, C9 four, C2 two, C6 one). None left without an owner's code |
| Writes | `c8/writes.mjs`: Laravel then Node from one snapshot; reply, session, every table and column, LiveStamp | 1,306 scenarios on a clean slot: 33 differed, all one header (`nosniff`) that this run began to measure on downloads. Fixed at my door (`support/secure.ts`); the 49 file and export scenarios then passed. The run before it, same code without that check: 1,297, 0 differences |
| Screens and files | `c8/pages.mjs` | 2,962 comparisons, 0 differences, clean slot |
| Concurrency on money | `c8/races.mjs`: each pair sent together; the whole database and the statuses must equal one of the two sequential orders **on the same system** | 160 parallel rounds, 0 outside the two sequential results, clean slot |
| Access | `c8/ACCESS-MATRIX.md` | 1,625 decisions, 0 different, clean slot |

   **New in this batch**
   - **Collect on delivery** (`collectOnDelivery`): one collection per attempt key; a matching one within ten minutes is asked about; an order without an invoice gets one, once; no second income row. Checked after every race: no receipt above the invoice, no key with two receipts, no two live entries for one source, no two income rows for one order, no two live invoices for one order, every entry balanced.
   - **Boutique pieces** in cancel, delete and board move, before the sheet, after it and after it is paid; and `boutique-pieces`, `boutique-returns`, `boutique-checks`, both `cancelQuestion`.
   - **Cancel after a named discount**: the sale entry is reversed except for what was already credited (`Ledger::reversePartly`). The link row is inserted by the seed because the policy that writes it is not available yet; the note and its entry come from their route.
   - **Order page** `orders.show`: 844 comparisons over 24 actors, two languages.
   - **WhatsApp notices** for orders and for invoice tasks: the message row and its job in `jobs`, equal to Laravel's. Nothing is sent from here.
   - **Excel**: text starting with `=` is written as text. Deliberate difference approved by the owner (ج٨-١).
   - `/my` and `/my/paper`: C9 ported them the same morning. I dropped my own port and use C9's; my 57 scenarios for the two pages pass on it.

   **How:** the actions above are not hand-ported. `c8/transpile.php` runs C6's generator with more roots and keeps **only what C6's tree lacks** (16 new classes, 25 extended with missing methods), so a model stays one class in the process. `bash c8/generate.sh --check` fails if Laravel, C6's tree or the generator moves. My earlier hand port of cancel and status (`transition.ts`, `cancel.ts`, `line_stock.ts`) is deleted; its 211 scenarios pass on the generated code.

   **Mutants, this batch** (every survivor is named; none is claimed equivalent by proof)
   - *Conditions of the generated actions flipped one by one* (`mutate_http.mjs --generated`): 112. 93 killed by the run; 4 more after two new sales in the seed (an order with two loose add-ons, a credit order with add-ons) and by the order-page comparison. **15 left:** 14 in `OrderCorrection` — most sit in branches for selling more (`delta < 0`), which cancel never enters and C5's own port serves, and in the lists of what to lock first; 1 in `CollectOnDelivery.offer`, where «nothing due» and «paid» cover each other.
   - *Hand-written parts around them*: `render/` 13 of 17 on the first run, 14 after a rerun of one that ran at 14:14, when hours and minutes read the same; workbook 5 of 6, then the sixth after a scenario for a customer named «=»; portal door 23 of 23; new file and header helpers 5 of 5. **3 left** in `render/eloquent.ts`: counting on a deleted model, and two that keep the model in memory in step; nothing here reads it afterwards.
   - *Locks removed*, judged by `races.mjs` (`mutate_locks.sh`): 3 of 5 killed. The 2 left (`OrderTransition`, `CustomerPayments`) are locks that a second lock on the same path repeats.
   - The older lists (writes, `--auto`, read list) were **not** rerun in full in this batch; entries for deleted files were removed.

   **With the accounting policies on.** Only `boutique_line_rounding` can be switched on by a shop today; the other 12 are closed in Laravel's own register.
   - *The live one, on and off, on real operations*: line rounding 18 of 18 scenarios; full journeys 24 of 24 (deliver then collect, edit after delivery, cancel after payment, the month's sheet, a return on the sheet) on shops 5 and 1. A sheet of 5.275 with rounding per line is 5.276 without; a return note 0.879 against 0.880; equal in both systems.
   - *All 13 forced on in a throwaway copy* (`c8/policies.mjs`, merged tree): races 184, 0 outside the sequential results. Writes 608: collect on delivery, cancel, boutique, status and question 0 different; 38 order edits answered a named 501. Order edits are now generated from Laravel (`f6b08ba40`): the 88 edit scenarios gave 1 difference, a chosen cashier who no longer exists, fixed since; its rerun with the policies on is still to come. rerun with the policies on: 88, 0 different. Races of simultaneous edits with the policies on: explained in ج٨-٨ and its note, the same in both systems. **Which policies these scenarios really exercise** (`c8/policy_effect.mjs`, one database per policy, 115 scenarios each, two identical seeds as the noise control: 0 differences between them). In all 15 databases Node equals Laravel. **Shown by this sample, 4 of 13:** `boutique_sale_accrual` (journal entries and lines), `boutique_agreed_price`, `boutique_line_rounding`, `loyalty_return_rules` (credit notes, points). **Not shown by it, 9:** `boutique_cash_rows`, `boutique_commission_before_vat`, `boutique_invoice_dues`, `boutique_invoice_pieces`, `boutique_order_scoped_notes`, `boutique_partial_returns`, `boutique_return_netting`, `invoice_corrections`, `invoice_stock`: turning them off changes nothing in this sample, so equality there proves nothing about them. All nine are closed to shops today. The full journeys then showed a fifth, `boutique_cash_rows` (the boutique's share written on a corrected line), so **5 of 13 shown, 8 not**. In shop 1 the line-correction journey picked its line without an order and sometimes corrected the wrong one (both systems answered «quantity unchanged»); fixed, and the taxed shop is being measured again for the eight. Two earlier attempts at this check were wrong and do not count.
   - *Boutique sheet against another action at the same moment* (a second sheet, a cancel, a decrease): both systems refuse the sheet when the sales changed under it, and the other action completes.

   **Customer import limits** (main #476, reader from C11/C14): 50,000 rows, 100 columns, 10 MB, with Laravel's own message in both languages; a formula cell is read as its stored value and never computed. 7 scenarios; import 39 of 39. Mutants: 18 of 18 in the import and 1 of 1 in the headers. One had survived because a later step overwrote the message; those scenarios now end at the upload. Not compared: a plain file above 10 MB, because PHP's own upload limit in the test server answers first (an archive that unpacks above 200 MB is compared). The named 501 for some file kinds is gone.

   **Security headers:** one implementation, C4's `settings/headers.ts`. **429 keeps them although Laravel drops them** (ج٨-٧, owner's order not to weaken protection), and 419 in the customer portal too; the runner fails if Node lacks them. C8 calls it only where `merchant()` is not on the path: the customer portal, and the 409 for an export from another shop's page.

   **Customer purge (#471), raised by C14:** a trashed customer held by one paper only. Three scenarios: a receipt alone, a payment link alone, an invoice alone. Each: the refusal toast, the customer and the paper still there, no activity row, equal to Laravel. One mutant per table dropped from the list, and the empty list: 4 of 4 killed. Before this, dropping a single table would have survived.

3. **In progress**
   - **A real fault in Node, found with the policies on and fixed:** correcting a boutique line after delivery answered 500 (`syncOriginalAttributes`, called by `BoutiqueMoney`, was missing from the library). The transaction rolled back, nothing was written; no shop can reach it while the policies are closed. My earlier «608, 0 different» with all 13 on did not contain the full journeys, which is why it was not seen. Rerun on C13's shared copy: that journey no longer fails; the full count is still to come.
   - **With the policies on, issuing the month's sheet answers C14's named 501** (`products/support/boutique_sheets.ts:207`, «boutique sale accrual»). Refused, nothing written. So with all 13 on, sheets are not equal in Node, only refused, and the three sheet races under the policies prove nothing for Node there (both orders are refused alike). With today's policies the sheets are equal and those races are real.
   - **A fault in my comparison, found by C6:** `c8/runner.mjs` ignored every header difference on panel replies below 400. Removed. So «writes 0 different» above did not cover those headers; all writes ran again with it: 1,375 scenarios, no header difference on any successful reply. 12 boutique journeys failed with a 500 because that slot lacked the `sharp` package; with it installed the 24 journeys give 0 differences. File, export and portal replies compared their headers separately and are not affected.
   - C8's full suite on `f6b08ba40` (clean slot, merged tree): services 31,561, access 1,625, pages 3,016, writes 1,363: 0 different. Races 248: one pair, two corrections of one line; it is Laravel's own guard (the second is refused, nothing written). More rounds then found **ج٨-٨, a fault in live Laravel**: a correction and a cancel at the same moment take too many points from the customer, or give back too many when they paid with points. Fix approved by the owner: draft abaadapp/abaad.Saas#489 (`0b748c862`), not merged; tested with #488 merged. Races again with the improved report: 248, 0 unexplained. Pages again after `5c87097a1`: 3,016, 0 different. Sent to C13 as `82e11c0dd`.
   - Mutants of the generated edit code: running.
   - `run-all.sh` on `12ba0e7bc`, never restarted. Pass: 13 suites (11 up to C2, C7 and C8). Fail: T3D (below), T5A and T5lang (C4), C1 (`libfaketime` missing), C3, C4, C5, C6 and C9 (owners told), with the note that the commit is older than their newest code. C10 onward still running.

4. **Not complete / debt**
   - **T3D: 2 of 2,588 fail, in group N («invoice-edits feature is on»). Cause proven, no expectation changed.** `undo` in the T3 tools deletes the rows Laravel wrote but does not give the sequences back, so Laravel's new row is 311 and Node's 312, and the raw id is compared because `Transaction` is not in the tool's list of ids to translate. Proof on a separate clean slot, groups R and N, 1,316 checks: 2 fail with the tool as it is, 0 fail when sequences are put back after Laravel's turn. That check is stricter, not looser: the ids must now be equal. The patch is `c8/t3d-sequences.patch`, **not applied**; the tool belongs to T3's owner. C2 proposes a separate patch for the T3D race cases.
   - Two people correcting two lines of one order within milliseconds: Laravel's own window (ج٨-٥). Nothing wrong is written.
   - 422 for an invalid period: status compared, body is a generated constant. Shared props in `auto/known-gaps.json` stay excluded.
   - Older mutant lists (writes, `--auto`, read list) were not rerun in full in this batch.

5. **Measured speed:** not measured reliably; no figure given.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C8)
   - **Security, ج٨-١:** a customer name starting with `=` is a live formula in Laravel's Excel export, still open in the live system. Node writes text. The same question stands for other workers' exports of free text.
   - ج٨-٢, ج٨-٣, ج٨-٤, ج٨-٥ as before. **ج٨-٦:** the order-status listener is registered twice, so it runs twice per move; the unique key stops a second message.

7. **For others**
   - **Outbound attempts, for the record:** on 24 Dec my Laravel test copy tried `graph.facebook.com` 17 times, because `setup.sh` sets `QUEUE_CONNECTION=sync` and a sync job sends inside the request. The proxy refused all of them; tokens and numbers were synthetic. Since then `c8/hooks.py` uses the database queue and a closed local port for Meta, and `c8/world.mjs` refuses to run otherwise. One more `CONNECT` to `oman.paymob.com` came from a wrong check of mine on 24 Dec, also refused, with nothing in it. **Coordinator:** `setup.sh` could do this for everyone.
   - **C15/C9:** `Js::from` in `pdf/runtime/facades.ts` and `website/front/runtime/facades.ts` escapes Arabic for arrays; Laravel's flags include `JSON_UNESCAPED_UNICODE`. Seen on `/my`; not rechecked in C9's newer code.
   - **C6:** main's new `SafeAttachment` stops your generator (6 missing functions), so your `--check` and tree fall behind main until it is handled. C8's check names these as yours and passes.
   - **C4:** `settings/constants.ts` was not regenerated after `gen-constants.php` gained `PERMISSION_LIST_CAST`; the type check fails on it (told C4). `/admin/products?a.b=1` still fails T5A (C13 lists it).
   - **C6:** `BoutiqueMoney::netted` in your tree calls `fromRaw`, which C15's runtime lacks: a 500 wherever your own routes reach it. I add it, with `increment`, `decrement`, `attach` and `syncOriginalAttribute`, in `orders/render/eloquent.ts`; it belongs in C15's runtime.
   - C2: export `staleExport` and `zip` so C8 can drop its two small copies.

8. **Hooks needed in shared files** (`c8/hooks.py` applies them to a test copy)
   - `server/start/routes.ts`: `import './routes_c8.js'` (already on this branch); remove `router.put('/admin/orders/:number/items/:item', [T3dController, 'returnLine'])` and its import.
   - `server/vite.config.ts`: `server: { allowedHosts: ['ribbon.abaadapp.om'] }`. Development only.
   - `laravel-ref/.env`: the three keys in §7.

9. **Ported services** (`server/app/orders/support/` unless noted)

| PHP | TypeScript |
|---|---|
| `OrderCorrection::cancel` and all under it, `OrderTransition`, `OrderStatus::canMove`, `CollectOnDelivery`, `OrderDetailController` (status, boutique ×3, question), `OrderController::destroy`, `PreparationController::move/cancelQuestion/invoiceMove`, `PageController::ordersShow`, `SendWhatsAppOnOrderStatus`, `WhatsAppAutomation::handle` | generated: `../generated/`, called from `../acts.ts`; hand-written parts in `../render/` |
| `CustomerImportExportController`, `CustomerFlags::parseBirthday/formatBirthday`, `FILTER_VALIDATE_EMAIL` | `../customer_import.ts`, `import_plan.ts`, `filter_email.ts` (reader from C14) |
| PhpSpreadsheet writer, one sheet | `workbook.ts`, generated `workbook_parts.ts` |
| `RibbonPortal\Portal/Access/Account` | `portal.ts`, `portal_account.ts` |
| `CustomerPhone`, `CustomerPurchases`, `CustomerCollections`, `SalesRegister` (customer part) | `customer_phone.ts`, `purchases.ts`, `collections.ts`, `register.ts` |
| `OrderPaymentState`, `PaymentLinks::panel/row`, `OrdersList`, `PaidLinksList`, `AllSalesList`, `SaleCells` | `payment_state.ts`, `payment_links.ts`, `orders_list.ts`, `sale_cells.ts` |
| `OrderNotice`, `ReviewInvite`, `BranchGoogle::reviewUrl`, `FlowerOrder` (parts) | `order.ts`, `../order_detail.ts` |
| `PreparationScope`, `PrepChecklist`, `PrintJobs` (board side), `CustomerInvoicePreparations` (board, next, move, save) | `scope.ts`, `board.ts`, `print_jobs.ts`, `../preparation.ts`, `../task_details.ts` |
| `CollectOnDelivery::offer/options`, `CustomArrangement::view`, `CardIdentity::reveals`, `NameTransliterator::toArabic`, throttle middleware | `collect_offer.ts`, `arrangement.ts`, `card_identity.ts`, `../names.ts`, `throttle.ts` |
