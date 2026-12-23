# PROGRESS C2 — Report data services and PDF replacement study

## 1. Updated
2026-12-23 19:22 UTC · head: last commit of `migration/c2-reports` · ≈ 8 h of work so far.

## 2. Done (verified)
| Unit | How verified | Counts |
|---|---|---|
| 1 — route map `c2/map.md` | generated from the manifest + static scan (`node c2/map.mjs --check`) | 133 routes |
| 2 — seed `c2/seed.php` | Laravel's own routes and services in-process with a travelled clock; trial balance of shops 1 and 2 balanced | 8 businesses, 5 of them seeded in depth (rich, isolation, boutique policies, > 500 rows, single branch). See section 4 for the few rows written directly |
| 3 — all 23 `ReportData` functions, periods, ledger read side, costs drill, waste insights, seasons, sales summary | `node c2/fn.mjs`: same vector to Laravel and to TypeScript, deep compare, row order binding, clock fixed in every vector | together with the next two rows: 35 specs, 26,522 vectors, 292,072 rows, **0 mismatches** |
| 6 — CSV/XLSX: every report file, sales summary CSV, lists: inventory, suppliers, transactions, products, customers, orders, expenses | function oracle (≈ 2,500 of the vectors) + HTTP byte comparison + the `activity_logs` row | HTTP groups C 1,074, CL 960 (log rows), XL 346 (workbooks), CK 6 |
| `/admin/dashboard` and `/admin/dashboard/stats` | function oracle (≈ 950 of the vectors) + HTTP | HTTP group D 191 |
| Support sessions; bracketed keys and Arabic digits in links | HTTP groups P and N | 42 and 176 |
| 4 — pages, per role × language, isolation, refusals | `bash c2/run.sh` end to end (seed, map, constants, functions, HTTP, restore) on the merged tree | **PASS; HTTP 4,727 passed, 0 failed** |
| Mutants, service level | automatic operators + hand-written ones | last complete run (code before the C1 link engine): 1,022 total · 783 killed · 224 equivalent · 15 survived · 0 timeouts. 8 of the 15 were then closed with new seed rows (7 killed, 1 equivalent). A complete run on the current code is in progress |
| Mutants, route guards | `c2/mutate_http.mjs`, 24 | 24 killed on the earlier code; re-run on the current code in progress |
| 5 — `docs/PDF-REPLACEMENT-STUDY.md` | measured prototypes, evidence only, no PDF route wired | delivered |

## 3. In progress · Next
**Answer to the inbox of 14:40**

1. `bash c2/run.sh` end to end: PASS (above). Full `run-all.sh`: **running now**, no result claimed yet.
   Correction to my earlier report: the first full `run-all.sh` (t5a and auto-get red, everything else green) used a `laravel-ref` still at commit `617fea9a`, because `setup.sh` reads the commit of the slot's own git, which I had not moved. The reference is now at my merged head. The difference between the two in Laravel is 6 files (trash, stock adjustment, `Books`, two commands, `lang/en.json`), none of them read by the reports.
2. C2-8: file, lines, readers and a minimal reproduction are in `docs/LARAVEL-DIFFERENCES.md`.
3. ESLint 0 errors in my files, Prettier and `tsc` clean.
4. `/admin/dashboard` page, support sessions, `missing=phone` and bracketed query keys are ported; links are now read with C1's `normalise.ts`.
   **Bug of mine found on the way:** Laravel turns Arabic digits in every link into Latin ones (`NormalizeNumbers`), so a search for `٩٢` must find `92`. My pages did not do that, and no earlier test had such a link, so "0 failed" did not show it. Fixed and covered.

Next: results of `run-all.sh`, service mutants and guard mutants on the current code.

## 4. Not complete / debt
- **Surviving mutants, i.e. branches not proven**: `ledger.ts` 160, 195, 204, 217, 221 and `sales.ts` 465, all in boutique accounting policies that are switched off in the registry on main.
- 223 "equivalent" is a judgement, not a measurement. Each rule has a written reason in `c2/mutants-equivalent.json`; 110 of them are `r3()` roundings of values already stored with 3 decimals, 37 are doubled tenant conditions (the other condition is still tested).
- The older figure 716/495/54/167 is withdrawn: the tool counted a 120 s timeout as a kill, and vectors without a fixed clock drifted when the hour changed. Both are fixed.
- 501 with a named reason instead of guessing: plan agreements/add-ons (from `t5/plan`), orders file when payment links are active or `channel=payment_link`, dashboard statistics when the shop has live payment links or Paymob refunds.
- Not ported: PhpSpreadsheet import/export templates, `admin.reports.xlsx`, all PDF routes.
- Supplier-purchase figures for the one shop named in `config/storefront.php` are ported but unproven: no seeded shop has that id. Same for an invoice paid fully by loyalty points.
- A credit note on a boutique invoice line **after** its settlement sheet is refused by Laravel by design, so it cannot be reached. Before the sheet: covered, including netting.
- Seed rows written directly, on purpose: 7 unposted journal entries (so that a missing `posted = true` is visible), "legacy" values no door writes today (`balance_due`, null customer name, unverified seller, old transfers), soft-deleted rows, and dummy payment-gateway settings in an untested shop. The policy shop uses `AccountingPolicies::fake`, which needs the environment set to `testing` inside the seed process.
- Laravel caches the phone-review list for ten minutes; Node computes it on every request, so the two can differ for up to ten minutes after a change made outside Laravel.
- History: commit `834117de` contains `c2/pdf/node_modules` (24 MB) by my mistake; removed in the next commit, but it stays in history because force-push is forbidden. Squash when merging if you want to avoid it.

## 5. Measured speed
Backlog 3: ≈ 60 functions in ≈ 15 min after reading. Orders + expenses files: ≈ 10 min. Dashboard statistics: ≈ 10 min.

## 6. Findings in Laravel
C2-1 … C2-9 in `docs/LARAVEL-DIFFERENCES.md`, section C2. All matched as they are, none fixed. New: C2-9 (array-shaped filters in list files; one deliberate difference: Node answers 500 where Laravel downloads a silently truncated CSV) and C2-8, `Ledger::trialBalance` sums unposted entries while every report requires `posted = true`.

## 7. Needs from others / questions for the coordinator
- `auto/baseline`: may need regenerating once my routes are registered (see the `auto-get` result).
- For C3: `cogsFor`, `operatingExpenses`, `netRevenue` need only a plain `Ctx` object (`db, bid, locale, user: null, now, cap: null`), no HTTP context; the function oracle calls them that way.
- Owner decisions listed at the end of the PDF study.

## 8. Hooks needed in shared files
- `server/start/routes.ts`: `import './routes_c2.js'`; for the dashboard page also delete `router.get('/admin/dashboard', [T4Controller, 'entry'])` and add `import './routes_c2_dashboard.js'` (the `x-t4-passthrough` header still reaches `T4Controller.entry`)
- `run-all.sh`: `step c2 - bash c2/run.sh`
- Suggestion for `servers.sh`: start Node with the same `PGOPTIONS="-c enable_indexscan=off"` the Laravel reference uses.
