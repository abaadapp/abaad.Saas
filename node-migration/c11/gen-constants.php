<?php
// C11 — ثوابتُ قسم المشتريات والموردين من Laravel نفسه (انعكاسًا) إلى ملفّ TypeScript مُودَع. لا يُحرَّر الناتجُ باليد.
//   php c11/gen-constants.php [--check]
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{PurchaseOrders, PurchaseUnits, StockPurchases, GoodsReceipts, SupplierInvoices, SupplierBillMode, SupplierBillNature, SupplierBillState, SupplierSettlements, SupplierBillRows, SaudPurchases, Settlements, LiveStamp, PaymentMethods, Vat, Pagination, InvoiceBranding};
app()->setLocale('ar');
$c = fn (string $class) => (new ReflectionClass($class))->getConstants();
$map = new ReflectionMethod(App\Support\NameTransliterator::class, 'map');
$out = [
    'ORDERS' => $c(PurchaseOrders::class), 'UNITS' => $c(PurchaseUnits::class), 'STOCK_PURCHASES' => $c(StockPurchases::class),
    'RECEIPTS' => $c(GoodsReceipts::class), 'INVOICES' => $c(SupplierInvoices::class), 'MODE' => $c(SupplierBillMode::class),
    'NATURE' => $c(SupplierBillNature::class), 'STATE' => $c(SupplierBillState::class), 'SETTLEMENTS' => $c(SupplierSettlements::class),
    'ROWS' => $c(SupplierBillRows::class), 'SAUD_CATEGORY' => SaudPurchases::CATEGORY, 'SUPPLIER_SOURCE' => Settlements::SUPPLIER_SOURCE,
    'SAUD_BUSINESSES' => array_map('intval', (array) config('storefront.saud_purchases_expense_link_businesses', [])),
    'MODES_ENABLED' => (bool) config('storefront.supplier_bill_modes_enabled', true),
    'EXPENSE_ROWS' => max(1, (int) config('storefront.supplier_bill_expense_rows', 500)),
    'QUIET' => LiveStamp::QUIET, 'VAT_DEFAULT_OFF_FROM' => Vat::DEFAULT_OFF_FROM,
    'PAY' => ['CASH' => PaymentMethods::CASH, 'TRANSFER' => PaymentMethods::TRANSFER], 'SUPPLIER_PAYMENT' => App\Models\Transaction::SUPPLIER_PAYMENT,
    'PAGINATION' => $c(Pagination::class), 'LANGUAGES' => InvoiceBranding::LANGUAGES,
    'BRAND' => ['PRIMARY' => App\Support\Document\Branding::PRIMARY, 'ACCENT' => App\Support\Document\Branding::ACCENT, 'COVER' => App\Support\Document\Branding::COVER],
    'THEME' => ['DEFAULTS' => App\Support\Document\Theme::DEFAULTS, 'GEOMETRY' => App\Support\Document\Theme::GEOMETRY, 'PRINT_CONTRAST' => App\Support\Document\Theme::PRINT_CONTRAST],
    'PAPER_CSS' => array_map(fn (array $p) => App\Support\Document\PaperSize::css($p), App\Support\Document\PaperSize::PRESETS),
    'NAME_MAP' => $map->invoke(null),
];
$text = "/* مولَّد من c11/gen-constants.php — لا يُحرَّر باليد */\n/* prettier-ignore */\nexport const K = ".json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)." as const\n";
$file = dirname(__DIR__).'/server/app/purchases/constants.ts';
if (in_array('--check', $argv, true)) { $ok = @file_get_contents($file) === $text; echo $ok ? "PASS constants\n" : "FAIL constants: server/app/purchases/constants.ts يخالف Laravel — أعد التوليد\n"; exit($ok ? 0 : 1); }
file_put_contents($file, $text); echo "written\n";
