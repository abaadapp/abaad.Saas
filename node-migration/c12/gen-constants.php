<?php
// C12 — ثوابت أصناف Laravel التي يقرؤها قسم حسابات المنصّة، تُؤخذ بالانعكاس (العامّة والخاصّة) وتُكتب ملفَّ TypeScript مُودَعًا. لا يُحرَّر الناتج بيدٍ.
//   php c12/gen-constants.php [--check]
require dirname(__DIR__).'/t4/boot.php';
app()->setLocale('ar');
$classes = [
    App\Support\Billing::class, App\Support\PlatformBilling::class, App\Support\WhatsAppPacks::class, App\Support\InvoiceCorrectionsSwitch::class, App\Support\TillCatalogSwitch::class, App\Support\PayrollExpenseSwitch::class,
    App\Support\Addons\Catalog::class, App\Support\Addons\PricingPolicy::class, App\Support\Addons\AdminGrants::class, App\Support\Addons\AddonOrders::class, App\Support\Addons\IntegrationApps::class,
    App\Support\Agreements\Agreement::class, App\Support\Agreements\UnifiedAgreement::class, App\Support\Agreements\AgreementEditor::class, App\Support\Agreements\NewCompanyAgreement::class,
    App\Support\Platform\PlatformPaper::class, App\Support\Platform\PlatformInvoiceDesign::class, App\Support\Platform\SubscriptionFile::class, App\Support\Platform\InvoiceSends::class,
    App\Support\PlatformDocuments::class, App\Support\DocumentForms::class, App\Support\Document\Theme::class, App\Support\PlanFeatures::class, App\Support\PlanLimits::class,
    App\Support\Signup\SignupRequests::class, App\Support\Signup\SignupQuote::class, App\Support\Signup\SignupDocuments::class, App\Support\Signup\SignupQuoteWhatsApp::class,
    App\Support\Crm::class, App\Support\MerchantAccount::class, App\Support\NewMerchantSubscription::class, App\Support\BusinessTypes::class, App\Support\RecoveryEmail::class, App\Support\WhatsAppQuota::class,
    App\Support\Lists\SelfSignupsList::class, App\Support\Lists\PlatformInvoicesList::class, App\Support\Lists\BusinessesList::class, App\Support\BusinessPurge::class, App\Support\GoogleBusiness::class, App\Support\WhatsAppPacks::class, App\Support\WhatsAppClientLinks::class, App\Support\WhatsAppMode::class,
    App\Models\Business::class, App\Models\Plan::class, App\Models\Sector::class, App\Models\BusinessAddon::class, App\Models\PlatformDocument::class, App\Models\PlatformDocumentTemplate::class,
    App\Http\Controllers\SuperAdmin\BusinessController::class, App\Http\Controllers\SuperAdmin\PageController::class, App\Http\Controllers\SuperAdmin\PlatformAttachmentController::class,
];
$out = [];
foreach ($classes as $class) {
    $r = new ReflectionClass($class);
    $own = [];
    foreach ($r->getReflectionConstants() as $k) {
        if ($k->getDeclaringClass()->getName() === $class) { $own[$k->getName()] = $k->getValue(); }
    }
    if ($own) { $out[$r->getShortName()] = $own; }
}
$out['FONTS'] = App\Support\DocumentTemplates::FONTS;
$out['FONT_SCALE'] = collect(App\Support\DocumentTemplates::FONTS)->mapWithKeys(fn ($f) => [$f => App\Support\DocumentRenderer::scale($f)])->all();
$out['WA_COUNTRY'] = (string) config('whatsapp.default_country_code', '968');
$out['TRIAL_DAYS'] = App\Support\Signup::TRIAL_DAYS;
$out['VAT_DEFAULT_OFF_FROM'] = App\Support\Vat::DEFAULT_OFF_FROM;
$out['WHATSAPP_MODE_DEFAULT'] = App\Support\WhatsAppMode::DEFAULT;
$out['APP_TZ'] = config('app.timezone');
$file = dirname(__DIR__).'/server/app/platform_accounts/constants.ts';
$text = "// مولَّد من Laravel: php c12/gen-constants.php — لا يُحرَّر بيدٍ (c12/run.sh يفشل إن خالف Laravel)\n/* eslint-disable */\nexport const K: any = "
    .json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR)."\n";
if (in_array('--check', $argv, true)) {
    if (! is_file($file) || file_get_contents($file) !== $text) { fwrite(STDERR, "FAIL c12 constants.ts يخالف Laravel\n"); exit(1); }
    echo "PASS  [c12] الثوابت كما في Laravel — ".count($out)." صنفًا\n"; exit(0);
}
file_put_contents($file, $text); echo 'written '.count($out)." classes\n";
