# حالة المسارات (مولَّد آليًّا — لا يُحرَّر يدويًّا)

المصدر: `manifest/routes.json` (من Laravel المرجعيّ) + `manifest/status.json` (أدلّة الاختبار وحدها). يُعاد توليده بـ`node node-migration/manifest/report.mjs --md`.

الخطوات المُدخَلة: t4(✔ 71)، t4b(✔ 85)، t4c(✔ 28)، t2(✔ 140)، t3(✔ 1186)، t3b(✔ 2775)، t3c(✔ 1752)، t3d(✔ 2510)، t5-0(✔ 0)، t5a(✔ 0)، t5b(✔ 2136)، t5lang(✔ 0)، auto-fn(✔ 4)، auto-scn(✔ 6)، auto-get(✔ 12)

مسارات التطبيق (بلا رقع المرجع): 1016 صفّ طريقة×مسار.

| الحالة | العدد |
|---|---|
| complete | 5 |
| partial501 | 18 |
| registered-untested | 4 |
| not-ported | 989 |

## حسب الطريقة

| الطريقة | complete | partial501 | registered-untested | not-ported | المجموع |
|---|---|---|---|---|---|
| DELETE | 1 | 1 | 0 | 70 | 72 |
| GET | 0 | 8 | 4 | 378 | 390 |
| PATCH | 0 | 1 | 0 | 5 | 6 |
| POST | 3 | 5 | 0 | 468 | 476 |
| PUT | 1 | 3 | 0 | 68 | 72 |

## حسب القسم

