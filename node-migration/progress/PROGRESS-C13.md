# PROGRESS C13 — integration and verification

1. **Updated:** 2026-12-26 01:00 UTC · head: last commit of `migration/integration`.
2. **Done (verified):** **820 of 1,016 strictly complete** (round 13: 644). #490, #491, #492 and #493 are merged and deployed with the owner's approval; their Node halves are here. Results: `READINESS-REPORT.md`, `mutation/STOCK-TRANSFERS.md`.
3. **In progress · Next:** C9 (105 rows), the last 19 of C8, c7 and c11 again after the import reader's fixes (13 rows), then a new standalone package.
4. **Not complete / debt:** the round is assembled from slots and commits. `c13/mutated.json` rests on the owners' own reports. 138 rows wait for a finished mutation run.
5. **Measured speed:** wall time per step in the report.
6. **Findings in Laravel:** C13-1 in `docs/LARAVEL-DIFFERENCES.md` (false refusal, no money effect).
7. **Needs from others:** conditions before production in `READINESS-REPORT.md` §4.
8. **Hooks needed in shared files:** none; this branch is where they are applied.
9. **Ported services:** `images:optimize`, the shop archive's workbook, request limits.
