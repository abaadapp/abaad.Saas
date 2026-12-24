# PROGRESS C2 — Report data services and PDF replacement study

## 1. Updated
2026-12-24 06:35 UTC · head: last commit of `migration/c2-reports` · session continued after the 22:40 inbox line.

## 2. Done (verified)
Test copy = this branch at its head + C15's files + `c15/hooks.py` + `c2/hooks.py`; `laravel-ref` re-synced to the same commit (`f5ead077c`).

| Unit | How verified | Counts |
|---|---|---|
| Whole step | `bash c2/run.sh` end to end: seed, map, constants, functions, HTTP, restore | **PASS** |
| All report functions, periods, dashboard figures, list files | `c2/fn.mjs`: same vector to Laravel and to TypeScript, deep compare, clock fixed in every vector | 35 specs, 26,619 vectors, 293,771 rows, **0 mismatches** |
| The same functions on a hostile database (`c2/hostile.php`: random amounts, a tenth of the rows moved to another shop while their references stay) | same oracle | 26,613 vectors, **0 mismatches**; a second, harsher variant found one real difference (section 6), fixed, then 0 |
| Pages, files, refusals, support sessions, link parsing | `c2/http.mjs`, every role × two languages | **5,295 passed, 0 failed**: pages 992, CSV 1,110, workbooks 354, activity-log rows 568, live stamp 916, dashboard 191, others |
| Mutants, services | seeded database, complete run on the final code; the undecided ones on the hostile database | 1,047: **806 + 45 killed, 192 equivalent with a written reason, 4 on switched-off policies, 0 unexplained** |
| Mutants, route guards | `c2/mutate_http.mjs` | **24 of 24 killed** (23 in the complete run; the last one after a fault in my test was fixed: `--bail` left shop 2 on the temporary plan) |
| Route map, seed, PDF study | as before | 133 routes; 8 businesses |

## 3. In progress · Next
**Round after the 22:40 inbox line — state for whoever continues (this list is kept current):**

- [x] Finding 8: `server/app/reports/http.ts` now asks C4's `settings/business.ts` (`loadShop`, `featureMap`, `featureAllowed`, `featureRefusal`, `flagsOf`). `t5/plan` is no longer used by reports.
- [x] Seed: `c2/seed_plans.php`, 17 small shops, one per way a feature opens or closes (plan, no plan, add-on running/ended/cancelled/future, agreement opening/closing, new sealed shop, upgraded, downgraded, `addons_v1` in four forms, grace, malformed old row), each with an owner and an accountant. `c2/http.mjs` groups `PL` (pages) and `PX` (files): 7,096 passed, 0 failed (quick run).
- [x] Clash with C8: see section 7.
- [ ] Verify C8's world and C13's probe on a merged copy; `orders/export-pdf` for Paymob; the 40 status-order differences; type transforms in `c2/run.sh`; mutants of the new gate; full functions, HTTP and `run-all.sh`.

**Answer to the inbox (19:55, 20:05, 20:10)**

