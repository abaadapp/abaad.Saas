# Commands and limits

Tried in a Claude Code cloud session on 2026-12-28 (Ubuntu 24.04, 4 cores, main at v6.774).

| | |
|---|---|
| Prepare | `bash .claude/skills/verify/scripts/cloud-setup.sh [--pg]`: 44 s the first time |
| One PHP file | `PATH=/opt/abaad-harness/php/bin:$PATH vendor/bin/phpunit tests/Feature/LedgerTest.php` |
| Domains | `verify.py run accounting inventory` · all 16: under 3 minutes on SQLite |
| PostgreSQL | the same with `--pg`: 34 files of 4 domains in 2.6 minutes |
| Types, one Vitest file, build | `npx tsc --noEmit` · `npx vitest run tests/js/<file>` · `npx vite build` |
| Style | `vendor/bin/pint --test <files>` (no workflow runs it) |
| Demo | `demo-server.sh start --fresh` → http://127.0.0.1:8090 · `/demo-login/super-admin`, `/demo-login/admin`, `/demo-login/pos` · `demo-server.sh stop` |
| Browser | `NODE_PATH=$(npm root -g) node .claude/skills/verify/scripts/browser-check.cjs --as admin --out <folder> /admin/products` |

The scripts are in `.claude/skills/verify/scripts/`. The whole suite runs only in CI: 4 SQLite parts, 13 PostgreSQL parts, Vitest, types and build.

## Node

Tried on 2026-12-29 at `2e7137b77`.

| | |
|---|---|
| Prepare both systems | `node-setup.sh [branch or commit]`: 2 minutes; a clone in `/home/abaad/work/verify`, Laravel 8000, Node 3333, PostgreSQL 54329 |
| Compare a domain | `verify.py node purchasing` (its suites are in `domains.json`) |
| Places of a rule | `verify.py where BoutiqueMoney` |
| One section's scenarios | `harness 'cd ~/work/verify && export ABAAD_POC_DB=abaad_verify && node node-migration/c12/writes.mjs --only demo/'` |
| Types | `harness 'cd ~/work/verify/node-migration/server && npx tsc --noEmit'` |
| Generated = source | `harness 'cd ~/work/verify && bash node-migration/c16/gen/generate.sh --check'` |
| After a change in `server/` | commit it, run `node-setup.sh` again with that commit: the server does not reload by itself |
| Stop | `harness 'cd ~/work/verify && bash node-migration/servers.sh stop'` |

The whole round is C13's: hours on five copies. Two suites never run at once in one copy.

## Limits here, not faults of the product

- The image has PHP 8.3; the project needs 8.4.1 or later. Without `cloud-setup.sh` nothing in PHP runs.
- The session is root and `scripts/deploy.sh` refuses root, so `T:ADeployGoesOnlyForwardToTheSignedCommit` fails here and passes in CI.
- `picsum.photos` is blocked: the demo's product pictures look broken.
- `/pos` goes to `/pos/setup` until a till is set up in that browser.
- `DemoSeeder` leaves its first shop disabled (`SeedData`: every fifth shop), so `/demo-login/admin` is refused after a plain seed. `demo-server.sh` opens it in its own file.
- `php artisan serve` ignores shell variables; settings go in `.env`. The database's name is never `abaad`: that name is treated as production.
- No printer, no phone, no Meta or Paymob account, no way to the server.
