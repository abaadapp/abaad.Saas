# PROGRESS C11 — Purchases, suppliers, supplier bills

## 1. Updated
2026-12-25 21:10 UTC · head: see `git log -1` on `migration/c11-purchases`.

## 2. Done (verified)
**Final round (13, C13, code `3b93a2cec`): the c11 step is green in the first run.** No open fault of this section in `INTEGRATION-REPORT.md`. Everything of this branch is merged into `migration/integration`. Not in the strict count yet: the expense routes (C13 is finishing the mutation run of `expenses/store.ts`) and the import routes (15 mutants in lines that C7 added to the shared reader are not judged). Open outside this section: the two route-map lines for `.github/workflows/app2-build.yml` (§8).

**Round 9 (central), c11 red:** C13 names one cause, an old route table put back in one test slot (`/admin/expenses` 500 for a shop with settlements). No fault of this section's code.

**XLSX reader, two defects of mine**, found by following C14's finding on its own reader (cell `A0`):
- **Described columns were ignored.** Nearly every workbook saved by Excel has `<cols>`. Laravel's table is as wide as the last column with a width, hidden, collapsed or grouped; columns described after the 100th count against the 1 000 probes and can refuse the file; a column after 16 384 makes it unreadable. Node returned a narrower table, or accepted a file that Laravel refuses. No supplier was imported with a wrong value in the compared cases: the extra columns are empty.
- **Unusual cell addresses** (`B$1`, `b1`, `B01`, `$B1`, `B`, a formula in row 0) were read by position; now as Laravel reads or refuses them.

The reader also serves C7's bank statement. Proof: `limits` 527 vectors (was 126), `xlsxFormulas` 668, `named` 2 052, `formats` 2 075, `sheet` 477, `trailing` 1 539, `xlsFormulas` 753, C7's own 22 290: 0 different. Import scenarios 51, two of them new with `<cols>`: 0 different. Mutants of `support/sheet.ts` and `sheet/cell.ts`: 394, 362 killed; of the 32 left 17 have a reason in `c11/mutants-verdicts.mjs`, and 15 are in lines that C7 added (`e7e1d8fb1`: `float14`, `#NULL!`), not judged here. `c11/MUTANTS.md` was not generated again: `expenses/store.ts` (C13) has had no mutation run.

**Laravel #482 (database error text hidden), reported by C7**: ported. `runtimeMessage()` in `purchases/ctx.ts` gives `Refusal::message`'s text, translated, and writes the database error with its code to the server log only. The two `SQLSTATE` masks in the scenarios are gone; both scenarios now compare the text itself. Run against Laravel with #482 on the tree of `migration/integration` (`49ecac727`): the 391 scenarios of the groups that pass through a refusal, 390 equal at once; the other one differed only because the test copy built Node's dictionary from an old `lang/en.json`, and is equal after that file was updated. The other groups were not run again: C7 found them equal on the same reference (994 of 996, the two being these). C11-1 is closed.

