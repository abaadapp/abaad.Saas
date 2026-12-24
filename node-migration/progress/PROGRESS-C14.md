# PROGRESS C14 — products

1. **Updated:** 2026-12-24 06:29 UTC · code head **`929da52d5`** (nothing under `server/` changed since; later commits touch the test tool and this report).
   Integration round 3, all on that sha: C1 `bc02b42f0` merged (through `eca4e5b07`) with real parameters · #471 product purge refusals · ids beyond bigint · `hash-wasm` removed · C7 `reverse` used (its `ledger_reverse.ts` and `ledger_sources.ts` taken unchanged from `migration/c7-finance`) · parallel scenarios compared as sets.
   Integration round 4 (INBOX 22:40) measured an older head (582 scenarios). Against `929da52d5`, already inside `migration/integration` through `31e0f687`:
   | Item | State |
   |---|---|
   | Five C1 callers | done in `929da52d5` |
   | `purge/` 500 since #471 | done in `929da52d5` (product side) |
   | Product id beyond bigint | done in `57ac9fcc` |
   | Table order in parallel scenarios | done in `929da52d5` |
   | `hash-wasm` | removed in `929da52d5`. `node:crypto` has no xxHash, so `support/xxh128.ts` replaces it with no dependency (see 7) |
   | One flash | cause not proven: C13 did not record which scenario. Two ways it could happen are closed: the two parallel boutique scenarios compared the winner's flash (`929da52d5`), and `c14/world.mjs` picked a session by `last_activity`, which cannot tell two logins in one second apart (this commit; same flaw L-T5B found in `2c50e2101`) |

   INBOX read again at 2026-12-24 06:23 UTC (coordination `9370ba643`): no new line. C1's branch is ahead only by its merge of main; its validation code equals this branch's.

   Check of `56f6240c`: a sample only, 40 write scenarios and 78 page comparisons, 0 different. The full suite is left to C13's round 5.

2. **Done (verified)** — 85 of the 88 `/admin/products/*` routes are registered from the manifest in `start/routes_c14.ts`. The other three belong to others: `products.xlsx` (C2), `products.exportPdf` and `products.export.pdf` (C15).
   Of the 85, **77 are ported in full**; **8 answer 404 exactly as Laravel does today** because what they serve sits behind accounting policies that ship with `available=false` (see 4).
   | Check (live Laravel vs Node, one DB snapshot) | Result |
   |---|---|
   | `c14/writes.mjs` — reply incl. JSON body, session row, every table and column (ledger, stock, `activity_logs`), LiveStamp key, files on disk | 591 scenarios, 0 different |
   | `c14/pages.mjs` — index, create, show, edit, stock-feed, seasons, boutiques (index, page, sales, summary); 18 actors, ar/en, HTML/XHR | 1,494 comparisons, 0 different |
   | `c14/exports.mjs` — Excel round-trip file, every XML part byte by byte | 72 requests, 0 different |
   | `c14/services.mjs` — spreadsheet reader vs PhpSpreadsheet | 2,839 files, 0 different |
   | `c14/services.mjs` — image engine vs GD (pixels, resize, orientation, WebP/JPEG bytes, pixel fingerprint) | 114 images, 0 different |
   | `c14/services.mjs` — xxh128 vs PHP | 415 lengths, 0 different |
   | `c14/services.mjs` — constants and accounting policies still as shipped | 0 different |
   | `c14/mutate.mjs` | 230 mutants: 219 killed, 0 survived, 11 equivalent (reason written beside each in `c14/mutants.mjs`) |
   - Categories (incl. card image), add-ons, variants, recipes, boutique parts, product create/update/quick/bulk/duplicate/toggle/delete/restore/purge, gallery uploads, seasons and reminders, import (upload, preview, remap, confirm, cancel, undo), Excel export, boutiques (list, page with statement and ledger, create, edit, delete, product links, sales list, summary, order detail, settlement, piece payment, credit refund, return review, claim receipt, claim offset).
   - Concurrency: two edits of one product, edit versus two sales (shelves, total, movements and ledger agree), two settlements of one month, two refunds, two claim receipts, two uploads to the last gallery slot, two import undos.

3. **In progress / next:** nothing open in my scope. Next, if wanted: the logic behind the boutique policies once the accountant approves them.

4. **Not complete / debt**
   - **8 boutique routes ported as shipped only:** `agreements.store`, `agreements.end`, `movements`, `holds.pay|release|review`, `sales.invoice`, `invoiceReview`. They return Laravel's 404 (or 403) today. If rows written only under an unapproved policy exist, a named 501 replaces the 404: `boutique_sheet_holds` rows (the three `holds` routes, the boutique page, piece payment, return review and offset), sale-accrual marks (settlement, return review), `boutique_invoice_lines` rows (`sales.invoice`, `invoiceReview`). `c14/services.mjs` fails the day a policy becomes available.
   - Reachable 501, by name: import of ODS, Gnumeric, Excel 2003 XML, SYLK, HTML, BIFF5 files, and of a formula cell with no stored result; Excel export from a support session (limit of C2 `open`).
   - Known differences: `docs/LARAVEL-DIFFERENCES.md` § C14. 403/404 pages: shared piece from T12, waiting for the merge (INBOX 15:30).
   - Scenarios that compare status and DB rows only (Laravel 500 debug page, or a race with either winner): marked `statusOnly` in `c14/scenarios/`.
   - Image parity is proven against system libgd 2.3.3. PHP's bundled GD may give other bytes and other fingerprints: check `gd_info()` on production before cut-over.
   - `run-all.sh` (one full run, 44 min): 13 steps pass, 3 fail.
     - `t5a`, 36 of 1,211: **12 were real defects of mine** (an id above 18 digits on product show/edit gave 500, Laravel gives 404), fixed and now covered by `c14` scenarios `id/*`; 2 are a shared-code difference (see 7); 22 are old expectations that a case answers 501 or is unregistered (images, English category names, non-numeric ids, `seasons`, `xlsx`).
     - `t5b`: only the `N` group, which expects 501 for product images, composition drafts and boutique links. These are ported now, so the group is obsolete.
     - `auto-get`, 7 routes: a non-numeric id (`abc-zzz`) matches no Node route, so AdonisJS answers its own 404 page (C4 declares the same); the 409 page of the Excel export differs only in the server's own port.
     - I did not edit any of these tests or baselines; see 8.
   - **Laravel reference:** main v6.747 is not merged into this branch. For the numbers above the test copy of `laravel-ref` (and `lang/en.json`) carried the `app/` and `lang/` changes of `migration/nodejs`. Against this branch's own older PHP, the two `purge/مكوّنٌ في وصفة` scenarios will differ until main is merged.
   - `run-all.sh` was run before the C1 merge and has not been repeated after it.

