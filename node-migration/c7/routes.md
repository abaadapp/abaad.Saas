# مسارات C7 — مولَّد من `c7/routes.mjs`، لا يُحرَّر

| المسار | الاسم | وسائط فوق سلسلة اللوحة | المتحكّم | الخدمات | النوع | الحال |
|---|---|---|---|---|---|---|
| DELETE /admin/bank/clear | admin.bank.clear | may:bank.reconcile | Admin/BankStatementController@clear | Activity، Bank | كتابة · مال | لم يُنقل |
| POST /admin/bank/import | admin.bank.import | may:bank.reconcile | Admin/BankStatementController@import | Activity، Bank، Sheet | كتابة | لم يُنقل |
| POST /admin/bank/rematch | admin.bank.rematch | may:bank.reconcile | Admin/BankStatementController@rematch | Bank | كتابة | لم يُنقل |
| GET /admin/finance | admin.finance.index | — | Admin/Finance/BankAccountController@index | Bank، Ledger | قراءة | منقول |
| GET /admin/finance/assets | admin.finance.assets | — | Admin/Finance/FixedAssetController@index | AssetCategories، Ledger | قراءة | منقول |
| POST /admin/finance/assets | admin.finance.assets.store | — | Admin/Finance/FixedAssetController@store | Activity، AssetCategories، BooksPeriod، Ledger | كتابة · مال | منقول |
| DELETE /admin/finance/assets/categories | admin.finance.assets.categories.destroy | — | Admin/Finance/FixedAssetController@hideCategory | Activity، AssetCategories، Ledger | كتابة | منقول |
| POST /admin/finance/assets/depreciate | admin.finance.assets.depreciate | — | Admin/Finance/FixedAssetController@depreciate | Activity، AssetCategories، Ledger | كتابة · مال | منقول |
| DELETE /admin/finance/assets/{id} | admin.finance.assets.destroy | — | Admin/Finance/FixedAssetController@destroy | Activity، AssetCategories، Ledger | كتابة | منقول |
| POST /admin/finance/assets/{id}/dispose | admin.finance.assets.dispose | — | Admin/Finance/FixedAssetController@dispose | Activity، AssetCategories، Ledger | كتابة · مال | منقول |
| GET /admin/finance/balance-sheet | admin.finance.balanceSheet | — | Admin/Finance/OverviewController@balanceSheet | Ledger | قراءة | منقول |
| POST /admin/finance/banks | admin.finance.banks.store | — | Admin/Finance/BankAccountController@store | Bank، Ledger | كتابة · مال | منقول |
| DELETE /admin/finance/banks/{id} | admin.finance.banks.destroy | — | Admin/Finance/BankAccountController@destroy | Bank، Ledger | كتابة · مال | منقول |
| PUT /admin/finance/banks/{id} | admin.finance.banks.update | — | Admin/Finance/BankAccountController@update | Bank، Ledger | كتابة · مال | منقول |
| POST /admin/finance/banks/{id}/primary | admin.finance.banks.primary | — | Admin/Finance/BankAccountController@primary | Bank، Ledger | كتابة · مال | منقول |
| GET /admin/finance/chart | admin.finance.chart | — | Admin/Finance/ChartController@index | Ledger | قراءة | منقول |
| POST /admin/finance/chart | admin.finance.chart.store | — | Admin/Finance/ChartController@store | — | كتابة | منقول |
| DELETE /admin/finance/chart/{id} | admin.finance.chart.destroy | — | Admin/Finance/ChartController@destroy | — | كتابة | منقول |
| PUT /admin/finance/chart/{id} | admin.finance.chart.update | — | Admin/Finance/ChartController@update | — | كتابة | منقول |
| POST /admin/finance/chart/{id}/toggle | admin.finance.chart.toggle | — | Admin/Finance/ChartController@toggle | — | كتابة | منقول |
| GET /admin/finance/cheques | admin.finance.cheques | — | Admin/ChequeController@index | Cheques | قراءة | لم يُنقل |
| POST /admin/finance/cheques/{id}/bounce | admin.finance.cheques.bounce | — | Admin/ChequeController@bounce | Cheques | كتابة · مال | لم يُنقل |
| POST /admin/finance/cheques/{id}/clear | admin.finance.cheques.clear | — | Admin/ChequeController@clear | Cheques | كتابة · مال | لم يُنقل |
| GET /admin/finance/dues | admin.finance.dues | — | Admin/Finance/OverviewController@dues | BoutiqueHolds، BoutiqueInvoiceDues، BoutiqueReturns، BoutiqueSaleAccrual، Receivables | قراءة | لم يُنقل |
| GET /admin/finance/journal | admin.finance.journal | — | Admin/Finance/JournalController@index | Ledger، Pagination، Search، Sort | قراءة | منقول |
| POST /admin/finance/journal | admin.finance.journal.store | — | Admin/Finance/JournalController@store | Activity، Ledger | كتابة · مال | منقول |
| POST /admin/finance/journal/{id}/reverse | admin.finance.journal.reverse | may:journal.reverse | Admin/Finance/JournalController@reverse | Activity، Ledger | كتابة · مال | منقول |
| GET /admin/finance/payment-links | admin.finance.paymentLinks | — | Admin/Finance/PaymentLinkController@index | PaymentLinks، PaymobSettlements | قراءة | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/payment-links | admin.finance.paymentLinks.store | — | Admin/Finance/PaymentLinkController@store | PaymentLinks | كتابة · مال | C6 (روابط الدفع وPaymob) |
| GET /admin/finance/payment-links/invoices | admin.finance.paymentLinks.invoices | — | Admin/Finance/PaymentLinkController@invoices | — | قراءة | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/payment-links/{id}/cancel | admin.finance.paymentLinks.cancel | — | Admin/Finance/PaymentLinkController@cancel | PaymentLinks | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlement-items/{id}/remove | admin.finance.paymobSettlementItems.remove | may:paymob.settle | Admin/Finance/PaymentLinkController@unattributeSettlementItem | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements | admin.finance.paymobSettlements.store | may:paymob.settle | Admin/Finance/PaymentLinkController@settle | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| GET /admin/finance/paymob-settlements/candidates | admin.finance.paymobSettlements.candidates | — | Admin/Finance/PaymentLinkController@payoutCandidates | PaymobSettlements | قراءة | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/drafts | admin.finance.paymobSettlements.drafts.store | may:paymob.settle | Admin/Finance/PaymentLinkController@openSettlementDraft | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/attribute | admin.finance.paymobSettlements.attribute | may:paymob.settle | Admin/Finance/PaymentLinkController@attributeSettlement | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/cancel | admin.finance.paymobSettlements.cancel | may:paymob.settle | Admin/Finance/PaymentLinkController@cancelSettlement | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/drop-unsure | admin.finance.paymobSettlements.dropUnsure | may:paymob.settle | Admin/Finance/PaymentLinkController@dropUnsureFromSettlementDraft | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/items | admin.finance.paymobSettlements.items.store | may:paymob.settle | Admin/Finance/PaymentLinkController@addToSettlementDraft | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/items/remove | admin.finance.paymobSettlements.items.remove | may:paymob.settle | Admin/Finance/PaymentLinkController@removeFromSettlementDraft | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/post | admin.finance.paymobSettlements.post | may:paymob.settle | Admin/Finance/PaymentLinkController@postSettlementDraft | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/retry | admin.finance.paymobSettlements.retry | may:paymob.settle | Admin/Finance/PaymentLinkController@retrySettlement | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| POST /admin/finance/paymob-settlements/{id}/waiting | admin.finance.paymobSettlements.waiting | may:paymob.settle | Admin/Finance/PaymentLinkController@addWaitingToSettlementDraft | PaymobSettlements | كتابة · مال | C6 (روابط الدفع وPaymob) |
| GET /admin/finance/pdf | admin.finance.pdf | — | PdfController@financeReport | Activity، Pdf، PdfRows، TenantExportGuard، TransactionsList | قراءة | ملفّ (PDF/XLSX) |
| GET /admin/finance/receivables | admin.finance.receivables | — | Admin/ReceivablesController@index | Receivables | قراءة | لم يُنقل |
| POST /admin/finance/receivables/{customer}/bill | admin.finance.customerBill | — | Admin/ReceivablesController@bill | CustomerInvoices | كتابة · مال | لم يُنقل |
| PUT /admin/finance/receivables/{customer}/credit | admin.finance.customerCredit | — | Admin/ReceivablesController@credit | Activity، CreditSales | كتابة · مال | لم يُنقل |
| GET /admin/finance/receivables/{customer}/statement | admin.finance.customerStatement | — | Admin/ReceivablesController@statement | CreditSales، Receivables | قراءة | لم يُنقل |
| GET /admin/finance/receivables/{customer}/statement/pdf | admin.finance.customerStatement.pdf | — | PdfController@customerAccountStatement | Activity، Pdf، Receivables، TenantExportGuard | قراءة | ملفّ (PDF/XLSX) |
| GET /admin/finance/statement/{id?} | admin.finance.statement | — | Admin/Finance/BankAccountController@statement | Bank، Ledger | قراءة | منقول |
| GET /admin/finance/summary | admin.finance.summary | — | Admin/Finance/OverviewController@summary | Bank، BoutiqueHolds، BoutiqueReturns، Ledger، Receivables، ReportingPeriod، Settlements، SupplierInvoices | قراءة | لم يُنقل |
| GET /admin/finance/transactions | admin.finance.transactions | — | Admin/FinanceController@index | Books، Pagination، Sort، TransactionsList | قراءة | لم يُنقل |
| POST /admin/finance/transactions | admin.finance.store | — | Admin/FinanceController@store | Books | كتابة · مال | لم يُنقل |
| GET /admin/finance/transactions/{id}/paper | admin.finance.transactionPaper | — | Admin/FinanceController@paper | — | قراءة | لم يُنقل |
| GET /admin/finance/uncollected | admin.finance.uncollected | may:receivables.uncollected.view | Admin/UncollectedController@index | Receivables، UncollectedList | قراءة | لم يُنقل |
| GET /admin/finance/xlsx | admin.finance.xlsx | — | Admin/ReportExportController@financeXlsx | Activity، Exports، TransactionsList | قراءة | ملفّ (PDF/XLSX) |
| GET /admin/payroll | admin.payroll.index | — | Admin/Payroll/PayrollRunController@index | Ledger، PayrollDraft، PayrollMoney، PayrollSwitches، ReportingPeriod، SocialProtection | قراءة | منقول |
| POST /admin/payroll | admin.payroll.store | — | Admin/Payroll/PayrollRunController@store | Activity، PayrollDraft | كتابة · مال | منقول |
| GET /admin/payroll/advances | admin.payroll.advances | — | Admin/Payroll/EmployeeAdvanceController@index | EmployeeAdvances، Ledger | قراءة | منقول |
| POST /admin/payroll/advances | admin.payroll.advances.store | — | Admin/Payroll/EmployeeAdvanceController@store | Activity، EmployeeAdvances | كتابة · مال | منقول |
| GET /admin/payroll/end-of-service | admin.payroll.eosb | — | Admin/Payroll/EndOfServiceController@index | EndOfService، Ledger، PayrollMoney، PayrollSwitches | قراءة | منقول |
| POST /admin/payroll/end-of-service | admin.payroll.eosb.settle | — | Admin/Payroll/EndOfServiceController@settle | Activity، EndOfService، PayrollMoney | كتابة · مال | منقول |
| DELETE /admin/payroll/lines/{id} | admin.payroll.lines.destroy | — | Admin/Payroll/PayrollRunController@destroyLine | PayrollAccruals | كتابة · مال | منقول |
| PUT /admin/payroll/lines/{id} | admin.payroll.lines.update | — | Admin/Payroll/PayrollRunController@updateLine | PayrollAccruals، PayrollMoney، PayrollSwitches، PenaltyRules | كتابة · مال | منقول |
| GET /admin/payroll/payments | admin.payroll.payments | — | Admin/Payroll/PayrollPaymentController@index | Books، Ledger، PayrollSwitches | قراءة | منقول |
| GET /admin/payroll/social-protection | admin.payroll.social | — | Admin/Payroll/SocialProtectionRateController@index | PayrollSwitches | قراءة | منقول |
| POST /admin/payroll/social-protection | admin.payroll.social.store | — | Admin/Payroll/SocialProtectionRateController@store | Activity، SocialProtection | كتابة · مال | منقول |
| DELETE /admin/payroll/social-protection/{id} | admin.payroll.social.destroy | — | Admin/Payroll/SocialProtectionRateController@destroy | Activity | كتابة · مال | منقول |
| PUT /admin/payroll/social-protection/{id} | admin.payroll.social.update | — | Admin/Payroll/SocialProtectionRateController@update | Activity، SocialProtection | كتابة · مال | منقول |
| DELETE /admin/payroll/{id} | admin.payroll.destroy | — | Admin/Payroll/PayrollRunController@destroy | Activity، PayrollAccruals | كتابة · مال | منقول |
| POST /admin/payroll/{id}/approve | admin.payroll.approve | — | Admin/Payroll/PayrollRunController@approve | AccountingPolicies، Activity، EndOfService، Ledger، PayrollAccruals، PayrollMoney، PayrollSwitches، PenaltyRules، SocialProtection | كتابة · مال | منقول |
| POST /admin/payroll/{id}/lines | admin.payroll.lines.add | — | Admin/Payroll/PayrollRunController@addLine | PayrollAccruals | كتابة · مال | منقول |
| POST /admin/payroll/{id}/pay | admin.payroll.pay | — | Admin/Payroll/PayrollPaymentController@pay | Bank، Books، CustomerPayments، Ledger، PayrollSwitches | كتابة · مال | منقول |

المجموع 73: لم يُنقل 16 · منقول 38 · C6 (روابط الدفع وPaymob) 16 · ملفّ (PDF/XLSX) 3. وسلسلةُ اللوحة لكلّها: web ← auth ← export.tenant ← tenant ← business ← panel ← ability ← plan.
