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
    'TENANCY_MESSAGES' => collect(['user_suspended', 'user_removed', 'business_disabled', 'subscription_expired', 'awaiting_payment'])->mapWithKeys(fn ($r) => [$r => App\Support\Tenancy::message($r)])->all(),
    'SECTION_LABELS' => Permissions::sectionLabels(),
    'ROLES' => ['LABELS' => Roles::LABELS, 'STAFF' => Roles::STAFF, 'PLATFORM' => Roles::PLATFORM],
    'PLAN_FEATURES' => ['CAPABILITIES' => PlanFeatures::CAPABILITIES, 'ENTERPRISE' => PlanFeatures::ENTERPRISE],
    'PLAN_LIMITS' => $private(PlanLimits::class, 'LIMITS'),
    'CATALOG' => $c(Catalog::class),
    'PRICING' => ['LEGACY' => PricingPolicy::LEGACY, 'ADDONS' => PricingPolicy::ADDONS, 'POLICIES' => PricingPolicy::POLICIES],
    'AGREEMENT' => ['PLAN' => Agreement::PLAN, 'CUSTOM' => Agreement::CUSTOM, 'UNLIMITED' => Agreement::UNLIMITED],
    'PLAN_CODE_BASIC' => App\Models\Plan::CODE_BASIC,
    'PLAN_BASIC_CODES' => App\Models\Plan::BASIC_CODES,
    // قسمٌ يُغلقه اتفاقُ الشركة: مفتاحُه في الاتفاق وأقسامُه (Addons\Modules)
    'MODULES' => array_map(fn ($m) => $m['sections'], App\Support\Addons\Modules::MODULES),
    'ACTIVITY' => ['ICONS' => $private(Activity::class, 'ICONS'), 'COLORS' => $private(Activity::class, 'COLORS')],
    'INBOX' => ['VIEW' => WhatsAppInbox::VIEW, 'REPLY' => WhatsAppInbox::REPLY, 'LEVELS' => WhatsAppInbox::LEVELS],
    'ACCOUNT_DOMAIN' => MerchantAccount::DOMAIN,
    'TILL_REVIEW_SUBJECT' => TillTicket::REVIEW_SUBJECT,
    'BOUTIQUE_SUBJECTS' => BoutiqueAccess::ACTIVITY_SUBJECTS,
    'INVOICE_STOCK' => ['KEY' => InvoiceStock::KEY, 'KILL' => AccountingPolicies::registry()[InvoiceStock::KEY]['kill'] ?? AccountingPolicies::KILL_PREFIX.InvoiceStock::KEY,
        'AVAILABLE' => array_key_exists(InvoiceStock::KEY, AccountingPolicies::registry()) && AccountingPolicies::available(InvoiceStock::KEY)],
    'SETTINGS' => ['KEYS' => $private($setting, 'KEYS'), 'PROFILE' => $private($setting, 'PROFILE'), 'SECTIONS' => $private($setting, 'SECTIONS')],
    'VAT_DEFAULT_OFF_FROM' => (new ReflectionClassConstant(App\Support\Vat::class, 'DEFAULT_OFF_FROM'))->getValue(),
    'SHOP_PLACEHOLDERS' => App\Support\ShopIdentity::PLACEHOLDERS,
    'TRASH' => ['WINDOW_DAYS' => App\Http\Controllers\Admin\TrashController::WINDOW_DAYS, 'STOCK_LOSS_METHOD' => App\Support\StockLosses::EXPENSE_METHOD, 'EXPENSE' => (new App\Models\Expense)->getMorphClass(), 'PAID' => App\Models\Expense::PAID,
        'SOLD_SQL' => App\Support\BoutiqueHistory::productSoldSql(), 'KEPT_SQL' => App\Http\Controllers\Admin\TrashController::productKeptSql(), 'CUSTOMER_KEPT_SQL' => App\Http\Controllers\Admin\TrashController::customerKeptSql()],
    'PORTAL' => ['BUSINESS' => config('storefront.ribbon_customer_portal.business'), 'LABEL' => App\Support\Website\Domains::movedShops()[config('storefront.ribbon_customer_portal.business')] ?? null, 'STAFF' => App\Support\RibbonPortal\Portal::STAFF, 'STOPPED' => App\Support\RibbonPortal\Access::STOPPED,
        'LIFTED' => (new ReflectionClassConstant(App\Support\RibbonPortal\Access::class, 'LIFTED'))->getValue(), 'URL' => App\Support\RibbonPortal\Portal::url(), 'QR' => App\Support\RibbonPortal\Qr::dataUri(App\Support\RibbonPortal\Portal::url())],
    'STORE' => ['WEBSITE' => App\Support\MarketingSettings::GROUPS['website'], 'SCHEDULE_ON' => App\Support\Store\DeliverySchedule::ON, 'FIELDS' => App\Support\Store\CheckoutFields::FIELDS, 'FIELD_STATES' => App\Support\Store\CheckoutFields::STATES,
        'FULFILMENTS' => App\Support\FlowerOrder::FULFILLMENT, 'DELIVERY' => App\Support\FlowerOrder::DELIVERY, 'SECTIONS' => App\Support\Store\StorePage::SECTIONS, 'DEFAULT_ORDER' => App\Support\Store\StorePage::DEFAULT_ORDER, 'PICKS_BUSINESSES' => array_map('intval', (array) config('storefront.ribbon_picks_businesses', [])),
        'SLUG_MIN' => App\Support\Storefront::MIN, 'SLUG_MAX' => App\Support\Storefront::MAX, 'RESERVED' => App\Support\Storefront::RESERVED, 'PATHS' => App\Support\Storefront::PATHS, 'THEMES' => App\Support\Storefront::THEMES, 'STORE_THEMES' => App\Models\Business::THEMES,
        'CURRENCY' => (string) config('storefront.currency'), 'OMITTED' => App\Support\Store\PageEditor::omitted()],
    'IMAGE_SIDES' => $private(App\Support\ImageVariants::class, 'SIDES'),
    'IMAGE_THUMB' => App\Support\ImageVariants::THUMB,
    'POLICIES' => ['PREFIX' => App\Support\AccountingPolicies::PREFIX, 'KILL_PREFIX' => App\Support\AccountingPolicies::KILL_PREFIX, 'REGISTRY' => App\Support\AccountingPolicies::REGISTRY, 'NEEDS_COMPONENTS' => $private(App\Support\AccountingPolicyNotes::class, 'NEEDS_COMPONENTS'),
        'STOCK' => InvoiceStock::KEY, 'STOCK_HOURS' => App\Support\StockCounts::HOURS, 'COUNTING' => App\Models\StockCount::COUNTING, 'APPROVED' => App\Models\StockCount::APPROVED],
    'DUAL_APPROVAL' => App\Support\FinancialCorrections::SETTING,
    'TEMPLATES' => ['FIELDS' => App\Support\DocumentTemplates::FIELDS, 'TYPES' => App\Support\DocumentTemplates::TYPES, 'FONTS' => App\Support\DocumentTemplates::FONTS, 'PAPERS' => App\Support\DocumentTemplates::papers(), 'STRIPS' => App\Support\DocumentTemplates::strips(), 'PAPER_DEFAULT' => App\Support\Document\PaperSize::A4, 'DEFAULTS' => collect(App\Support\DocumentTemplates::TYPES)->map(fn ($t, $k) => App\Support\DocumentTemplates::defaults($k))->all()],
    'BRAND' => ['PRIMARY' => App\Support\Document\Branding::PRIMARY, 'ACCENT' => App\Support\Document\Branding::ACCENT, 'COVER' => App\Support\Document\Branding::COVER, 'DEFAULTS' => App\Support\Document\Theme::DEFAULTS],
    'ALERTS' => ['METRICS' => App\Models\CustomAlert::METRICS, 'OPERATORS' => App\Models\CustomAlert::OPERATORS],
    'POS_ORDER_CHANNEL' => App\Support\SalesChannel::POS,
    'PERIPHERALS' => ['PRINTER' => App\Models\PosPeripheral::PRINTER, 'TYPES' => App\Models\PosPeripheral::TYPES, 'DRIVABLE' => App\Models\PosPeripheral::DRIVABLE, 'PAPER_WIDTHS' => App\Models\PosPeripheral::PAPER_WIDTHS],
    'TILL_HEALTH' => ['LEVELS' => App\Support\TillHealth::LEVELS, 'CONFIRMED' => App\Support\TillHealth::CONFIRMED, 'MESSAGES' => collect(App\Support\TillHealth::LEVELS)->map(fn ($l, $code) => App\Support\TillHealth::message($code))->all()],
    'POS_COOKIE' => App\Support\PosTerminal::COOKIE,
    'DEVICE_ACTIVE' => App\Models\PosDevice::ACTIVE,
    'DEVICE_REVOKED' => App\Models\PosDevice::REVOKED,
    'ORDER_CANCELLED' => App\Models\Order::CANCELLED,
    'AR_MONTHS' => $private(App\Support\Demo::class, 'AR_MONTHS'),
    'PAYROLL_SWITCH' => App\Support\PayrollExpenseSwitch::KEY,
    'CACHE_PREFIX' => config('cache.prefix'),
    'LIVE_PREFIX' => $private(App\Support\LiveStamp::class, 'PREFIX'),
    'CURRENCY_SYMBOLS' => App\Support\Demo::SYMBOLS,
    'LOCALES' => App\Http\Middleware\SetLocale::SUPPORTED,
    'APP_TZ' => config('app.timezone'),
];
// صفحاتُ الخطأ كما يرسمها إطار Laravel (errors::403 …): قالبٌ لكلّ لغةٍ وحالة، والرسالةُ في موضع @@
(new Illuminate\Foundation\Exceptions\RegisterErrorViewPaths)();
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    foreach ([403 => '@@', 404 => '', 419 => ''] as $status => $message) {
        $out['ERROR_PAGES'][$loc][$status] = view("errors::$status", ['exception' => new Symfony\Component\HttpKernel\Exception\HttpException($status, $message)])->render();
    }
}
$ba = App\Http\Controllers\Admin\BusinessArchiveController::class; $bk = App\Support\BackupService::class; $ap = App\Support\Archive\Policy::class;
$out['BACKUP'] = ['FREQUENCY' => $bk::FREQUENCY, 'FREQUENCIES' => $bk::FREQUENCIES, 'FREQUENCY_DEFAULT' => $bk::DEFAULT_FREQUENCY, 'SHOWN' => $private($ba, 'SHOWN'), 'OFFERED' => $private($ba, 'OFFERED'),
    'RETENTION' => ['monthly' => $ap::DEFAULT_RETENTION_MONTHS, 'weekly' => $ap::DEFAULT_WEEKLY_RETENTION_WEEKS], 'DISKS' => array_keys(config('filesystems.disks'))];
// إصلاحُ قراءة users.permissions (PR #481): يُعرف من النموذج نفسه
$out['PERMISSION_LIST_CAST'] = ((new App\Models\User)->getCasts()['permissions'] ?? null) === 'App\Casts\PermissionList';
$file = dirname(__DIR__).'/server/app/settings/constants.ts';
$text = "// مولَّد من Laravel: php c4/gen-constants.php — لا يُحرَّر بيدٍ (c4/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const C = "
    .json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n";
if (in_array('--check', $argv, true)) {
    if (! is_file($file) || file_get_contents($file) !== $text) { fwrite(STDERR, "FAIL constants.ts differs from Laravel\n"); exit(1); }
    echo "PASS constants.ts = Laravel\n"; exit(0);
}
file_put_contents($file, $text);
echo 'constants.ts '.strlen($text)." bytes\n";
