<?php
/**
 * سياقات تقييم المواضع التي تعتمد قواعدُها على المدخل أو على سجلٍّ أو إعداد:
 *   معرّف الموضع ⇒ [اسم السياق ⇒ ['input' => مدخلُ الطلب, 'vars' => متغيّراتٌ تُثبَّت, 'as' => بريد المستخدم, 'setup' => fn () => …داخل المعاملة الملغاة]]
 * موضعٌ لا يُذكر هنا يُقيَّم بسياقٍ واحد «default». صفوفُ 99000x من c1/seed.php.
 */
use App\Models\Setting;
use Illuminate\Support\Facades\DB;

$bid = $GLOBALS['c1_env'] ?? 1; // انظر Sites::$env
$row = $bid === 1 ? 990001 : 990003;
$isForm = ['terms' => ['vars' => ['isForm' => false]], 'form' => ['vars' => ['isForm' => true]]];
$hired = ['no-hire-date' => [], 'hire-date' => ['input' => ['hired_on' => '2026-01-01']]];
$setting = fn (array $kv) => function () use ($kv, $bid) {
    foreach ($kv as $k => $v) {
        Setting::updateOrCreate(['business_id' => $bid, 'key' => $k], ['value' => $v]);
    }
};
$fields = fn (string $state) => $setting(array_fill_keys(array_map(fn ($f) => "store_field_$f", ['date', 'slot', 'area', 'address', 'recipient', 'card']), $state));
$biz = ['business' => fn () => App\Models\Business::find($bid)];
$web = ['bid' => $bid, 'settling' => null, 'payload' => ['phone' => '9123']];

return [
    'Admin\BoutiqueController@agree#1' => ['default' => [], 'product' => ['input' => ['product_id' => (string) $row]]],
    'Admin\BoutiqueController@validated#1' => ['terms' => ['vars' => ['terms' => true]], 'no-terms' => ['vars' => ['terms' => false]]],
    'Admin\CouponController@store#1' => ['amount' => [], 'percent' => ['input' => ['type' => 'نسبة']]],
    'Admin\EmployeeController@store#1' => $hired,
    'Admin\EmployeeController@update#1' => $hired,
    'Admin\Payroll\SocialProtectionRateController@store#1' => ['open' => [], 'from' => ['input' => ['effective_from' => '2026-01-01']]],
    'Admin\Payroll\SocialProtectionRateController@update#1' => ['open' => [], 'from' => ['input' => ['effective_from' => '2026-01-01']]],
    'Admin\Purchasing\SupplierInvoiceController@store#1' => ['default' => [], 'supplier' => ['input' => ['supplier_id' => (string) $row]]],
    'Admin\Website\SettingsController@themedSaveSeo#1' => ['english' => ['vars' => ['english' => true]], 'arabic-only' => ['vars' => ['english' => false]]],
    'Admin\AutomationsController@validated#1' => [
        'instagram-comment' => ['input' => ['trigger' => 'comment'], 'class' => 'App\Http\Controllers\Admin\InstagramAutomationsController', 'vars' => $biz],
        'instagram' => ['class' => 'App\Http\Controllers\Admin\InstagramAutomationsController', 'vars' => $biz],
        'whatsapp' => ['class' => 'App\Http\Controllers\Admin\WhatsAppAutomationsController', 'vars' => $biz],
    ],
    'SuperAdmin\AddonController@validated#1' => ['create' => ['vars' => ['addon' => null]], 'update' => ['vars' => ['addon' => fn () => App\Models\SubscriptionAddon::find($row)]]],
    'SuperAdmin\DocumentTemplateController@validated#1' => $isForm,
    'SuperAdmin\UserController@store#1' => ['merchant' => ['input' => ['role' => 'cashier']], 'platform' => ['input' => ['role' => App\Support\Roles::PLATFORM[0]]], 'trashed-email' => ['input' => ['email' => 'c1-990002@example.test']]],
    'SuperAdmin\UserController@update#1' => ['merchant' => ['input' => ['role' => 'cashier']], 'platform' => ['input' => ['role' => App\Support\Roles::PLATFORM[0]]]],
    'Pos\PeripheralController@validated#1' => ['default' => [], 'network-printer' => ['input' => ['connection' => 'network', 'type' => App\Models\PosPeripheral::PRINTER]]],
    'ProfileController@update#2' => ['merchant' => [], 'platform-new-email' => ['as' => 'platform', 'input' => ['email' => 'x@example.test']]],
    'ContractSigningController@sign#1' => [
        'plain' => ['vars' => ['doc' => fn () => new App\Models\PlatformDocument]],
        'form' => ['vars' => ['doc' => fn () => tap(new App\Models\PlatformDocument, fn ($d) => $d->kind = 'agreement')]],
    ],
    'Admin\WhatsAppCampaignsController@store#1' => ['default' => ['vars' => ['business' => fn () => App\Models\Business::find($bid)]]],
    'Support\WhatsAppOrderCheckout@preparation#1' => ['default' => ['vars' => ['business' => fn () => App\Models\Business::find($bid), 'input' => []]]],
    'Support\Store\WebCheckout@validated#1' => [
        'default' => ['vars' => $web],
        'all-required' => ['vars' => $web, 'setup' => $fields('required')],
        'all-off' => ['vars' => $web, 'setup' => $fields('off')],
        'english' => ['vars' => $web, 'setup' => fn () => config(['storefront.ribbon_english_checkout_businesses' => [$bid]])],
        'settling' => ['vars' => ['settling' => fn () => new App\Models\StorePaymentIntent] + $web],
    ],
];
