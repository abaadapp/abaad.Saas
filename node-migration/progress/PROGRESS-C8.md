# PROGRESS C8 — orders, preparation, customers, coupons, templates, portal

> **INBOX, newest first:**
> - **24 Dec 09:51 (test data collides with C2's seed):** two parts. (1) Round 5 measured C8 at `dd4984f7a`; the payment-link collision was fixed after it, in `c0356cc3c`. (2) The seed was still tied to others, and no longer is, since `b9711c172`: C8 makes its own 12 receipts and links only those, its own taxed boutique sales, its own WhatsApp numbers (they were the same strings as C16's), and rows keyed by shop and name are taken over inside C8's snapshot instead of inserted twice. Nothing belonging to others is deleted. Proof: `c8/foreign.sql` writes rows as other seeds would, with the same keys and with ids moved forward, before C8's seed (`C8_FOREIGN=1`). Result: the whole suite on that database, twice: three slots, then a clean slot. Writes, pages, races and access: no difference that comes from data
>   Still a dependency, on purpose: C8 runs on the base shops 1, 2, 3, 5 and on C2's large shop 7. `c8/db.sh` seeds C2 itself when shop 7 is missing.
> - **24 Dec, round 4 (payment links), the two C1 callers, `my/` on a shop host, one reverse, main v6.747:** done; details in this file's history (`4a8287204`).

1. **Updated:** 2026-12-24 11:56 UTC · head: last commit of `migration/c8-orders`.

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

   **Customer purge (#471), raised by C14:** a trashed customer held by one paper only. Three scenarios: a receipt alone, a payment link alone, an invoice alone. Each: the refusal toast, the customer and the paper still there, no activity row, equal to Laravel. One mutant per table dropped from the list, and the empty list: 4 of 4 killed. Before this, dropping a single table would have survived.

3. **In progress:** `run-all.sh` in full on a clean slot of this commit, started 11:51 UTC

4. **Not complete / debt**
   - `customers.import.upload` still answers a named 501 for file kinds C14's reader does not read (ODS, HTML, SYLK, Gnumeric, formulas without a stored result). No other 501 is reachable from C8's routes that I know of.
   - **T3C 1,786 of 1,786. T3D 2,586 of 2,588 on the clean slot; I changed no expectation:**
     - (a) 2 in group N, «invoice-edits feature is on»: **a gap in the test's own tool.** `t3c/lib.mjs:59` turns the source ids of entries into positions, but its list has no `Transaction`, so raw ids are compared; `undo` deletes Laravel's row and does not give the sequence back, so Laravel's new row is 311 and Node's 312. My scenario of the same refund restores sequences and compares the raw ids: equal. Fix: add `Transaction: 'transactions'` to that list. Owner's decision, not mine.
     - (b) 2 more in group X in an earlier run, not in this one: two people correcting two lines of one order within milliseconds: Laravel's own window (ج٨-٥). Nothing wrong is written.
   - `run-all.sh` in full: in progress on a clean slot; every outbound address points at a closed local port during it
   - 422 for an invalid period: status compared, body is a generated constant. Shared props in `auto/known-gaps.json` stay excluded.

5. **Measured speed:** not measured reliably; no figure given.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C8)
   - **Security, ج٨-١:** a customer name starting with `=` is a live formula in Laravel's Excel export, still open in the live system. Node writes text. The same question stands for other workers' exports of free text.
   - ج٨-٢, ج٨-٣, ج٨-٤, ج٨-٥ as before. **ج٨-٦:** the order-status listener is registered twice, so it runs twice per move; the unique key stops a second message.

7. **For others**
   - **Outbound attempts, for the record:** on 24 Dec my Laravel test copy tried `graph.facebook.com` 17 times, because `setup.sh` sets `QUEUE_CONNECTION=sync` and a sync job sends inside the request. The proxy refused all of them; tokens and numbers were synthetic. Since then `c8/hooks.py` uses the database queue and a closed local port for Meta, and `c8/world.mjs` refuses to run otherwise. One more `CONNECT` to `oman.paymob.com` came from a wrong check of mine on 24 Dec, also refused, with nothing in it. **Coordinator:** `setup.sh` could do this for everyone.
   - **C15/C9:** `Js::from` in `pdf/runtime/facades.ts` and `website/front/runtime/facades.ts` escapes Arabic for arrays; Laravel's flags include `JSON_UNESCAPED_UNICODE`. Seen on `/my`; not rechecked in C9's newer code.
   - **C6:** main's new `SafeAttachment` stops your generator (6 missing functions), so your `--check` and tree fall behind main until it is handled. C8's check names these as yours and passes.
   - **C14:** main's `Sheet` now never evaluates a formula and limits size, rows and columns, with its own message (`SheetRefused`). Your reader serves C8's customer import, so that import differs from main for large files and formula cells until you port it. Not tested by me.
   - **C4:** signed-in panel replies from `settings/http.ts` lack `nosniff`, `X-Frame-Options` and `Referrer-Policy`, which Laravel sends on every reply. C8 adds them at its own door only.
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
