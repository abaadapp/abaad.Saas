# PROGRESS C13 — integration and verification

1. **Updated:** 2026-12-26 21:00 UTC · head: last commit of `migration/integration`. State: `SESSION-STATE-C13.md`.
2. **Done (verified):** **992 of 1,016 strictly complete** (morning: 958), counted from the last joint run only. #494 to #499 and #501 are merged and deployed (v6.766 to v6.772), each on the owner's own word; their Node halves are here. Results: `READINESS-REPORT.md`, `READINESS-REQUESTS.md`.
3. **In progress · Next:** nothing runs. Next is with the owner: `READINESS-REPORT.md` §6.
4. **Not complete / debt:** the joint run is one commit on five slots: 37 steps the first time, 10 in a full rerun on later commits. `c13/mutated.json` rests on the owners' own reports. no row waits for a mutation run any more.
5. **Measured speed:** wall time per step in the report.
6. **Findings in Laravel:** C13-1 and C13-2 in `docs/LARAVEL-DIFFERENCES.md` (a false refusal, a status badge; no money effect).
7. **Needs from others:** what only the owner can do, `READINESS-REPORT.md` §6.
8. **Hooks needed in shared files:** none; this branch is where they are applied.
9. **Ported services:** `images:optimize`, the shop archive's workbook, request limits.
