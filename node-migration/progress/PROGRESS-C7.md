# PROGRESS C7

1. **Updated:** 2026-12-23 16:00 UTC · head: see `git log` · ~75 minutes of work.

2. **Done (verified)** — synthetic seed written entirely by Laravel's own routes (`c7/seed.mjs`)

   | What | Evidence |
   |---|---|
   | 37 routes: bank accounts + statement (6), chart (5), journal (3), fixed assets (6), balance sheet (1), payroll runs/lines/approve/pay/advances/end-of-service/social protection (17, less none) | `auto/get-parity` 11 pages × actors × AR/EN × HTML/XHR: 363 checks 0 diffs (+18 excluded, §4); `c7/pages.mjs` 178 requests with filters/sorts/periods |
   | Writes: full DB diff + ledger rules + session flash + LiveStamp row | `c7/run-scenarios.mjs`: ledger 97, payroll 80, closed period 16 — 0 failing (12 of them concurrent) |

3. **In progress:** bank import/match, movements, cheques, receivables, uncollected, summary, dues. **Next:** function vectors, mutants, route × actor matrix, `c7/run.sh`, full `run-all.sh`.
4. **Not complete / debt:** see next checkpoint.
5. **Measured speed:** first 37 routes in ~75 min.
6. **Findings in Laravel:** see `docs/LARAVEL-DIFFERENCES.md` § C7 at next checkpoint.
7. **Needs from others / questions:** —
8. **Hooks needed in shared files:** `server/start/routes.ts`: `import './routes_c7.js'` (applied to the test copy by `c7/hooks.py`).
9. **Ported services:** at next checkpoint.
