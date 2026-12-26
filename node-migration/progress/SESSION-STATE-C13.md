# C13: state of the final round, so that any session can continue it

**2026-12-26, 19:15 UTC.** Branch `migration/integration` only. Nothing goes to `main` or to production without the owner's typed word.

## Joint run (commit `d23094a5f`, five slots)

| Passed the first time | Passed in a full rerun | Still open |
|---|---|---|
| t2 t3 t3b t3c t3d t4 t4c t5-0 t5a t5b t5lang t12 c1 c2 c5 c7 c8 c9 c11 c14 c14conv auto-fn auto-get c13hdr c13bytes c13route c13head c13shared c13pol c13door c13plan c13groups c13origin c13domains c13worker c13limits | t4b t11 (`ca0653d65`) · c12 c6 (`ca0653d65`) · c13closed (`06a2424a1`) · c13profile (`f93d2ba12`) · auto-scn 1,169 of 1,169 (`736279be7`) · c4 c10 (`0ac168959`) · c3 (`24439f95f`) | c15 (full rerun on `dc27fa434` running) · c16 (first run, every part finished so far passed) |

Every failure was in the test or in its timing, except one in Node, made the same day and fixed in `24439f95f`: the worker read its language from the `.env` file only and not from the process first.

## c15, what the rerun found

- `activity` report: 704 rows, so it is drawn in parts, and the comparison read the text of the last part only. `c15/draw_pdf.mjs` now takes the text from the whole sheet and still compares the file the engine really makes.
- `c15/engine.mjs`: the out-of-memory check failed because a comment of mine had swallowed the line that kills the renderer; corrected, the sheet fails alone in 32 ms. «The time limit cuts»: a sheet drawn in parts has three limits by design (2.1 s), 2.27 s measured, bound 2.5 s unchanged; it goes over when five slots run at once.
- The parts that failed were tried alone and pass. The step runs once more as a whole because its routes count only when the whole step passes.

## Package

`24439f95f`, SHA256 `89bff9f2c0be1b90d73bb9644505d731dccefe5db604842eaf0f3cb5c28fa8f9`: set up and tried alone, 31 checks of 31. It is final only if no server code changes after it. Builds are not kept in git: `deploy/standalone/build.sh`.

## Left, in order

1. c15, c16. 2. Strict count from today's statuses only (992 came from earlier ones). 3. `progress/READINESS-REPORT.md` as the one final report. 4. Package and report to the owner.
