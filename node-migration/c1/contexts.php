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
$second = $bid === 2;
/** قيمةٌ تختلف بين البيئتين ⇒ معاملٌ باسمها في الإعلان المولَّد؛ النوع: id · id? · number · string · strings */
$p = fn (string $kind, $v) => ['kind' => $kind, 'v' => $v];
/** «مناسبات» التاجر من إعداداته تُلحق بالقائمة الثابتة */
$own = [$second ? 'C1 مناسبة ب' : 'C1 مناسبة أ', $second ? 'C1 مناسبة د' : 'C1 مناسبة ج'];
$occasions = ['setup' => $setting([App\Support\FlowerOrder::CUSTOM_KEY => json_encode($own, JSON_UNESCAPED_UNICODE)]), 'params' => fn () => ['customOccasions' => $p('strings', $own)]];
$kb = $second ? 1331 : 1843; // حدُّ رفعٍ من إعداد الخادم
$limit = ['maxKb' => $p('number', $kb), 'maxMb' => $p('number', (string) round($kb / 1024, 1))];
$paper = array_map(fn ($t) => ['vars' => ['type' => $t]], array_combine(array_keys(App\Support\DocumentTemplates::TYPES), array_keys(App\Support\DocumentTemplates::TYPES)));
$checkout = fn (?string $phone, bool $settling = false) => fn () => array_map(fn ($v) => $p('raw', $v), [
    'fields' => array_combine($f = ['date', 'slot', 'area', 'address', 'recipient'], array_map(fn ($x) => App\Support\Store\CheckoutFields::state($bid, $x), $f)),
    'fulfilments' => App\Support\Store\CheckoutFields::fulfilments($bid), 'maxDays' => App\Support\Store\CheckoutFields::maxDays($bid),
    'payments' => array_keys((new ReflectionMethod(App\Support\Store\WebCheckout::class, 'payments'))->invoke(null, $bid, $settling ? new App\Models\StorePaymentIntent : null)),
    'english' => App\Support\Store\EnglishCheckout::on($bid), 'gifts' => App\Support\Store\GiftOrders::on($bid), 'cardIdentity' => App\Support\Store\CardIdentity::on($bid),
    'notes' => App\Support\NotesAndEdits::on($bid), 'settling' => $settling, 'phone' => $phone,
]);
$flags = fn (array $on) => fn () => DB::table('businesses')->where('id', $bid)->update($on);
$both = fn (Closure ...$f) => function () use ($f) {
    foreach ($f as $x) {
        $x();
    }
};
$biz = ['business' => fn () => App\Models\Business::find($bid)];
$web = ['bid' => $bid, 'settling' => null, 'payload' => ['phone' => '9123']];

