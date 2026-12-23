<?php
// C8 — ثوابتُ القسم من Laravel نفسه. php c8/gen-constants.php [--check] ⇒ server/app/orders/constants.ts (لا يُحرَّر بيد)
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{FlowerOrder, OrderStatus, PaymentLinks};
use App\Support\Lists\{PaidLinksList, SaleCells, SalesRegister};
use App\Support\RibbonPortal\{Portal, Qr};
app()->setLocale('ar');
$private = fn (string $class, string $name) => (new ReflectionClassConstant($class, $name))->getValue();
$portal = (array) config('storefront.ribbon_customer_portal', []);
$out = [
    'STATUS' => ['ALL' => OrderStatus::ALL, 'CLOSED' => OrderStatus::CLOSED, 'LEFT_SHOP' => OrderStatus::LEFT_SHOP, 'FULFILLED' => OrderStatus::FULFILLED, 'NEXT' => $private(OrderStatus::class, 'NEXT')],
    'REGISTER' => ['STAGES' => SalesRegister::PREP_STAGES, 'PAID' => SalesRegister::PAID, 'PARTIAL' => SalesRegister::PARTIAL, 'UNPAID' => SalesRegister::UNPAID, 'VOID' => SalesRegister::VOID, 'AWAITING' => SalesRegister::AWAITING_PAYMENT, 'CANCELLED' => $private(SalesRegister::class, 'CANCELLED')],
    'ERRORS' => [422 => (new Symfony\Component\ErrorHandler\ErrorRenderer\HtmlErrorRenderer(false))->render(new Symfony\Component\HttpKernel\Exception\HttpException(422))->getAsString()],
    'NOTICE' => [
        'EVENTS' => App\Support\WhatsAppEvent::statusMap(),
        'LINES' => $private(App\Support\OrderNotice::class, 'LINES'),
        'KEYS' => array_intersect_key(App\Support\WhatsAppEvent::SETTING_KEYS, $private(App\Support\OrderNotice::class, 'LINES')),
        'LABELS' => array_intersect_key(App\Support\WhatsAppEvent::LABELS, $private(App\Support\OrderNotice::class, 'LINES')),
        'DEFAULTS' => App\Support\MarketingSettings::GROUPS['whatsapp'],
    ],
    'EVERYTHING' => App\Support\ReportingPeriod::EVERYTHING,
    'OCCASIONS' => FlowerOrder::OCCASION_LABELS,
    'PORTAL' => [
        'BUSINESS' => $portal['business'] ?? null, 'LABEL' => App\Support\Website\Domains::movedShops()[$portal['business'] ?? 0] ?? null,
        'URL' => Portal::url(), 'QR' => Qr::dataUri(Portal::url()), 'POSTER_QR' => Qr::svg(Portal::url(), 320),
    ],
];
$file = dirname(__DIR__).'/server/app/orders/constants.ts';
$text = "// مولَّد من Laravel: php c8/gen-constants.php — لا يُحرَّر بيدٍ (c8/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const C = "
    .json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n";
if (in_array('--check', $argv, true)) {
    if (! is_file($file) || file_get_contents($file) !== $text) { fwrite(STDERR, "FAIL constants.ts differs from Laravel\n"); exit(1); }
    echo "PASS  [c8] constants.ts\n"; exit(0);
}
file_put_contents($file, $text); echo "written\n";
