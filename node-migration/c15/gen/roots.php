<?php

return [
    'methods' => ['App\Http\Controllers\PdfController::customerInvoiceHtml', 'App\Http\Controllers\PdfController::saleHtml', 'App\Support\DocumentRenderer::generic', 'App\Support\DocumentRenderer::customerInvoiceStrip', 'App\Support\DocumentRenderer::prepSheetStrip', 'App\Support\DocumentRenderer::deliveryStrip', 'App\Support\DocumentRenderer::preview', 'App\Support\DocumentPaper::forDebitNote', 'App\Support\DocumentPaper::forQuotation'],
    'classes' => array_map(fn ($c) => 'App\\Models\\'.$c, ['User', 'Order', 'CustomerInvoice', 'PurchaseOrder', 'GoodsReceiptNote', 'SupplierInvoice', 'CustomerCreditNote', 'CustomerDebitNote', 'CustomerPayment', 'Quotation', 'DeliveryNote']),
    'views' => array_values(array_map(fn ($f) => 'documents.v1.'.basename($f, '.blade.php'), array_filter(glob(resource_path('views/documents/v1/*.blade.php')), fn ($f) => basename($f) !== 'x'))),
];
