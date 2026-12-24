# PROGRESS C13 — integration and verification

1. **Updated:** 2026-12-23 22:00 UTC · head: last commit of `migration/integration` · ≈ 5 hours of work so far.
2. **Done (verified):** round 4 complete: 797 of 1,016 rows registered, **33 strictly complete**. Results: `INTEGRATION-REPORT.md`.
3. **In progress · Next:** round 5: `c16-whatsapp` instead of `t11-whatsapp`, C1's `bc02b42f0` if its callers have moved, no `hash-wasm`.
4. **Not complete / debt:** nothing is ported here. Assembled from slots. Not traced: two c10 cases, one c6 `sign/` case, one c14 flash, one c15 check. `c13/mutated.json` rests on the owners' own reports.
5. **Measured speed:** wall time per step in the report.
6. **Findings in Laravel:** C13-1 in `docs/LARAVEL-DIFFERENCES.md` (false refusal, no money effect).
7. **Needs from others / questions for the coordinator:** "Decisions I need" in the report.
8. **Hooks needed in shared files:** none; this branch is where they are applied.
9. **Ported services:** none.
