# PROGRESS C14 — products

1. **Updated:** 2026-12-25 10:20 UTC · code head: this commit, on `migration/integration` `67a4eede9`.

   **After C13's `images:optimize` (`67a4eede9`):** pages 1,494, exports 72, writes 832, the sheet reader and the other services: 0 different on that merge.
   - Review of `image_store.ts` against `ImageState`, `ImageGate`, `ImageMemory`, `ImageVariants`: C13's changes agree with Laravel. One difference found, in C14's own older code: the lock of `missed.json` was given up after 2 seconds, Laravel waits for it. When held longer, the recovery kept the marker (shown by a new case that failed before the fix); a missed upload could also go unrecorded, from reading only. Fixed: that lock is waited for without a limit.
   - `c14/images.mjs`: the new case, and the seed now writes the products it needs (it stopped in a database where shop 5 has none). 22 cases, 0 different, 445 files byte for byte.
   - After the fix: `upload` and `image` 57 scenarios, 0 different; the 15 image mutants: 14 killed, 1 equivalent. Two mutants had to follow C13's new lines; all 301 match. The full writes suite and the other mutants were not run again after this fix.

   **Section suites on the integration head (owner, 12-25), Laravel at main `4d959ddb8`:** pages 1,494, exports 72, writes 832, sheet reader and the other services: 0 different. Sheet mutants 62: 61 killed, 1 equivalent. General mutants 301: 288 killed, 0 survived, 13 equivalent with their reasons; one of them had to follow C13's new `consigned()` line first. Conversations (528) not rerun: nothing of theirs changed.

   **`images:optimize`:** C13's, in `67a4eede9` on `migration/integration`. Nothing done here.

   **Round 10 (C13, 12-25): three points.**
   - Column descriptions in XLSX: C11's reading was right, both were real differences. `hidden`/`collapsed` now follow Laravel (any number but `0`, else only `true`/`TRUE`), and a described column after 16,384 makes the file unreadable, with or without rows and before the size limits. 7,455 files, 0 different.
   - Can a normal program write it? Not expected: Excel writes `1`, LibreOffice `true`/`false`, both already read correctly, and neither has a column after 16,384. This is from knowledge of the formats, not from files saved by those programs here.
   - `boutique/صفحتُه`: neighbouring sheets of one month are compared in either order, months in their real order. Checked by changing Node's ORDER BY: either order inside a month passes, months reversed fails. That last check first passed, because all the scenario's sheets were in one month; it now has sheets of two other months.
   - Full writes suite: 832 scenarios, 0 different. Sheet mutants: 63, 61 killed, 1 equivalent, 1 survived. The survivor was a workaround in `sheet/index.ts` for `\\"` after spaces, made useless when the shared check was corrected in `e7e1d8fb1`; workaround and mutant removed, reader rerun: 7,455 files, 0 different.
   - `import/أعمدةُ الفروع` failed in 2 of 3 `import/*` runs after that: the bell's low-stock alerts are ordered by quantity only (`Demo.php`), and two pieces have 6 left. The runner now accepts either order for neighbouring low-stock alerts with the same quantity, and only those. After it, `import/*` and `boutique/صفحتُه` (59) ran four times, 0 different; the full suite was not run again after this change of the runner. Other sections' runners can meet the same tie.

   **Round 9 (C13, 12-25): both red items fixed.**
   - Sheet reader, `extra-0052`/`extra-0053`: a cell addressed in row 0 (`A0`), new samples of C11's; not spoiled workbooks. No normal spreadsheet program writes such an address, so no merchant file is expected to hold it. Laravel accepts the address, checks the value and leaves the cell out of the table; Node now does the same. 23 more samples of odd addresses found two neighbours, fixed too: `B01` (stretches the table, its value is not read) and `$B1` (refused). 7,005 files, 0 different; the 7 mutants on the changed lines killed (the other 50 not rerun).
   - `accrual/*`: the setup now writes the three boutique accounts when they are missing, instead of relying on what ran before. New scenario for a shop with no chart of accounts. 128 scenarios, 0 different, in the usual database and again with the whole chart of both shops deleted first. C12's order itself was not replayed here.
   - `import/*`: 56 scenarios, 0 different after the reader change. The full 828 were not rerun; left to C13's round.

   **Excel export from a support session (C2, 12-24):** it already worked; my "reachable 501" note was out of date. One real difference is fixed: the activity line now names the platform manager (`e.impersonator`, C2's `open`). `node c2/support_exports.mjs --only products.export.xlsx`: 72 checks, 0 wrong. Import formats: no 501 left since `7016c4c2e`.

   **Monthly boutique sheet when shares were booked on the day of sale (owner, 12-24): ported, policy still closed.** `boutique_sale_accrual` is not opened anywhere. The sheet and the return note read the marks the policy leaves on the rows, so both are checked by writing those marks in the test database. `c14/scenarios/accrual.mjs`: 124 scenarios (shop 5 and an ordinary shop, both roundings), 0 different; 18 mutants, 17 killed, 1 equivalent. The 166 older boutique, rounding and shop 5 scenarios were run again: 0 different in behaviour; two showed a clock that ticked between the two systems, and the runner now allows that for the moment of writing only. The three named 501 (`boutique sale accrual`, `boutique invoice accrual`) are gone. C8 runs its journeys with all 13 policies open in a throwaway copy.

   **Platform conversations, 13 rows (owner, 12-24): done, 528 scenarios, 0 different, 1 declared.** 217 conditions in the generated code flipped one by one: 210 killed, 0 survived, 7 without effect (`c14/conversations/equivalents.json`); the last ones after a rerun of the classes that had survivors. Support: `/super-admin/conversations*` ×7. Sales: `/super-admin/crm/conversations*` ×6. Controllers and services are generated from Laravel with C16's generator into `server/app/t11/gen/generated`; registered in `start/routes_c14.ts` behind the platform chain of C12 and C16. Checked with `c14/conversations/run.sh`; WhatsApp and the paid assistant are a stub on 127.0.0.1 with a synthetic key, nothing leaves the machine.
   - Access first: every route × super admin, sales staff, shop owner, manager, cashier, visitor, support session × page and JSON. Sales staff open the sales threads and their files only; a file is read only through its own thread; suspended staff are refused.
   - One declared difference: `assign` without its field (ج١٤-٩).
   - Based on `migration/integration` `7c791beed` plus C16's `9172510ae`, merged into this branch.

   **Branch supply requests, `/admin/inventory/supply*` (6 rows, given to C14 by the owner on 12-24): done.** `server/app/products/supply.ts`, registered in `start/routes_c14.ts`, on L-T5B's `t5f/transfers.ts` (`create`, `linesOf`). Index, page, request, approve (one approved transfer per supplying branch), reject, cancel. `c14/scenarios/supply.mjs`: 68 scenarios, 0 different: roles and branch assignment, plans without the feature, filters, every refusal, two presses with one key, two requests and two approvals at once. 49 mutants: 48 killed, 0 survived, 1 equivalent.
   Integration round 3, on `929da52d5`: C1 `bc02b42f0` merged (through `eca4e5b07`) with real parameters · #471 product purge refusals · ids beyond bigint · `hash-wasm` removed · C7 `reverse` used (its `ledger_reverse.ts` and `ledger_sources.ts` taken unchanged from `migration/c7-finance`) · parallel scenarios compared as sets.
   Integration round 4 (INBOX 22:40) measured an older head (582 scenarios). Against `929da52d5`, already inside `migration/integration` through `31e0f687`:
   | Item | State |
   |---|---|
   | Five C1 callers | done in `929da52d5` |
   | `purge/` 500 since #471 | done in `929da52d5` (product side) |
   | Product id beyond bigint | done in `57ac9fcc` |
   | Table order in parallel scenarios | done in `929da52d5` |
   | `hash-wasm` | removed in `929da52d5`. `node:crypto` has no xxHash, so `support/xxh128.ts` replaces it with no dependency (see 7) |
   | One flash | cause not proven: C13 did not record which scenario. Two ways it could happen are closed: the two parallel boutique scenarios compared the winner's flash (`929da52d5`), and `c14/world.mjs` picked a session by `last_activity`, which cannot tell two logins in one second apart (this commit; same flaw L-T5B found in `2c50e2101`) |

   **INBOX 2026-12-24 11:57 (#476, #480): done.** `migration/nodejs` (main v6.753) and `migration/c11-purchases` merged into this branch, `laravel-ref` and `lang/en.json` re-synced, no new migration.
   - `products/support/sheet/index.ts` (`readSheet`) stays the one door for imports. Rules of #476: no formula evaluated (stored result, else its text), 10 MB, 200 MB uncompressed, 50,000 rows, 100 columns, Laravel's own refusal messages; ODS and Excel 2003 XML are read, SYLK is refused, HTML and Gnumeric are not opened as spreadsheets.
   - XLS (incl. BIFF5), ODS and XML 2003 rows come from C11's reader, with its limits and formula code. CSV and XLSX stay C14's, because C11's differ from PhpSpreadsheet on part of my samples (see 7).
   - #480: names starting with `=` are now in the export check; every XML part, cell types included, equals Laravel.

   **Owner's request (shop 5, boutiques open): checked with synthetic data only, 0 different.** `c14/scenarios/shop5.mjs`, 15 scenarios as shop 5's admin with `boutiques_enabled` and `boutique_components_enabled` on: boutique create, edit, delete and its refusal, linking products, pages, sales list, summary and order, settlement, piece payment twice, another shop sees nothing; import of XLSX, XLS and CSV with a boutique piece, then undo, and into the second branch; photo upload and removal; stock by quick edit and by the form. The routes behind unapproved accounting policies answer 404, as in Laravel. No policy was enabled. **Production was not read:** which switches shop 5 has there is taken from the code and the owner's message, not verified.

   **`boutique_line_rounding` switched on (asked through C13, INBOX-FROM-C13 section 1): 0 different.** `c14/scenarios/rounding.mjs`, 6 scenarios on shop 5 and the same 6 on an ordinary shop, rate 12.35 % on 1.115 and 3.345: settlement and piece payment, credit refund, claim receipt and offset, return charged to the boutique, a month settled before the switch and again after it, and the switch turned on before the month's first settlement. Every table and journal line compared. A mutant that reads the policy as off is killed on each shop.
   Correction: commit `7016c4c2e` said shop 5's settlement was checked with this policy on. It was not (wrong setting key, so the policy stayed off); the scenarios above replace it.

   **Customer held by one financial paper (read from C8's branch, not rerun here):** C8 added three purge scenarios, a receipt alone, a payment link alone and an invoice alone: refused as in Laravel, customer and paper kept, 4 of 4 mutants killed. They are in C13's round 7 commit (`f505bef43`); C13's own result is not published yet.
   **Customer import over the limits:** C8 now catches `TooLarge` (`59a3b2d3d`; its report: import 39 of 39, mutants 18 of 18). That commit is **not** in round 7, so round 7 will still show 500 there; it needs round 8.

   **C13, 24 Dec 17:40 (headers ignored on successful writes):** correct, my runner did that. The exception is removed; all 704 write scenarios run again with headers compared: 0 different. The check was tried with a changed `Cache-Control` in Node and it fails, as it should. No mutant had been excused because only a header changed.
   The test tool now compares the message after every step, not only after the last one; a surviving mutant showed the gap.

2. **Done (verified)** — 85 of the 88 `/admin/products/*` routes are registered from the manifest in `start/routes_c14.ts`. The other three belong to others: `products.xlsx` (C2), `products.exportPdf` and `products.export.pdf` (C15).
   Of the 85, **77 are ported in full**; **8 answer 404 exactly as Laravel does today** because what they serve sits behind accounting policies that ship with `available=false` (see 4).
   | Check (live Laravel vs Node, one DB snapshot) | Result |
   |---|---|
   | `c14/writes.mjs` — reply incl. JSON body, session row, every table and column (ledger, stock, `activity_logs`), LiveStamp key, files on disk | 704 scenarios (68 of them supply), 0 different |
   | `c14/pages.mjs` — index, create, show, edit, stock-feed, seasons, boutiques (index, page, sales, summary); 18 actors, ar/en, HTML/XHR | 1,494 comparisons, 0 different |
   | `c14/exports.mjs` — Excel round-trip file, every XML part byte by byte | 72 requests, 0 different |
   | `c14/services.mjs` — spreadsheet reader vs PhpSpreadsheet | 6,286 files, 0 different (147 of them hold a number of 1e15 or more that Node carries as text) |
   | `c14/services.mjs` — image engine vs GD (pixels, resize, orientation, WebP/JPEG bytes, pixel fingerprint) | 114 images, 0 different |
   | `c14/services.mjs` — xxh128 vs PHP | 415 lengths, 0 different |
   | `c14/services.mjs` — constants and accounting policies still as shipped | 0 different |
   | `c14/mutate.mjs` | 283 mutants: 271 killed, 0 survived, 12 equivalent; the 234 older ones were not rerun after supply (reason written beside each in `c14/mutants.mjs`) |
   | `c14/mutate_sheet.mjs` — the import reader | 52 mutants: 51 killed, 0 survived, 1 not measurable (PHP runs out of memory on that file) |
   - Categories (incl. card image), add-ons, variants, recipes, boutique parts, product create/update/quick/bulk/duplicate/toggle/delete/restore/purge, gallery uploads, seasons and reminders, import (upload, preview, remap, confirm, cancel, undo), Excel export, boutiques (list, page with statement and ledger, create, edit, delete, product links, sales list, summary, order detail, settlement, piece payment, credit refund, return review, claim receipt, claim offset).
   - Concurrency: two edits of one product, edit versus two sales (shelves, total, movements and ledger agree), two settlements of one month, two refunds, two claim receipts, two uploads to the last gallery slot, two import undos.

3. **In progress / next:** nothing open.

4. **Not complete / debt**
   - **8 boutique routes ported as shipped only:** `agreements.store`, `agreements.end`, `movements`, `holds.pay|release|review`, `sales.invoice`, `invoiceReview`. They return Laravel's 404 (or 403) today. If rows written only under an unapproved policy exist, a named 501 replaces the 404: `boutique_sheet_holds` rows (the three `holds` routes, the boutique page, piece payment, return review and offset), `boutique_invoice_lines` rows (`sales.invoice`, `invoiceReview`). `c14/services.mjs` fails the day a policy becomes available.
   - Known differences: `docs/LARAVEL-DIFFERENCES.md` § C14. 403/404 pages: shared piece from T12, waiting for the merge (INBOX 15:30).
   - Scenarios that compare status and DB rows only (Laravel 500 debug page, or a race with either winner): marked `statusOnly` in `c14/scenarios/`.
   - Image parity is proven against system libgd 2.3.3. PHP's bundled GD may give other bytes and other fingerprints: check `gd_info()` on production before cut-over.
   - `run-all.sh` (one full run, 44 min): 13 steps pass, 3 fail.
     - `t5a`, 36 of 1,211: **12 were real defects of mine** (an id above 18 digits on product show/edit gave 500, Laravel gives 404), fixed and now covered by `c14` scenarios `id/*`; 2 are a shared-code difference (see 7); 22 are old expectations that a case answers 501 or is unregistered (images, English category names, non-numeric ids, `seasons`, `xlsx`).
     - `t5b`: only the `N` group, which expects 501 for product images, composition drafts and boutique links. These are ported now, so the group is obsolete.
     - `auto-get`, 7 routes: a non-numeric id (`abc-zzz`) matches no Node route, so AdonisJS answers its own 404 page (C4 declares the same); the 409 page of the Excel export differs only in the server's own port.
     - I did not edit any of these tests or baselines; see 8.
   - **Laravel reference:** the test copy equals this branch's own PHP (main v6.753).
   - `run-all.sh` was run before the C1 merge and has not been repeated after it.

5. **Measured speed:** about 5 h of work for 85 routes including the test tools; the write suite takes about 6 min, pages 2 min, all mutants about 8 min.

6. **Findings in Laravel** (matched, not fixed; details in the C14 section of LARAVEL-DIFFERENCES)
   - **New with #476, affects every import:** a small XLSX is refused as "over the limit" when column widths are set past column 100. The read filter is asked about each such column in each row and counts the question as an extra cell: widths to column 150 and 21 rows are enough. Widths set to the very last column are accepted. **Fix ready, not merged, no pull request:** branch `claude/upbeat-fermat-15gt0c`, commit `6469fd7d5`, from main. It trims the column descriptions at column 100 before the library reads them; cells and every limit are counted as before. 13 new tests (12 fail without it), 114 import-related Laravel tests pass; the whole Laravel suite was not run. Of 3,783 sample files only the 10 with widths past column 100 read differently. When it is merged, `describe` in `support/sheet/xlsx.ts` needs the same change. (ج١٤-٨; C11-13 and C11-14 are two more of the same change.)
   - The export formula finding is fixed in main (#480).
   - After a photo upload the Arabic screen says "Image added" in English (`trans_choice` has no Arabic line).
   - The pixel fingerprint includes image density and PNG filters, so the same picture in another format is rarely recognised.
   - `variants` with `active: null` and `recipe` with empty wastage answer 500 instead of 422.

7. **Needs from others**
   - **C16 / C13, edits in C16's folder** (needed to serve these rows; C16 was told): `c16/gen/roots.php`, `t11/gen/controller.ts`, `serve.ts`, `runtime/{paginator,ext,facades}.ts`, and `generated/` rebuilt. On a merge conflict in `generated/`, join `roots.php` and run `bash c16/gen/generate.sh`; do not merge the generated files by hand.
   - **T12 guard:** the maintenance page for sales staff right after login does not send `clearHistory` and keeps the mark in the session; Laravel clears it once.
   - **Shared error handler:** a URL no route matches, asked as JSON, answers AdonisJS's own JSON (`E_ROUTE_NOT_FOUND` with a stack in development); Laravel answers `The route … could not be found.`
   - **L-T5B (`t5f/transfers.ts`), found while building on it; not edited by me:**
     - A plan without `enterprise_transfers`: Laravel's `plan` middleware answers 403 before the controller on store, approve, prepare and dispatch. C4's `merchant` does not run that middleware, so Node goes on to the controller and redirects. I put the check in my own handlers; the general place would be C4's `merchant` with `CheckPlanFeature::ROUTES`.
     - `?status[]=x` and `?branch[]=1`: array values reach the page as `{"m":{},"next":1}`, and `(int) ['1']` is 1 in PHP.
     - A refused store asked as JSON: Laravel redirects and still keeps the old input; Node drops it.
     - The first two are read from the code (same lines as mine before I fixed them), not measured on the transfer routes.
   - **C11 (`purchases/support/sheet.ts`, supplier import):** compared with PhpSpreadsheet on my samples, before I kept my own CSV and XLSX code:
     - XLSX: part names are matched case-sensitively, so a file whose link says `Sheet1.xml` for `sheet1.xml` is refused; ISO dates (`t="d"`), CDATA, unknown error codes and malformed XML also differ; column widths do not count towards the limit.
     - CSV: 81 of 2,504 random files differ (a quoted field after a line break when the delimiter is a space, an unclosed quote at the end of the file).
     - `text_type.ts`: a file starting with two or more blanks or line breaks and then `\"` is refused; Laravel reads it.
     - C11 can call `readSheet` instead; it returns the same rows plus the sheet names.
   - **`hash-wasm` removed.** Laravel stores `hash_file('xxh128', …)` in `image-fingerprints/{shop}/index.json`, and `node:crypto` has no xxHash at all. `support/xxh128.ts` (80 lines, no dependency) replaces it: 415 input lengths equal to PHP's `hash('xxh128')`, and the 114-image check still passes.
   - **#471 customer papers: fixed by C8 in `2934cc81b`, not by C14; please do not assign it here again.** My earlier note that it was open was out of date: I read `migration/integration`, not C8's branch.
   - **For C13, owner's request: take `2934cc81b` into the next round (6) and check it against Laravel.** It is on `migration/c8-orders` only. Round 5's code (`e5f285093`, merged 06:09 UTC) is older than the fix (06:17 UTC), so round 5 cannot prove it. A trial merge of `migration/c8-orders` into `migration/integration` has no conflict, and the integration branch already holds the PHP of #471. Scenario to look at: `customer/محو من له فاتورة` in `c8/`. By reading, the Node order (lock, "restored a moment ago", three tables, message) equals `TrashController`; I did not run it. C8's scenario uses one customer with an invoice; a customer with only a payment, or only a payment link, has no scenario of its own.
   - **All workers using `auto/lib.mjs`:** a plain JSON reply to an XHR request is parsed as an Inertia page with no component, and nothing in it is compared. C14 had this hole and closed it in `c14/world.mjs` (`fetchPage`); suites that compare JSON endpoints should check for the same.
   - **C4 (`server/app/settings/http.ts`, `normalisedUrl`):** `parseStr` turns `?a.b=1` into `?a_b=1` in the page `url`; Laravel keeps the dot. `t5/php.ts` `normalizeQueryString` already does it right.

8. **Hooks needed in shared files** — `c14/conversations/run.sh` needs c4, c9 and c16 hooks and C16's stubs, so it is a step of its own beside `c14/run.sh`; it runs the hooks itself — (`c14/hooks.py` applies them to a test copy)
   - `server/start/routes.ts`: add `import './routes_c14.js'`; remove the T5A/T5B product lines listed literally in `OLD` in `c14/hooks.py` (two of them changed in `migration/nodejs`; the list is updated).
   - `server/package.json`: add `sharp` (0.35.x) only. `hash-wasm` is **no longer used** (see 7).
   - Test reference `laravel-ref/.env`: `IMAGES_GATE_MAX_LOAD=100000`, `IMAGES_GATE_AVAILABLE_MB=1`, `IMAGES_GATE_MIN_DISK_MB=0`, `IMAGES_RESERVE_MB=0`, so server load does not postpone image work on one side only. Test copy only, never production.
   - `run-all.sh`: `bash c14/run.sh --mutants`.
   - Owner of T5: retire the 501 expectations in `t5a/run.mjs` (`R-nondecimal-501`, `R-en-lexicon-501`, `R-images-501`) and the `N` group in `t5b` for product routes, once `routes_c14.ts` is wired.
   - `auto/baseline/get-parity-known-diffs.json`: the 7 product routes above.

9. **Ported services** (`server/app/products/`)
   - `support/gd.ts` GD 2.3.3 operations · `support/image_store.ts` ImageFingerprints, ImageVariants, ImageGate, ImageMemory, ImageState, StoreImageUpload · `images.ts` ProductImages.
   - `support/sheet/*` Sheet reader (CSV, XLSX; XLS, ODS and XML 2003 through C11's) · `support/import_plan.ts`, `import.ts` ProductImportExport · `export.ts`.
   - `support/stock.ts` StockLedger::note, StockLosses · `support/catalog.ts` ProductAddons · `support/boutique_money.ts` BoutiqueMoney · `support/boutique_history.ts` BoutiqueHistory · `support/boutique_sales.ts`, `support/boutique_report.ts` BoutiqueSales · `support/boutique_sheets.ts` Boutiques::statement/settle, BoutiqueDues::statement/pay/refund/credits, BoutiqueReturns::review/receipt/offset · `support/season_cycle.ts`, `support/season_sales.ts` Seasons · `supply.ts` BranchSupply, SupplyRequestController.
