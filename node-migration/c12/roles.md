# C12 — مسار × فاعل (مولَّد: `node c12/roles.mjs`، لا يُحرَّر بيد)

119 مسارًا × 8 فاعلين، بمعرّفاتٍ موجودة وجسمٍ فارغ. الحالةُ حالةُ Laravel، وNode يطابقها.

| | المسار | guest | super | psales | admin_a | manager_a | accountant_a | cashier_a | manualempty_a |
|---|---|---|---|---|---|---|---|---|---|
| GET | `/activity` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/addon-orders/{id}/approve` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/addon-orders/{id}/cancel` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/agreements/{id}/link` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/business-addons/{id}/end` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/business-addons/{id}/renew` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/business-addons/{id}/renews` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/create` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/purges` | 302 → / | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/purges/{runId}/download` | 302 → / | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/self-signups` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/xlsx` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{business}/addendum` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{business}/invoices/{invoice}/addendum` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{business}/invoices/{invoice}/archive` | 419 | 422 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{business}/invoices/{invoice}/link/reissue` | 419 | 422 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{business}/invoices/{invoice}/link/revoke` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/{business}/send-documents` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{business}/send-documents` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| DELETE | `/businesses/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/{id}` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/businesses/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/account` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/activate` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/addon-orders` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/addon-orders/many` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/addons` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/businesses/{id}/agreement` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/agreement/preview` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/attachments` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/businesses/{id}/classification` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/{id}/edit` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/impersonate` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| DELETE | `/businesses/{id}/purge` | 419 | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/businesses/{id}/purge-status` | 302 → / | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| DELETE | `/businesses/{id}/recovery-email` | 419 | 422 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/recovery-email` | 419 | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/recovery-email/resend` | 419 | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/renew` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/trial/convert` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/trial/extend` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/businesses/{id}/upgrade` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/demo` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/demo` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| DELETE | `/demo/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/demo/{id}/reseed` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/documents` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/documents` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/documents/templates` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/documents/templates` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/documents/templates/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/documents/templates/{id}/preview` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/documents/{id}` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/documents/{id}/cancel` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/documents/{id}/shared` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/invoice-corrections` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/invoices/{id}/cancel` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/invoices/{id}/pay` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/invoices/{number}/paper` | 302 → / | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/payroll-expenses` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/plans` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/plans/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/plans/{id}/policy-price` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| DELETE | `/platform-attachments/{attachment}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/platform-attachments/{attachment}` | 302 → / | 404 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/platform-invoice-design` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/platform-invoice-design` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/platform-invoice-design/preview` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/pos-catalog` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/sectors` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/sectors` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/sectors/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/service-terms/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/service-terms/{id}/approve` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/service-terms/{id}/preview` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/settings` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/settings` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/settings/billing-logo` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/settings/test-email` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/signup-requests` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests` | 419 | 422 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/signup-requests/new` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/preview-paper` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/quote` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/signup-requests/{id}` | 419 | 422 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/account` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/signup-requests/{id}/agreement` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/agreement` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/agreement/link` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/approve` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/attachments` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/cancel` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/convert` | 419 | 422 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/documents/{docId}/archive` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/signup-requests/{id}/edit` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/issue` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/link` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/logo` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/payment` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/send` | 419 | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/signup-requests/{id}/settle` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/subscriptions` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/subscriptions/addons` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/subscriptions/addons` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/subscriptions/addons/launch` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/subscriptions/addons/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/subscriptions/addons/{id}/plans` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/subscriptions/invoices` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/subscriptions/invoices/xlsx` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| GET | `/subscriptions/plans` | 302 → / | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| DELETE | `/subscriptions/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/subscriptions/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/users` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| DELETE | `/users/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| PUT | `/users/{id}` | 419 | 303 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/users/{id}/impersonate` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/users/{id}/restore` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
| POST | `/users/{id}/toggle` | 419 | 302 | 403 | 403 | 403 | 403 | 403 | 403 |
