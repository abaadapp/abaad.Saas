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
$file = dirname(__DIR__).'/server/app/shell/constants.ts';
$text = "// مولَّد من Laravel: php c10/gen-constants.php — لا يُحرَّر بيدٍ (c10/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const S = "
    .json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n";
if (in_array('--check', $argv, true)) {
    if (! is_file($file) || file_get_contents($file) !== $text) { fwrite(STDERR, "FAIL shell/constants.ts differs from Laravel\n"); exit(1); }
    echo "PASS shell/constants.ts = Laravel\n"; exit(0);
}
file_put_contents($file, $text);
echo 'shell/constants.ts '.strlen($text)." bytes\n";
