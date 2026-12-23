<?php
// C8 — ثوابتُ القسم من Laravel نفسه. php c8/gen-constants.php [--check] ⇒ server/app/orders/constants.ts (لا يُحرَّر بيد)
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{FlowerOrder, OrderStatus, PaymentLinks};
use App\Support\Lists\{PaidLinksList, SaleCells, SalesRegister};
use App\Support\RibbonPortal\{Portal, Qr};
app()->setLocale('ar');
$private = fn (string $class, string $name) => (new ReflectionClassConstant($class, $name))->getValue();
$portal = (array) config('storefront.ribbon_customer_portal', []);
(new Illuminate\Foundation\Exceptions\RegisterErrorViewPaths)();
foreach (['en', 'ar'] as $loc) {
    app()->setLocale($loc);
}
// ملصقُ البوّابة: قالبُ Laravel نفسُه وفيه مواضعُ ما يتبدّل
$poster = preg_replace('/ibm-plex-arabic\.css(\?v=\w+)?/', '@@FONT@@', view('portal.ribbon.poster', ['shop' => '@@SHOP@@', 'logo' => '@@LOGO@@', 'url' => Portal::url(), 'qr' => Qr::svg(Portal::url(), 320)])->render());
$out = [
    'STATUS' => ['CANCELLED' => OrderStatus::CANCELLED, 'ALL' => OrderStatus::ALL, 'CLOSED' => OrderStatus::CLOSED, 'LEFT_SHOP' => OrderStatus::LEFT_SHOP, 'FULFILLED' => OrderStatus::FULFILLED, 'NEXT' => $private(OrderStatus::class, 'NEXT'), 'SETTLEMENT_KINDS' => App\Models\Transaction::SETTLEMENT_KINDS, 'RIBBON' => array_values(array_map('intval', (array) config('whatsapp.ribbon_businesses', [])))],
    'REGISTER' => ['STAGES' => SalesRegister::PREP_STAGES, 'PAID' => SalesRegister::PAID, 'PARTIAL' => SalesRegister::PARTIAL, 'UNPAID' => SalesRegister::UNPAID, 'VOID' => SalesRegister::VOID, 'AWAITING' => SalesRegister::AWAITING_PAYMENT, 'CANCELLED' => $private(SalesRegister::class, 'CANCELLED')],
    'ERRORS' => [422 => (new Symfony\Component\ErrorHandler\ErrorRenderer\HtmlErrorRenderer(false))->render(new Symfony\Component\HttpKernel\Exception\HttpException(422))->getAsString()],
    'BOARD' => [
        'COLUMNS' => App\Http\Controllers\Admin\PreparationController::COLUMNS,
        'NOT_FOR' => $private(App\Http\Controllers\Admin\PreparationController::class, 'NOT_FOR'),
        'NEVER' => $private(App\Support\CustomerInvoicePreparations::class, 'NEVER'),
        'TASK_CLOSED' => App\Support\CustomerInvoicePreparations::CLOSED,
        'TASK_FIELDS' => $private(App\Support\CustomerInvoicePreparations::class, 'LABELS'),
        'NOTICES' => array_values(array_map('intval', (array) config('whatsapp.invoice_task_notices_businesses', []))),
    ],
    'JOB' => ['REQUEUEABLE' => App\Support\PrintJobs::REQUEUEABLE, 'CONFIRMABLE' => App\Support\PrintJobs::CONFIRMABLE, 'HOURS' => App\Support\PrintJobs::PENDING_HOURS],
    'COLLECT' => ['METHODS' => App\Support\CustomerPayments::METHODS, 'BANK' => App\Support\CustomerInvoices::bankMethods(), 'CHEQUE' => App\Support\Cheques::METHOD],
    'LEGACY_FIELDS' => $private(App\Support\CustomArrangement::class, 'LEGACY_FIELDS'),
    'NOTICE' => [
        'EVENTS' => App\Support\WhatsAppEvent::statusMap(),
        'LINES' => $private(App\Support\OrderNotice::class, 'LINES'),
        'KEYS' => array_intersect_key(App\Support\WhatsAppEvent::SETTING_KEYS, $private(App\Support\OrderNotice::class, 'LINES')),
        'LABELS' => array_intersect_key(App\Support\WhatsAppEvent::LABELS, $private(App\Support\OrderNotice::class, 'LINES')),
        'DEFAULTS' => App\Support\MarketingSettings::GROUPS['whatsapp'],
    ],
    'EVERYTHING' => App\Support\ReportingPeriod::EVERYTHING,
    'LOYALTY' => App\Support\Loyalty::DEFAULTS,
    'OCCASIONS' => FlowerOrder::OCCASION_LABELS,
    'PORTAL' => [
        'BUSINESS' => $portal['business'] ?? null, 'LABEL' => App\Support\Website\Domains::movedShops()[$portal['business'] ?? 0] ?? null,
        'URL' => Portal::url(), 'HOST' => Portal::host(), 'LIMITS' => $private(App\Support\RibbonPortal\Access::class, 'LIMITS'), 'TEXTS' => ['ar' => App\Support\RibbonPortal\Texts::all('ar'), 'en' => App\Support\RibbonPortal\Texts::all('en')], 'QR' => Qr::dataUri(Portal::url()), 'POSTER' => $poster,
    ],
];
// قاموسُ الأسماء ملفٌّ وحده: كبيرٌ ولا يقرؤه إلّا CardIdentity
$names = (new ReflectionMethod(App\Support\NameTransliterator::class, 'map'))->invoke(null);
$files = [
    'constants.ts' => $out,
    'names.ts' => $names,
];

$bad = [];
foreach ($files as $name => $value) {
    $file = dirname(__DIR__).'/server/app/orders/'.$name;
    $type = $name === 'names.ts' ? ': Record<string, string>' : '';
    $text = "// مولَّد من Laravel: php c8/gen-constants.php — لا يُحرَّر بيدٍ (c8/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const ".($name === 'names.ts' ? 'NAMES' : 'C').$type.' = '
        .json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n";
    if (! in_array('--check', $argv, true)) { file_put_contents($file, $text); }
    elseif (! is_file($file) || file_get_contents($file) !== $text) { $bad[] = $name; }
}
if ($bad) { fwrite(STDERR, 'FAIL differs from Laravel: '.implode(', ', $bad)."\n"); exit(1); }
echo in_array('--check', $argv, true) ? "PASS  [c8] الثوابت المولَّدة\n" : "written\n";
