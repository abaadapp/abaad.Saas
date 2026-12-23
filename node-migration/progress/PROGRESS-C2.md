# PROGRESS C2 — Report data services and PDF replacement study

## 1. Updated
2026-12-23 14:29 UTC · head: last commit of `migration/c2-reports` · ≈ 4.5 h of work so far.

## 2. Done (verified)
| Unit | How verified | Counts |
|---|---|---|
| 1 — route map `c2/map.md` | generated from the manifest + static scan (`node c2/map.mjs --check`) | 133 routes |
| 2 — seed `c2/seed.php` | Laravel's own routes and services in-process with a travelled clock; trial balance of shops 1 and 2 balanced | 8 businesses, 5 of them seeded in depth (rich, isolation, boutique policies, > 500 rows, single branch). See section 4 for the few rows written directly |
| 3 — all 23 `ReportData` functions, periods, ledger read side, costs drill, waste insights, seasons, sales summary | `node c2/fn.mjs`: same vector to Laravel and to TypeScript, deep compare, row order binding, clock fixed in every vector | together with the next two rows: 34 specs, 24,734 vectors, 250,093 rows, **0 mismatches** |
| 6 — CSV/XLSX: every report file, sales summary CSV, lists: inventory, suppliers, transactions, products, customers, orders, expenses | function oracle (≈ 2,500 of the vectors) + HTTP byte comparison + the `activity_logs` row | HTTP groups C 940, CL 926 (log rows), XL 338 (workbooks), CK 6 |
| `GET /admin/dashboard/stats` | function oracle (≈ 750 of the vectors) + HTTP | HTTP group D 114 |
| 4 — pages, per role × language, isolation, refusals | `node c2/http.mjs`, complete run on the current code | **4,132 passed, 0 failed** |
| Mutants, service level | automatic operators on every filter, bound, tenant, soft-delete, order and condition + 32 hand-written | 968 total · **739 killed · 223 equivalent · 6 survived** · 0 timeouts (full run, then the 28 survivors re-run on the extended seed) |
| Mutants, route guards | `c2/mutate_http.mjs`, 24 | **24 killed, 0 survived** (the first run left 3; they needed a plan without advanced reports and a foreign account id, both added) |
| 5 — `docs/PDF-REPLACEMENT-STUDY.md` | measured prototypes, evidence only, no PDF route wired | delivered |

## 3. In progress · Next
Running now: full `run-all.sh`, then `bash c2/run.sh` end to end on the merged tree. Until they finish, nothing here claims a green complete run.

## 4. Not complete / debt
- **6 surviving mutants, i.e. branches not proven**: `ledger.ts` 161, 193, 202, 215, 219 and `sales.ts` 459. All sit in boutique accounting policies that are switched off in the registry on main (piece accrual, returns after a sheet without a branch, line rounding).
- 223 "equivalent" is a judgement, not a measurement. Each rule has a written reason in `c2/mutants-equivalent.json`; 110 of them are `r3()` roundings of values already stored with 3 decimals, 37 are doubled tenant conditions (the other condition is still tested).
- The older figure 716/495/54/167 is withdrawn: the tool counted a 120 s timeout as a kill, and vectors without a fixed clock drifted when the hour changed. Both are fixed.
- 501 with a named reason instead of guessing: support (impersonated) sessions, bracketed query keys, `CustomerPhone::reviewIds`, plan agreements/add-ons (from `t5/plan`), orders file when payment links are active or `channel=payment_link`, dashboard statistics when the shop has live payment links or Paymob refunds.
- Not ported: PhpSpreadsheet import/export templates, `admin.reports.xlsx`, the `/admin/dashboard` page itself (only its statistics), all PDF routes.
- Supplier-purchase figures for the one shop named in `config/storefront.php` are ported but unproven: no seeded shop has that id. Same for an invoice paid fully by loyalty points.
- A credit note on a boutique invoice line **after** its settlement sheet is refused by Laravel by design, so it cannot be reached. Before the sheet: covered, including netting.
- Seed rows written directly, on purpose: 7 unposted journal entries (so that a missing `posted = true` is visible), "legacy" values no door writes today (`balance_due`, null customer name, unverified seller, old transfers), soft-deleted rows, and dummy payment-gateway settings in an untested shop. The policy shop uses `AccountingPolicies::fake`, which needs the environment set to `testing` inside the seed process.
- Prettier passes. ESLint still reports about 130 style errors in my files, 99 of them `no-await-expression-member`.
- History: commit `834117de` contains `c2/pdf/node_modules` (24 MB) by my mistake; removed in the next commit, but it stays in history because force-push is forbidden. Squash when merging if you want to avoid it.

## 5. Measured speed
Backlog 3: ≈ 60 functions in ≈ 15 min after reading. Orders + expenses files: ≈ 10 min. Dashboard statistics: ≈ 10 min.

## 6. Findings in Laravel
C2-1 … C2-8 in `docs/LARAVEL-DIFFERENCES.md`, section C2. All matched as they are, none fixed. New: C2-8, `Ledger::trialBalance` sums unposted entries while every report requires `posted = true`.

## 7. Needs from others / questions for the coordinator
- The Arabic-only 403 text of the shared t4 guard is not translated for English users (92 requests in the last run, counted as `sharedDebt403`, not hidden).
- Owner decisions listed at the end of the PDF study.

## 8. Hooks needed in shared files
- `server/start/routes.ts`: `import './routes_c2.js'`
- `run-all.sh`: `step c2 - bash c2/run.sh`
- Suggestion for `servers.sh`: start Node with the same `PGOPTIONS="-c enable_indexscan=off"` the Laravel reference uses.