return [
    'Admin\BoutiqueController@agree#1' => ['default' => [], 'product' => ['input' => ['product_id' => (string) $row]]],
    'Admin\BoutiqueController@validated#1' => ['terms' => ['vars' => ['terms' => true]], 'no-terms' => ['vars' => ['terms' => false]]],
    'Admin\CouponController@store#1' => ['amount' => [], 'percent' => ['input' => ['type' => 'نسبة']]],
    'Admin\CustomAlertController@validated#1' => ['rule' => ['input' => ['type' => 'rule']], 'reminder' => ['input' => ['type' => 'reminder']]],
    'Admin\TemplateController@update#1' => $paper,
    'Admin\TemplateController@preview#1' => $paper,
    // الملكيّة والصنف المرتبط من صفّ الإضافة
    'Admin\CatalogQuickAddController@updateAddon#1' => [
        'shared' => ['setup' => fn () => DB::table('addons')->where('id', $row)->update(['product_id' => null, 'inventory_product_id' => $second ? 990005 : 990004]), 'params' => fn () => ['linkedProductId' => $p('id?', $second ? 990005 : 990004)]],
        'owned' => ['setup' => fn () => DB::table('addons')->where('id', $row)->update(['product_id' => $second ? 990006 : 990002, 'inventory_product_id' => $second ? 990005 : 990004]), 'params' => fn () => ['linkedProductId' => $p('id?', $second ? 990005 : 990004), 'ownerProductId' => $p('id', $second ? 990006 : 990002)]],
    ],
    'Admin\ProductController@update#1' => ['default' => ['setup' => fn () => DB::table('products')->where('id', $row)->update(['boutique_id' => $second ? 990012 : 990011]), 'params' => fn () => ['currentBoutiqueId' => $p('id?', $second ? 990012 : 990011)]]],
    'Admin\ProductCompositionController@storeRecipeItem#1' => ['default' => [
        'input' => ['component_product_id' => $second ? 990005 : 990004],
        'setup' => fn () => DB::table('recipe_items')->insert(['business_id' => $bid, 'product_id' => $row, 'component_product_id' => $second ? 990005 : 990004, 'quantity' => 1]),
        'params' => fn () => ['existingComponentId' => $p('id?', $second ? 990005 : 990004)],
    ]],
    'Admin\ProductController@store#1' => ['default' => ['vars' => ['limits' => ['perFile' => $kb, 'batch' => $kb]], 'params' => fn () => $limit]],
    'Admin\ProductImageController@store#1' => ['default' => ['vars' => ['limits' => ['perFile' => $kb, 'batch' => $kb]], 'params' => fn () => $limit]],
    'Admin\Marketing\MarketingController@uploadStoreImage#1' => ['default' => ['vars' => ['max' => $kb, 'mb' => $limit['maxMb']['v']], 'params' => fn () => $limit]],
    'Admin\Marketing\MarketingController@saveLoyalty#1' => [
        'percent' => ['input' => ['loyalty_redeem_mode' => App\Support\Loyalty::PERCENT]],
        'fixed' => (function () use ($second, $p) {
            [$points, $value, $rate] = $second ? [260, '3.25', '71'] : [170, '2.75', '63'];

            return ['input' => ['loyalty_redeem_mode' => App\Support\Loyalty::FIXED, 'loyalty_redeem_points' => $points, 'loyalty_redeem_value' => $value, 'loyalty_earn_rate' => $rate], 'params' => fn () => [
                'maxRate' => $p('number', App\Support\Loyalty::maxEarnRate($points, (float) $value)), 'points' => $p('number', $points), 'pointsValue' => $p('string', $value),
                'earnRate' => $p('string', $rate), 'cashbackPercent' => $p('number', App\Support\Loyalty::cashbackPercent((float) $rate, $points, (float) $value)),
            ]];
        })(),
    ],
    'Admin\CustomerInvoiceController@store#2' => ['default' => $occasions],
    'Admin\CustomerInvoiceController@savePreparation#1' => ['default' => $occasions],
    'Admin\OrderDetailController@update#1' => ['default' => $occasions],
    'Admin\PreparationController@invoiceDetails#1' => ['default' => $occasions],
    'Pos\PosController@checkout#1' => ['default' => $occasions],
    // السياسة «غير متاحة» في السجلّ اليوم، فلا تُشغَّل من الإعداد: تُتاح هنا في ذاكرة هذا التشغيل وحده
    'Admin\CustomerInvoiceController@creditNote#1' => ['scoped-notes-off' => [], 'scoped-notes-on' => ['setup' => $both(
        function () {
            $registry = App\Support\AccountingPolicies::REGISTRY;
            $registry[App\Support\BoutiqueAmountCap::POLICY]['available'] = true;
            (new ReflectionProperty(App\Support\AccountingPolicies::class, 'fake'))->setValue(null, $registry);
        },
        $setting([App\Support\AccountingPolicies::PREFIX.App\Support\BoutiqueAmountCap::POLICY => '2026-01-01T00:00:00+04:00']),
    )]],
    'Pos\MovementController@store#1' => ['default' => ['params' => fn () => ['expenseTypes' => $p('strings', App\Models\ExpenseType::where('business_id', $bid)->orderBy('name')->pluck('name')->all())]]],
    'SuperAdmin\SectorController@update#1' => ['default' => ['params' => fn () => ['code' => $p('string', App\Models\Sector::find($row)->code)]]],
    'Admin\EmployeeController@store#1' => $hired,
    'Admin\EmployeeController@update#1' => $hired,
    'Admin\Payroll\SocialProtectionRateController@store#1' => ['open' => [], 'from' => ['input' => ['effective_from' => '2026-01-01']]],
    'Admin\Payroll\SocialProtectionRateController@update#1' => ['open' => [], 'from' => ['input' => ['effective_from' => '2026-01-01']]],
    'Admin\Purchasing\SupplierInvoiceController@store#1' => ['default' => [], 'supplier' => ['input' => ['supplier_id' => (string) $row]]],
    'Admin\Website\SettingsController@themedSaveSeo#1' => ['english' => ['vars' => ['english' => true]], 'arabic-only' => ['vars' => ['english' => false]]],
    'Admin\AutomationsController@validated#1' => [
        'instagram-comment' => ['input' => ['trigger' => 'comment'], 'class' => 'App\Http\Controllers\Admin\InstagramAutomationsController', 'vars' => $biz],
        'instagram' => ['class' => 'App\Http\Controllers\Admin\InstagramAutomationsController', 'vars' => $biz],
        'whatsapp-comment' => ['input' => ['trigger' => 'comment'], 'class' => 'App\Http\Controllers\Admin\WhatsAppAutomationsController', 'vars' => $biz],
        'whatsapp' => ['class' => 'App\Http\Controllers\Admin\WhatsAppAutomationsController', 'vars' => $biz],
    ],
    'SuperAdmin\AddonController@validated#1' => ['create' => ['vars' => ['addon' => null]], 'update' => ['vars' => ['addon' => fn () => App\Models\SubscriptionAddon::find($row)]]],
    'SuperAdmin\DocumentTemplateController@validated#1' => $isForm,
    'SuperAdmin\UserController@store#1' => ['merchant' => ['input' => ['role' => 'cashier']], 'platform' => ['input' => ['role' => App\Support\Roles::PLATFORM[0]]], 'trashed-email' => ['input' => ['email' => 'c1-990002@example.test']], 'platform-trashed-email' => ['input' => ['role' => App\Support\Roles::PLATFORM[0], 'email' => 'c1-990002@example.test']]],
    'SuperAdmin\UserController@update#1' => ['merchant' => ['input' => ['role' => 'cashier']], 'platform' => ['input' => ['role' => App\Support\Roles::PLATFORM[0]]], 'trashed-email' => ['input' => ['email' => 'c1-990002@example.test']], 'platform-trashed-email' => ['input' => ['role' => App\Support\Roles::PLATFORM[0], 'email' => 'c1-990002@example.test']]],
    'Pos\PeripheralController@validated#1' => ['default' => [], 'network-printer' => ['input' => ['connection' => 'network', 'type' => App\Models\PosPeripheral::PRINTER]]],
    'ProfileController@update#2' => ['merchant' => [], 'platform-new-email' => ['as' => 'platform', 'input' => ['email' => 'x@example.test']]],
    'ContractSigningController@sign#1' => [
        'plain' => ['vars' => ['doc' => fn () => new App\Models\PlatformDocument]],
        'form' => ['vars' => ['doc' => fn () => tap(new App\Models\PlatformDocument, fn ($d) => $d->kind = 'agreement')]],
    ],
    'Admin\WhatsAppCampaignsController@store#1' => ['default' => ['vars' => ['business' => fn () => App\Models\Business::find($bid)]]],
    'Support\WhatsAppOrderCheckout@preparation#1' => ['default' => ['vars' => ['business' => fn () => App\Models\Business::find($bid), 'input' => []]] + $occasions],
    // تُكتب يدًا في core/validation/checkout_rules.ts: حالةُ كلّ حقلٍ إعدادٌ، والسياقات هنا عيّناتٌ لفحصها
    'Support\Store\WebCheckout@validated#1' => [
        'default' => ['vars' => $web, 'params' => $checkout('9123')],
        'valid-phone' => ['vars' => ['payload' => ['phone' => '91234567']] + $web, 'params' => $checkout('91234567')],
        'all-required' => ['vars' => $web, 'setup' => $fields('required'), 'params' => $checkout('9123')],
        'all-off' => ['vars' => $web, 'setup' => $fields('off'), 'params' => $checkout('9123')],
        'english' => ['vars' => $web, 'setup' => fn () => config(['storefront.ribbon_english_checkout_businesses' => [$bid]]), 'params' => $checkout('9123')],
        'pickup-only' => ['vars' => $web, 'setup' => $setting(['store_fulfil' => 'pickup', 'store_max_days' => '7', 'store_pay_transfer' => '1', 'store_field_area' => 'required']), 'params' => $checkout('9123')],
        'no-payment' => ['vars' => $web, 'setup' => $setting(['store_pay_cod' => '0', App\Support\Store\DeliverySchedule::ON => '1', 'store_field_date' => 'off']), 'params' => $checkout('9123')],
        'gifts-notes' => ['vars' => $web, 'setup' => $flags(['gift_orders_enabled' => true, 'order_notes_and_edits_enabled' => true]), 'params' => $checkout('9123')],
        'card-identity' => ['vars' => $web, 'setup' => $flags(['gift_orders_enabled' => true, 'thermal_delivery_note_enabled' => true]), 'params' => $checkout('9123')],
        'gifts-off-recipient' => ['vars' => $web, 'setup' => $both($fields('off'), $flags(['gift_orders_enabled' => true])), 'params' => $checkout('9123')],
        'settling' => ['vars' => ['settling' => fn () => new App\Models\StorePaymentIntent] + $web, 'params' => $checkout('9123', true)],
    ],
];
