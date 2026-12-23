<?php
// C4 — كلّ ثابتٍ يحتاجه قسم الإعدادات والموظّفين يُؤخذ من Laravel نفسه (انعكاسًا) ويُكتب ملفَّ TypeScript مُودَعًا. لا يُحرَّر الناتج بيدٍ.
//   php c4/gen-constants.php            يكتب server/app/settings/constants.ts
//   php c4/gen-constants.php --check    يفشل (1) إن خالف المودَعُ Laravel
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{Permissions, Roles, PlanFeatures, PlanLimits, Activity, WhatsAppInbox, MerchantAccount, TillTicket, BoutiqueAccess, InvoiceStock, AccountingPolicies};
use App\Support\Addons\{Catalog, PricingPolicy};
use App\Support\Agreements\Agreement;
app()->setLocale('ar');
$c = fn (string $class) => (new ReflectionClass($class))->getConstants();
$private = fn (string $class, string $name) => (new ReflectionClassConstant($class, $name))->getValue();
$setting = App\Http\Controllers\Admin\SettingController::class;
$P = $c(Permissions::class);
$out = [
    'PERMISSIONS' => $P,
    'SECTION_LABELS' => Permissions::sectionLabels(),
    'ROLES' => ['LABELS' => Roles::LABELS, 'STAFF' => Roles::STAFF, 'PLATFORM' => Roles::PLATFORM],
    'PLAN_FEATURES' => ['CAPABILITIES' => PlanFeatures::CAPABILITIES, 'ENTERPRISE' => PlanFeatures::ENTERPRISE],
    'PLAN_LIMITS' => $private(PlanLimits::class, 'LIMITS'),
    'CATALOG' => $c(Catalog::class),
    'PRICING' => ['LEGACY' => PricingPolicy::LEGACY, 'ADDONS' => PricingPolicy::ADDONS, 'POLICIES' => PricingPolicy::POLICIES],
    'AGREEMENT' => ['PLAN' => Agreement::PLAN, 'CUSTOM' => Agreement::CUSTOM, 'UNLIMITED' => Agreement::UNLIMITED],
    'PLAN_CODE_BASIC' => App\Models\Plan::CODE_BASIC,
    'ACTIVITY' => ['ICONS' => $private(Activity::class, 'ICONS'), 'COLORS' => $private(Activity::class, 'COLORS')],
    'INBOX' => ['VIEW' => WhatsAppInbox::VIEW, 'REPLY' => WhatsAppInbox::REPLY, 'LEVELS' => WhatsAppInbox::LEVELS],
    'ACCOUNT_DOMAIN' => MerchantAccount::DOMAIN,
    'TILL_REVIEW_SUBJECT' => TillTicket::REVIEW_SUBJECT,
    'BOUTIQUE_SUBJECTS' => BoutiqueAccess::ACTIVITY_SUBJECTS,
    'INVOICE_STOCK' => ['KEY' => InvoiceStock::KEY, 'KILL' => AccountingPolicies::registry()[InvoiceStock::KEY]['kill'] ?? AccountingPolicies::KILL_PREFIX.InvoiceStock::KEY,
        'AVAILABLE' => array_key_exists(InvoiceStock::KEY, AccountingPolicies::registry()) && AccountingPolicies::available(InvoiceStock::KEY)],
    'SETTINGS' => ['KEYS' => $private($setting, 'KEYS'), 'PROFILE' => $private($setting, 'PROFILE'), 'SECTIONS' => $private($setting, 'SECTIONS')],
    'POS_ORDER_CHANNEL' => App\Support\SalesChannel::POS,
    'DEVICE_ACTIVE' => App\Models\PosDevice::ACTIVE,
    'CURRENCY_SYMBOLS' => App\Support\Demo::SYMBOLS,
    'LOCALES' => App\Http\Middleware\SetLocale::SUPPORTED,
    'APP_TZ' => config('app.timezone'),
];
$file = dirname(__DIR__).'/server/app/settings/constants.ts';
$text = "// مولَّد من Laravel: php c4/gen-constants.php — لا يُحرَّر بيدٍ (c4/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const C = "
    .json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n";
if (in_array('--check', $argv, true)) {
    if (! is_file($file) || file_get_contents($file) !== $text) { fwrite(STDERR, "FAIL constants.ts differs from Laravel\n"); exit(1); }
    echo "PASS constants.ts = Laravel\n"; exit(0);
}
file_put_contents($file, $text);
echo 'constants.ts '.strlen($text)." bytes\n";
