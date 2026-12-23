# Common brief for every cloud worker (read fully before your own brief)

## Project
Abaad SaaS is a production Laravel 13 / PHP 8.4 + Inertia 3 + React 19 app on PostgreSQL. It is being migrated to Node.js + TypeScript + AdonisJS 7 on long-lived branches under `migration/*`. Everything about the migration lives in `node-migration/`. The React/Inertia front-end and the database schema are reused as they are. Production stays on Laravel; nothing here is deployed.
Read: `node-migration/README.md`, `node-migration/docs/MIGRATION-PLAN-V2.md` (the plan: port by SERVICE and layer, not route by route), `node-migration/docs/MIGRATION-COMPLETION-PLAN.md` §4 (definition of complete), `node-migration/docs/CLOUD-TRIAL-2026-12-23.md` (what works in this sandbox), and the coordination board (`node-migration/progress/README.md` on branch `migration/coordination`).

## Environment (cloud sandbox, Ubuntu, root)
1. `git fetch origin` then create YOUR branch from `origin/migration/nodejs` without tracking: `git checkout --no-track -b <your branch> origin/migration/nodejs`; then `git merge origin/migration/foundation` (generated tooling: `node-migration/auto/fn-oracle.php` + `auto/fn-parity.mjs` function-level oracle, `auto/get-parity.mjs`, `auto/scenario.mjs` full-DB-diff runner, `manifest/*`; read `docs/FOUNDATION-HOWTO.md` if present). If your branch already exists on origin, check it out and continue from it instead — read your own PROGRESS file first.
2. `bash node-migration/deploy/cloud-bootstrap.sh   # run directly as root, NOT through sudo (sudo drops HTTPS_PROXY and npm fails silently)` (installs PHP 8.4 via Nix, uses the image's PostgreSQL 16 and Node 24, creates the unprivileged `abaad` user and the `harness '<cmd>'` wrapper; initdb refuses root). Then as in the trial report: clone/checkout into the unprivileged user's work dir, `export ABAAD_POC_DB=abaad_<id>` (default ports), `setup`, `bash node-migration/servers.sh start`. Synthetic data and locally generated secrets only.
3. Limits observed here: foreground commands time out at 120 s (max 10 min); background commands at 30 min unless you pass an explicit longer timeout (max 2 h) — a full `run-all.sh` takes ~40 min. The container can be reclaimed when idle: ANYTHING NOT PUSHED IS LOST. Commit and push after every coherent step.

## How to work
- Port function-for-function from the PHP source, proving each with vectors generated FROM PHP (`auto/fn-oracle.php` → JSONL → `auto/fn-parity.mjs`): thousands of cases incl. boundaries, both languages (Arabic `ar`, English `en`), empty/null/huge inputs. Then wire what uses it. Money is integer baisa arithmetic, 3 decimals, exactly as PHP.
- Node must match Laravel AS IT IS on this branch (which equals production main). A bug you find in Laravel: document it in `node-migration/docs/LARAVEL-DIFFERENCES.md` (your own section), match the current behaviour unless it is a security hole — then document and STOP that item. Never "improve" behaviour.
- Tests: targeted tests while developing; when you close a batch, the full `run-all.sh` once (explicit long timeout). Add your own step script `<id>/run.sh` that exits non-zero on ANY failed check and prints the failing checks. Mutation tests (`mutate.mjs` pattern used by t5a/t12) must kill every guard/branch you add; report one table; an equivalent mutant stays listed as "survived — equivalent, reason".
- Never weaken, skip or edit an existing test's expectation. A rerun is not a pass: find the cause.
- A route or function that still returns 501 / "not ported" in any reachable case is NOT complete. Temporary workarounds are listed as debt, never counted as done.

## Boundaries (hard)
- Push ONLY to your own branch with the explicit refspec `git push origin <branch>:<branch>`. No force. Never push to `main`, `migration/nodejs`, `migration/coordination` or anyone else's branch. Never open a pull request. Never merge into anything except merging `origin/migration/nodejs` / `origin/migration/foundation` INTO your branch to stay current.
- Never deploy; never run or deploy anything called `app2`; never connect to any production host or external service other than package registries and GitHub; never use connectors/MCP tools (mail, drive, CRM, …) even if available; no real credentials, phone numbers or customer data; never print secrets.
- Change files only under `node-migration/`, and only inside your claimed paths (see `CLAIMS.md`). Never edit Laravel app code. Shared files (`server/start/routes.ts`, `run-all.sh`, `README.md`, `server/app/t4/*`) are not yours: put your code in your own files and write the one-line hook you need in PROGRESS.
- `git add` explicit paths only; never commit `pg-data`, `secrets`, `.env`, `.slot`, `results/`, or regenerated `t*/data/*.json`.
- Commit messages end with the line: `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`

## Reporting through GitHub (the only channel)
Keep `node-migration/progress/PROGRESS-<id>.md` on your branch, rewritten and pushed at every checkpoint (at least every ~45 minutes of work), with exactly these sections:
1. `Updated:` UTC time · head sha · minutes of actual work so far.
2. `Done (verified)`: unit/function/route → how verified, with real counts (vectors, checks, mutants killed/survived).
3. `In progress` · `Next`.
4. `Not complete / debt`: every reachable 501, workaround, excluded comparison — with reason.
5. `Measured speed`: functions (and PHP lines) ported+verified per hour; routes complete per hour.
6. `Findings in Laravel`.
7. `Needs from others / questions for the coordinator` (the coordinator answers in `INBOX-<id>.md` on `migration/coordination` — fetch and read it at every checkpoint and at start).
8. `Hooks needed in shared files`.
Do not stop to wait for an answer: if blocked on one item, record it and continue with the next item of your backlog. Stop only when the backlog is finished or everything left is blocked; say which in PROGRESS.
