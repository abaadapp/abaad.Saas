<?php
// C10 — ثوابتُ قسم الدخول وصفحات اللوحة من Laravel نفسه (انعكاسًا) إلى ملفّ TypeScript مُودَع. لا يُحرَّر الناتج بيدٍ.
//   php c10/gen-constants.php            يكتب server/app/shell/constants.ts
//   php c10/gen-constants.php --check    يفشل (1) إن خالف المودَعُ Laravel
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{BusinessTypes, Signup, ShopIdentity, WhatsAppMode, Roles, PlanFeatures, PosTerminal};
use App\Support\Addons\{Catalog, PricingPolicy};
use App\Support\Agreements\{Agreement, NewCompanyAgreement};
use App\Models\{Business, PasswordRecoveryChallenge as Challenge, PasswordRecoveryOtp as Otp, PosDevice, Sector};
app()->setLocale('ar');
$private = fn (string $class, string $name) => (new ReflectionClassConstant($class, $name))->getValue();
$out = [
    'HTML_ENTITIES' => collect(get_html_translation_table(HTML_ENTITIES, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401, 'UTF-8'))->all(),
    'DEMO_ACCOUNTS' => (new ReflectionClass(App\Http\Controllers\Auth\LoginController::class))->getDefaultProperties()['demoAccounts'],
    'PRODUCTION_DATABASES' => App\Support\ProductionGuard::PRODUCTION_DATABASES,
    'DEVICE' => ['COOKIE' => PosTerminal::COOKIE, 'LEGACY' => PosTerminal::LEGACY_COOKIE, 'DAYS' => $private(PosTerminal::class, 'DAYS'), 'ACTIVE' => PosDevice::ACTIVE],
    'SIGNUP' => ['SWITCH' => Signup::SWITCH, 'TRIAL_DAYS' => Signup::TRIAL_DAYS, 'TEAM_SIZE' => Signup::TEAM_SIZE, 'TEAM_SIZES' => Signup::TEAM_SIZES,
        'SOURCE' => Business::SOURCE_SELF_SIGNUP, 'WHATSAPP_MODE' => WhatsAppMode::DEFAULT, 'PATH' => NewCompanyAgreement::SELF_SIGNUP],
    'BUSINESS_TYPES' => ['TYPES' => BusinessTypes::TYPES, 'FACES' => $private(BusinessTypes::class, 'FACES'), 'STARTER' => $private(BusinessTypes::class, 'STARTER'), 'GENERIC' => $private(BusinessTypes::class, 'GENERIC')],
    'STAFF_NAMES' => Roles::staffNames(),
    'ADMIN_TITLE' => Roles::name('admin'),
    'AGREEMENT_FEATURES' => Agreement::customizable(),
    'POLICY_SWITCH' => PricingPolicy::SWITCH,
    'CATALOG_MODES' => ['INCLUDED' => Catalog::INCLUDED, 'ELIGIBLE' => Catalog::ELIGIBLE, 'PAID' => Catalog::PAID],
    'RETAIL' => Sector::CODE_RETAIL,
    'RECOVERY' => ['OTP_SENT' => Challenge::OTP_SENT, 'AUTHORIZED' => Challenge::AUTHORIZED, 'USED' => Challenge::USED, 'RESET' => Otp::PURPOSE_PASSWORD_RESET, 'VERIFY' => Otp::PURPOSE_EMAIL_VERIFICATION,
        'GENERIC' => $private(App\Http\Controllers\Auth\AccountRecoveryController::class, 'GENERIC')],
    'IDENTITY_PLACEHOLDERS' => ShopIdentity::PLACEHOLDERS,
];
$out['VAT_OFF_FROM'] = App\Support\Vat::DEFAULT_OFF_FROM;
$support = App\Support\Support::class;
$out['SUPPORT'] = ['CATEGORIES' => $support::CATEGORIES, 'EXTENSIONS' => $support::EXTENSIONS, 'MAX_KB' => $support::MAX_KB, 'MAX_FILES' => $support::MAX_FILES,
    'STATUS' => collect($support::STATUSES)->mapWithKeys(fn ($s) => [$s => $support::statusLabel($s)])->all(), 'CHANNEL' => collect($support::CHANNELS)->mapWithKeys(fn ($s) => [$s => $support::channelLabel($s)])->all()];
$tt = App\Support\TenantTables::class; $iso = App\Support\RestoreIsolation::class; $bk = App\Support\BackupService::class;
$out['TENANT'] = ['ORDER' => $tt::ORDER, 'DEFERRED' => $tt::DEFERRED, 'THROUGH' => $tt::THROUGH, 'SECRETS' => $tt::SECRETS, 'UNDECLARED' => $iso::UNDECLARED, 'FILES' => $iso::FILES, 'FILE_SETTINGS' => $iso::FILE_SETTINGS, 'USER_FIELDS' => $iso::USER_FIELDS, 'PLATFORM_ROLE' => $iso::PLATFORM_ROLE];
$out['BACKUP'] = ['VERSION' => $bk::VERSION, 'MAX_JSON_BYTES' => $bk::MAX_JSON_BYTES, 'FREQUENCY' => $bk::FREQUENCY, 'FIELDS' => App\Models\Business::BACKUP_FIELDS];
$nt = App\Support\Notifications::class; $ws = App\Support\WhatsAppStatus::class; $wh = App\Support\WhatsAppHealth::class;
$out['APP_LINKS'] = (new ReflectionClassConstant(App\Http\Controllers\DashboardController::class, 'APP_LINKS'))->getValue();
$out['BELL'] = ['SIGNUP_DAYS' => App\Support\Lists\SelfSignupsList::BELL_DAYS, 'MAP' => $nt::MAP, 'TASK' => $nt::TASK, 'INFO' => $nt::INFO, 'AUTO' => $nt::AUTO, 'MANUAL' => $nt::MANUAL, 'ROWS' => App\Support\Demo::BELL_ROWS, 'CEILING' => App\Support\Demo::BELL_COUNT_CEILING,
    'WA' => ['SENT' => $ws::SENT, 'ARRIVED' => $wh::ARRIVED, 'FAILED' => $ws::FAILED, 'OURS' => $private($wh, 'OURS')],
    'RECEIPT_PENDING' => App\Support\GoodsReceipts::PENDING, 'ALERT_ROUTES' => App\Models\CustomAlert::URL_OVERRIDES, 'WEBSITE' => App\Support\SalesChannel::WEBSITE];