1. **PDF.** No second renderer written. All 34 merchant PDF routes that draw a paper from my map are registered and drawn by C15 (`routes_c15.ts`); my report services feed them, and the wiring was tested in a copy with `c2/hooks.py`. Of 15 report/list PDF routes on both servers with C15's own `c15/http.mjs` (330 requests at its commit `8bbaf4c5`): 281 equal, 49 different:
   - `orders/export-pdf`: Node 500 for a shop with a Paymob gateway (`cast encrypted` was missing in C15's runtime). C15's branch has added that cast since; **not re-tested by me**, so this route counts as partial.
   - `finance`, `expenses`, `customers`, `reports/activity`: page count only (3 ≠ 7 for finance). One very long word makes mPDF shrink the whole table until it cannot be read; C15 draws it readable. Already in C15's findings.
   Routes C15 lists as not registered (till receipts, print jobs, `/my/paper`) stay with C5/C8 and are not complete.
2. **Payment links and Paymob refunds: the 501 is gone** from the dashboard and from the orders file. Rows of collected links come from the generated `PaidLinksList`/`AllSalesList` (C15, the same classes C6 uses) through `c2/wiring/paid_links.ts`. `PaymentLinks::awaiting` and `PaymobRefunds::awaiting` existed nowhere, so I ported them (`server/app/reports/payment_links.ts`). Test data: 13 signed notices accepted by Laravel itself, no connection to Paymob. In a tree without C15 the orders file still answers a named 501 for such a shop.
3. **Dashboard.** The later line (20:10) wins: C10 owns the page. `c2/hooks.py` registers mine only where C10 is absent. C10 can import `dashboardPage` (`dashboard_page.ts`) and `snapshot` (`dashboard.ts`).
4. **Mutants.** Counts in section 2. Review file, one line and one reason per mutant: `c2/EQUIVALENT-MUTANTS.md`. The hostile runs were made shortly before the last small edits and are matched to the final code by mutant position.
   The 4 left, by policy: `boutique_invoice_pieces` (`ledger.ts` 160), `boutique_sale_accrual` (195, 204), `boutique_invoice_dues` (221).
5. **Invalid sort in CSV: owner's decision applied.** `sort[]=…` on the orders, expenses and transactions CSV answers 422 with a clear message in the user's language, no file, no log row; a valid sort is unchanged. Recorded as C2-10. The Arabic and English texts are in `c2_controller.ts`, not in `lang/en.json`: that file is Laravel's, and I may not change Laravel. Say so if you want them there.
6. **Trial balance** (C2-8): matched as it is.
7. **`laravel-ref`** re-synced after every merge that brought main, checked by commit id.
8. **Round 3.** The 403 test now compares Laravel's whole page. Order of the filter options: `c2/undefined_order.php` runs Laravel itself under two query plans and gets two orders of the same set, so it is undefined in Laravel and is compared as a set.

**Full `run-all.sh` on the test copy: red (exit 1).** 14 steps pass (t4 71, t4b 85, t4c 28, t2, t3, t3b, t3c, t5-0, t5a, t5b, t5lang, auto-fn, auto-scn, manifest), t12 is skipped outside its slot, two fail:
- `auto-get`: routes of C2 and C15 that the baseline does not know. Of the 400 stored samples (the tool's limit), 380 are the 409 page with the same length on both sides, whose link carries each server's own port; 20 are the bodies of PDF files. No difference in status or page properties among them. The baseline needs regenerating after the merge.
- `t3d`: 2 of 2,510, both from one race ("two lines of one order together, one on each, shop 1"). The request sent to **Laravel** was refused on `quantity`; nothing was half-written. Group X re-run three times on the same copy: 345 of 345 each time. **Cause not proven.** Likely: Laravel reads the order and then its lines without a lock, sees the other request's commit in between and takes it for a changed tax setting. The test does not keep the refusal text, so its owner would need to log it. I changed neither the test nor that route.

## 4. Not complete / debt
- `orders/export-pdf` for shops with Paymob: re-test on C15's current head.
- Orders file with payment links needs C15 in the tree (`c2/hooks.py`), otherwise 501.
- Excel files with an array-shaped sort keep Laravel's 500; the owner's decision named the CSV files only.
- 501 remaining: plan agreements/add-ons (from `t5/plan`).
- Not ported: PhpSpreadsheet import/export templates, `admin.reports.xlsx`.
- "Equivalent" mutants are a judgement with a written reason, not a measurement. One such rule turned out to be wrong (section 6).
- Supplier-purchase figures for the one shop named in `config/storefront.php`, and an invoice paid fully by loyalty points, are ported but unproven.
- Seed rows written directly, on purpose: unposted journal entries, "legacy" values no door writes today, soft-deleted rows, payment links in the state Laravel stores after creating them, one invoice preparation, two store payment intents, dummy gateway keys. The policy shop uses `AccountingPolicies::fake`.
- Laravel caches the phone-review list for ten minutes; Node computes it on every request.
- History: commit `834117de` contains `c2/pdf/node_modules` (24 MB) by my mistake; the coordinator handles it at merge.

## 5. Measured speed
Backlog 3: ≈ 60 functions in ≈ 15 min after reading. Orders + expenses files: ≈ 10 min. Dashboard statistics: ≈ 10 min.

## 6. Findings in Laravel
C2-1 … C2-10 in `docs/LARAVEL-DIFFERENCES.md`, section C2. C2-10 is the only deliberate difference (owner, 2026-12-23).

Mistakes of mine found in this round, both invisible to the earlier "0 failed":
- Every Excel export must move the shop's live stamp, because `activity_logs` is not a quiet table. Mine did not. Fixed, 916 checks added.
- The boutique column of the products file filtered boutiques by shop; Laravel reads them by id alone. I had listed that mutant as "equivalent, as in Laravel". Fixed, rule removed.

## 7. Needs from others / questions for the coordinator
- **C8 and C13, payment links: who creates them.** C2 creates the paid links of shop 1, through Laravel's own signed webhook. C8 creates its rows in shops 1 and 7 for payments that carry no link. `c8/world.mjs` takes the first 12 payments of shop 1 that are not cancelled; `c2/seed.php` now makes sure that at least 12 without a link come before its own, and stops the seed if not. No constraint is relaxed, no duplicate is skipped silently, C8 changes nothing. C8 may still add `and not exists (select 1 from customer_payment_links l where l.customer_payment_id = p.id)` to be independent of the order. The dummy keys of shop 3 are now stored encrypted, so C8's re-sealing is no longer needed (harmless).
- `t3d` (owner of T3D): the race above; please log the refusal message in that check.
- `auto/baseline`: may need regenerating once my routes are registered (see `auto-get` in section 3).
- For C3: `cogsFor`, `operatingExpenses`, `netRevenue` need only a plain `Ctx` object (`db, bid, locale, user: null, now, cap: null`), no HTTP context; the function oracle calls them that way.
- Owner decisions listed at the end of the PDF study.

## 8. Hooks needed in shared files
`python3 node-migration/c2/hooks.py`, after `c15/hooks.py`; safe to repeat. It does:
- `server/start/routes.ts`: `import './routes_c2.js'`.
- Only where C10 is absent: removes `router.get('/admin/dashboard', [T4Controller, 'entry'])` and adds `import './routes_c2_dashboard.js'`.
- Only where C15 is present: copies `c2/wiring/paid_links.ts` to `server/start/links_c2.ts` and adds `import './links_c2.js'`.

Also: `run-all.sh`: `step c2 - bash c2/run.sh`. PDF routes: only C15's line (`import './routes_c15.js'`); I add none.

## 9. Ported services (this round)
| PHP | TypeScript |
|---|---|
| `PaymentLinks::ready/awaiting`, `PaymobRefunds::awaiting/linkCases/refunded` | `server/app/reports/payment_links.ts` |
| `AllSalesList::export`, `PaidLinksList::export` (columns and totals; rows from C15) | `server/app/reports/sale_lists.ts` |
