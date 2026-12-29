# C7 — مسارٌ × فاعل (مولَّد من `c7/matrix.mjs`، لا يُحرَّر)

الخليّةُ حالةُ الردّ على النظامين معًا: `403` مُنع عند الباب، و`200`/`302`/`404`/`422` دخل. الكتابةُ بمدخلٍ فارغ وعلى معرّفٍ غائب.

| المسار | guest | admin_a | manager_a | accountant_a | inventory_a | sales_a | delivery_a | cashier_a | manual_a | manualempty_a | bound_a | admin_b | admin_c | admin_d | admin_e | super | psales | sales_a + finance، employees | delivery_a + employees، payroll.view، payroll.pay | cashier_a + finance، bank.reconcile، journal.reverse، receivables.uncollected.view، customer.payment.create |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| GET /admin/finance | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/banks | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 302 | 403 | 302 |
| PUT /admin/finance/banks/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 404 | 403 | 404 |
| POST /admin/finance/banks/{id}/primary | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 404 | 403 | 404 |
| DELETE /admin/finance/banks/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 404 | 403 | 404 |
| GET /admin/finance/statement/{id?} | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/bank/import | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 302 |
| POST /admin/bank/rematch | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 302 |
| DELETE /admin/bank/clear | 419 | 303 | 303 | 303 | 403 | 403 | 403 | 403 | 403 | 403 | 303 | 303 | 303 /subscription-expired | 303 / | 303 | 303 | 403 | 403 | 403 | 303 |
| GET /admin/finance/chart | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/chart | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 302 | 403 | 302 |
| PUT /admin/finance/chart/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 404 | 403 | 404 |
| POST /admin/finance/chart/{id}/toggle | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 404 | 403 | 404 |
| DELETE /admin/finance/chart/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 404 | 403 | 404 |
| GET /admin/finance/journal | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/journal | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 302 | 403 | 302 |
| POST /admin/finance/journal/{id}/reverse | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 404 |
| GET /admin/finance/assets | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/assets | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 302 | 403 | 302 |
| DELETE /admin/finance/assets/categories | 419 | 303 | 303 | 303 | 403 | 403 | 403 | 403 | 403 | 403 | 303 | 303 | 303 /subscription-expired | 303 / | 303 | 303 | 403 | 303 | 403 | 303 |
| POST /admin/finance/assets/depreciate | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 302 | 403 | 302 |
| POST /admin/finance/assets/{id}/dispose | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 404 | 403 | 404 |
| DELETE /admin/finance/assets/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 404 | 403 | 404 |
| GET /admin/finance/balance-sheet | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| GET /admin/finance/summary | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| GET /admin/finance/dues | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| GET /admin/finance/transactions | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/transactions | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 302 | 403 | 302 |
| GET /admin/finance/transactions/{id}/paper | 302 / | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 404 | 403 | 404 |
| GET /admin/finance/receivables | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| GET /admin/finance/receivables/{customer}/statement | 302 / | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 404 | 403 | 404 |
| PUT /admin/finance/receivables/{customer}/credit | 419 | 303 | 303 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 303 | 303 | 303 /subscription-expired | 303 / | 303 | 303 | 403 | 403 | 403 | 403 |
| POST /admin/finance/receivables/{customer}/bill | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 403 |
| GET /admin/finance/cheques | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/cheques/{id}/clear | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/cheques/{id}/unclear | 419 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/cheques/{id}/bounce | 419 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 403 |
| GET /admin/finance/uncollected | 302 / | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 403 | 403 | 200 |
| GET /admin/finance/payment-links | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/payment-links | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/payment-links/{id}/cancel | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| GET /admin/finance/payment-links/invoices | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| GET /admin/finance/paymob-settlements/candidates | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 200 | 403 | 200 |
| POST /admin/finance/paymob-settlements | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/retry | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/cancel | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/drafts | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/items | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/waiting | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/items/remove | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/drop-unsure | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/post | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlements/{id}/attribute | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| POST /admin/finance/paymob-settlement-items/{id}/remove | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| GET /admin/payroll | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 403 | 200 | 403 |
| POST /admin/payroll | 419 | 302 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 302 | 403 |
| PUT /admin/payroll/lines/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 403 | 404 | 403 |
| POST /admin/payroll/{id}/lines | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 404 | 403 |
| DELETE /admin/payroll/lines/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 403 | 404 | 403 |
| POST /admin/payroll/{id}/approve | 419 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 403 | 403 |
| DELETE /admin/payroll/{id} | 419 | 404 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 403 | 404 | 403 |
| GET /admin/payroll/payments | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 403 | 200 | 403 |
| POST /admin/payroll/{id}/pay | 419 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 302 /subscription-expired | 302 / | 404 | 302 | 403 | 403 | 404 | 403 |
| GET /admin/payroll/advances | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 403 | 200 | 403 |
| POST /admin/payroll/advances | 419 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 302 | 403 |
| GET /admin/payroll/end-of-service | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 403 | 200 | 403 |
| POST /admin/payroll/end-of-service | 419 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 302 | 403 |
| GET /admin/payroll/social-protection | 302 / | 200 | 200 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 302 /subscription-expired | 302 / | 200 | 302 | 403 | 403 | 200 | 403 |
| POST /admin/payroll/social-protection | 419 | 302 | 302 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 302 | 302 | 302 /subscription-expired | 302 / | 302 | 302 | 403 | 403 | 403 | 403 |
| PUT /admin/payroll/social-protection/{id} | 419 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 403 | 403 | 403 |
| DELETE /admin/payroll/social-protection/{id} | 419 | 404 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 404 | 404 | 303 /subscription-expired | 303 / | 404 | 303 | 403 | 403 | 403 | 403 |
