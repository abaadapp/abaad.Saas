# Who owns what — one table for the coordinator and the cloud sessions

Made by `c13/owners.mjs` from the manifest, two route tables and the start files of every worker branch, 2026-12-24 14:10 UTC. Every row has exactly one owner; `c13/owners.json` holds the rules. **Coordinator: where CLAIMS differs, this table has the owner's later decisions** (C10, C11, C12, C16, C2, and C14 for `/admin/inventory/supply*`, as C14 reported it at 14:12 UTC). **L-T5B: please do not start the six supply rows; if you have unpushed work on them, push it or say so.**

## The 157 rows without code in round 6

**157 is the right starting number. My later "134" was not:** I had compared paths without their host. 157 = 23 + 134.

| | rows |
|---|---:|
| without a row in round 6's count | **157** |
| bound to a shop's or the portal's own host. They have code: 16 in C9's host door, 5 from C8, 2 from C15. The count does not match hosts, so it never sees them | −23 |
| ported since, in round 7's code (C7 ×2, C12 ×1) | −3 |
| ported since, on a branch, for round 8 (L-T5B ×11, C6 ×1, C12 ×1) | −13 |
| **still to port** | **118** |

The same gap makes "routes with code" 23 too low in every round so far: round 6 is 882 of 1,016 (86.8 %), not 859. The strict count does not change. Those 23 rows are not in it.

| owner | served | in this round | on a branch | to do | total |
|---|---:|---:|---:|---:|---:|
| C10 | 0 | 0 | 0 | 20 | 20 |
| C11 | 0 | 0 | 0 | 10 | 10 |
| C12 | 0 | 1 | 1 | 19 | 21 |
| C14 | 0 | 0 | 0 | 6 | 6 |
| C16 | 0 | 0 | 0 | 32 | 32 |
| C2 | 0 | 0 | 0 | 5 | 5 |
| C6 | 0 | 0 | 1 | 0 | 1 |
| C7 | 0 | 2 | 0 | 0 | 2 |
| C9 | 23 | 0 | 0 | 0 | 23 |
| L-T12 | 0 | 0 | 0 | 26 | 26 |
| L-T5B | 0 | 0 | 11 | 0 | 11 |
| **all** | 23 | 3 | 13 | 118 | 157 |

**C10 — to do (20)**
GET /app · POST /super-admin/crm/language · POST /super-admin/crm/notifications/clear · POST /super-admin/crm/notifications/dismiss · POST /super-admin/crm/notifications/done · GET /super-admin/crm/notifications/feed · GET /super-admin/crm/notifications/history · POST /super-admin/crm/notifications/open · POST /super-admin/crm/notifications/reopen · POST /super-admin/crm/notifications/snooze · POST /super-admin/language · POST /super-admin/notifications/clear · POST /super-admin/notifications/dismiss · POST /super-admin/notifications/done · GET /super-admin/notifications/feed · GET /super-admin/notifications/history · POST /super-admin/notifications/open · POST /super-admin/notifications/reopen · POST /super-admin/notifications/snooze · GET /super-admin/search

**C11 — to do (10)**
POST /admin/expense-types · DELETE /admin/expense-types/{id} · PUT /admin/expense-types/{id} · GET /admin/expenses · DELETE /admin/expenses/{id} · GET /admin/expenses/{id}/attachment · POST /admin/expenses/{id}/paid · DELETE /admin/expenses/{id}/purge · POST /admin/expenses/{id}/restore · PUT /admin/expenses/{id}/scope

**C12 — in this round (1)**
GET /super-admin/documents/templates/{id}/preview

**C12 — on a branch (1)** c12-platform-accounts
GET /super-admin/businesses/purges/{runId}/download

**C12 — to do (19)**
GET /super-admin/activity · GET /super-admin/demo · POST /super-admin/demo · DELETE /super-admin/demo/{id} · POST /super-admin/demo/{id}/reseed · POST /super-admin/payroll-expenses · POST /super-admin/pos-catalog · POST /super-admin/sectors · PUT /super-admin/sectors/{id} · GET /super-admin/settings · POST /super-admin/settings · POST /super-admin/settings/billing-logo · POST /super-admin/settings/test-email · POST /super-admin/users · DELETE /super-admin/users/{id} · PUT /super-admin/users/{id} · POST /super-admin/users/{id}/impersonate · POST /super-admin/users/{id}/restore · POST /super-admin/users/{id}/toggle

**C14 — to do (6)**
GET /admin/inventory/supply · POST /admin/inventory/supply · GET /admin/inventory/supply/{id} · POST /admin/inventory/supply/{id}/approve · POST /admin/inventory/supply/{id}/cancel · POST /admin/inventory/supply/{id}/reject

