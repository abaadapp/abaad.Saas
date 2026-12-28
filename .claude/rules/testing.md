---
paths:
  - "tests/**"
  - "phpunit.xml"
  - "vitest.config.ts"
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
