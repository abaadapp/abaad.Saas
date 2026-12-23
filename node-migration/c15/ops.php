<?php

/** C15 — عمليّاتُ الأوراكل: اسمٌ ← رسمٌ بدوالّ Laravel نفسها. تقابلها c15/ops.mjs حرفًا */
use App\Http\Controllers\PdfController;
use App\Models\{Business, CustomerCreditNote, CustomerDebitNote, CustomerInvoice, CustomerPayment, DeliveryNote, GoodsReceiptNote, Order, PurchaseOrder, Quotation, SupplierInvoice};
use App\Support\{DocumentPaper, DocumentRenderer};

$doc = fn (string $type, string $model, string $for) => fn (array $v) => DocumentRenderer::generic($v['bid'], $type, DocumentPaper::$for($r = $model::findOrFail($v['id'])), $v['tpl'] ?? null, $r);

return [
    'sale' => fn ($v) => PdfController::saleHtml($v['bid'], Order::with('items')->findOrFail($v['id'])),
    'thermal' => fn ($v) => PdfController::saleHtml($v['bid'], Order::with('items.addons')->findOrFail($v['id']), true),
    'invoice' => fn ($v) => PdfController::customerInvoiceHtml($v['bid'], CustomerInvoice::with('items')->findOrFail($v['id'])),
    'preview' => fn ($v) => DocumentRenderer::preview($v['bid'], $v['type'], $v['tpl'] ?? null, $v['thermal'] ?? false),
    'delivery' => $doc('delivery', Order::class, 'forDelivery'),
    'purchase' => $doc('purchase', PurchaseOrder::class, 'forPurchase'),
    'grn' => $doc('grn', GoodsReceiptNote::class, 'forGrn'),
    'supplier_invoice' => $doc('supplier_invoice', SupplierInvoice::class, 'forSupplierInvoice'),
    'credit_note' => $doc('credit_note', CustomerCreditNote::class, 'forCreditNote'),
    'debit_note' => $doc('credit_note', CustomerDebitNote::class, 'forDebitNote'),
    'customer_receipt' => $doc('customer_receipt', CustomerPayment::class, 'forCustomerReceipt'),
    'quotation' => $doc('quotation', Quotation::class, 'forQuotation'),
    'delivery_strip' => fn ($v) => DocumentRenderer::deliveryStrip($v['bid'], Order::findOrFail($v['id']), $v['width'] ?? 80),
];