**C16 — to do (32)**
POST /super-admin/automations/switch · PUT /super-admin/businesses/{id}/whatsapp · POST /super-admin/businesses/{id}/whatsapp/billing · POST /super-admin/businesses/{id}/whatsapp/billing/estimate · POST /super-admin/businesses/{id}/whatsapp/billing/read · POST /super-admin/businesses/{id}/whatsapp/billing/reopen · POST /super-admin/businesses/{id}/whatsapp/billing/retry · POST /super-admin/businesses/{id}/whatsapp/check · DELETE /super-admin/businesses/{id}/whatsapp/client-link · POST /super-admin/businesses/{id}/whatsapp/client-link · POST /super-admin/instagram/credentials · POST /super-admin/instagram/mode · POST /super-admin/whatsapp-campaigns/switch · POST /super-admin/whatsapp/app-webhook/check · POST /super-admin/whatsapp/billing-lock/launch · POST /super-admin/whatsapp/billing-lock/relock · POST /super-admin/whatsapp/billing-trial · DELETE /super-admin/whatsapp/billing-trial/{trial} · POST /super-admin/whatsapp/billing-trial/{trial}/pass · POST /super-admin/whatsapp/merchant-link · POST /super-admin/whatsapp/merchant-link/auto-sender · POST /super-admin/whatsapp/merchant-link/coexistence · POST /super-admin/whatsapp/merchant-link/config · POST /super-admin/whatsapp/merchant-link/pilot · DELETE /super-admin/whatsapp/packs/{id} · POST /super-admin/whatsapp/packs/{id}/approve · DELETE /super-admin/whatsapp/sales · POST /super-admin/whatsapp/sales · DELETE /super-admin/whatsapp/shared · POST /super-admin/whatsapp/shared · POST /super-admin/whatsapp/shared-cost · POST /super-admin/whatsapp/support-inbox

**C2 — to do (5)**
GET /admin/reports/xlsx · GET /super-admin/export/businesses · GET /super-admin/export/invoices · GET /super-admin/reports · GET /super-admin/reports/feed

**C6 — on a branch (1)** c6-invoices
GET /i/{token}

**C7 — in this round (2)**
POST /admin/finance/payment-links · POST /admin/finance/payment-links/{id}/cancel

**L-T12 — to do (26)**
GET /super-admin/conversations · POST /super-admin/conversations/{id}/assign · GET /super-admin/conversations/{id}/files/{attachment} · POST /super-admin/conversations/{id}/priority · POST /super-admin/conversations/{id}/reply · POST /super-admin/conversations/{id}/status · POST /super-admin/conversations/{id}/to-crm · GET /super-admin/crm/conversations · POST /super-admin/crm/conversations/start · POST /super-admin/crm/conversations/{id}/feedback · GET /super-admin/crm/conversations/{id}/files/{attachment} · POST /super-admin/crm/conversations/{id}/reply · POST /super-admin/crm/conversations/{id}/suggest · GET /super-admin/crm/leads · POST /super-admin/crm/leads · GET /super-admin/crm/leads/{id} · PUT /super-admin/crm/leads/{id} · POST /super-admin/crm/leads/{id}/assign · POST /super-admin/crm/leads/{id}/convert · POST /super-admin/crm/leads/{id}/lose · POST /super-admin/crm/leads/{id}/notes · POST /super-admin/crm/leads/{id}/reopen · POST /super-admin/crm/leads/{id}/signup-documents/{doc}/send · POST /super-admin/crm/leads/{id}/stage · POST /super-admin/crm/leads/{id}/tasks · POST /super-admin/crm/tasks/{task}

**L-T5B — on a branch (11)** nodejs
GET /admin/inventory/transfers · POST /admin/inventory/transfers · GET /admin/inventory/transfers/products · GET /admin/inventory/transfers/{id} · POST /admin/inventory/transfers/{id}/approve · POST /admin/inventory/transfers/{id}/cancel · POST /admin/inventory/transfers/{id}/dispatch · POST /admin/inventory/transfers/{id}/prepare · POST /admin/inventory/transfers/{id}/receive · POST /admin/inventory/transfers/{id}/reject · POST /admin/inventory/transfers/{id}/resolve

## Rows nobody has started

| rows | owner now | what I checked | proposal, **not decided** |
|---|---|---|---|
| 13 | L-T12 | last commit of `migration/t12-platform` 23 December 15:42 UTC; no branch registers a row | C5: leads, tasks, `signup-documents/{doc}/send` |
| 13 | L-T12 | the same | C14: support and CRM conversations with their files. Replies go through C16's senders; `suggest` calls a paid AI service, so only against a stub |

C5, C3 and C1 have finished their work and are free; C14 has started the supply rows. L-T12 and L-T5B run on the owner's computer; I see only what they push.

## Shared code: one owner each

| what | place | owner |
|---|---|---|
| ledger post / reverse | `console/support/ledger.ts` / `ledger_reverse.ts` | C3 / C7 |
| generated runtime core, dates, collections | `server/app/runtime/` | C13 keeps the one copy; C9, C15, C16 change it there |
| session read and write, flash | `t4/session*.ts` | L-T5B |
| merchant door and security headers | `settings/http.ts`, `settings/headers.ts` | C4 |
| validation | `core/validation/` | C1 |
| PDF engine | `pdf/` | C15 |
| WhatsApp and Instagram senders | `t11/gen/` | C16 |
| test tools | `auto/`, `manifest/`, `c13/`, `run-all.sh`, `env.sh` guard | C13 |
