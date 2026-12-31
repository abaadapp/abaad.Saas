# Structure

Pointers, not a copy: detail is in the code and the linked files.

Product: `docs/engineering/PRODUCT.md`.

## Two systems, one database

Since 2026-12-29 **Node serves the shops**. Laravel is installed beside it: the way back, the reference, and six scheduled commands. Both read the same PostgreSQL, files and sessions; nginx decides who answers. How they relate and how a change is made in both: `.claude/rules/node.md`.

| | Node, serving | Laravel, reference |
|---|---|---|
| Branch | `node-production` | `main` |
| Doors | `node-migration/server/start/routes.ts` and one `routes_c*.ts` a section, names from `node-migration/manifest/routes.json` | `routes/web.php`, `app/Http/Controllers/` |
| In front of a door | `node-migration/server/app/middleware/`, `node-migration/server/app/t4/`, `node-migration/server/app/settings/headers.ts` | `app/Http/Middleware/` |
| **Business rules** | generated from Laravel's classes in five sets, and hand-written by section | `app/Support/`, one class a rule |
| Data | SQL through `pg`, no models of its own; the schema is Laravel's | `app/Models/`, `database/migrations/` |
| Queue, schedule | `node-migration/server/app/console/` | `routes/console.php`, `app/Jobs/`, `app/Console/Commands/` |
| Papers, PDF | Chromium, `node-migration/server/app/pdf/` | mpdf, `resources/views/` |
| Proof | comparison with Laravel, suites in `node-migration/run-all.sh` | `tests/Feature/`, about 1,190 PHP files whose names state the rules |

Shared by both, one copy: `resources/js/` (screens, through Inertia, no separate API; `tests/js/` with Vitest), `resources/js/site.tsx` and `storefront/` (the shop's site; the source is `storefront/src/site/`), `lang/`, `config/` values. Apart: `mobile/` (till applications and native printing, `mobile/PROTOCOL.md`), `ops/` and `deploy/` (backup, load test).

One small server, one processor and 1 GB, one PostgreSQL. More memory or a new service is a cost: the owner decides.

## Known weight

A rule may live in one Laravel class, up to five generated copies and a hand-written port or two. That is sound while Laravel is the reference and dangerous after it is gone. Proposed, not decided: one home for each rule on Node before Laravel is retired.

## Decisions

`AI_COMMAND_CENTER/DECISIONS.md` is the log; add there, in its form. Decisions of the owner that live only in code comments are quoted in the rules with their date.
