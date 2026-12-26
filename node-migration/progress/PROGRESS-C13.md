# PROGRESS C13 — integration and verification

1. **Updated:** 2026-12-26 05:40 UTC · head: last commit of `migration/integration`.
2. **Done (verified):** **958 of 1,016 strictly complete** (round 13: 644). #490, #491, #492 and #493 are merged and deployed with the owner's approval; their Node halves are here. Results: `READINESS-REPORT.md`, `mutation/STOCK-TRANSFERS.md`.
3. **In progress · Next:** nothing runs. The joint run (43 steps on `e521ae128`) is closed and the standalone package is built from `390c3a2d5`. Next steps are the owner's decisions in `READINESS-REPORT.md` §4.
4. **Not complete / debt:** the joint run is one commit on five slots, seven steps in a rerun. `c13/mutated.json` rests on the owners' own reports. no row waits for a mutation run any more.
5. **Measured speed:** wall time per step in the report.
6. **Findings in Laravel:** C13-1 in `docs/LARAVEL-DIFFERENCES.md` (false refusal, no money effect).
7. **Needs from others:** conditions before production in `READINESS-REPORT.md` §4.
8. **Hooks needed in shared files:** none; this branch is where they are applied.
9. **Ported services:** `images:optimize`, the shop archive's workbook, request limits.
