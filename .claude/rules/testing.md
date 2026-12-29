---
paths:
  - "tests/**"
  - "phpunit.xml"
  - "vitest.config.ts"
  - "node-migration/**/scenarios/**"
---
# Tests: adopted rules

Commands: `.claude/skills/verify/reference/commands.md`.

- Never weaken, skip or delete a test to get green. A test that was wrong is corrected with the reason written.
- The name is an English sentence stating the rule: `AThingDoesXTest`, `test_a_…`.
- A fix comes with a test that fails without it. Run it once against the old code and say that it failed.
- `DB_CONNECTION=pgsql` in the shell still tests **SQLite**, because `phpunit.xml` wins. Use `verify.py … --pg`.
- Races are proven with real processes on PostgreSQL (`tests/Support/RacesInRealProcesses.php`); on SQLite those tests skip, and a skip proves nothing.
- Helpers first: `tests/Support/TwoFullShops.php`, `tests/Support/EnterpriseShop.php`, `tests/Support/TurnsAccountingPoliciesOn.php`, `tests/Support/FakesMetaBilling.php`.
- Fake every outside call and call `Http::preventStrayRequests()`.

Causes of flaky tests met here; look for them first: rows compared without `orderBy`; an id written by hand (PostgreSQL sequences do not go back; shop 5 is Saud's); ids or trigger names sorted as text past 99999; random numbers that collide; "now" against a seeded date, a minute or a second that turns; a limit left on the process by an earlier test.

## On Node

The comparison with Laravel ends with the round of 29 December 2026 (`node.md`, DEC-006); after it, prove the area that changed on Node, and run `node node-migration/tests/run.mjs` for every change of server code (its rules are in the README beside it; on branch `test/node-stands-alone` until merged). The comparison was: the same requests to Laravel and to Node from the same snapshot, then status, headers, page and **every row written** compared. `verify.py node <domain>`; tools in `node-migration/docs/FOUNDATION-HOWTO.md`.
- A fault that Laravel has too passes the comparison. So the rule is still proven by the PHP test, and Node by being equal to it.
- What differs by nature (a random password, an encrypted flash, the clock) is masked by name in its scenario, with the reason; never a whole row or table.
- A scenario of two requests at once may end two ways in Laravel as well: accept Node's end only if Laravel was seen to reach it.
- Known to be unsteady under load: c16 at the turn of a minute, c15's time limit, c11's order of two log lines.
