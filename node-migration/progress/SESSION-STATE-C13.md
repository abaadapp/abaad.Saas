# C13: state of the final round, so that any session can continue it

**2026-12-26, 21:00 UTC.** Branch `migration/integration` only. Nothing goes to `main` or to production without the owner's typed word.

## Done

The joint run is finished: 47 steps, 37 the first time, 10 in a full rerun, and `c13profile` beside them. Strict count 992 of 1,016 from today's statuses only (18 closed as shipped, 6 answer 501 in a named case). Table and causes: `READINESS-REPORT.md` §2.

## After the joint run

The guest's destination after signing in (`c13guest`), and `X-Forwarded-Host` no longer trusted (`c13safety`): `READINESS-REPORT.md` §2. The owner ran checks 1 to 8 of `docs/PRODUCTION-CHECKS.md` (closed policies: 0 everywhere; no error in the log since 11 December); a reading at the busy hour is left.

## Package

`952c72231`, SHA256 `24a05a86b1ff1fc9613f92f95e3a30e22b69702dc1e8ecca4b7af665fba474dc`: set up and tried alone, 31 checks of 31. Final: no server code changed after it (`git diff 952c72231 -- server deploy` is empty). Builds are not kept in git: `deploy/standalone/build.sh`.

## Left

Only what needs the owner: `READINESS-REPORT.md` §6. No test runs.

A scanner loaded the server on 27 December; the owner applied `deploy/server/nginx-fix/apply.sh` himself at 08:10 UTC. `measure`, `check` and `review` after it are clean (CPU 70-80% to 2%). Left: the owner's look in the browser, and a reading of check 1 at a real selling hour.

27 December: 15 steps run again on `952c72231`, all pass (three in a rerun, faults of the tests). Phase 1 prepared in `deploy/server/phase1/`. Waiting for the owner: busy-hour reading, print, Paymob in test mode, WhatsApp from their phone, then the written word for phase 1. The production package is built and tried in isolation (`deploy/production/`, SHA256 73bf5607…54cb), not moved anywhere.
