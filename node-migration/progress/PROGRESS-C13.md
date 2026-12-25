# PROGRESS C13 — integration and verification

1. **Updated:** 2026-12-25 19:28 UTC · head: last commit of `migration/integration`.
2. **Done (verified):** round 13: **644 of 1,016 strictly complete**, 43 of 43 steps green (10 of them in a rerun). #490 and #491 merged to `main` with the owner's approval and deployed. Standalone test package built and tried. Results: `READINESS-REPORT.md`, `INTEGRATION-REPORT.md`.
3. **In progress · Next:** results of C6, C8, C9, C15 and C13's own mutation runs; #493 waits for the owner.
4. **Not complete / debt:** the round is assembled from slots and commits. `c13/mutated.json` rests on the owners' own reports. 324 rows wait for a finished mutation run (C6, C8, C9, C15, parts of C11).
5. **Measured speed:** wall time per step in the report.
6. **Findings in Laravel:** C13-1 in `docs/LARAVEL-DIFFERENCES.md` (false refusal, no money effect).
7. **Needs from others:** conditions before production in `READINESS-REPORT.md` §4.
8. **Hooks needed in shared files:** none; this branch is where they are applied.
9. **Ported services:** `images:optimize`, the shop archive's workbook, request limits.
