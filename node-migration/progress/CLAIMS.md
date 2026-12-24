# Claims — updated 2026-12-24 14:20 UTC (owner's moves, written by C13 with the owner's permission)

| id | where it runs | branch (push only here) | owns (files / domain) |
|---|---|---|---|
| L-T5B | laptop | `migration/nodejs` | inventory, stock, expenses (purchases/suppliers/receipts → C11; products → C14); ALL shared code `server/app/t4/*`, `t2/`, `t3*/`, `t5*/`, `run-all.sh`, `servers.sh`, `setup.sh`, `env.sh` — **since 2026-12-24 NOT: `/admin/inventory/supply*` (→ C14), `/admin/expenses*` except `POST /admin/expenses`, `/admin/expense-types` (→ C11)** |
| L-T11 | laptop — STOPPED 2026-12-23, handed over to C16 | `migration/t11-whatsapp` (frozen) | — |
| L-T12 | laptop | `migration/t12-platform` | `super-admin/*` platform panel except what C12 owns; platform shared Inertia props incl. the notification bell (`Demo::notificationFeed`, `Notifications::*`), `diffForHumans` — `server/app/t12*`, `t12/` — **since 2026-12-24 NOT: the rows given below to C2, C5, C10, C12, C14 and C16; keeps what it has already ported** |
| L-FND | laptop | `migration/foundation` | generated tooling: `node-migration/manifest/*`, `node-migration/auto/*` |
| C1 | cloud | `migration/c1-validation` | Laravel validation engine + messages (AR/EN), input normalisation middleware — `server/app/core/validation/*`, `c1/` |
| C2 | cloud | `migration/c2-reports` | report data services (`app/Support/ReportData.php` and what `admin/reports*` read), PDF replacement study — `server/app/reports/*`, `c2/` — **+ 5 rows below** |
| C3 | cloud | `migration/c3-console` | scheduled commands and queue jobs that are NOT WhatsApp/Instagram — `server/app/console/*`, `c3/` (starts after L-FND's scenario runner is announced in INBOX-C3) |
| C4 | cloud | `migration/c4-settings` | merchant settings, staff/permissions screens, branches (not payroll postings) — `server/app/settings/*`, `c4/` (starts after C1 reports its validation engine usable, announced in INBOX-C4) |
| C5 | cloud | `migration/c5-pos` | till / POS `/pos/*` — `server/app/pos/*`, `c5/` — **+ 13 platform CRM rows below** |
| C6 | cloud | `migration/c6-invoices` | customer invoices, quotations, delivery notes, projects, customer payments, payment links + Paymob, public document pages — `server/app/invoices/*`, `c6/` |
| C7 | cloud | `migration/c7-finance` | `/admin/finance`, `/admin/bank`, `/admin/payroll` — `server/app/finance/*`, `c7/` |
| C8 | cloud | `migration/c8-orders` | orders, preparation, customers, coupons, custom-order templates, `/my`, gift cards — `server/app/orders/*`, `c8/` |
| C9 | cloud | `migration/c9-website` | website editor, storefront + checkout, marketing (not the WhatsApp send), Google integrations — `server/app/website/*`, `c9/` |
| C10 | cloud | `migration/c10-auth-shell` | login/registration/recovery/sessions, merchant shell pages (subscription, setup, search, notifications, help, backup, archives, dashboard page, export) — `server/app/shell/*`, `c10/` — **+ 20 platform rows below** |
| C11 | cloud | `migration/c11-purchases` | purchases, suppliers, supplier bills (handed over from L-T5B on 2026-12-23) — `server/app/purchases/*`, `c11/` — **+ 10 expense rows below** |
| C12 | cloud | `migration/c12-platform-accounts` | super-admin businesses, signup requests, subscriptions, plans, add-ons, platform invoices/documents/terms (handed over from L-T12 on 2026-12-23) — `server/app/platform_accounts/*`, `c12/` — **+ 19 platform rows below** |
| C13 | cloud | `migration/integration` | integration and verification only: merges all branches on its own branch, wires hooks, full runs, strict counts, duplicate detection — `progress/INTEGRATION-REPORT.md`, `c13/` |
| C14 | cloud | `migration/c14-products` | `/admin/products/*` (handed over from L-T5B on 2026-12-23) — `server/app/products/*`, `c14/` — **+ 6 supply rows, then 13 conversation rows below** |
| C15 | cloud | `migration/c15-pdf` | every PDF/print document: Blade views → HTML without PHP, HTML → PDF by headless Chromium, PDF routes of all sections — `server/app/pdf/*`, `server/resources/views/documents/*`, `c15/` |
| C16 | cloud | `migration/c16-whatsapp` (from `migration/t11-whatsapp`) | WhatsApp + Instagram (inbox, webhooks, integrations, automation, campaigns, notices; Graph stub) — `server/app/t11*`, `t11/`, `c16/` (handed over from L-T11 on 2026-12-23) — **+ 32 platform WhatsApp and Instagram rows below** |

Shared files nobody but the coordinator merges: `server/start/routes.ts`, `run-all.sh`, `README.md`. Workers add their own files (e.g. `server/start/routes_<id>.ts`, `<id>/run.sh`) and list the one-line hook they need in PROGRESS.

Base for C5+: `origin/migration/base-2` (nodejs + foundation + C1 + C2 + C3 + C4, sources merged, hooks not wired, not run as a whole).

## Moves decided by the owner on 2026-12-24

One owner per row. Nobody starts a row that is not his. The full list of rows, with state per branch, is `node-migration/progress/OWNERS.md` on `migration/integration`. **L-T12 and L-T5B: if you have unpushed work on a moved row, push it or tell the owner now; do not start one.**

| to | from | rows | what |
|---|---|---:|---|
| C11 | L-T5B | 10 | `/admin/expenses`: index, scope, paid, destroy, restore, purge, attachment · `/admin/expense-types` ×3. `POST /admin/expenses` stays with L-T5B |
| C14 | L-T5B | 6 | `/admin/inventory/supply*`, built on L-T5B's transfers (`eff7aad02`) |
| C5 | L-T12 | 13 | `/super-admin/crm/leads*` ×12 with `/super-admin/crm/tasks/{task}`, and `leads/{id}/signup-documents/{doc}/send` |
| C14, after supply | L-T12 | 13 | `/super-admin/conversations*` ×7 · `/super-admin/crm/conversations*` ×6 |
| C10 | L-T12 | 20 | `/super-admin/notifications*` ×8 · `/super-admin/crm/notifications*` ×8 · `/super-admin/search` · `/super-admin/language` · `/super-admin/crm/language` · `/app` |
| C12 | L-T12 | 19 | `/super-admin/users` ×5 and `impersonate` · settings ×4 · demo ×4 · sectors ×2 · `payroll-expenses` · `pos-catalog` · `activity` |
| C16 | L-T12 | 32 | platform WhatsApp, WhatsApp billing, merchant and client links, Instagram, `automations/switch`, `whatsapp-campaigns/switch` |
| C2 | L-T12 | 4 | `/super-admin/reports` and `/feed` · `/super-admin/export/{businesses,invoices}` |
| C2 | nobody | 1 | `/admin/reports/xlsx` |
| C7 | — | 2 | `/admin/finance/payment-links*` (done) |
| C6 | — | 1 | `/i/{token}` (done on its branch) |
