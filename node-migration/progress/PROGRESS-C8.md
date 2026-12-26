# PROGRESS C8 — orders, preparation, customers, coupons, templates, portal

> **INBOX, newest first:**
> - **24 Dec, again (C2's new seed on shop 5):** C2 now turns tax, points and the rounding policy on for shop 5, which stopped C8's seed on the merged tree. C8's seed now sets those settings itself, inside its own snapshot; C2's data is untouched after `db.sh restore`.
> - **24 Dec 09:51 (test data collides with C2's seed):** two parts. (1) Round 5 measured C8 at `dd4984f7a`; the payment-link collision was fixed after it, in `c0356cc3c`. (2) The seed was still tied to others, and no longer is, since `b9711c172`: C8 makes its own 12 receipts and links only those, its own taxed boutique sales, its own WhatsApp numbers (they were the same strings as C16's), and rows keyed by shop and name are taken over inside C8's snapshot instead of inserted twice. Nothing belonging to others is deleted. Proof: `c8/foreign.sql` writes rows as other seeds would, with the same keys and with ids moved forward, before C8's seed (`C8_FOREIGN=1`). Result: the whole suite on that database, twice: three slots, then a clean slot. Writes, pages, races and access: no difference that comes from data
>   Still a dependency, on purpose: C8 runs on the base shops 1, 2, 3, 5 and on C2's large shop 7. `c8/db.sh` seeds C2 itself when shop 7 is missing.
> - **24 Dec, round 4 (payment links), the two C1 callers, `my/` on a shop host, one reverse, main v6.747:** done; details in this file's history (`4a8287204`).

1. **Updated:** 2026-12-26 00:26 UTC · head: last commit of `migration/c8-orders`.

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

3. **Closing results, 2026-12-24 20:05 UTC**
   - **Loyalty fix (ج٨-٨):** Laravel merged by C13 as abaadapp/abaad.Saas#489 (`bc80cea84`). Node half generated from it, `b93a1e877`: cancel, edit and status writes 293, 0 different; eight correction races, 256 rounds, 0 unexplained, with no exception for the points fault; C2's forced cases 97 right, 0 wrong.
   - **Policies as they are today** (C14's `f21789078`): journeys, boutique, collect on delivery, cancel, edit: 499 scenarios, 0 different; boutique races 72 rounds, 0.
   - **All 13 policies open** (same code, throwaway copy): 24 journeys and 100 edits, 0 different, the month's sheet issued on both sides; sheet races 30 rounds, 0. Boutique, collect on delivery, cancel, status, question: 520, 0 different, measured before `f21789078`.
   - Two real Node faults were found this way and fixed: correcting a boutique line answered 500 (`syncOriginalAttributes`, now in the shared runtime), and the month's sheet answered a named 501 (C14).
   - **Exercised: 5 of 13 policies on that day** (25 Dec: 11, below) (sale accrual, agreed price, line rounding, loyalty return rules, cash rows). The other eight change nothing in C8's scenarios and are **not proven here**: commission before VAT, invoice dues, invoice pieces, order-scoped notes, partial returns, return netting, invoice corrections, invoice stock.
   - Headers: `c8/runner.mjs` used to ignore header differences on successful panel replies (found by C6). Corrected; all 1,375 writes ran again, no header difference on a successful reply.
   - Full suite on `f6b08ba40`: services 31,561, access 1,625, pages 3,016, races 248: 0 unexplained.
   - **`run-all.sh` in full on the old commit `12ba0e7bc`, never stopped or restarted, ended:** 16 pass (C8 among them), 16 fail, 1 skipped (T12). Fail: T3D (below), T5A, T5lang, C1, C3 to C6, C9 to C12, C14 to C16, auto-get. auto-get: 72,761 requests over 337 routes, 40 differences, none on a route C8 registers. Several failures come from this environment or from the age of the commit; C13's round 9 runs on current code.
   - **Mutants of the generated code, ended:** every condition of 17 generated classes flipped one by one, 216. 195 killed, **21 left**. The run was cut three times by a time limit and continued from the same place; four classes were judged again because their scenario list had been written before order edits were generated. The 21, none claimed equivalent (**all killed on 25 Dec, below**):
     - 6 only choose what to lock (`OrderCorrection.shelvesOf` ×4, the coupon lock on cancel, the shop lock in `TillRedemption.giveBack`): invisible to one request after another; no race here covers them.
     - 5 in `EarnedPointsOnReturn` (points held after a return; two of them ask for the closed policy `loyalty_return_rules`).
     - 4 in `BoutiqueDues` (resizing a bouquet's pieces on a correction, writing the same due twice).
     - 2 in `Books.paymobDebit` (correcting a sale paid through Paymob: no such sale in the seed), 1 in `CustomerInvoices`, 1 in `OrderLineRemovals` (a removed add-on that carries a boutique due).
     - 2 in `CollectOnDelivery.offer`, which only the order page uses; not judged here against the page comparisons.
   - Closing that list added 15 edit scenarios, all equal: more than the shelf holds in each door that takes stock, and correcting a sale paid with points before its basis was stored.

   **Money, stock, points, boutique and Paymob: the open cases closed, 25 Dec** (owner's order; split agreed with C6 and C14, nothing measured twice)
   - **No real difference between Laravel and Node was found**, so no application code changed on either side. What changed is what is proven.
   - *Closed policies, opened only in a throwaway copy* (`c8/policies.mjs`; never for a shop, never in the repository): new `policy/` and `stock/` scenarios, **141, 0 different**. Returns of boutique pieces by line before and after the month's sheet, netting, bundles, a discount note naming its order, commission before included VAT, a sheet with two VAT rates and with a rate beside none (asked by C14), points spent before they are taken back, invoice stock in all its shapes (item, recipe, add-on, boutique piece, over the shelf, fraction, branches, switched off half way, credit notes, counts).
   - A scenario names the table it claims to reach and **fails if Laravel did not write it** (`must`). That caught three boutique scenarios and three stock ones of mine that agreed without testing anything; corrected before the count above.
   - *Which policy really changes something here* (`c8/policy_effect.mjs`: every table compared with the policy on and off; two identical seeds first, 0 noise): partial returns 26 of 48 scenarios, return netting 26, commission before VAT 15, order-scoped notes 11, invoice stock 6, invoice dues 1. With the five of 24 Dec, **11 of 13 are exercised by C8. The other two, `invoice_corrections` and `boutique_invoice_pieces`, change nothing in C8's scenarios; C6 proves them** (`c6/POLICIES-LAB.md`).
   - *Policies as shops have them today*: sales paid through Paymob (in clearing, in the bank, at the door) reduced, enlarged, refunded, cancelled, and bouquets with boutique pieces corrected: **47, 0 different**; the collection offer on the order page: 6, 0 different.
   - *Order of locks* (`c8/deadlocks.mjs`, new, in `run.sh`): a till holds a shelf, a coupon or the shop, the cancel or correction is made to wait for it, then the till asks for the next lock in its own order. Timing is not left to chance. Nine such cases on both systems and ten crossing pairs of real requests: 0 deadlocks, 0 refusals.
   - **The 21 surviving mutants of 24 Dec:** all judged again with these cases, **21 of 21 killed**. Every condition of the classes involved: `BoutiqueDues` 13 of 13, `Books` 9 of 9, `CollectOnDelivery` 14 of 14, `CustomerInvoices` 9 of 9, `EarnedPointsOnReturn` 5 of 5, `OrderLineRemovals` 6 of 6, lock order 6 of 6 (the shop lock in `giveBack` is hidden from real pairs by timing alone; the held-lock case shows it). Still open and named above: the 3 in `render/eloquent.ts`, and the 2 of the older lock list where a second lock on the same path repeats the first.
   - *Full suite again on the final code* (clean slot, new seeds): services 31,561, access 1,625, pages 3,170, races 248, deadlocks: 0 different. Writes 1,431: 1 differed, **not money**: a guest asking for a file is sent to sign-in with the three security headers by Node and without them by Laravel. That is the owner's decision (ج٤-٩). The runner now **requires** the three with their values there; `export/` and the two new `cod/` cases ran again: 33, 0 different.
   - *After merging `migration/integration` `c6316b9f0`* (C13's rule for the guest redirect kept, mine dropped), the whole suite once more: services 31,561, access 1,625, pages 3,170, **writes 1,433**, races 248, deadlocks: **0 different**.
   - **Open, not mine and not planned** (its owner's limit, C14): three named 501s that only the closed policies can reach: `boutique_sheet_holds`, the invoice detail and the invoice review. They must be closed before those policies are opened to any shop on Node.

   **Mutation run finished, 26 Dec 00:30 UTC** (owner's order and C13's list, `progress/mutation/WAITING.md`). Tree: `migration/integration` `488814790`. **No open mutant.** Every one left has its reason in `c8/MUTANTS.md` and in the tools themselves.

   | List | Total | Killed | Left with a reason | Open |
   |---|---:|---:|---:|---:|
   | Hand-written | 337 | 330 | 7 | 0 |
   | Automatic, SQL of the actions | 79 | 79 | 0 | 0 |
   | Reads (pages) | 199 | 189 | 10 | 0 |
   | Conditions of the generated classes | 317 | 281 | 36: 5 without effect, 31 no route of C8 reaches | 0 |
   | Name and phone matcher of the gift card, by vectors | 28 | 27 | 1 | 0 |
   | Locks and what is read under them | 20 | 18 | 2 | 0 |
   | Kept in memory only (`--equivalent`) | 3 | 0 | 3 | 0 |

   - **The generated conditions:** the earlier list named 17 classes and 216 conditions; **about 100 conditions in 20 more classes had never been judged, and I had not said so.** Every class in `generated/classes` is now in the list by itself. `c8/reach.mjs` records which scenarios reach each condition, and only those judge it: about 1,700 today, 143 more with the closed policies open. Of the 281, 12 were judged with the policies open and 10 by the lock list.
   - **One earlier kill was false:** the first condition of `EarnedPointsOnReturn::heldAfterReturns` counted as killed because two identical returns raced for the request key. Judged properly it survived; a new case (the points rate changes between a return and a correction) kills it, and Laravel and Node agree on it.
   - **31 conditions no C8 route reaches:** custom arrangements and stand-alone add-ons inside `SaleLines` and `CustomArrangement`. An order correction builds its line from six fixed keys. They belong to the till and the website (C5, C9).
   - **The three in `render/eloquent.ts`:** two were real and are killed: counting on a deleted customer, and the balance the points row states after a withdrawal. The third (the column's «original» after a count) and `syncOriginalAttribute` have no reader: a trap put in their place throws when read, no scenario trips it, and its witness does.
   - **The two locks:** both were real. Without the lock in `OrderTransition` a move started before a cancel **brings the cancelled order back**; without the invoice lock in `CustomerPayments` money is collected on an invoice cancelled a moment before. Laravel and Node both hold. Two more locks in the same file are redundant on the only path that reaches them here, shown in `MUTANTS.md`.
   - **My earlier reports did not say this clearly:** the older lists of 23 Dec had 44 survivors without a reason (reads 34, automatic 9, hand 1). I had written only «not rerun in full». They are in the table above.
   - **The read tool was wrong.** A mutant in the statement that expires old payment links expired all of them, and the database was not put back, so later verdicts of that list, kills included, could not be trusted. It now restores before every page, and starts and ends with a run without any mutant: 0 different. The table is from the corrected tool.
   - **Two scenarios had stopped testing what they say** because my own seeds of this week raised a customer's points («more than the balance»). They set the balance themselves now.
   - New data through Laravel's own routes: an invoice collected in cash with a loose add-on, an order whose invoice was cancelled and issued again; two employees on all branches; a neighbour's late print jobs.
   - **Closed policies after the merge:** C13 has not run them on any commit, so they ran here: `policy/` and `stock/`, all 13 policies on, in the throwaway copy only. **143 scenarios (the 141 and two new), 0 different, in one run on the final code.** In that run the two request-key columns are left out of one scenario, two identical returns sent together, because which key wins is not a rule.
   - **Full suite on the final code and seeds:** services 31,561, access 1,625, pages 3,236, writes 1,441, races 248, deadlocks: 0 different. After the hand-written, automatic and read lists were judged, a few seed rows and scenarios were added for the last generated conditions; those three lists were not run again after that.
   - No file under `server/app` changed.

4. **Not complete / debt**
   - **T3D: 2 of 2,588 fail, in group N («invoice-edits feature is on»). Cause proven, no expectation changed.** `undo` in the T3 tools deletes the rows Laravel wrote but does not give the sequences back, so Laravel's new row is 311 and Node's 312, and the raw id is compared because `Transaction` is not in the tool's list of ids to translate. Proof on a separate clean slot, groups R and N, 1,316 checks: 2 fail with the tool as it is, 0 fail when sequences are put back after Laravel's turn. That check is stricter, not looser: the ids must now be equal. The patch is `c8/t3d-sequences.patch`, **not applied**; the tool belongs to T3's owner. C2 proposes a separate patch for the T3D race cases.
   - Two people correcting two lines of one order within milliseconds: Laravel's own window (ج٨-٥). Nothing wrong is written.
   - 422 for an invalid period: status compared, body is a generated constant. Shared props in `auto/known-gaps.json` stay excluded.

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