$snd = App\Support\WhatsAppSender::class; $ado = App\Models\WhatsAppSenderAdoption::class;
$out['WA_NEWS'] = ['SENDER_DAYS' => $snd::BELL_DAYS, 'LINK_DAYS' => (new ReflectionClassConstant(App\Support\WhatsAppClientLinks::class, 'BELL_DAYS'))->getValue(), 'TELL_AFTER' => (new ReflectionClassConstant($snd, 'TELL_AFTER_MINUTES'))->getValue(),
    'ADOPTED' => $ado::ADOPTED, 'CHECKING' => $ado::CHECKING, 'INACTIVE' => App\Models\WhatsAppConnection::INACTIVE, 'OWNER' => App\Support\WhatsAppMode::OWNER_BUSINESS];
$looks = file_get_contents((new ReflectionClass(App\Support\AlertMetrics::class))->getFileName()); // أيقوناتُ البطاقات وألوانُها محلّيّةٌ في الدالّة
preg_match_all("/'(\w+)' => '([\w-]+)'/", explode('return collect', explode('function catalog', $looks)[1])[0], $m, PREG_SET_ORDER);
foreach ($m as [, $k, $v]) $out['METRIC_LOOKS'][$k][isset($out['METRIC_LOOKS'][$k]['icon']) ? 'color' : 'icon'] = $v;
$out['UNVERIFIED'] = App\Support\TillTicket::UNVERIFIED;
$out['FULFILLMENT'] = collect(App\Support\FlowerOrder::fulfillmentOptions())->pluck('label', 'value')->all();
$arc = App\Models\BusinessArchive::class;
$out['ARCHIVE'] = ['STATUS' => ['PENDING' => $arc::PENDING, 'READY' => $arc::READY, 'FAILED' => $arc::FAILED], 'MODEL' => $arc, 'VERSION' => App\Support\Archive\Builder::VERSION,
    'GATED' => App\Support\Archive\Sheets::GATED, 'FILES' => App\Support\Archive\Sheets::FILES];
$ascii = []; // Str::ascii حرفًا حرفًا: أسماءُ الملفّات في ترويسة التنزيل
foreach ([[0x80, 0x24F], [0x384, 0x3FF], [0x400, 0x45F], [0x5D0, 0x5EA], [0x600, 0x6FF], [0x2000, 0x206F], [0x20A0, 0x20BF], [0xFB50, 0xFDFF], [0xFE70, 0xFEFF]] as [$from, $to])
    for ($c = $from; $c <= $to; $c++) { $a = Illuminate\Support\Str::ascii(mb_chr($c)); if ($a !== '') $ascii[mb_chr($c)] = $a; }
$out['ASCII'] = $ascii;
$guard = App\Support\TenantExportGuard::class;
$out['EXPORT_GUARD'] = ['REQUIRED' => $guard::REQUIRED, 'DOCUMENTS' => $guard::DOCUMENTS];
$out['PLAN_ROUTES'] = collect(Illuminate\Support\Facades\Route::getRoutes())->map(fn ($r) => $r->getName())->filter(fn ($n) => preg_match('/^admin\.(subscription|setup|search|notifications|help|backup|archives|dashboard|live|currency|goals|addons)/', (string) $n))
    ->mapWithKeys(fn ($n) => [$n => App\Http\Middleware\CheckPlanFeature::featureFor($n)])->filter()->all() ?: new stdClass;
(new Illuminate\Foundation\Exceptions\RegisterErrorViewPaths)();
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    $out['PAGINATION'][$loc] = ['previous' => __('pagination.previous'), 'next' => __('pagination.next')];
    $out['ERROR_PAGES'][$loc][429] = view('errors::429', ['exception' => new Symfony\Component\HttpKernel\Exception\HttpException(429, 'Too Many Attempts.')])->render();
    $out['ERROR_PAGES'][$loc][500] = view('errors::500', ['exception' => new Symfony\Component\HttpKernel\Exception\HttpException(500, 'Server Error')])->render();
    $out['STALE_EXPORT'][$loc] = view('stale-export', ['message' => __('تغيّرت جلسة النشاط منذ فتح هذه الصفحة. حدّث الصفحة ثم أعد التصدير.'), 'reason' => '@reason@', 'home' => '@home@'])->render();
}
app()->setLocale('ar');
$file = dirname(__DIR__).'/server/app/shell/constants.ts';
$text = "// مولَّد من Laravel: php c10/gen-constants.php — لا يُحرَّر بيدٍ (c10/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const S = "
    .json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n";
if (in_array('--check', $argv, true)) {
    if (! is_file($file) || file_get_contents($file) !== $text) { fwrite(STDERR, "FAIL shell/constants.ts differs from Laravel\n"); exit(1); }
    echo "PASS shell/constants.ts = Laravel\n"; exit(0);
}
file_put_contents($file, $text);
echo 'shell/constants.ts '.strlen($text)." bytes\n";