| القسم | complete | partial501 | registered-untested | not-ported | المجموع |
|---|---|---|---|---|---|
| `/admin/products` | 2 | 7 | 1 | 78 | 88 |
| `/admin/finance` | 0 | 0 | 0 | 53 | 53 |
| `/admin/integrations` | 0 | 0 | 0 | 53 | 53 |
| `/pos` | 0 | 2 | 0 | 45 | 47 |
| `/super-admin/businesses` | 0 | 0 | 0 | 46 | 46 |
| `/admin/website` | 0 | 0 | 0 | 43 | 43 |
| `/admin/customer-invoices` | 0 | 0 | 0 | 42 | 42 |
| `/admin/inventory` | 1 | 4 | 1 | 31 | 37 |
| `/super-admin/crm` | 0 | 0 | 0 | 33 | 33 |
| `/admin/purchases` | 0 | 0 | 0 | 32 | 32 |
| `/admin/reports` | 0 | 0 | 0 | 32 | 32 |
| `/admin/marketing` | 0 | 0 | 0 | 31 | 31 |
| `/admin/orders` | 0 | 2 | 0 | 29 | 31 |
| `/admin/customers` | 0 | 0 | 0 | 26 | 26 |
| `/super-admin/signup-requests` | 0 | 0 | 0 | 21 | 21 |
| `/super-admin/whatsapp` | 0 | 0 | 0 | 19 | 19 |
| `/admin/preparation` | 0 | 0 | 0 | 18 | 18 |
| `/admin/payroll` | 0 | 0 | 0 | 17 | 17 |
| `/admin/settings` | 0 | 0 | 0 | 17 | 17 |
| `/super-admin/subscriptions` | 0 | 0 | 0 | 12 | 12 |
| `/admin/suppliers` | 0 | 0 | 0 | 11 | 11 |
| `/admin/whatsapp-inbox` | 0 | 0 | 0 | 11 | 11 |
| `/super-admin/documents` | 0 | 0 | 0 | 11 | 11 |
| `/admin/expenses` | 1 | 0 | 0 | 9 | 10 |
| `/admin/quotations` | 0 | 0 | 0 | 10 | 10 |
| `/admin/employees` | 0 | 0 | 0 | 9 | 9 |
| `/my` | 0 | 0 | 0 | 9 | 9 |
| `/admin/export` | 0 | 0 | 0 | 8 | 8 |
| `/admin/notifications` | 0 | 0 | 0 | 8 | 8 |
| `/super-admin/notifications` | 0 | 0 | 0 | 8 | 8 |
| `/super-admin/users` | 0 | 0 | 0 | 8 | 8 |
| `/admin/devices` | 0 | 0 | 0 | 7 | 7 |
| `/s` | 0 | 0 | 0 | 7 | 7 |
| `/super-admin/conversations` | 0 | 0 | 0 | 7 | 7 |
| `/admin/backup` | 0 | 0 | 0 | 6 | 6 |
| `/admin/projects` | 0 | 0 | 0 | 6 | 6 |
| `/recovery` | 0 | 0 | 0 | 6 | 6 |
| `/admin/branches` | 1 | 0 | 1 | 3 | 5 |
| `/admin/help` | 0 | 0 | 0 | 5 | 5 |
| `/admin/coupons` | 0 | 0 | 0 | 4 | 4 |
| `/admin/custom-order-templates` | 0 | 0 | 0 | 4 | 4 |
| `/admin/customer-payments` | 0 | 1 | 0 | 3 | 4 |
| `/connect` | 0 | 0 | 0 | 4 | 4 |
| `/super-admin/demo` | 0 | 0 | 0 | 4 | 4 |
| `/super-admin/flower-shops` | 0 | 0 | 0 | 4 | 4 |
| `/super-admin/invoices` | 0 | 0 | 0 | 4 | 4 |
| `/super-admin/sectors` | 0 | 0 | 0 | 4 | 4 |
| `/super-admin/service-terms` | 0 | 0 | 0 | 4 | 4 |
| `/super-admin/settings` | 0 | 0 | 0 | 4 | 4 |
| `/webhooks/instagram` | 0 | 0 | 0 | 4 | 4 |
| `/webhooks/whatsapp` | 0 | 0 | 0 | 4 | 4 |
| `/` | 0 | 0 | 0 | 3 | 3 |
| `/admin/alerts` | 0 | 0 | 0 | 3 | 3 |
| `/admin/bank` | 0 | 0 | 0 | 3 | 3 |
| `/admin/dashboard` | 0 | 1 | 0 | 2 | 3 |
| `/admin/delivery-notes` | 0 | 0 | 0 | 3 | 3 |
| `/admin/expense-types` | 0 | 0 | 0 | 3 | 3 |
| `/admin/job-titles` | 0 | 0 | 0 | 3 | 3 |
| `/admin/subscription` | 0 | 0 | 0 | 3 | 3 |
| `/sign` | 0 | 0 | 0 | 3 | 3 |
| `/sitemap.xml` | 0 | 0 | 0 | 3 | 3 |
| `/super-admin/business-addons` | 0 | 0 | 0 | 3 | 3 |
| `/super-admin/plans` | 0 | 0 | 0 | 3 | 3 |
| `/super-admin/platform-invoice-design` | 0 | 0 | 0 | 3 | 3 |
| `/super-admin/reports` | 0 | 0 | 0 | 3 | 3 |
| `/admin/addons` | 0 | 1 | 0 | 1 | 2 |
| `/admin/archives` | 0 | 0 | 0 | 2 | 2 |
| `/admin/setup` | 0 | 0 | 0 | 2 | 2 |
| `/admin/store` | 0 | 0 | 0 | 2 | 2 |
| `/checkout` | 0 | 0 | 0 | 2 | 2 |
| `/forgot-password` | 0 | 0 | 0 | 2 | 2 |
| `/gift-card` | 0 | 0 | 0 | 2 | 2 |
| `/login` | 0 | 0 | 0 | 2 | 2 |
| `/logout` | 0 | 0 | 0 | 2 | 2 |
| `/pi` | 0 | 0 | 0 | 2 | 2 |
| `/profile` | 0 | 0 | 0 | 2 | 2 |
| `/q` | 0 | 0 | 0 | 2 | 2 |
| `/quote` | 0 | 0 | 0 | 2 | 2 |
| `/r` | 0 | 0 | 0 | 2 | 2 |
| `/register` | 0 | 0 | 0 | 2 | 2 |
| `/reset-password` | 0 | 0 | 0 | 2 | 2 |
| `/sitemap-{part}.xml` | 0 | 0 | 0 | 2 | 2 |
| `/super-admin/addon-orders` | 0 | 0 | 0 | 2 | 2 |
| `/super-admin/dashboard` | 0 | 0 | 0 | 2 | 2 |
| `/super-admin/export` | 0 | 0 | 0 | 2 | 2 |
| `/super-admin/instagram` | 0 | 0 | 0 | 2 | 2 |
| `/super-admin/platform-attachments` | 0 | 0 | 0 | 2 | 2 |
| `/{path}` | 0 | 0 | 0 | 2 | 2 |
| `/admin/activity` | 0 | 0 | 0 | 1 | 1 |
| `/admin/branch` | 0 | 0 | 0 | 1 | 1 |
| `/admin/currency` | 0 | 0 | 0 | 1 | 1 |
| `/admin/goals` | 0 | 0 | 0 | 1 | 1 |
| `/admin/language` | 0 | 0 | 0 | 1 | 1 |
| `/admin/live` | 0 | 0 | 0 | 1 | 1 |
| `/admin/search` | 0 | 0 | 0 | 1 | 1 |
| `/app` | 0 | 0 | 0 | 1 | 1 |
| `/demo-login` | 0 | 0 | 0 | 1 | 1 |
| `/forget-device` | 0 | 0 | 0 | 1 | 1 |
| `/health` | 0 | 0 | 0 | 1 | 1 |
| `/i` | 0 | 0 | 0 | 1 | 1 |
| `/instagram` | 0 | 0 | 0 | 1 | 1 |
| `/language` | 0 | 0 | 0 | 1 | 1 |
| `/route-groups` | 0 | 0 | 1 | 0 | 1 |
| `/site` | 0 | 0 | 0 | 1 | 1 |
| `/stop-impersonating` | 0 | 0 | 0 | 1 | 1 |
| `/storefront` | 0 | 0 | 0 | 1 | 1 |
| `/subscription-expired` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/activity` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/agreements` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/automations` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/invoice-corrections` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/language` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/payroll-expenses` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/pos-catalog` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/search` | 0 | 0 | 0 | 1 | 1 |
| `/super-admin/whatsapp-campaigns` | 0 | 0 | 0 | 1 | 1 |
| `/webhooks/paymob` | 0 | 0 | 0 | 1 | 1 |
| `/website` | 0 | 0 | 0 | 1 | 1 |

