# PROGRESS C13 — integration and verification

1. **Updated:** 2026-12-26 12:30 UTC · head: last commit of `migration/integration`.
2. **Done (verified):** **989 of 1,016 strictly complete** (morning: 958). #494 to #499 and #501 are merged and deployed (v6.766 to v6.772), each on the owner's own word; their Node halves are here. Results: `READINESS-REPORT.md`, `READINESS-REQUESTS.md`.
3. **In progress · Next:** `c9`, `c10`, `c13shared`, `c13origin`, `c13domains` on the fix for same-origin requests; then the standalone package again. Next steps are the owner's decisions in `READINESS-REPORT.md` §4.
4. **Not complete / debt:** the joint run is one commit on five slots, seven steps in a rerun. `c13/mutated.json` rests on the owners' own reports. no row waits for a mutation run any more.
5. **Measured speed:** wall time per step in the report.
6. **Findings in Laravel:** C13-1 in `docs/LARAVEL-DIFFERENCES.md` (false refusal, no money effect).
7. **Needs from others:** conditions before production in `READINESS-REPORT.md` §4.
8. **Hooks needed in shared files:** none; this branch is where they are applied.
9. **Ported services:** `images:optimize`, the shop archive's workbook, request limits.
