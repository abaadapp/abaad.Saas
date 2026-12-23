# PROGRESS C2 — Report data services and PDF replacement study

## 1. Updated
2026-12-23 13:13 UTC · head: last commit of `migration/c2-reports` · ≈ 2 h of work so far.

## 2. Done (verified)
| Unit | How verified | Counts |
|---|---|---|
| 1 — route map `c2/map.md` | generated from the manifest + static scan (`node c2/map.mjs --check`) | 133 routes |
| 2 — seed `c2/seed.php` | Laravel's own routes and services in-process with a travelled clock; trial balance of shops 1 and 2 balanced | 6 shops (`--big` adds a DemoStore shop with > 500 rows per report). Exception to "no hand-made entries": 6 journal entries with `posted=false` are created through the model on purpose, so that a missing `posted = true` is visible |
| 3 — all 23 `ReportData` functions, periods, ledger read side, costs drill, waste insights, seasons, sales summary | `node c2/fn.mjs`: same vector to Laravel (`c2/oracle.php`) and to TypeScript, deep compare, row order binding | 26 specs + dashboard + 7 list files: 24,620 vectors, 247,564 rows, **0 mismatches** (scale 1, on the current seed) |
| 6 — CSV/XLSX | function oracle (CSV text, fills, totals, filters, file name) + HTTP byte comparison, `activity_logs` row compared | report files, sales summary CSV, and the list files inventory, suppliers, transactions, products, customers, orders, expenses. The orders/expenses files are proven at function level only so far (≈ 2,500 list vectors); their HTTP run is pending |
| Dashboard statistics `GET /admin/dashboard/stats` | function oracle | 743 vectors, 0 mismatches; HTTP run pending |
| 5 — `docs/PDF-REPLACEMENT-STUDY.md` | measured prototypes, evidence only, no PDF route wired | delivered |

HTTP (backlog 4): last complete run `node c2/http.mjs` = 2,360 passed / 0 failed, **before** XLSX, the list files, the dashboard route and the merge of `migration/nodejs`. After XLSX and five lists only the group C was re-run (1,400 / 0). A complete run on the current code is pending.

## 3. In progress · Next
Running: service mutants on the current code and seed . Next: classify survivors, full HTTP run, guard mutants (`c2/mutate_http.mjs`, 21, never run yet), `c2/run.sh` end to end, one full `run-all.sh`.

## 4. Not complete / debt
- Mutants: last complete run (older seed) total 716 · killed 495 · equivalent 54 · **survived 167**. The seed and vectors were extended because of it; until the current run ends, that is the only valid number (2 of the 495 ended without a diff; the tool counted a 120 s timeout as a kill, now fixed: a timeout is reported on its own and never as a kill). A second flaw found the same way: vectors without an explicit clock drifted when the hour changed between the oracle run and the mutant run, which can produce false kills; the clock is now written into every vector. Treat the old 495 as an upper bound.
- Answer 501 with a named reason instead of guessing: support (impersonated) sessions, bracketed query keys, `CustomerPhone::reviewIds`, plan agreements/add-ons (from `t5/plan`), orders file when payment links are active or `channel=payment_link` (`PaidLinksList`), dashboard statistics when the shop has live payment links or Paymob refunds.
- Not ported: PhpSpreadsheet import/export templates, `admin.reports.xlsx`, the `/admin/dashboard` page itself (only its statistics), all PDF routes.
- Supplier-purchase figures for the one shop named in `config/storefront.php` (`saud_purchases_expense_link_businesses`) are ported but unproven: no seeded shop has that id.
- Credit note on a boutique invoice line **after** its settlement sheet: Laravel refuses it by design, so that branch cannot be reached. Before the sheet: covered, including netting.
- The policy shop is seeded with `AccountingPolicies::fake`, which needs the environment set to `testing` inside the seed process.
- Prettier passes. ESLint still reports 99 `no-await-expression-member`, 23 `no-shadow` and 9 others in my files.
- History: commit `834117de` contains `c2/pdf/node_modules` (24 MB) by my mistake; removed in the next commit, but it stays in history because force-push is forbidden. Squash or rebuild when merging if you want to avoid it.

## 5. Measured speed
Backlog 3: ≈ 60 functions in ≈ 15 min after reading. Orders + expenses files: ≈ 10 min. Dashboard statistics: ≈ 10 min.

## 6. Findings in Laravel
C2-1 … C2-7 in `docs/LARAVEL-DIFFERENCES.md`, section C2. All matched as they are, none fixed.

## 7. Needs from others / questions for the coordinator
- The Arabic-only 403 text of the shared t4 guard is not translated for English users (counted as `sharedDebt403` in my runs, not hidden).
- Owner decisions listed at the end of the PDF study.

## 8. Hooks needed in shared files
- `server/start/routes.ts`: `import './routes_c2.js'`
- `run-all.sh`: `step c2 - bash c2/run.sh`
- Suggestion for `servers.sh`: start Node with the same `PGOPTIONS="-c enable_indexscan=off"` the Laravel reference uses.
