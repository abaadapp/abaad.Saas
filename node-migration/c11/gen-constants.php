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
$sheet = new ReflectionClass(PhpOffice\PhpSpreadsheet\Calculation\Calculation::class);
$functions = array_map(fn (array $f) => (string) $f['argumentCount'], PhpOffice\PhpSpreadsheet\Calculation\Calculation::getFunctions());
$sylk = (new ReflectionClass(PhpOffice\PhpSpreadsheet\Shared\StringHelper::class))->getConstant('SYLK_CHARACTERS');
$entities = []; foreach (get_html_translation_table(HTML_ENTITIES, ENT_QUOTES | ENT_HTML401, 'UTF-8') as $char => $entity) if ($entity[1] !== '#') $entities[substr($entity, 1, -1)] = $char;
ksort($functions); ksort($entities);
$tables = "/* مولَّد من c11/gen-constants.php — لا يُحرَّر باليد */\n/* prettier-ignore */\n/** دوالُّ PhpSpreadsheet وعددُ وسائطها */\nexport const FUNCTIONS: Record<string, string> = ".json_encode($functions, JSON_UNESCAPED_SLASHES)
    ."\n/* prettier-ignore */\nexport const SYLK: [string, string][] = ".json_encode(array_map(null, array_keys($sylk), array_values($sylk)), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
    ."\n/* prettier-ignore */\nexport const HTML_ENTITIES: Record<string, string> = ".json_encode($entities, JSON_UNESCAPED_SLASHES)."\n";
$pages = []; foreach ([437, 720, 737, 775, 850, 852, 855, 857, 858, 860, 861, 862, 863, 864, 865, 866, 869] as $page) { try { $name = PhpOffice\PhpSpreadsheet\Shared\CodePage::numberToName($page); } catch (Throwable) { continue; } $row = []; for ($i = 128; $i < 256; $i++) $row[] = (string) @iconv($name, 'UTF-8', chr($i)); if (implode('', $row) !== '') $pages[$page] = $row; }
$tables .= "/* prettier-ignore */\n/** صفحاتُ DOS التي لا يعرفها TextDecoder: المحارفُ من 128 */\nexport const DOS_PAGES: Record<number, string[]> = ".json_encode($pages, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
$text = "/* مولَّد من c11/gen-constants.php — لا يُحرَّر باليد */\n/* prettier-ignore */\nexport const K = ".json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)." as const\n";
$dir = dirname(__DIR__).'/server/app/purchases/'; $files = [$dir.'constants.ts' => $text, $dir.'support/sheet/tables.ts' => $tables];
if (in_array('--check', $argv, true)) {
    foreach ($files as $file => $want) if (@file_get_contents($file) !== $want) { echo 'FAIL constants: '.substr($file, strlen(dirname(__DIR__)) + 1)." يخالف Laravel — أعد التوليد\n"; exit(1); }
    echo "PASS constants\n"; exit(0);
}
foreach ($files as $file => $want) file_put_contents($file, $want);
echo "written\n";
