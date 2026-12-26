<?php

/** C15 — الجذور: كلُّ فعلٍ في متحكّمٍ يردّ ورقةً، والقوالبُ التي تُسمّى أسماؤها وقتَ التشغيل. `*` كلُّ أفعال المتحكّم. */
$C = 'App\\Http\\Controllers\\';
$actions = [
    $C.'PdfController::salesReport',
    $C.'PdfController::orderReceipt',
    $C.'PdfController::orderThermal',
    $C.'PdfController::financeReport',
    $C.'PdfController::platformReport',
    $C.'PdfController::customerStatement',
    $C.'PdfController::ordersReport',
    $C.'PdfController::productsReport',
    $C.'PdfController::inventoryReport',
    $C.'PdfController::expensesReport',
    $C.'PdfController::businessesReport',
    $C.'PdfController::invoicesReport',
    $C.'PdfController::taxInvoice',
    $C.'PdfController::customerInvoice',
    $C.'PdfController::customerAccountStatement',
    $C.'PdfController::platformInvoice',
    $C.'Admin\\DocumentPrintController::*',
    $C.'Admin\\QuotationController::pdf',
    $C.'Admin\\DeliveryNoteController::pdf',
    $C.'Admin\\SalesRegisterController::pdf',
    $C.'Admin\\CustomerImportExportController::exportPdf',
    $C.'Admin\\ProductImportExportController::exportPdf',
    $C.'Admin\\SupplierExportController::pdf',
    $C.'Admin\\ReportDownloadController::pdf',
    $C.'Admin\\PreparationController::receipt',
    $C.'Admin\\PreparationController::sheet',
    $C.'Admin\\PreparationController::deliveryNote',
    $C.'Admin\\PreparationController::deliveryNoteThermal',
    $C.'Admin\\PreparationController::invoiceSheet',
    $C.'Admin\\PreparationController::invoiceInternal',
    $C.'Admin\\PreparationController::invoiceDeliveryNote',
    $C.'Pos\\PrintJobController::pdf',
    $C.'Pos\\PosController::receiptPaper',
    $C.'PublicPlatformInvoiceController::pdf',
    $C.'PublicSignupQuoteController::pdf',
    $C.'ContractSigningController::pdf',
    $C.'Store\\RibbonPortalController::pdf',
    $C.'Store\\RibbonPortalController::sheet',
    $C.'SuperAdmin\\SubscriptionFileController::invoice',
    $C.'SuperAdmin\\SubscriptionFileController::full',
    $C.'SuperAdmin\\CrmSignupDocumentController::pdf',
    $C.'SuperAdmin\\DocumentTemplateController::previewPdf',
    $C.'SuperAdmin\\DocumentTemplateController::termsBook',
    $C.'SuperAdmin\\DocumentController::pdf',
    $C.'SuperAdmin\\SignupRequestController::pdf',
];
$expand = fn (string $r) => str_ends_with($r, '::*') ? array_map(fn ($m) => substr($r, 0, -1).$m->getName(), array_filter((new ReflectionClass(substr($r, 0, -3)))->getMethods(ReflectionMethod::IS_PUBLIC), fn ($m) => $m->getDeclaringClass()->getName() === substr($r, 0, -3))) : [$r];
$views = fn (string $dir) => array_map(fn ($f) => str_replace('/', '.', $dir).'.'.basename($f, '.blade.php'), glob(resource_path("views/$dir/*.blade.php")));
// قوالبُ لا يرسمها مسارٌ ولا خدمة في Laravel (اختباراتُه وحدها تسمّيها) — لا تُولَّد. انظر docs/PDF-CUTOVER.md
$dead = ['pdf.invoice', 'pdf.receipt', 'pdf.tax-invoice', 'pdf.customer-invoice', 'pdf.document'];

return [
    'methods' => array_merge(['App\Http\Controllers\PdfController::customerInvoiceHtml', 'App\Http\Controllers\PdfController::saleHtml', 'App\Support\DocumentRenderer::generic', 'App\Support\DocumentRenderer::customerInvoiceStrip', 'App\Support\DocumentRenderer::prepSheetStrip', 'App\Support\DocumentRenderer::deliveryStrip', 'App\Support\DocumentRenderer::preview', 'App\Support\DocumentPaper::forDebitNote', 'App\Support\DocumentPaper::forQuotation', 'App\Support\RibbonPortal\Paper::html', 'App\Support\RibbonPortal\Paper::pdf', 'App\Support\Document\Pdf\MpdfDriver::filename', 'App\Support\Document\Pdf\MpdfDriver::original', 'App\Http\Middleware\CheckPlanFeature::featureFor', 'App\Http\Middleware\CheckPlanFeature::isOpenExport', 'App\Support\TenantExportGuard::policyFor', 'App\Support\LiveStamp::writtenTable'], ...array_map($expand, $actions)),
    'classes' => array_map(fn ($c) => 'App\\Models\\'.$c, ['User', 'Order', 'CustomerInvoice', 'PurchaseOrder', 'GoodsReceiptNote', 'SupplierInvoice', 'CustomerCreditNote', 'CustomerDebitNote', 'CustomerPayment', 'Quotation', 'DeliveryNote']),
    'views' => array_values(array_diff(array_merge($views('documents/v1'), $views('pdf'), ['exports.pdf-too-large']), $dead)),
    'consts' => [['App\Support\LiveStamp', 'QUIET'], ['App\Support\LiveStamp', 'GLOBAL_LOUD']],
];
