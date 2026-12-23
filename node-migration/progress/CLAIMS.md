# Claims — updated 2026-12-23

| id | where it runs | branch (push only here) | owns (files / domain) |
|---|---|---|---|
| L-T5B | laptop | `migration/nodejs` | inventory, products, stock, receipts, purchases, supplier bills, expenses; ALL shared code `server/app/t4/*`, `t2/`, `t3*/`, `t5*/`, `run-all.sh`, `servers.sh`, `setup.sh`, `env.sh` |
| L-T11 | laptop | `migration/t11-whatsapp` | WhatsApp + Instagram (inbox, webhooks, integrations, campaigns, invoice send) — `server/app/t11*`, `t11/` |
| L-T12 | laptop | `migration/t12-platform` | `super-admin/*` platform panel; platform shared Inertia props incl. the notification bell (`Demo::notificationFeed`, `Notifications::*`), `diffForHumans` — `server/app/t12*`, `t12/` |
| L-FND | laptop | `migration/foundation` | generated tooling: `node-migration/manifest/*`, `node-migration/auto/*` |
| C1 | cloud | `migration/c1-validation` | Laravel validation engine + messages (AR/EN), input normalisation middleware — `server/app/core/validation/*`, `c1/` |
| C2 | cloud | `migration/c2-reports` | report data services (`app/Support/ReportData.php` and what `admin/reports*` read), PDF replacement study — `server/app/reports/*`, `c2/` |
| C3 | cloud | `migration/c3-console` | scheduled commands and queue jobs that are NOT WhatsApp/Instagram — `server/app/console/*`, `c3/` (starts after L-FND's scenario runner is announced in INBOX-C3) |
| C4 | cloud | `migration/c4-settings` | merchant settings, staff/permissions screens, branches (not payroll postings) — `server/app/settings/*`, `c4/` (starts after C1 reports its validation engine usable, announced in INBOX-C4) |

Shared files nobody but the coordinator merges: `server/start/routes.ts`, `run-all.sh`, `README.md`. Workers add their own files (e.g. `server/start/routes_<id>.ts`, `<id>/run.sh`) and list the one-line hook they need in PROGRESS.
