<?php
// T11 — ثوابت واتساب يولّدها Laravel نفسه (لا نسخٌ يدويّ): تسميات الحال والأحداث ومعايير الصندوق وقائمة الطلبات الآليّة.
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{WhatsAppEvent, WhatsAppStatus, WhatsAppInbox, WhatsAppMedia, WhatsAppConversations, WhatsAppTemplates, WhatsAppMode};
$o = [
    'EVENT_LABELS' => WhatsAppEvent::LABELS,
    'STATUS_LABELS' => WhatsAppStatus::LABELS,
    'SKIP_REASONS' => WhatsAppStatus::SKIP_REASONS,
    'STATUS_TERMINAL' => WhatsAppStatus::TERMINAL,
    'SHOWN' => WhatsAppConversations::SHOWN,
    'INBOX' => ['PER_PAGE' => WhatsAppInbox::PER_PAGE, 'THREAD_PAGE' => WhatsAppInbox::THREAD_PAGE, 'NOTICES_PER_PAGE' => WhatsAppInbox::NOTICES_PER_PAGE, 'WINDOW_HOURS' => WhatsAppInbox::WINDOW_HOURS, 'FOLLOW_UP_EVENT' => WhatsAppInbox::FOLLOW_UP_EVENT, 'MAX_BODY' => WhatsAppInbox::MAX_BODY],
    'MEDIA' => ['MAX_FILES' => WhatsAppMedia::MAX_FILES, 'MAX_KB' => WhatsAppMedia::MAX_KB, 'EXTENSIONS' => WhatsAppMedia::EXTENSIONS, 'INBOUND_KINDS' => WhatsAppMedia::INBOUND_KINDS],
    'GUIDED_ORDERS_BUSINESSES' => array_values(array_map('intval', (array) config('whatsapp.guided_orders_businesses', []))),
    'APPROVED' => WhatsAppTemplates::APPROVED,
    'DEFAULT_MODE' => WhatsAppMode::DEFAULT,
    'CATALOG' => ['FEATURE_KEYS' => \App\Support\Addons\Catalog::FEATURE_KEYS, 'POS' => \App\Support\Addons\Catalog::POS, 'OWN_NUMBER' => \App\Support\Addons\Catalog::OWN_NUMBER, 'WA_API' => \App\Support\Addons\Catalog::WA_API, 'WA_BUSINESS_APP' => \App\Support\Addons\Catalog::WA_BUSINESS_APP, 'INCLUDED' => \App\Support\Addons\Catalog::INCLUDED],
    'POLICIES' => \App\Support\Addons\PricingPolicy::POLICIES,
    'AGREEMENT' => ['PLAN' => \App\Support\Agreements\Agreement::PLAN],
];
$says = [];
$codes = [];
foreach ([\App\Support\WhatsAppBillingLock::class, \App\Support\WhatsAppOwnApp::class, \App\Support\WhatsAppBillingTrials::class, \App\Support\WhatsAppLinkCheck::class] as $cls) {
    foreach ((new ReflectionClass($cls))->getReflectionConstants() as $k) { if ($k->isPublic() && is_string($k->getValue()) && preg_match('/^[a-z0-9_]+$/', $k->getValue())) $codes[$k->getValue()] = true; }
}
app()->setLocale('ar');
foreach (array_keys($codes) as $c) {
    $r = \App\Support\WhatsAppBillingLock::says($c);
    $says[$c] = [$r['text'], $r['who']];
}
$o['LOCK_SAYS'] = $says;
$o['OWNAPP_SAY'] = array_combine(array_keys($codes), array_map(fn ($c) => \App\Support\WhatsAppOwnApp::say($c), array_keys($codes)));
$val = [];
foreach (['ar', 'en'] as $loc) {
    $val[$loc] = ['required' => trans('validation.required', [], $loc), 'string' => trans('validation.string', [], $loc), 'in' => trans('validation.in', [], $loc), 'array' => trans('validation.array', [], $loc),
        'max.array' => trans('validation.max.array', [], $loc), 'max.string' => trans('validation.max.string', [], $loc), 'boolean' => trans('validation.boolean', [], $loc), 'integer' => trans('validation.integer', [], $loc),
        'min.numeric' => trans('validation.min.numeric', [], $loc), 'numeric' => trans('validation.numeric', [], $loc), 'attributes' => trans('validation.attributes', [], $loc)];
}
$o['VALIDATION'] = $val;
$o['PAYMOB'] = ['PROVIDER' => \App\Models\PaymentGateway::PAYMOB, 'MODES' => \App\Models\PaymentGateway::MODES];
$o['LOCK_DEFAULT'] = \App\Support\WhatsAppBillingLock::says('__none__');
@mkdir(__DIR__.'/data', 0700, true);
file_put_contents(__DIR__.'/data/constants.json', json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
echo 'written: '.count($o)." keys\n";