## 501 قابلة للوصول (مرصودة)

- `GET /admin/addons` — boutiques in the addons screen (Boutiques::options, BoutiqueDues, Vat)
- `POST /admin/customer-payments` — T3C: not ported — cheque collection | T3C: not ported — occurred_at in a format other than YYYY-MM-DD
- `GET /admin/dashboard` — T4: هذه الصفحة غير منقولة
- `GET /admin/inventory` — bracketed query keys (parse_str arrays)
- `GET /admin/inventory/adjustments` — ReportingPeriod presets other than all | ReportingPeriod kinds other than all | bracketed query keys (parse_str arrays) | Ledger::ensureSystemAccounts would write the chart of accounts
- `POST /admin/inventory/adjustments` — date format of adjusted_at | boutique product (StockLosses::consigned) | support session
- `POST /admin/inventory/stocktake` — boutique product (StockLosses::consigned)
- `DELETE /admin/orders/{number}` — T3C: not ported — boutique answers | T3C: not ported — invoice has credit notes | T3C: not ported — invoice carried redeemed loyalty points (returnPointsByAmount) | T3C: not ported — loyalty return rules on
- `PUT /admin/orders/{number}/items/{item}` — T3D: not ported — quantity increase | T3D: not ported — invoice edits feature is on (settlement of the difference) | T3D: not ported — loyalty return rules on | T3D: not ported — order settled after sale
- `GET /admin/products` — stock filter «راكد» (order items lookup) | bracketed query keys (parse_str arrays) | category names without an English name (Lexicon::translate)
- `POST /admin/products` — product images (T5C) | composition draft: variants/recipe/add-ons (T5C) | boutique-linked product
- `GET /admin/products/create` — category names without an English name (Lexicon::translate)
- `GET /admin/products/{id}` — non-decimal product id (shared with other Laravel routes / PHP numeric casts) | category names without an English name (Lexicon::translate) | product images (ImageVariants / Storage::url)
- `PUT /admin/products/{id}` — boutique-linked product | product images (T5C)
- `GET /admin/products/{id}/edit` — non-decimal product id (shared with other Laravel routes / PHP numeric casts) | category names without an English name (Lexicon::translate) | product images (ImageVariants / Storage::url)
- `PATCH /admin/products/{id}/quick` — boutique-linked product
- `POST /pos/checkout` — T3: not ported — redemption without an agreed discount (offline replay path) | T3: not ported — due_at in a format other than YYYY-MM-DD
- `PUT /pos/orders/{number}/items/{item}` — T3D: not ported — the till door of the line correction (device branch)

## مسارات في Node بلا مقابل في Laravel (تجريبيّة/مساعدة)

- GET `/__t4/decisions`
- GET `/__t4/group-sizes`

