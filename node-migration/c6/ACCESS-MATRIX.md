# مسار × فاعل (مولَّد: `node c6/pages.mjs` — لا يُحرَّر)

قرارُ Laravel لكلّ مسارٍ وطابقه Node. «مرّ» = بلغ المعالج؛ 404 لمعرّفٍ غائب بعد الباب. الفعلُ داخل المتحكّم (`customerPayment.create`…) يظهر 403 كذلك.

| المسار | guest | super | psales | admin_a | manager_a | accountant_a | inventory_a | sales_a | delivery_a | cashier_a | manual_a | manualempty_a | admin_b | admin_c | c6_view | c6_issue | c6_none | c6_finance | c6_nobiz | support:admin_a |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `DELETE /admin/projects/{id}` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `DELETE /admin/quotations/{id}` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/customer-invoices` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/customer-invoices/corrections` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/delivery-notes` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/projects` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/projects/{id}` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/quotations` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/quotations/create` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/quotations/{id}` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `GET /admin/quotations/{id}/edit` | → / | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-invoices/corrections/{id}/approve` | 419 | → /super-admin/dashboard | 403 | مرّ (404) | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ (404) |
| `POST /admin/customer-invoices/corrections/{id}/reject` | 419 | → /super-admin/dashboard | 403 | مرّ (404) | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ (404) |
| `POST /admin/customer-invoices/corrections/{id}/withdraw` | 419 | → /super-admin/dashboard | 403 | مرّ (404) | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ (404) |
| `POST /admin/customer-invoices/credit-notes/{id}/order` | 419 | → /super-admin/dashboard | 403 | مرّ | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | مرّ | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-invoices/customers` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-invoices/default-customer` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | 403 | 403 | 403 | 403 | 403 | 403 | 403 | مرّ | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-invoices/{id}/cancel` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | 403 | 403 | 403 | 403 | 403 | 403 | 403 | مرّ | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-invoices/{id}/credit-note` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | 403 | 403 | 403 | 403 | 403 | مرّ | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-invoices/{id}/delivery-notes` | 419 | → /super-admin/dashboard | 403 | مرّ (404) | مرّ (404) | مرّ (404) | 403 | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) |
| `POST /admin/customer-invoices/{id}/issue` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | 403 | 403 | 403 | 403 | 403 | مرّ | → /subscription-expired | 403 | مرّ | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-payments` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | 403 | 403 | 403 | 403 | 403 | مرّ | → /subscription-expired | 403 | مرّ | 403 | 403 | 403 | مرّ |
| `POST /admin/customer-payments/{id}/cancel` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | 403 | 403 | 403 | 403 | 403 | 403 | 403 | مرّ | → /subscription-expired | 403 | 403 | 403 | 403 | 403 | مرّ |
| `POST /admin/delivery-notes/{id}/cancel` | 419 | → /super-admin/dashboard | 403 | مرّ (404) | مرّ (404) | مرّ (404) | 403 | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) |
| `POST /admin/projects` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `POST /admin/projects/{id}/invoices` | 419 | → /super-admin/dashboard | 403 | مرّ (404) | مرّ (404) | مرّ (404) | 403 | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) |
| `POST /admin/quotations` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `POST /admin/quotations/{id}/convert` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `POST /admin/quotations/{id}/status` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `PUT /admin/projects/{id}` | 419 | → /super-admin/dashboard | 403 | مرّ | مرّ | مرّ | 403 | مرّ | مرّ | 403 | 403 | 403 | مرّ | → /subscription-expired | مرّ | مرّ | 403 | 403 | 403 | مرّ |
| `PUT /admin/quotations/{id}` | 419 | → /super-admin/dashboard | 403 | مرّ (404) | مرّ (404) | مرّ (404) | 403 | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) | → /subscription-expired | مرّ (404) | مرّ (404) | 403 | 403 | 403 | مرّ (404) |