**Correction: response headers were not fully compared (C13's message of 17:40 UTC).** Every "0 differences" for writes written here before this entry left out header differences on answers below 400. Three gaps, all closed in `c11/`:
- `runner.mjs` skipped them on purpose (the line C13 named).
- `auto/lib.mjs` (shared) skips `content-type` and other plain headers on 3xx, and most writes answer 302.
- `auto/lib.mjs` keeps only a list of headers. On this branch `x-content-type-options` is not in it, so the `nosniff` comparison that this file claimed for #478 compared nothing with nothing. It is a real comparison now, and equal.

`c11/world.mjs` now takes every header of the answer except transport and session ones, and writes and pages compare each value in full. Results on this branch: writes 996 scenarios, pages 5 682 comparisons, 0 differences that belong to this section. What the shared layer lacks on this branch is matched by exact value, counted, and printed as `NOTE` lines in every run; anything else fails.

Found and fixed in this section: the 409 of a stale export was sent without `Vary` and, as JSON, without `Cache-Control: no-cache, private`; as HTML it had `no-store` instead of `no-store, private` and `UTF-8` for `utf-8`.

Mutants judged again: 243 run, among them every survivor outside the spreadsheet and text readers. One of those is killed now (`ctx.ts` `lock` to `true`, by a `held/` scenario, not by a header). No verdict rested on a header.

**Tried on the merged tree**: this branch merged with `migration/integration` (`2c7ce4163`) in a temporary copy, not committed or pushed; reference still Laravel v6.753. Writes 996, pages 5 682, matrix 1 512: 0 different, the ten expense routes included. The security and cache headers are there. What stays, counted in the `NOTE` lines: `link` (Laravel preloads the front-end files), `x-request-id` (Node adds it), `vary` on 302 answers of pages and files, and the security headers that Node adds on 419 and guest redirects by the owner's decision (4-9). The merge has two conflicts, both in files of this section: `c11/runner.mjs` (keep both sides: `again(...)` from integration, `headerDiffs` from here) and `purchases/http.ts` (keep `charset=utf-8`; Laravel sends it in lower case).

**Expenses (from `CLAIMS.md`, 2026-12-24)**: ten routes in `server/app/purchases/expenses/`: `GET /admin/expenses` with Saud's supplier purchases, `scope`, `paid`, `DELETE`, `restore`, `purge`, `attachment`, and `/admin/expense-types` x3. `POST /admin/expenses` stays with L-T5B and is not served here.

| step, final code | result |
|---|---|
| constants, views, xlsx parts | PASS |
| `c11/writes.mjs` (all scenarios of the section, expenses and Saud's bills included) | 996 scenarios, 0 differences |
| `c11/pages.mjs` (all pages, all actors) | 5 682 comparisons, 0 differences |
| `c11/matrix.mjs` | 1 512 decisions, 0 different |
| `c11/clock.mjs` | 3 moments, 0 differences |
| `c11/vectors.mjs` | 57 150 vectors in 37 functions, 0 differences |

The steps are those of `run.sh`, run on two test copies side by side, not as one `run.sh`. `run-all.sh` was not run. The other sections' own tests were not run here.

Mutants of `expenses/`: 513; 477 killed, 36 left, each with a reason in `c11/MUTANTS.md`. The files changed for it (`http.ts`, `support/ledger.ts`, `support/supplier_payments.ts`) were counted again: 272, 248 killed, 24 left with reasons. Whole section now: 3 967 mutants, 249 left.

**Supplier bills of shop 5 (C13's list in `INBOX-FROM-C13.md`)**: 82 scenarios in `c11/scenarios_saud.mjs`, 0 different; after each money step the expenses screen is compared too. Added, each in the legacy, monthly and direct mode (26 per mode):
- approve; approve and pay from the bank; approve and pay from cash
- pay from the bank, from cash, the whole rest, more than the rest, from a neighbour's bank account
- the same request key twice; one key for bank and then cash
- reverse; reverse twice; pay after a reverse; cancel after a reverse; cancel a paid bill
- refusals: pay, reverse and approve without the permission; reverse with the pay permission only; pay with it is accepted
- a bill of another shop, and another shop on this bill
- at once: two payments with one key, two payments with two keys, a payment and its reverse

And four across a switch: approved before monthly or direct, then paid and reversed; paid in monthly or direct, then back to legacy and reversed.

**INBOX 2026-12-24 09:57 and 10:19**: `migration/nodejs` merged (`9b357720f`, Laravel v6.753 `768068b8e`), `laravel-ref` re-synced in the three test copies before any comparison. Node now follows the fixed behaviour:

| fix | in Node | proof (Laravel and Node side by side) | mutant |
|---|---|---|---|
| #477 pay re-checks approval under the lock | `invoices.ts` `pay()` | `held/سدادٌ بعد إلغاء` (legacy) and `held/سدادٌ شهريٌّ بعد إلغاء` (monthly); free races `either/سدادٌ وإلغاء…`, `either/سدادٌ شهريٌّ…` | `locked.approval_status !== APPROVED` removed: killed by `held/` |
| #478 attachments by bytes | `support/attachment.ts`, `support/text_type.ts`, `http.ts` | 24 contents × names on the bill, two of them on the order, the receipt note and the receipt; 24 files already stored; nosniff, type and disposition compared; 1 231 + 1 564 vectors | every mutant of `support/attachment.ts`: killed |
| #476 imports never evaluate, limits | `support/sheet.ts`, `support/sheet/*` | `limits`, `xlsFormulas`, `xlsxFormulas`, `named`, `trailing` and `formats` vectors, 18 import scenarios (HTML, SYLK, Gnumeric, 100/101 columns, 50 000/50 001 rows) | see below |
| #479 delete asks again under the locks | `invoices.ts` `destroy()` | `held/حذفٌ بعد اعتماد`, `held/حذفٌ بعد اعتمادٍ وسداد`, `gone/سندٌ يُعتمد ويُحذف`; every write scenario now also fails on a supplier-bill entry without its bill | second question, each lock and the delete: killed by `held/` |
| #480 exports write `=` as text | `support/plain_sheet.ts` | `see/تصديرٌ بنصوصٍ تبدأ بـ=`: every XML part equal, so cell types and the quote-prefix style too | quote style and text type: killed |

`held/` is new: the test holds a lock, sends the requests one after another until each waits at it, then lets go. The later request has passed its first check before the earlier one writes, so the race no longer depends on luck.

`bash c11/run.sh` on the final server code, 14:32 to 14:45 UTC: **exit 1**, every step green except pages, 4 of 4 758 different. Cause found, not in the port: the bill list sorted by date or status has no tie-breaker in Laravel (C11-4), and PostgreSQL's automatic vacuum changed the query plan between Laravel's request and Node's; reading the table through its index gives exactly the order Node had returned. `pages.mjs` now runs `vacuum analyze` before it compares. The pages step was then run on three test copies, 0 differences in each. The whole of `run.sh` was not run again after that change to the test. The run before it (14:11 to 14:24, same code except two rules for empty cells and row 0 in the import reader) ended with exit 0.

| step | what | result |
|---|---|---|
| constants, views, xlsx parts | generated files match Laravel's source | PASS |
| `c11/clock.mjs` | dates with the clock frozen at three moments | 3 moments, 0 differences |
| `c11/vectors.mjs` | functions against PHP | 57 150 vectors in 37 functions, 0 differences |
| `c11/writes.mjs` | Laravel then Node from one snapshot: response, whole session row, every table and column, files, LiveStamp, ledger and stock checks | 703 scenarios, 0 differences |
| `c11/pages.mjs` (three times, see above) | 23 actors + guest, ar/en, own / neighbour / missing ids, filters; props deep, document HTML and attachments byte for byte with their headers, XLSX part by part | 4 758 comparisons, 0 differences |
| `c11/matrix.mjs` | route × actor (`c11/ACCESS-MATRIX.md`) | 1 100 decisions, 0 different |

`c11/intended.mjs` is gone: its two differences (C11-2, C11-9) no longer exist. `run-all.sh` was **not** run again after this merge: only files of this section changed.

**Mutants in that round**: 3 448; 3 236 killed, 212 left, each with its own reason in `c11/MUTANTS.md`. Only the files changed in this round were counted again; the 142 left in the other files are those of the last round, whose code did not change. The count for the import reader was first too good: a mutant that survived needed more than the 20-second limit and was booked as killed. The tool now sees a slow run from a stuck one, retries a crash, and records what killed each mutant; the whole reader was counted again.

Defects of mine found by the mutants and fixed: formula text in ODS files (`;` outside brackets, FLOOR/CEILING, matrix separators), an empty numeric cell without a type in XLSX, and an ODS row repeated a million times that kept the server busy for nothing.


**Before this round** (against v6.747): merge, converter reading, the `auto/params.mjs` fix (§8), clock test, C7's `reverse` tried (43 of 43 scenarios equal, waits for its merge), one full `run-all.sh`: 15 steps PASS, t12 SKIP, t3d FAIL 2 of 2 510 (Laravel's own check before its transaction, `OrderCorrection::assertTaxStands`; t3d passes alone).

Route list with middleware, services and handler: `c11/routes.md`: 62 routes, 54 served by Node; the other 8 belong to C15 (PDF), C2 (XLSX) and L-T5B (`POST /admin/expenses`).

Seed (`c11/world.mjs`) is built through Laravel's own HTTP routes. No ledger row is inserted by hand.

## 3. In progress · Next
**Next**: merged into `migration/integration` (`a1b4d9063`, both conflicts solved as described in §2). Round 9 (`9d7102472`) runs `c11` centrally; only failures of this section are fixed here. `migration/nodejs` is merged up to `2fdd0405e`.

The switch to C7's `reverse` waits for its merge.

## 4. Not complete / debt
- **Expense policies that Laravel does not offer** (`expense_prepaid`, `outflow_bank_choice`, `expense_accrual`, `boutique_cash_rows`: marked unavailable in its registry, so no shop can turn them on). Their branches are written only where they are a line or two and are **not proven**. A prepaid expense throws on purpose instead of posting a wrong entry. Port and test them if a policy opens.
- **Boutique sheet paid from the expenses screen**: `expenses/sheets.ts` holds my own copy of the read side of `BoutiqueHolds`/`BoutiqueReturns`. C14 has `products/support/boutique_sheets.ts` on `migration/integration`; one copy should go after the merge.
- XLS "protected" with Excel's default password is refused (C11-8); Laravel opens it.
- File types are known as far as the rules here ask (C11-10): a file of a rare type with `%PDF-` inside its first kilobyte may be taken for a PDF where libmagic names it otherwise. It is then shown as a PDF with nosniff.
- A CSV cell that starts with `=`, ends with a comma and holds a function call with a wrong number of arguments, or two operands without an operator, may be judged differently (C11-7): Node may refuse the file where Laravel reads the text, or the reverse.
- PDF routes (`admin.purchases.pdf`, `admin.purchases.invoices.pdf`, `admin.suppliers.export.pdf`): not registered, C15 owns them. `admin.suppliers.xlsx`: C2 serves it.
- 422 page for an invalid period link: status, type and JSON message compared; the HTML body is checked on Node alone (the reference runs with APP_DEBUG=true and shows its debug page).
- Shared props listed in `auto/known-gaps.json` are excluded from page comparison, as for everyone.

## 5. Measured speed
≈ 5 900 lines of PHP (controllers + services, comments included); 44 routes. First port and comparison ≈ 75 minutes; mutants, the runs above and their fixes came after.

## 6. Findings in Laravel
**New, both came with #476 and concern every import that uses `Support\Sheet`** (matched in Node, not fixed; for the owner):
- **Wrong sheet imported (C11-13)**: if any later sheet of a workbook holds a formula, that sheet is imported instead of the first one. `Sheet::neutralise` asks `isFormula()` for every cell, which makes the cell's sheet the active one, and `rows()` then reads the active sheet. A supplier list with a totals sheet behind it is enough. Fix: keep the active index before the loop and restore it.
- **Ordinary LibreOffice file refused (C11-14)**: an `.ods` with a whole row formatted (bold heading) ends that row with one empty cell repeated 16 382 times; each repeat counts against the 1 000 probes, so the file is refused as "over the limit". Proven with a file of 3 rows and 2 columns saved by LibreOffice itself. An unformatted one is read. Fix: do not count empty cells.
- Low (C11-15): one CSV cell such as `"=1,"` makes the whole file unreadable (the formula parser reads past the end of the text).
- **Denial of service, still open after #476 (C11-17, low)**: an `.ods` of 1.1 KB with one row repeated 1 048 576 times keeps a PHP worker busy for 35 s and then ends it with "Allowed memory size exhausted": the filter is asked for the first row only. **Not matched**: Node stops at what the limits allow, in under a second. Needs only an import permission. Fix: ask the filter for every repeated row.
- Low (C11-16, came with #478): an attachment without a saved name on a document whose number holds `/` answers 500. Uploads always save the name, so only old rows can reach it.

**Asked by the INBOX, delete racing an approval**: proven fixed by #479. `c11/race_probe.mjs 20` ran the free races on both sides: legacy, monthly and direct pay against cancel, and approve against delete: 80 runs on Laravel and 80 on Node, no money on a cancelled bill, no entry without its bill. The order that used to fail is forced in `held/حذفٌ بعد اعتماد`: the delete is refused.

Older findings, unchanged:
- **Information leak (low)**, C11-1: fixed in Laravel by #482 and ported, see §2.
- Two concurrent submits of one purchase-order form (`form_token`) can both miss the row: the loser gets a 500 from the unique index instead of the first order. No duplicate is written. Matched.
- `PurchaseRegisterController` orders by date only; rows of one day come out in planner order. Matched by issuing the same query shape.

## 7. Needs from others / questions for the coordinator
- **Converter (INBOX 20:10)**: `c11/blade2ts.php` has nothing that C15's generator lacks. C15's own reading (PROGRESS-C15) lists what mine lacks: data-builder classes, views that query the database, `match`, `try`, composite loop keys. Mine stays only until C15's generated `DocumentRenderer` is merged; then `purchases/paper/*` and the converter go.
- **Spreadsheet readers**: `purchases/support/sheet*` is `Support\Sheet` as of v6.753 (no evaluation, limits, five formats) and depends on nothing in this section. C14 has its own XLS reader; one copy is enough. Mine can move to a shared folder if you choose it.
- **Connection-pool deadlock risk for everyone**: the pool has 4 connections (`ABAAD_DB_POOL`). A request that keeps a client and then calls a module that uses the pool (`t5/shared`, `reports/*`, `settings/*`) stops the whole server when 4 such requests run together. It happened here with 4 parallel orders. My `Tx` now holds a client only while a transaction is open and never reads through the pool inside one. Other sections should be checked for the same pattern.
- `reports/http.ts` keeps `stalePage`/`staleExport` private and has only the "required" policy; I copied the page into `purchases/stale_export.ts` for the "documents" policy. Please export it so the copy can go.

## 8. Hooks needed in shared files
- **Response headers** (closed: this branch now contains `migration/integration`): on this branch Node sent no `X-Frame-Options`, `X-Content-Type-Options` (files excepted), `Referrer-Policy` or `Cache-Control` for the merchant's pages. `sealHeaders` (C4) on `migration/integration` adds them. This branch must not be served without that merge.
- **`auto/lib.mjs`, for C13**: line `if (a !== b && (l.status < 300 || l.status >= 400))` still skips `content-type` on redirects, on `migration/integration` too, and `vary` is never compared. `c11/world.mjs` and `headerDiffs` in `c11/runner.mjs` show one way to take all headers.
- **Route map in the build (`t4/data/ziggy.json`; agreed with C13)**. The tracked file is old (1 009 routes, lacks `admin.purchases.settlements.show`): a server that uses it answers 500 on `/admin/expenses` for a shop with settlements. Written here: `t4/ziggy.php` (makes the map from Laravel's code, no database, no seed), `server/scripts/check-ziggy.mjs` (every literal `routeUrl('…')` name in `server/app` is in the map, else exit 1; computed names are not seen), and a check in `deploy/app2/scripts/app2-seed.sh` that this run wrote the map.
  **State 2026-12-25:** the standalone package (`deploy/standalone/build.sh`, C13) runs the check, so the final build is covered. Still open for the app2 bundle only:
  **For the coordinator, in `.github/workflows/app2-build.yml`**, step "Assemble", after the loop that fills `bundle/harness`:
  ```yaml
          php node-migration/t4/ziggy.php "$PWD/bundle/laravel" bundle/harness/t4/data/ziggy.json
          node node-migration/server/scripts/check-ziggy.mjs bundle/harness/t4/data/ziggy.json
  ```
  Tried locally on Laravel v6.753: with `.env` and a closed database port the routes equal the oracle's (1 016); without `.env` it boots and gives 1 015, the missing one being `demo.login`, which Laravel registers only where `app.demo_login` is on. The check passes on `migration/integration` with the new map (78 names) and fails with the tracked one, naming the route. The workflow itself was not run. A production release needs the same two lines, since `t4/oracle.php` refuses its database.
- `server/start/routes.ts`: add `import './routes_c11.js'` (applied to a test copy by `c11/hooks.py`).
- **`auto/params.mjs`, for C13**: `schema()` sets the module variable `cols = {}` and then awaits the query that fills it. Actors run in parallel, so a second caller sees the empty object, takes it for the finished schema and drops the variants of its route: the first route with a parameter loses checks at random. Fix: fill a local `const all = {}` and write `cols = all` after the query. `c11/hooks.py` applies exactly this to a test copy; with it `auto-get` passes and the 16 missing checks of `/admin/products/{id}` are back.
- **`reverse`, when `console/support/ledger_reverse.ts` (C7) is merged**: in `purchases/support/ledger.ts` replace the function by `export { reverse } from '../../console/support/ledger_reverse.js'` and keep the document names (`EXPENSE` is now the fourth). On `migration/integration` the function is already replaced: at the merge check that a soft-deleted expense gives no source, as Laravel does.
- `run.sh` needs `libfaketime` on the machine (`apt-get install libfaketime`, or `C11_FAKETIME=<path>`); without it the step fails by name, it is not skipped.

## 9. Ported services
| PHP | TypeScript (`server/app/purchases/`) | proof |
|---|---|---|
| `ExpenseController::{index,markPaid,destroy,updateScope}`, `TrashController::{restore,purge}` for expenses, `FinancialAttachmentController::expense`, `ExpenseTypeController::*` | `expenses/index.ts`, `expenses/actions.ts`, `expenses/types.ts` | scenarios, pages |
| `ExpenseTotals`, `ExpenseScope`, `Books::recordExpense` and its reversal | `expenses/index.ts`, `expenses/scope.ts`, `expenses/posting.ts` | scenarios, pages |
| `BooksPeriod::{describe,resolve,reason}` for expense corrections | `expenses/books_period.ts` | scenarios, pages |
| `SaudPurchases`, `SupplierBillRows`, `SupplierBillOverlap` | `expenses/supplier_purchases.ts` | pages, scenarios |
| `BoutiqueHolds::{heldOn,payNow,paying,withhold}` (for paying a sheet) | `expenses/sheets.ts` | scenarios |
| `PurchaseOrderTotals::*` | `support/totals.ts` | 12 500 vectors + scenarios |
| `PurchaseOrders::{nextNumber,defaultSupplierId}`, `PurchaseUnits::*`, `Vat::{enabled,rate}` | `support/purchase_orders.ts`, `support/settings.ts` | scenarios, pages |
| `StockPurchases::create` | `support/purchase_orders.ts` | scenarios |
| `GoodsReceipts::*` | `support/goods_receipts.ts` | 9 000 vectors + scenarios |
| `SupplierInvoices::*`, `SupplierInvoice` model methods | `support/supplier_invoices.ts` | scenarios |
| `SupplierPayments::*` | `support/supplier_payments.ts` | vectors + scenarios |
| `SupplierSettlements::*` | `support/settlements.ts`, `support/settlement_open.ts` | vectors + scenarios |
| `SupplierBillMode::*`, `SupplierBillNature::*` | `support/bill_mode.ts` | vectors + scenarios |
| `SupplierBillState::{of,scope}`, `SupplierBillView::*` | `support/bill_view.ts` | pages |
| `Ledger::reverse` (on C3's `post`) | `support/ledger.ts` | scenarios |
| `LocalName::apply`, `NameTransliterator::{isLatin,toArabic}` | `support/names.ts` | 5 000 vectors |
| `Sheet::rows` with PhpSpreadsheet's readers | `support/sheet.ts`, `support/sheet/*` | 5 455 files + 2 613 CSV formulas |
| `SafeAttachment::*`, `RealAttachment` | `support/attachment.ts`, `support/text_type.ts` | 2 795 vectors + scenarios |
| libmagic's test for text | `support/plain_text.ts` | about 4 200 vectors |
| `DocumentRenderer::generic`, `DocumentPaper::{forPurchase,forGrn,forSupplierInvoice}`, `Theme`, `Color`, `Paper`, `Digits::western` | `paper/*` | HTML byte-equal |
| `Demo::{suppliers,products,reorderSuggestions}`, `ImageVariants::url` | `suppliers.ts`, `products.ts`, `orders.ts` | pages |
| `ImportSession`, `Pagination::meta`, `Storage::store/response` for the private disk | `import.ts`, `http.ts` | scenarios |

Not ported here: `ExpenseController::store` (L-T5B, `t2/expense.ts`) and `admin.expenses.xlsx` (C2).
