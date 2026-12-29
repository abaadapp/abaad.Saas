<?php
// C11 — ثوابتُ قسم المشتريات والموردين من Laravel نفسه (انعكاسًا) إلى ملفّ TypeScript مُودَع. لا يُحرَّر الناتجُ باليد.
//   php c11/gen-constants.php [--check]
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{PurchaseOrders, PurchaseUnits, StockPurchases, GoodsReceipts, SupplierInvoices, SupplierBillMode, SupplierBillNature, SupplierBillState, SupplierSettlements, SupplierBillRows, SupplierBillOverlap, SaudPurchases, Settlements, LiveStamp, PaymentMethods, Vat, Pagination, InvoiceBranding};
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
    'OVERLAP' => $c(SupplierBillOverlap::class), 'MODE_REQUIRED_FROM' => config('storefront.supplier_bill_mode_required_from') ?: null,
    'EXPENSE_ROWS' => max(1, (int) config('storefront.supplier_bill_expense_rows', 500)),
    'QUIET' => LiveStamp::QUIET, 'VAT_DEFAULT_OFF_FROM' => Vat::DEFAULT_OFF_FROM,
    'PAY' => ['CASH' => PaymentMethods::CASH, 'TRANSFER' => PaymentMethods::TRANSFER], 'SUPPLIER_PAYMENT' => App\Models\Transaction::SUPPLIER_PAYMENT,
    'PAGINATION' => $c(Pagination::class), 'LANGUAGES' => InvoiceBranding::LANGUAGES,
    'BRAND' => ['PRIMARY' => App\Support\Document\Branding::PRIMARY, 'ACCENT' => App\Support\Document\Branding::ACCENT, 'COVER' => App\Support\Document\Branding::COVER],
    'THEME' => ['DEFAULTS' => App\Support\Document\Theme::DEFAULTS, 'GEOMETRY' => App\Support\Document\Theme::GEOMETRY, 'PRINT_CONTRAST' => App\Support\Document\Theme::PRINT_CONTRAST],
    'PAPER_CSS' => array_map(fn (array $p) => App\Support\Document\PaperSize::css($p), App\Support\Document\PaperSize::PRESETS),
    'NAME_MAP' => $map->invoke(null),
    'EXPENSES' => [
        'ACCOUNTS' => App\Support\Books::expenseAccountOptions(), 'SORTS' => App\Support\Lists\ExpensesList::SORTS, 'PAID' => App\Models\Expense::PAID,
        'SHEET_TYPE' => App\Support\Boutiques::EXPENSE_TYPE, 'LOSS_METHOD' => App\Support\StockLosses::EXPENSE_METHOD, 'METHODS' => PaymentMethods::ALL,
        'PREPAID' => App\Support\Books::PREPAID_KEY, 'BANK_CHOICE' => App\Support\Books::BANK_CHOICE_KEY, 'CORRECTIONS' => App\Support\BooksPeriod::MODES, 'REASON_MAX' => App\Support\BooksPeriod::REASON_MAX,
        'CASH_ROWS' => App\Support\BoutiqueSwitches::CASH_ROWS, 'SHEET_KIND' => App\Models\Transaction::BOUTIQUE_SHEET, 'SHEET_ACCRUAL' => App\Support\Boutiques::ACCRUAL, 'BANK_METHODS' => PaymentMethods::BANK_METHODS,
        'SOURCE' => App\Support\Books::EXPENSE, 'ACCRUAL' => App\Support\Books::EXPENSE_ACCRUAL, 'RELEASE' => App\Support\Books::EXPENSE_RELEASE,
        'EVERYTHING' => App\Support\ReportingPeriod::EVERYTHING, 'PROFIT_NATURES' => SupplierBillRows::PROFIT_NATURES,
    ],
    'HOLDS' => ['DECIDED' => $c(App\Support\BoutiqueHolds::class)['DECIDED'], 'PENDING' => [App\Models\BoutiqueReturn::AWAITING, App\Models\BoutiqueReturn::REVIEW],
        'REDUCED' => App\Models\BoutiqueReturn::REDUCED, 'OFFSET' => App\Models\BoutiqueReturnRecovery::OFFSET, 'COLLECTED_SQL' => App\Support\BoutiqueInvoiceDues::collectedSql()],
];
$entities = []; foreach (get_html_translation_table(HTML_ENTITIES, ENT_QUOTES | ENT_HTML401, 'UTF-8') as $char => $entity) if ($entity[1] !== '#') $entities[substr($entity, 1, -1)] = $char;
ksort($entities);
$xls = PhpOffice\PhpSpreadsheet\Reader\Xls\Mappings::class;
$tables = "/* مولَّد من c11/gen-constants.php — لا يُحرَّر باليد */\n/* prettier-ignore */\nexport const HTML_ENTITIES: Record<string, string> = ".json_encode($entities, JSON_UNESCAPED_SLASHES)
    ."\n/* prettier-ignore */\n/** دوالُّ BIFF8 بعدد وسائطٍ ثابت: [الاسم، العدد] */\nexport const XLS_FUNCTIONS: Record<number, [string, number]> = ".json_encode((object) $xls::TFUNC_MAPPINGS)
    ."\n/* prettier-ignore */\nexport const XLS_VARIADIC: Record<number, string> = ".json_encode((object) $xls::TFUNCV_MAPPINGS)."\n";
$pages = []; foreach ([437, 720, 737, 775, 850, 852, 855, 857, 858, 860, 861, 862, 863, 864, 865, 866, 869] as $page) { try { $name = PhpOffice\PhpSpreadsheet\Shared\CodePage::numberToName($page); } catch (Throwable) { continue; } $row = []; for ($i = 128; $i < 256; $i++) $row[] = (string) @iconv($name, 'UTF-8', chr($i)); if (implode('', $row) !== '') $pages[$page] = $row; }
$tables .= "/* prettier-ignore */\n/** صفحاتُ DOS التي لا يعرفها TextDecoder: المحارفُ من 128 */\nexport const DOS_PAGES: Record<number, string[]> = ".json_encode($pages, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
$ascii = []; for ($i = 0x80; $i <= 0x1FFFF; $i++) { if ($i >= 0xD800 && $i <= 0xF8FF) continue; $ch = mb_chr($i, 'UTF-8'); $to = Illuminate\Support\Str::ascii($ch); if ($to !== '') $ascii[$ch] = $to; }
$asciiText = "/* مولَّد من c11/gen-constants.php — لا يُحرَّر باليد */\n/* prettier-ignore */\n/** ‎Str::ascii‎ محرفًا محرفًا؛ وما ليس هنا يسقط */\nexport const ASCII: Record<string, string> = ".json_encode($ascii, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
$text = "/* مولَّد من c11/gen-constants.php — لا يُحرَّر باليد */\n/* prettier-ignore */\nexport const K = ".json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)." as const\n";
$dir = dirname(__DIR__).'/server/app/purchases/'; $files = [$dir.'constants.ts' => $text, $dir.'support/sheet/tables.ts' => $tables, $dir.'support/ascii.ts' => $asciiText];
if (in_array('--check', $argv, true)) {
    foreach ($files as $file => $want) if (@file_get_contents($file) !== $want) { echo 'FAIL constants: '.substr($file, strlen(dirname(__DIR__)) + 1)." يخالف Laravel — أعد التوليد\n"; exit(1); }
    echo "PASS constants\n"; exit(0);
}
foreach ($files as $file => $want) file_put_contents($file, $want);
echo "written\n";
