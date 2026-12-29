# مسارات C6 وخدماتها (مولَّد: `node c6/map.mjs` — لا يُحرَّر)

| الملكيّة | العدد |
|---|---|
| C6 | 62 |
| 501 مسمّى (PDF) | 12 |
| قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 | 16 |
| C6 — صفحةُ وثيقةِ منصّة | 4 |
| **المجموع** | **94** |

## `web → auth → export.tenant → tenant → business → panel → ability → plan` (66)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| GET | `/admin/customer-invoices` | admin.customerInvoices.index | Admin\CustomerInvoiceController@index | قراءة | `CustomerInvoiceList::period` `CustomerInvoiceList::filtered` `Pagination::meta` `CustomerInvoiceList::stats` `Demo::bid` | 8 (CustomerInvoiceList Customers Demo Digits Pagination ReportingPeriod Search WhatsAppPhone) | C6 |
| POST | `/admin/customer-invoices` | admin.customerInvoices.store | Admin\CustomerInvoiceController@store | **كتابة ماليّة** | `InvoiceLineDetails::rules` `CustomerInvoices::methods` `InvoiceAttachments::rules` `CustomerFlags::assertSellable` `CustomerFlags::settings` `CustomerInvoicePreparations::on` `CustomerInvoicePreparations::rules` `CustomerInvoicePreparations::attributes` `PaymentLinks::ready` `InvoiceLineDetails::expand` `CustomerInvoices::create` `CustomerInvoicePreparations::save` `InvoiceAttachments::store` `CustomerInvoices::issue` `InvoiceAttachments::discard` `Refusal::message` `PaymentLinks::forInvoice` `PaymentLinks::row` `Demo::bid` `CustomerPayments::record` | 50 (Account AccountingPolicies Activity AddonStock Amount Baisa Bank BooksPeriod BoutiqueDues BoutiqueHolds BoutiqueInvoiceDues BoutiqueInvoicePieces …) | C6 |
| POST | `/admin/customer-invoices/branding` | admin.customerInvoices.branding | Admin\CustomerInvoiceController@branding | كتابة | `DocumentTemplates::rules` `InvoiceBranding::save` `DocumentTemplates::save` `InvoiceBranding::storeLogo` `Activity::log` `Demo::bid` | 9 (Activity Demo DocumentTemplates ImageFingerprints ImageMemory ImageVariants InvoiceBranding PaperSize StoreImageUpload) | C6 |
| GET | `/admin/customer-invoices/corrections` | admin.customerInvoices.corrections.index | Admin\FinancialCorrectionController@index | قراءة | `FinancialCorrections::present` `FinancialCorrections::required` `Demo::bid` | 2 (Demo FinancialCorrections) | C6 |
| GET | `/admin/customer-invoices/create` | admin.customerInvoices.create | Admin\CustomerInvoiceController@create | قراءة | `Customers::phoneKeys` `Vat::rate` `Vat::inclusive` `PaymentLinks::ready` `CustomerInvoices::methods` `CustomerInvoices::bankMethods` `InvoiceBranding::defaultCustomerId` `InvoiceBranding::settings` `DocumentTemplates::settings` `CustomerInvoicePreparations::options` `Demo::bid` `ProductAddons::map` `BoutiqueAccess::read` `BoutiqueSwitches::on` `ProductAddons::for` | 18 (AccountingPolicies BoutiqueAccess BoutiqueSwitches CustomerInvoicePreparations CustomerInvoices CustomerPayments Customers Demo Digits DocumentTemplates FlowerOrder InvoiceBranding …) | 501 مسمّى (PDF) |
| GET | `/admin/customer-invoices/credit-notes/{note}` | admin.customerInvoices.creditNotes.show | Admin\CustomerInvoiceController@creditNoteShow | قراءة | `Money::of` `DocumentRenderer::generic` `DocumentPaper::forCreditNote` `Demo::bid` | 16 (AccountingPolicies Branding Contention CustomerInvoiceEdits Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Money Paper PaperSize …) | C6 |
| POST | `/admin/customer-invoices/credit-notes/{note}/order` | admin.customerInvoices.creditNotes.order | Admin\CustomerInvoiceController@creditNoteOrder | كتابة | `CreditNoteOrders::link` `Demo::bid` | 3 (Activity CreditNoteOrders Demo) | C6 |
| GET | `/admin/customer-invoices/credit-notes/{note}/pdf` | admin.customerInvoices.creditNotes.pdf | Admin\DocumentPrintController@creditNote | قراءة | `Activity::log` `DocumentRenderer::pdf` `DocumentRenderer::generic` `DocumentPaper::forCreditNote` `Demo::bid` | 18 (AccountingPolicies Activity Branding Contention CustomerInvoiceEdits Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Money Paper …) | 501 مسمّى (PDF) |
| POST | `/admin/customer-invoices/customers` | admin.customerInvoices.storeCustomer | Admin\CustomerInvoiceController@storeCustomer | كتابة | `Customers::phoneRule` `Customers::languageRule` `Customers::asEntered` `Activity::log` `Demo::bid` | 6 (Activity CustomerPhone Customers Demo Digits WhatsAppPhone) | C6 |
| GET | `/admin/customer-invoices/debit-notes/{note}` | admin.customerInvoices.debitNotes.show | Admin\CustomerInvoiceController@debitNoteShow | قراءة | `Money::of` `DocumentRenderer::generic` `DocumentPaper::forDebitNote` `Demo::bid` | 16 (AccountingPolicies Branding Contention CustomerInvoiceEdits Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Money Paper PaperSize …) | C6 |
| GET | `/admin/customer-invoices/debit-notes/{note}/pdf` | admin.customerInvoices.debitNotes.pdf | Admin\DocumentPrintController@debitNote | قراءة | `Activity::log` `DocumentRenderer::pdf` `DocumentRenderer::generic` `DocumentPaper::forDebitNote` `Demo::bid` | 18 (AccountingPolicies Activity Branding Contention CustomerInvoiceEdits Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Money Paper …) | 501 مسمّى (PDF) |
| POST | `/admin/customer-invoices/default-customer` | admin.customerInvoices.defaultCustomer | Admin\CustomerInvoiceController@defaultCustomer | كتابة | `Activity::log` `Demo::bid` | 2 (Activity Demo) | C6 |
| GET | `/admin/customer-invoices/pos-sales` | admin.customerInvoices.posSales | Admin\SalesRegisterController@pos | قراءة | `Demo::bid` `SalesRegister::page` `Pagination::meta` `SalesRegister::period` `SalesRegister::totals` `SalesRegister::sellers` `Demo::currentBranchId` `Demo::currentBranchName` `SalesRegister::filtered` | 7 (Demo OrderPaymentState Pagination ReportingPeriod SalesChannel SalesRegister Search) | C6 |
| POST | `/admin/customer-invoices/preview` | admin.customerInvoices.preview | Admin\CustomerInvoiceController@preview | كتابة | `InvoiceLineDetails::rules` `InvoiceLineDetails::expand` `CustomerInvoices::draft` `BoutiqueInvoicePieces::preview` `BoutiqueAccess::read` `InvoiceBranding::render` `DocumentTemplates::settings` `InvoiceBranding::paper` `Snapshot::of` `Snapshot::seller` `Version::views` `Snapshot::currency` `Money::of` `Branding::tokens` `DocumentRenderer::scale` `Branding::cover` `Vat::enabled` `Snapshot::stamped` `Snapshot::vat` `Paper::vatNumber` `Snapshot::cr` `Paper::crNumber` `CustomerInvoices::loyaltyQuote` `Loyalty::percentOf` `Loyalty::rules` `Demo::bid` | 32 (AccountingPolicies AddonStock Agreement Baisa BoutiqueAccess BoutiqueDues BoutiqueInvoicePieces BoutiqueMoney BoutiqueSwitches Branding Color CustomerInvoices …) | C6 |
| GET | `/admin/customer-invoices/sales` | admin.customerInvoices.sales | Admin\SalesRegisterController@index | قراءة | `Demo::bid` `SalesRegister::page` `Pagination::meta` `SalesRegister::period` `SalesRegister::totals` `SalesRegister::sellers` `Demo::currentBranchId` `Demo::currentBranchName` `SalesRegister::filtered` | 7 (Demo OrderPaymentState Pagination ReportingPeriod SalesChannel SalesRegister Search) | C6 |
| GET | `/admin/customer-invoices/sales/export-csv` | admin.customerInvoices.sales.csv | Admin\SalesRegisterController@csv | قراءة | `Exports::csv` `SalesRegister::export` | 8 (Demo Exports OrderPaymentState ReportingPeriod SalesChannel SalesRegister Search Workbook) | C6 |
| GET | `/admin/customer-invoices/sales/export-pdf` | admin.customerInvoices.sales.pdf | Admin\SalesRegisterController@pdf | قراءة | `PdfRows::refuse` `SalesRegister::filtered` `TenantExportGuard::business` `Demo::scopeName` `SalesRegister::rows` `SalesRegister::totals` `Activity::log` `Pdf::a4` | 11 (Activity Demo OrderPaymentState PaperSize Pdf PdfRows ReportingPeriod SalesChannel SalesRegister Search TenantExportGuard) | 501 مسمّى (PDF) |
| GET | `/admin/customer-invoices/sales/export-xlsx` | admin.customerInvoices.sales.xlsx | Admin\SalesRegisterController@xlsx | قراءة | `Activity::log` `Exports::xlsx` `SalesRegister::export` | 9 (Activity Demo Exports OrderPaymentState ReportingPeriod SalesChannel SalesRegister Search Workbook) | C6 |
| GET | `/admin/customer-invoices/website-orders` | admin.customerInvoices.websiteOrders | Admin\SalesRegisterController@website | قراءة | `Demo::bid` `SalesRegister::page` `Pagination::meta` `SalesRegister::period` `SalesRegister::totals` `SalesRegister::sellers` `Demo::currentBranchId` `Demo::currentBranchName` `SalesRegister::filtered` | 7 (Demo OrderPaymentState Pagination ReportingPeriod SalesChannel SalesRegister Search) | C6 |
| GET | `/admin/customer-invoices/{id}` | admin.customerInvoices.show | Admin\CustomerInvoiceController@show | قراءة | `CustomerInvoiceEdits::correctionsShown` `InvoiceStock::question` `Quotations::hosted` `PaymentLinks::panel` `PaymentLinks::failureRow` `PaymentLinks::lastFailure` `BoutiqueInvoiceDues::readsOn` `BoutiqueInvoiceDues::pieces` `BoutiqueAccess::read` `BoutiqueInvoiceDues::of` `BoutiqueInvoicePieces::readsOn` `BoutiqueInvoicePieces::waiting` `BoutiqueInvoicePieces::preview` `CustomerInvoices::bankMethods` `CustomerInvoiceEdits::mayOpen` `CustomerInvoiceEdits::on` `FinancialCorrections::required` `InvoiceWhatsAppSend::panel` `CustomerInvoices::pointsSpent` `CustomerInvoices::pointsReturned` `InvoiceLineDetails::rows` `CreditNoteOrders::choices` `InvoiceLoyalty::returnRulesOn` `InvoiceLoyalty::touches` `BoutiquePartialReturns::offered` `CustomerInvoices::returnedQuantities` `CustomerInvoiceEdits::state` `BoutiquePartialReturns::piecesOf` `InvoiceBranding::render` `Demo::bid` `DocumentTemplates::settings` `InvoiceBranding::paper` `Snapshot::of` `Snapshot::seller` `Version::views` `Snapshot::currency` `Money::of` `Branding::tokens` `DocumentRenderer::scale` `Branding::cover` `Vat::enabled` `Snapshot::stamped` `Snapshot::vat` `Paper::vatNumber` `Snapshot::cr` `Paper::crNumber` `FinancialCorrections::present` `InvoiceLoyalty::rows` `InvoiceLoyalty::on` `InvoiceLoyalty::eligibleShare` `CustomerInvoicePreparations::on` `CustomerInvoicePreparations::paid` `PrintJobs::forPreparation` `CustomerInvoicePreparations::formData` `CustomerInvoicePreparations::blocker` `PrintJobs::card` `CustomerInvoicePreparations::options` `PaidLinksList::detail` `InvoiceDeliveries::remaining` | 65 (AccountingPolicies Activity AddonStock Agreement Baisa BoutiqueAccess BoutiqueAmountCap BoutiqueDues BoutiqueInvoiceDues BoutiqueInvoicePieces BoutiqueMoney BoutiquePartialReturns …) | 501 مسمّى (PDF) |
| POST | `/admin/customer-invoices/{id}/attachments` | admin.customerInvoices.attach | Admin\CustomerInvoiceController@attach | كتابة | `InvoiceAttachments::rules` `InvoiceAttachments::store` `Demo::bid` | 2 (Demo InvoiceAttachments) | C6 |
| DELETE | `/admin/customer-invoices/{id}/attachments/{attachment}` | admin.customerInvoices.detach | Admin\CustomerInvoiceController@detach | كتابة | `InvoiceAttachments::remove` `Demo::bid` | 2 (Demo InvoiceAttachments) | C6 |
| GET | `/admin/customer-invoices/{id}/attachments/{attachment}` | admin.customerInvoices.attachment | Admin\FinancialAttachmentController@customerInvoice | قراءة | `SafeAttachment::respond` `Demo::bid` | 2 (Demo SafeAttachment) | C6 |
| POST | `/admin/customer-invoices/{id}/cancel` | admin.customerInvoices.cancel | Admin\CustomerInvoiceController@cancel | **كتابة ماليّة** | `CustomerInvoices::cancel` `FinancialCorrections::requestCancel` `Refusal::message` `Demo::bid` | 25 (Account AccountingPolicies Activity AddonStock Baisa Bank Books BooksPeriod BoutiqueInvoiceDues BoutiqueInvoicePieces BoutiqueMoney CustomArrangement …) | C6 |
| POST | `/admin/customer-invoices/{id}/credit-note` | admin.customerInvoices.creditNote | Admin\CustomerInvoiceController@creditNote | **كتابة ماليّة** | `AccountingPolicies::on` `CustomerInvoices::creditNoteFingerprint` `CustomerInvoices::writtenByKey` `BoutiqueInvoiceDues::returnRefusal` `FinancialCorrections::creditNoteToken` `BoutiqueInvoiceDues::noteItems` `Contention::attemptOr` `CustomerInvoices::creditNote` `FinancialCorrections::requestCreditNote` `Refusal::message` `Demo::bid` | 32 (Account AccountingPolicies Activity Baisa Bank BilledOrderCancel Books BooksPeriod BoutiqueAmountCap BoutiqueDues BoutiqueHolds BoutiqueInvoiceDues …) | C6 |
| GET | `/admin/customer-invoices/{id}/edit` | admin.customerInvoices.edit | Admin\CustomerInvoiceController@edit | قراءة | `CustomerInvoiceEdits::mayOpen` `CustomerInvoiceEdits::kind` `Vat::inclusive` `CustomerInvoiceEdits::inclusiveOf` `CustomerInvoiceEdits::state` `Vat::rate` `CustomerInvoiceEdits::standing` `Permissions::isOwner` `ProductAddons::map` `BoutiqueAccess::read` `BoutiqueSwitches::on` `ProductAddons::for` `InvoiceLineDetails::rows` `Demo::bid` | 17 (AccountingPolicies Baisa BooksPeriod BoutiqueAccess BoutiqueSwitches CustomerInvoiceEdits CustomerInvoices Demo DocumentPaper InvoiceCorrectionsSwitch InvoiceLineDetails PaymentLinks …) | C6 |
| POST | `/admin/customer-invoices/{id}/edit/preview` | admin.customerInvoices.editPreview | Admin\CustomerInvoiceController@editPreview | كتابة | `CustomerInvoiceEdits::mayOpen` `CustomerInvoiceEdits::rules` `CustomerInvoiceEdits::attributes` `CustomerInvoiceEdits::plan` `Refusal::message` `Permissions::actionLabels` `Demo::bid` | 19 (AccountingPolicies Activity Baisa BooksPeriod CustomerFlags CustomerInvoiceEdits CustomerInvoices Demo FinancialCorrections InvoiceCorrectionsSwitch InvoiceLineDetails Loyalty …) | C6 |
| POST | `/admin/customer-invoices/{id}/issue` | admin.customerInvoices.issue | Admin\CustomerInvoiceController@issue | **كتابة ماليّة** | `CustomerInvoices::issue` `Refusal::message` `Demo::bid` | 35 (Account AccountingPolicies Activity AddonStock Baisa Bank BooksPeriod BoutiqueDues BoutiqueHolds BoutiqueInvoiceDues BoutiqueInvoicePieces BoutiqueMoney …) | C6 |
| POST | `/admin/customer-invoices/{id}/payment-link` | admin.customerInvoices.paymentLink | Admin\PaymentRequestController@forInvoice | كتابة | `PaymentLinks::forInvoice` `Refusal::message` `PaymentLinks::row` `Demo::bid` | 9 (Activity Amount Demo Money PaymentLinks PaymobRefunds PaymobSettings QuickLink Refusal) | C6 |
| GET | `/admin/customer-invoices/{id}/pdf` | admin.customerInvoices.pdf | PdfController@customerInvoice | قراءة | `TenantExportGuard::businessId` `Activity::log` `Pdf::a4` `InvoiceBranding::render` `PublicDocument::url` | 9 (Activity Contention Demo Digits InvoiceBranding PaperSize Pdf PublicDocument TenantExportGuard) | 501 مسمّى (PDF) |
| DELETE | `/admin/customer-invoices/{id}/preparation` | admin.customerInvoices.preparation.remove | Admin\CustomerInvoiceController@removePreparation | كتابة | `CustomerInvoicePreparations::on` `CustomerInvoicePreparations::remove` `Demo::bid` | 3 (Activity CustomerInvoicePreparations Demo) | C6 |
| POST | `/admin/customer-invoices/{id}/preparation` | admin.customerInvoices.preparation.save | Admin\CustomerInvoiceController@savePreparation | كتابة | `CustomerInvoicePreparations::on` `CustomerInvoicePreparations::rules` `CustomerInvoicePreparations::attributes` `CustomerInvoicePreparations::paid` `CustomerInvoicePreparations::save` `Demo::bid` | 3 (CustomerInvoicePreparations Demo FlowerOrder) | C6 |
| POST | `/admin/customer-invoices/{id}/preparation/activate` | admin.customerInvoices.preparation.activate | Admin\CustomerInvoiceController@activatePreparation | كتابة | `CustomerInvoicePreparations::on` `CustomerInvoicePreparations::activateByHand` `Demo::bid` | 19 (Activity Contention CustomerInvoicePreparations Demo MarketingSettings Money PrintJobs Storefront WhatsAppAutomation WhatsAppConnections WhatsAppEvent WhatsAppFeature …) | C6 |
| POST | `/admin/customer-invoices/{id}/remind` | admin.customerInvoices.remind | Admin\CustomerInvoiceController@remind | كتابة | `WhatsAppPhone::normalize` `Demo::businessName` `Activity::log` `Demo::bid` | 4 (Activity Demo Digits WhatsAppPhone) | C6 |
| POST | `/admin/customer-invoices/{invoice}/delivery-notes` | admin.deliveryNotes.store | Admin\DeliveryNoteController@store | **كتابة ماليّة** | `InvoiceDeliveries::create` `Refusal::message` `Demo::bid` | 11 (Account Activity Bank BooksPeriod Demo DocumentPaper DocumentSequence InvoiceDeliveries Ledger Refusal StockLedger) | C6 |
| POST | `/admin/customer-payments` | admin.customerPayments.store | Admin\CustomerInvoiceController@pay | **كتابة ماليّة** | `CustomerPayments::record` `Refusal::message` `Demo::bid` | 18 (Account Activity Baisa Bank BooksPeriod BoutiqueHolds BoutiqueInvoiceDues Cheques CollectionRows Contention CustomerInvoicePreparations CustomerPayments …) | C6 |
| GET | `/admin/customer-payments/{id}` | admin.customerPayments.show | Admin\CustomerInvoiceController@paymentShow | قراءة | `Money::of` `DocumentRenderer::generic` `DocumentPaper::forCustomerReceipt` `Demo::bid` | 14 (Branding Contention Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Money Paper PaperSize PublicDocument Snapshot …) | C6 |
| POST | `/admin/customer-payments/{id}/cancel` | admin.customerPayments.cancel | Admin\CustomerInvoiceController@cancelPayment | **كتابة ماليّة** | `CustomerPayments::cancel` `Refusal::message` `Demo::bid` | 13 (Account Activity Bank BooksPeriod BoutiqueHolds BoutiqueInvoiceDues Cheques CustomerPayments Demo InvoiceLoyalty Ledger Loyalty …) | C6 |
| GET | `/admin/customer-payments/{id}/pdf` | admin.customerPayments.pdf | Admin\DocumentPrintController@customerReceipt | قراءة | `Activity::log` `DocumentRenderer::pdf` `DocumentRenderer::generic` `DocumentPaper::forCustomerReceipt` `Demo::bid` | 16 (Activity Branding Contention Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Money Paper PaperSize Pdf …) | 501 مسمّى (PDF) |
| POST | `/admin/customers/{id}/payment-link` | admin.customers.paymentLink | Admin\PaymentRequestController@forCustomer | كتابة | `PaymentLinks::create` `Refusal::message` `PaymentLinks::row` `Demo::bid` | 9 (Activity Amount Demo Money PaymentLinks PaymobRefunds PaymobSettings QuickLink Refusal) | C6 |
| GET | `/admin/delivery-notes` | admin.deliveryNotes.index | Admin\DeliveryNoteController@index | قراءة | `Search::match` `Search::term` `Search::any` `Pagination::meta` `Demo::bid` | 3 (Demo Pagination Search) | C6 |
| POST | `/admin/delivery-notes/{id}/cancel` | admin.deliveryNotes.cancel | Admin\DeliveryNoteController@cancel | **كتابة ماليّة** | `InvoiceDeliveries::cancel` `Demo::bid` | 8 (Account Activity Bank BooksPeriod Demo InvoiceDeliveries Ledger StockLedger) | C6 |
| GET | `/admin/delivery-notes/{id}/pdf` | admin.deliveryNotes.pdf | Admin\DeliveryNoteController@pdf | قراءة | `Activity::log` `DocumentRenderer::pdf` `DocumentRenderer::generic` `DocumentPaper::forInvoiceDelivery` `Demo::bid` | 14 (Activity Branding Contention Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Paper PaperSize Pdf PublicDocument …) | 501 مسمّى (PDF) |
| GET | `/admin/finance/payment-links` | admin.finance.paymentLinks | Admin\Finance\PaymentLinkController@index | قراءة | `PaymentLinks::panel` `PaymobSettlements::clearing` `PaymobSettlements::candidatesPage` `PaymobSettlements::waiting` `PaymobSettlements::paused` `PaymobSettlements::legacyPanel` `Demo::bid` | 7 (Account Demo Ledger PaymentLinks PaymobRefunds PaymobSettings PaymobSettlements) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/payment-links` | admin.finance.paymentLinks.store | Admin\Finance\PaymentLinkController@store | كتابة | `PaymentLinks::forInvoice` `PaymentLinks::create` `Refusal::message` `PaymentLinks::row` `Demo::bid` | 9 (Activity Amount Demo Money PaymentLinks PaymobRefunds PaymobSettings QuickLink Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| GET | `/admin/finance/payment-links/invoices` | admin.finance.paymentLinks.invoices | Admin\Finance\PaymentLinkController@invoices | قراءة | `Demo::bid` | 1 (Demo) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/payment-links/{id}/cancel` | admin.finance.paymentLinks.cancel | Admin\Finance\PaymentLinkController@cancel | كتابة | `PaymentLinks::cancel` `Refusal::message` `Demo::bid` | 6 (Activity Demo PaymentLinks PaymobSettings QuickLink Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| GET | `/admin/finance/paymob-settlements/candidates` | admin.finance.paymobSettlements.candidates | Admin\Finance\PaymentLinkController@payoutCandidates | قراءة | `PaymobSettlements::candidatesPage` `Demo::bid` | 4 (Account Demo Ledger PaymobSettlements) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| GET | `/admin/integrations/paymob` | admin.integrations.paymob | Admin\IntegrationsController@paymob | قراءة | `PaymobSettings::view` `Demo::bid` | 3 (Commerce Demo PaymobSettings) | C6 |
| POST | `/admin/integrations/paymob` | admin.integrations.paymob.save | Admin\IntegrationsController@savePaymob | كتابة | `PaymobSettings::save` `Demo::bid` | 3 (Activity Demo PaymobSettings) | C6 |
| GET | `/admin/projects` | admin.projects.index | Admin\ProjectController@index | قراءة | `Search::match` `Search::term` `Projects::summary` `Demo::bid` | 3 (Demo Projects Search) | C6 |
| POST | `/admin/projects` | admin.projects.store | Admin\ProjectController@store | كتابة | `Projects::save` `Refusal::message` `Demo::bid` | 5 (Activity Demo DocumentSequence Projects Refusal) | C6 |
| DELETE | `/admin/projects/{id}` | admin.projects.destroy | Admin\ProjectController@destroy | كتابة | `Projects::delete` `Refusal::message` `Demo::bid` | 4 (Activity Demo Projects Refusal) | C6 |
| GET | `/admin/projects/{id}` | admin.projects.show | Admin\ProjectController@show | قراءة | `Projects::summary` `Demo::bid` | 2 (Demo Projects) | C6 |
| PUT | `/admin/projects/{id}` | admin.projects.update | Admin\ProjectController@update | كتابة | `Projects::save` `Refusal::message` `Demo::bid` | 5 (Activity Demo DocumentSequence Projects Refusal) | C6 |
| POST | `/admin/projects/{id}/invoices` | admin.projects.invoices | Admin\ProjectController@attachInvoice | كتابة | `Projects::attachInvoice` `Refusal::message` `Demo::bid` | 3 (Demo Projects Refusal) | C6 |
| GET | `/admin/quotations` | admin.quotations.index | Admin\QuotationController@index | قراءة | `Search::match` `Search::term` `Pagination::meta` `Demo::bid` | 3 (Demo Pagination Search) | C6 |
| POST | `/admin/quotations` | admin.quotations.store | Admin\QuotationController@store | كتابة | `Quotations::save` `Refusal::message` `Demo::bid` | 9 (Activity Baisa CustomerInvoices Demo DocumentSequence Quotations Refusal Vat VatLines) | C6 |
| GET | `/admin/quotations/create` | admin.quotations.create | Admin\QuotationController@create | قراءة | `Vat::rate` `Vat::inclusive` `Demo::bid` | 2 (Demo Vat) | C6 |
| DELETE | `/admin/quotations/{id}` | admin.quotations.destroy | Admin\QuotationController@destroy | كتابة | `Quotations::delete` `Refusal::message` `Demo::bid` | 4 (Activity Demo Quotations Refusal) | C6 |
| GET | `/admin/quotations/{id}` | admin.quotations.show | Admin\QuotationController@show | قراءة | `Demo::bid` | 1 (Demo) | C6 |
| PUT | `/admin/quotations/{id}` | admin.quotations.update | Admin\QuotationController@update | كتابة | `Quotations::save` `Refusal::message` `Demo::bid` | 9 (Activity Baisa CustomerInvoices Demo DocumentSequence Quotations Refusal Vat VatLines) | C6 |
| POST | `/admin/quotations/{id}/convert` | admin.quotations.convert | Admin\QuotationController@convert | **كتابة ماليّة** | `Quotations::convert` `Refusal::message` `Demo::bid` | 12 (Activity Baisa CustomerInvoices Demo InvoiceStock Loyalty Money Quotations Refusal StockLedger Vat VatLines) | C6 |
| GET | `/admin/quotations/{id}/edit` | admin.quotations.edit | Admin\QuotationController@edit | قراءة | `Demo::bid` `Vat::rate` `Vat::inclusive` | 2 (Demo Vat) | C6 |
| GET | `/admin/quotations/{id}/pdf` | admin.quotations.pdf | Admin\QuotationController@pdf | قراءة | `Activity::log` `DocumentRenderer::pdf` `DocumentRenderer::generic` `DocumentPaper::forQuotation` `Demo::bid` | 16 (Activity Branding Contention Demo Digits DocumentPaper DocumentRenderer DocumentTemplates Money Paper PaperSize Pdf …) | 501 مسمّى (PDF) |
| POST | `/admin/quotations/{id}/status` | admin.quotations.status | Admin\QuotationController@status | كتابة | `Quotations::mark` `Refusal::message` `Demo::bid` | 4 (Activity Demo Quotations Refusal) | C6 |

## `web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:30,1,financial-correction` (3)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| POST | `/admin/customer-invoices/corrections/{correction}/approve` | admin.customerInvoices.corrections.approve | Admin\FinancialCorrectionController@approve | **كتابة ماليّة** | `FinancialCorrections::approve` `Refusal::message` `Demo::bid` | 25 (AccountingPolicies Activity BilledOrderCancel BooksPeriod BoutiqueAmountCap BoutiqueInvoiceDues BoutiquePartialReturns CreditNoteOrders CustomerFlags CustomerInvoiceEdits CustomerInvoices Demo …) | C6 |
| POST | `/admin/customer-invoices/corrections/{correction}/reject` | admin.customerInvoices.corrections.reject | Admin\FinancialCorrectionController@reject | كتابة | `FinancialCorrections::reject` `Refusal::message` `Demo::bid` | 5 (Activity BooksPeriod Demo FinancialCorrections Refusal) | C6 |
| POST | `/admin/customer-invoices/corrections/{correction}/withdraw` | admin.customerInvoices.corrections.withdraw | Admin\FinancialCorrectionController@withdraw | كتابة | `FinancialCorrections::withdraw` `Refusal::message` `Demo::bid` | 4 (Activity Demo FinancialCorrections Refusal) | C6 |

## `web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:30,1,customer-invoice-edit` (2)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| PUT | `/admin/customer-invoices/{id}` | admin.customerInvoices.update | Admin\CustomerInvoiceController@update | **كتابة ماليّة** | `CustomerInvoiceEdits::mayOpen` `CustomerInvoiceEdits::rules` `CustomerInvoiceEdits::attributes` `CustomerInvoiceEdits::apply` `FinancialCorrections::request` `Refusal::message` `Demo::bid` | 27 (AccountingPolicies Activity Baisa BooksPeriod BoutiqueAmountCap BoutiqueInvoiceDues BoutiquePartialReturns CreditNoteOrders CustomerFlags CustomerInvoiceEdits CustomerInvoices Demo …) | C6 |
| POST | `/admin/customer-invoices/{id}/replace` | admin.customerInvoices.replace | Admin\CustomerInvoiceController@replace | **كتابة ماليّة** | `CustomerInvoiceEdits::replace` `FinancialCorrections::requestReplace` `Refusal::message` `Demo::bid` | 21 (AccountingPolicies Activity Baisa BooksPeriod BoutiqueInvoiceDues CustomerFlags CustomerInvoiceEdits CustomerInvoices Demo FinancialCorrections InvoiceCorrectionsSwitch InvoiceStock …) | C6 |

## `web → auth → export.tenant → tenant → business → panel → ability → plan → may:boutique.invoiceMoney` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| POST | `/admin/customer-invoices/{id}/boutique-pieces` | admin.customerInvoices.boutiquePieces | Admin\CustomerInvoiceController@boutiquePieces | **كتابة ماليّة** | `BoutiqueInvoicePieces::reachable` `BoutiqueInvoicePieces::cameBack` `Demo::bid` | 12 (AccountingPolicies Activity Baisa Books BooksPeriod BoutiqueInvoiceDues BoutiqueInvoicePieces BoutiqueMoney BoutiqueSwitches CustomerInvoices Demo Ledger) | C6 |

## `web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:20,1,customer-invoice-whatsapp` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| POST | `/admin/customer-invoices/{id}/whatsapp-send` | admin.customerInvoices.whatsappSend | Admin\CustomerInvoiceController@sendWhatsApp | كتابة | `WhatsAppAutomation::sendInvoiceNow` `Activity::log` `WhatsAppStatus::label` `InvoiceWhatsAppSend::reason` `WhatsAppPhone::normalize` `PublicDocument::url` `Demo::businessName` `Demo::bid` | 21 (Activity Agreement Contention Demo Digits Entitlements InvoiceWhatsAppSend MarketingSettings PlanFeatures PricingPolicy PublicDocument WhatsAppAutomation …) | C6 |

## `web → auth → export.tenant → tenant → business → panel → ability → plan → may:paymob.settle` (11)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| POST | `/admin/finance/paymob-settlement-items/{id}/remove` | admin.finance.paymobSettlementItems.remove | Admin\Finance\PaymentLinkController@unattributeSettlementItem | كتابة | `PaymobSettlements::unattribute` `Refusal::message` `Demo::bid` | 4 (Activity Demo PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements` | admin.finance.paymobSettlements.store | Admin\Finance\PaymentLinkController@settle | **كتابة ماليّة** | `PaymobSettlements::record` `Refusal::message` `Demo::bid` | 8 (Account Activity Bank BooksPeriod Demo Ledger PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/drafts` | admin.finance.paymobSettlements.drafts.store | Admin\Finance\PaymentLinkController@openSettlementDraft | كتابة | `PaymobSettlements::openDraft` `Demo::bid` `Refusal::message` | 6 (Activity BooksPeriod Demo PaymobSettlements Refusal Vat) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/attribute` | admin.finance.paymobSettlements.attribute | Admin\Finance\PaymentLinkController@attributeSettlement | كتابة | `PaymobSettlements::attribute` `Refusal::message` `Demo::bid` | 6 (Account Activity Demo Ledger PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/cancel` | admin.finance.paymobSettlements.cancel | Admin\Finance\PaymentLinkController@cancelSettlement | **كتابة ماليّة** | `PaymobSettlements::cancel` `Refusal::message` `Demo::bid` | 4 (Activity Demo PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/drop-unsure` | admin.finance.paymobSettlements.dropUnsure | Admin\Finance\PaymentLinkController@dropUnsureFromSettlementDraft | كتابة | `PaymobSettlements::dropUnsureFromDraft` `Refusal::message` `Demo::bid` | 3 (Demo PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/items` | admin.finance.paymobSettlements.items.store | Admin\Finance\PaymentLinkController@addToSettlementDraft | كتابة | `PaymobSettlements::addToDraft` `Demo::bid` `Refusal::message` | 5 (Account Demo Ledger PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/items/remove` | admin.finance.paymobSettlements.items.remove | Admin\Finance\PaymentLinkController@removeFromSettlementDraft | كتابة | `PaymobSettlements::removeFromDraft` `Demo::bid` `Refusal::message` | 3 (Demo PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/post` | admin.finance.paymobSettlements.post | Admin\Finance\PaymentLinkController@postSettlementDraft | **كتابة ماليّة** | `PaymobSettlements::postDraft` `Refusal::message` `Demo::bid` | 8 (Account Activity Bank BooksPeriod Demo Ledger PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/retry` | admin.finance.paymobSettlements.retry | Admin\Finance\PaymentLinkController@retrySettlement | **كتابة ماليّة** | `PaymobSettlements::retry` `Refusal::message` `Demo::bid` | 8 (Account Activity Bank BooksPeriod Demo Ledger PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |
| POST | `/admin/finance/paymob-settlements/{id}/waiting` | admin.finance.paymobSettlements.waiting | Admin\Finance\PaymentLinkController@addWaitingToSettlementDraft | كتابة | `PaymobSettlements::addWaitingToDraft` `Demo::bid` `Refusal::message` | 5 (Account Demo Ledger PaymobSettlements Refusal) | قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7 |

## `web → throttle:60,1,platform-invoice` (2)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| GET | `/pi/{token}` | platform-invoice.show | PublicPlatformInvoiceController@show | قراءة | `PlatformPaper::findShared` `PlatformPaper::forInvoice` `PlatformPaper::html` | 13 (Baisa Catalog Color Digits DocumentRenderer Money Paper PlatformBilling PlatformDocuments PlatformInvoiceDesign PlatformPaper SignupDocuments …) | C6 — صفحةُ وثيقةِ منصّة |
| GET | `/pi/{token}/pdf` | platform-invoice.pdf | PublicPlatformInvoiceController@pdf | قراءة | `PlatformPaper::findShared` `SubscriptionFile::invoicePdf` | 4 (Activity PlatformPaper SignupDocuments SubscriptionFile) | 501 مسمّى (PDF) |

## `web → throttle:60,1,signup-quote` (2)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| GET | `/q/{token}` | signup-quote.show | PublicSignupQuoteController@show | قراءة | `SignupDocuments::find` `SignupDocuments::html` | 9 (Baisa Catalog Digits Money Paper PlatformInvoiceDesign PlatformPaper SignupDocuments Theme) | C6 — صفحةُ وثيقةِ منصّة |
| GET | `/q/{token}/pdf` | signup-quote.pdf | PublicSignupQuoteController@pdf | قراءة | `SignupDocuments::find` `SignupDocuments::render` | 11 (Baisa Catalog Digits Money Paper PaperSize Pdf PlatformInvoiceDesign PlatformPaper SignupDocuments Theme) | 501 مسمّى (PDF) |

## `web → throttle:60,1` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| GET | `/r/{token}` | review.write | ReviewInviteController@show | قراءة | `ReviewInvite::find` `ReviewInvite::eligible` `ReviewInvite::items` `Paper::brand` `ReviewInvite::written` | 3 (OrderStatus Paper ReviewInvite) | C6 |

## `web → throttle:10,1` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| POST | `/r/{token}` | review.submit | ReviewInviteController@store | كتابة | `ReviewInvite::find` `ReviewInvite::eligible` `ReviewInvite::item` `Contention::attempt` `ReviewInvite::author` `Activity::log` | 4 (Activity Contention OrderStatus ReviewInvite) | C6 |

## `web → throttle:60,1,sign-page` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| GET | `/sign/{token}` | documents.sign | ContractSigningController@show | قراءة | `PlatformDocuments::providerOf` `UnifiedAgreement::consent` `PlatformDocuments::signatureDataUri` `PlatformDocuments::intact` `DocumentForms::prefill` `DocumentForms::asksClient` `DocumentForms::showsAmount` `PlatformDocuments::findByToken` `UnifiedAgreement::cancelIfSuperseded` | 3 (DocumentForms PlatformDocuments UnifiedAgreement) | C6 — صفحةُ وثيقةِ منصّة |

## `web → throttle:10,1,sign-submit` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| POST | `/sign/{token}` | documents.sign.submit | ContractSigningController@sign | كتابة | `PlatformDocuments::sign` `Refusal::message` `PlatformDocuments::findByToken` `UnifiedAgreement::cancelIfSuperseded` | 7 (Activity DocumentForms PaperSize Pdf PlatformDocuments Refusal UnifiedAgreement) | C6 — صفحةُ وثيقةِ منصّة |

## `web → throttle:30,1,sign-paper` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| GET | `/sign/{token}/pdf` | documents.sign.pdf | ContractSigningController@pdf | قراءة | `PlatformDocuments::paper` `PlatformDocuments::findByToken` `UnifiedAgreement::cancelIfSuperseded` | 4 (PaperSize Pdf PlatformDocuments UnifiedAgreement) | 501 مسمّى (PDF) |

## `web → throttle:120,1` (1)

| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |
|---|---|---|---|---|---|---|---|
| POST | `/webhooks/paymob` | webhooks.paymob | Store\PaymobController@callback | **كتابة ماليّة** | `PaymentLinks::callback` `Paymob::gateway` `Paymob::verify` `IntentRefunds::record` `IntentRefunds::mark` `CouponLimits::releaseReservation` `Contention::attemptOr` `IntentRefunds::before` `PaidIntents::isRetryable` `PaidIntents::fulfil` | 56 (Activity AddonStock Amount Baisa Bank Books BoutiqueDues BoutiqueInvoiceDues Boutiques CardIdentity CheckoutFields Cheques …) | C6 |

## الأصنافُ المبلوغة من مسارات C6 (الأسطر، وعدد المسارات)

| الصنف | الأسطر | المسارات |
|---|---|---|
| Demo | 6140 | 59 |
| Activity | 92 | 37 |
| Refusal | 53 | 24 |
| Vat | 170 | 16 |
| Baisa | 110 | 15 |
| BooksPeriod | 280 | 15 |
| Money | 158 | 15 |
| CustomerInvoices | 2543 | 14 |
| AccountingPolicies | 588 | 13 |
| Ledger | 969 | 13 |
| BoutiqueInvoiceDues | 969 | 11 |
| Contention | 95 | 10 |
| PaymentLinks | 882 | 10 |
| Bank | 442 | 9 |
| CustomerInvoiceEdits | 1886 | 9 |
| FinancialCorrections | 802 | 9 |
| Loyalty | 611 | 9 |
| Search | 320 | 9 |
| StockLedger | 324 | 9 |
| VatLines | 87 | 9 |
| Account | 232 | 8 |
| Digits | 63 | 8 |
| CustomerInvoicePreparations | 1175 | 7 |
| Paper | 104 | 7 |
| BoutiqueInvoicePieces | 501 | 6 |
| BoutiqueMoney | 306 | 6 |
| InvoiceLineDetails | 491 | 6 |
| InvoiceStock | 737 | 6 |
| Pagination | 78 | 6 |
| PaymobSettings | 230 | 6 |
| Projects | 147 | 6 |
| ReportingPeriod | 718 | 6 |
| Snapshot | 198 | 6 |
| WhatsAppAutomation | 488 | 6 |
| WhatsAppPhone | 62 | 6 |
| AddonStock | 109 | 5 |
| BoutiqueDues | 1228 | 5 |
| BoutiqueHolds | 649 | 5 |
| BoutiqueSwitches | 54 | 5 |
| CustomerFlags | 228 | 5 |
| DocumentPaper | 1194 | 5 |
| DocumentSequence | 32 | 5 |
| DocumentTemplates | 533 | 5 |
| InvoiceCorrectionsSwitch | 124 | 5 |
| InvoiceLoyalty | 557 | 5 |
| ManualInvoiceAdjustments | 176 | 5 |
| OrderPaymentState | 197 | 5 |
| PaperSize | 241 | 5 |
| Permissions | 1870 | 5 |
| PrintJobs | 763 | 5 |
| ProductAddons | 201 | 5 |
| Quotations | 278 | 5 |
| Recipe | 135 | 5 |
| SalesChannel | 67 | 5 |
| SalesRegister | 797 | 5 |
| WhatsAppOrders | 1070 | 5 |
| Amount | 51 | 4 |
| Books | 1345 | 4 |
| Boutiques | 1416 | 4 |
| Branding | 219 | 4 |
| Cheques | 380 | 4 |
| CreditNoteOrders | 254 | 4 |
| CustomerPayments | 668 | 4 |
| DocumentRenderer | 646 | 4 |
| PaymobRefunds | 242 | 4 |
| PlanFeatures | 328 | 4 |
| PublicDocument | 114 | 4 |
| SaleLines | 937 | 4 |
| Theme | 201 | 4 |
| Version | 82 | 4 |
| BoutiqueAmountCap | 248 | 3 |
| BoutiquePartialReturns | 629 | 3 |
| CollectionRows | 186 | 3 |
| CustomArrangement | 826 | 3 |
| Customers | 239 | 3 |
| EarnedPointsOnReturn | 246 | 3 |
| FlowerOrder | 432 | 3 |
| InvoiceAttachments | 88 | 3 |
| MarketingSettings | 772 | 3 |
| QuickLink | 162 | 3 |
| WhatsAppConnections | 234 | 3 |
| WhatsAppEvent | 275 | 3 |
| WhatsAppFeature | 486 | 3 |
| WhatsAppTemplates | 618 | 3 |
| Agreement | 245 | 2 |
| BilledOrderCancel | 228 | 2 |
| BoutiqueAccess | 153 | 2 |
| BoutiqueSaleAccrual | 286 | 2 |
| CustomerPhone | 285 | 2 |
| Entitlements | 122 | 2 |
| Exports | 74 | 2 |
| ImageVariants | 786 | 2 |
| InvoiceBranding | 340 | 2 |
| InvoiceDeliveries | 279 | 2 |
| OrderStatus | 193 | 2 |
| PricingPolicy | 262 | 2 |
| ReviewInvite | 168 | 2 |
| StockCounts | 492 | 2 |
| Workbook | 397 | 2 |
| BoutiqueReturns | 1180 | 1 |
| CardIdentity | 279 | 1 |
| CheckoutFields | 180 | 1 |
| Color | 136 | 1 |
| Commerce | 155 | 1 |
| CouponLimits | 452 | 1 |
| CustomerInvoiceList | 133 | 1 |
| DeliverySchedule | 554 | 1 |
| EnglishCheckout | 62 | 1 |
| GiftCard | 374 | 1 |
| GiftCardProduct | 298 | 1 |
| GiftOrders | 257 | 1 |
| ImageFingerprints | 547 | 1 |
| ImageMemory | 134 | 1 |
| IntentRefunds | 226 | 1 |
| InvoiceWhatsAppSend | 146 | 1 |
| NotesAndEdits | 169 | 1 |
| OrderWindow | 397 | 1 |
| PaidIntents | 116 | 1 |
| Paymob | 492 | 1 |
| PosCashier | 174 | 1 |
| ProductName | 50 | 1 |
| SafeAttachment | 100 | 1 |
| Shelf | 90 | 1 |
| StoreBranches | 116 | 1 |
| StoreImageUpload | 622 | 1 |
| StoreTerms | 226 | 1 |
| Storefront | 712 | 1 |
| WebCheckout | 1583 | 1 |
| WebsiteSoldOut | 102 | 1 |
| WhatsAppBillingLock | 980 | 1 |
| WhatsAppBillingTrials | 471 | 1 |
| WhatsAppInbox | 1330 | 1 |
| WhatsAppNumberChoice | 74 | 1 |
| WhatsAppOrderCheckout | 497 | 1 |
| WhatsAppOrderReplies | 194 | 1 |
| WhatsAppOrderTexts | 286 | 1 |
| WhatsAppStatus | 180 | 1 |
