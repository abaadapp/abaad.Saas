---
paths:
  - ".github/**"
  - "scripts/**"
  - "deploy/**"
  - "ops/**"
  - "database/migrations/**"
  - "routes/console.php"
  - "app/Console/**"
  - "node-migration/deploy/**"
  - "node-migration/server/app/console/**"
---
# Deploy, rollback, migrations, schedule: adopted rules

**Since 2026-12-29 Node serves the shops (`.claude/rules/node.md`, "Going live"). Until the owner and C13 lift it, nothing is merged into `main`.** What follows is Laravel's road, which stays for the way back.

Reference: `DEPLOYMENT.md`. Some of it is old: `deploy/APPROVAL.md` describes a gate that is not installed, the schedule has far more than "4 tasks", `abaad:test-store` is gone.

- **A merge into `main` deploys to production by itself**, documents included: CI on the request, merge, Main Gate (the merged tree is the tested tree), Deploy Main, health, tag `v6.N`. So a merge is a deploy and waits for the owner's written word, each one.
- One merge at a time, its branch first updated from `main`. If `main` moves during CI the proof falls, unless only `AI_COMMAND_CENTER/**`, `docs/**.md` or root `*.md` moved (`.github/scripts/docs-only-change.sh`).
- An encrypted backup precedes each deploy; if it fails, the deploy stops.
- Going back is code only (`scripts/rollback-code.sh`), never across a migration or a line of `deploy/rollback-barriers.txt`; then the request is reverted.
- Never on production: `migrate:rollback`, `migrate:fresh`, `db:wipe`, a restore over the live database, demo data.
- A migration adds, waits briefly for its lock, touches no old row silently and flips no financial policy. Green CI does not prove it on real data: say what was not measured.
- Every scheduled task runs `onOneServer`; `app/Support/ScheduleOwnership.php` can hand one to Node.
- Tags are made by Deploy Main, never by hand.
- Sessions have no way to the server. What needs it is a command for the owner, read-only first; backups through the `/backup` skill.

## On Node

Commands and jobs: `N/console/`; who owns a scheduled task: `N/console/serve_schedule.ts` reads `SCHEDULE_OWNED_BY_NODE`, the list Laravel reads too, so each has one owner. One worker for the queue at any moment. If the screens stop, nginx sends everyone back to Laravel by itself; the jobs stay with Node until `full.sh back`. After a restart of the server the screens are Laravel's.
