<?php
// C5 — ثوابتُ الصندوق من Laravel نفسه (انعكاسًا) في ملفٍّ مُودَع لا يُحرَّر بيد.
//   php c5/gen-constants.php            يكتب server/app/pos/constants.ts
//   php c5/gen-constants.php --check    يفشل (1) إن خالف المودَعُ Laravel
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{CustomerFlags, FlowerOrder, Loyalty, NotesAndEdits, PaymentMethods, PosTerminal, PosCashier, PrintJobs, SalesChannel, TillTicket, WhatsAppEvent, OrderStatus, PosAddonsLayout, TillCatalog, TillStock, TillActivation};
use App\Models\{PosDevice, PosPeripheral, PrintJob, Order};
app()->setLocale('ar');
$c = fn (string $class) => (new ReflectionClass($class))->getConstants();
$x = fn (string $class, string $name) => (new ReflectionClassConstant($class, $name))->getValue();
(new Illuminate\Foundation\Exceptions\RegisterErrorViewPaths)();
$out = [
    'DEVICE_COOKIE' => PosTerminal::COOKIE, 'DEVICE_DAYS' => $x(PosTerminal::class, 'DAYS'), 'DEVICE_ACTIVE' => PosDevice::ACTIVE, 'DEVICE_REVOKED' => PosDevice::REVOKED,
    'PRINTER' => PosPeripheral::PRINTER,
    'CASHIER_KEY' => $x(PosCashier::class, 'KEY'),
    'CHANNEL_POS' => SalesChannel::POS, 'CHANNEL_WEBSITE' => SalesChannel::WEBSITE,
    'TICKET' => $c(TillTicket::class), 'REVIEW_SUBJECT' => TillTicket::REVIEW_SUBJECT,
    'PLAN_ROUTES' => array_filter(App\Http\Middleware\CheckPlanFeature::ROUTES, fn ($k) => str_starts_with($k, 'pos.'), ARRAY_FILTER_USE_KEY),
    'FLAGS' => $c(CustomerFlags::class),
    'PAY' => $c(PaymentMethods::class),
    'STATUS' => $c(OrderStatus::class), 'CANCELLED' => Order::CANCELLED,
    'FLOWER' => $c(FlowerOrder::class),
    'LOYALTY' => Loyalty::DEFAULTS,
    'PRINT' => $c(PrintJobs::class), 'PRINT_JOB' => array_diff_key($c(PrintJob::class), ['CREATED_AT' => 1, 'UPDATED_AT' => 1]),
    'NOTES' => $c(NotesAndEdits::class),
    'LANGUAGES' => WhatsAppEvent::LANGUAGES,
    'ADDONS_LAYOUT' => $c(PosAddonsLayout::class),
    'CATALOG' => ['FORMAT' => TillCatalog::FORMAT, 'MAX_BUCKETS' => TillCatalog::MAX_BUCKETS, 'HASH' => TillCatalog::HASH, 'CHECK_EVERY' => TillCatalog::CHECK_EVERY, 'SETTLED' => TillCatalog::SETTLED, 'PER_BUCKET' => $x(TillCatalog::class, 'PER_BUCKET'), 'ON' => (bool) config('pos.catalog_on_device'), 'KEY' => App\Support\TillCatalogSwitch::KEY],
    'STOCK' => ['MAX_BUCKETS' => TillStock::MAX_BUCKETS, 'HASH' => TillStock::HASH, 'PER_BUCKET' => $x(TillStock::class, 'PER_BUCKET')],
    'IMAGE' => ['THUMB' => App\Support\ImageVariants::THUMB, 'MID' => App\Support\ImageVariants::MID, 'SIDES' => App\Support\ImageVariants::SIDES],
    'CUSTOM' => $c(App\Support\CustomArrangement::class),
    'CUSTOM_LEGACY' => $x(App\Support\CustomArrangement::class, 'LEGACY_FIELDS'),
    'FIELD' => array_diff_key($c(App\Models\CustomOrderField::class), ['CREATED_AT' => 1, 'UPDATED_AT' => 1, 'TYPE_LABELS' => 1]), 'KINDS' => App\Models\OrderItemComponent::KINDS, 'PACKAGING' => App\Models\OrderItemComponent::PACKAGING,
    'CREDIT_OVERRIDE' => App\Support\CreditSales::OVERRIDE, 'COLLECTION_SOURCE' => App\Support\CustomerPayments::SOURCE,
    'STOCK_TYPES' => ['SALE' => 'بيع', 'RECIPE' => App\Support\StockLedger::RECIPE, 'ADDON' => App\Support\StockLedger::ADDON],
    'SNAPSHOT' => ['VERSION' => App\Support\Document\Snapshot::VERSION, 'TEMPLATE' => App\Support\Document\Version::CURRENT], 'VAT_RULE' => App\Support\VatLines::RULE,
    'WHATSAPP' => ['RIBBON' => config('whatsapp.ribbon_businesses'), 'GLOBAL_KEY' => $x(App\Support\WhatsAppFeature::class, 'GLOBAL_KEY')],
    'PORTAL_URL' => App\Support\RibbonPortal\Portal::url(),
    'PREPARATION_CANCEL' => App\Support\Permissions::PREPARATION_CANCEL,
    'VAT_OFF_FROM' => App\Support\Vat::DEFAULT_OFF_FROM,
    'CUSTOMER_BUCKETS' => App\Support\Pos\TillCustomers::BUCKETS,
    'ACTIVATION' => $c(TillActivation::class),
    'CATEGORY_COLORS' => $x(App\Support\Demo::class, 'CATEGORY_COLORS'),
    'MOVEMENTS' => App\Support\Books::MOVEMENTS,
    'NOTE_MANUAL' => App\Support\CustomerInvoices::NOTE_MANUAL,
    'QUIET' => App\Support\LiveStamp::QUIET,
    'POS_MOVEMENT' => App\Support\Permissions::POS_MOVEMENT,
    'PAYROLL_DRAFT' => 'مسودة',
    'EDIT' => array_diff_key($c(App\Models\OrderEdit::class), ['CREATED_AT' => 1, 'UPDATED_AT' => 1]), 'LINE_EDITS' => $x(App\Support\TillRedemption::class, 'LINE_EDITS'),
    'CORRECTION' => $c(App\Support\OrderCorrection::class), 'CORRECTION_STOCK' => App\Support\StockLedger::CORRECTION, 'REMOVAL' => array_diff_key($c(App\Models\OrderLineRemoval::class), ['CREATED_AT' => 1, 'UPDATED_AT' => 1]),
    'REMOVAL_POINTERS' => App\Support\OrderLineRemovals::POINTERS, 'ORDER_BALANCE' => App\Models\Transaction::ORDER_BALANCE, 'ORDER_REFUND' => App\Models\Transaction::ORDER_REFUND, 'SETTLEMENT_KINDS' => App\Models\Transaction::SETTLEMENT_KINDS,
    'DUES' => ['RECIPE' => App\Models\BoutiqueComponentDue::RECIPE, 'ADDON' => App\Models\BoutiqueComponentDue::ADDON, 'DUE' => App\Models\BoutiqueComponentDue::DUE, 'REVERSAL' => App\Models\BoutiqueComponentDue::REVERSAL, 'CREDIT' => App\Models\BoutiqueComponentDue::CREDIT, 'SOURCE' => App\Support\BoutiqueDues::SOURCE],
    'BOUTIQUE' => ['RETURN' => ['QUANTITY' => App\Models\BoutiqueReturn::QUANTITY, 'PENDING' => App\Models\BoutiqueReturn::PENDING, 'AWAITING' => App\Models\BoutiqueReturn::AWAITING, 'LINE' => App\Support\BoutiqueMoney::LINE],
        'CHECK' => ['DAMAGED' => App\Models\BoutiquePieceCheck::DAMAGED, 'LOST' => App\Models\BoutiquePieceCheck::LOST, 'UNVERIFIED' => App\Models\BoutiquePieceCheck::UNVERIFIED]],
    'INVOICE_CANCELLED' => App\Models\CustomerInvoice::CANCELLED,
    'TEMPLATE_STARTER' => App\Models\CustomOrderTemplate::STARTER,
    // صفحةُ ‎429‎ كما يرسمها الإطار: الوسيطُ قبل SetLocale فلغتُها لغةُ التطبيق
    'ERROR_429' => view('errors::429', ['exception' => new Illuminate\Http\Exceptions\ThrottleRequestsException('Too Many Attempts.')])->render(),
];
$file = dirname(__DIR__).'/server/app/pos/constants.ts';
$text = "/* مولَّد من c5/gen-constants.php — لا يُحرَّر باليد */\nexport const C = ".json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_PRESERVE_ZERO_FRACTION | JSON_THROW_ON_ERROR)."\n";
if (in_array('--check', $argv, true)) {
    $same = is_file($file) && file_get_contents($file) === $text;
    echo $same ? "PASS  [c5] الثوابت مطابقةٌ لـLaravel\n" : "FAIL  [c5] constants.ts يخالف Laravel — أعد php c5/gen-constants.php\n";
    exit($same ? 0 : 1);
}
file_put_contents($file, $text); echo 'constants '.strlen($text)."\n";