5. **Measured speed:** about 5 h of work for 85 routes including the test tools; the write suite takes about 6 min, pages 2 min, all mutants about 8 min.

6. **Findings in Laravel** (matched, not fixed; details in the C14 section of LARAVEL-DIFFERENCES)
   - **Security, low:** a product or category name starting with `=` is written to the Excel export as a live formula. Node writes it as text.
   - After a photo upload the Arabic screen says "Image added" in English (`trans_choice` has no Arabic line).
   - The pixel fingerprint includes image density and PNG filters, so the same picture in another format is rarely recognised.
   - `variants` with `active: null` and `recipe` with empty wastage answer 500 instead of 422.

7. **Needs from others**
   - **`hash-wasm` removed.** Laravel stores `hash_file('xxh128', …)` in `image-fingerprints/{shop}/index.json`, and `node:crypto` has no xxHash at all. `support/xxh128.ts` (80 lines, no dependency) replaces it: 415 input lengths equal to PHP's `hash('xxh128')`, and the 114-image check still passes.
   - **#471 customer papers: fixed by C8 in `2934cc81b`, not by C14; please do not assign it here again.** My earlier note that it was open was out of date: I read `migration/integration`, not C8's branch.
   - **For C13, owner's request: take `2934cc81b` into the next round (6) and check it against Laravel.** It is on `migration/c8-orders` only. Round 5's code (`e5f285093`, merged 06:09 UTC) is older than the fix (06:17 UTC), so round 5 cannot prove it. A trial merge of `migration/c8-orders` into `migration/integration` has no conflict, and the integration branch already holds the PHP of #471. Scenario to look at: `customer/محو من له فاتورة` in `c8/`. By reading, the Node order (lock, "restored a moment ago", three tables, message) equals `TrashController`; I did not run it. C8's scenario uses one customer with an invoice; a customer with only a payment, or only a payment link, has no scenario of its own.
   - **All workers using `auto/lib.mjs`:** a plain JSON reply to an XHR request is parsed as an Inertia page with no component, and nothing in it is compared. C14 had this hole and closed it in `c14/world.mjs` (`fetchPage`); suites that compare JSON endpoints should check for the same.
   - **C4 (`server/app/settings/http.ts`, `normalisedUrl`):** `parseStr` turns `?a.b=1` into `?a_b=1` in the page `url`; Laravel keeps the dot. `t5/php.ts` `normalizeQueryString` already does it right.

8. **Hooks needed in shared files** (`c14/hooks.py` applies them to a test copy)
   - `server/start/routes.ts`: add `import './routes_c14.js'`; remove the T5A/T5B product lines listed literally in `OLD` in `c14/hooks.py`.
   - `server/package.json`: add `sharp` (0.35.x) only. `hash-wasm` is **no longer used** (see 7).
   - Test reference `laravel-ref/.env`: `IMAGES_GATE_MAX_LOAD=100000`, `IMAGES_GATE_AVAILABLE_MB=1`, `IMAGES_GATE_MIN_DISK_MB=0`, `IMAGES_RESERVE_MB=0`, so server load does not postpone image work on one side only. Test copy only, never production.
   - `run-all.sh`: `bash c14/run.sh --mutants`.
   - Owner of T5: retire the 501 expectations in `t5a/run.mjs` (`R-nondecimal-501`, `R-en-lexicon-501`, `R-images-501`) and the `N` group in `t5b` for product routes, once `routes_c14.ts` is wired.
   - `auto/baseline/get-parity-known-diffs.json`: the 7 product routes above.

9. **Ported services** (`server/app/products/`)
   - `support/gd.ts` GD 2.3.3 operations · `support/image_store.ts` ImageFingerprints, ImageVariants, ImageGate, ImageMemory, ImageState, StoreImageUpload · `images.ts` ProductImages.
   - `support/sheet/*` Sheet reader (CSV, XLSX, XLS) · `support/import_plan.ts`, `import.ts` ProductImportExport · `export.ts`.
   - `support/stock.ts` StockLedger::note, StockLosses · `support/catalog.ts` ProductAddons · `support/boutique_money.ts` BoutiqueMoney · `support/boutique_history.ts` BoutiqueHistory · `support/boutique_sales.ts`, `support/boutique_report.ts` BoutiqueSales · `support/boutique_sheets.ts` Boutiques::statement/settle, BoutiqueDues::statement/pay/refund/credits, BoutiqueReturns::review/receipt/offset · `support/season_cycle.ts`, `support/season_sales.ts` Seasons.
