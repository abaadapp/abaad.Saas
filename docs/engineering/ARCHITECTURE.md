# Structure and product

Pointers, not a copy: detail is in the code and the linked files.

## Product

One system for a small or middle-sized shop: sales, till, stock, purchases, accounts, staff, website, conversations, sold by plan and add-on. Began with flower shops; other trades by sector. Direction and principles: `AI_COMMAND_CENTER/MASTER_PLAN.md` (correctness before features; no rewrite without a written decision). Business flows: `docs/product-audit/03-business-flows.md`; that folder is from September 2026 and says "missing" of things built since (credit sales, transfers, credit notes): check the code.

## Laravel, in production

| Where | What |
|---|---|
| `routes/web.php`, `app/Http/Controllers/{Admin,Pos,Store,SuperAdmin,WhatsApp,Instagram}` | Doors: merchant's panel, till, public store, platform, webhooks |
| `app/Http/Middleware/` | Shop, branch, role, permission, plan, session, language |
| `app/Support/` | **The business rules**, one class per rule. Controllers stay thin |
| `app/Models/`, `database/migrations/` | Data. No global scope on the shop |
| `routes/console.php`, `app/Jobs/`, `app/Console/Commands/` | Schedule, queue, commands |
| `resources/js/Pages/{Admin,Platform,Pos}`, `resources/js/Components/` | React screens through Inertia, no separate API |
| `resources/js/site.tsx`, `storefront/` | The shop's site; `storefront/src/site/` is the source |
| `mobile/` | The two till applications and native printing (`mobile/PROTOCOL.md`) |
| `ops/`, `deploy/`, `scripts/` | Backup, load test, measuring, deploy |
| `tests/Feature/`, `tests/js/` | About 1,180 PHP files whose names state the rules, and 339 of Vitest |

One small server, one PostgreSQL. More memory or a new service is a cost: the owner decides.

## Node.js, on its way

`node-migration/server/` on `migration/integration`: AdonisJS 7 and TypeScript, the same React files, the same database, files and sessions. A move or a return changes the address in nginx, not the data. Each route is proven by comparing its answer and what it writes with Laravel's. Rules: `.claude/rules/node-migration.md`. **After the switch this file, `.claude/rules/` and the lists of the skill `verify` are to be pointed at the Node modules**: they name PHP files today.

## Decisions

`AI_COMMAND_CENTER/DECISIONS.md` (DEC-001 to DEC-004) is the log; add there, in its form. Decisions of the owner that live only in code comments are quoted in the rules with their date.
