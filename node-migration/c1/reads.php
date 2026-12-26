<?php
/**
 * مراجعةُ ما تقرؤه القواعد وقت التشغيل (يسجّله Sites::run) ⇒ أين ذهب في الإعلان المولَّد:
 *   context  سياقٌ يختاره الناقل · param  معاملٌ باسمه · row  الصفُّ نفسه حُمّل ولم يُقرأ منه إلّا معرّفه (id) · أو سببٌ مكتوب
 * c1/generate.mjs يرفض التوليد إن قرأ موضعٌ ما ليس هنا، أو تطابق سياقان له بلا سببٍ في same (سياقٌ لم يفعل شيئًا).
 */
$row = fn (string ...$tables) => array_fill_keys(array_map(fn ($t) => "db:$t", $tables), 'row');
$occasions = ['db:settings' => 'param customOccasions'];
$user = ['db:users' => 'context: أيملك البريدَ مستخدمٌ محذوف (والصفُّ نفسه id)', 'input:email' => 'context', 'input:role' => 'context'];

return [
    'Admin\AutomationsController@validated#1' => ['input:trigger' => 'context'],
    'Admin\BoutiqueController@agree#1' => ['input:product_id' => 'context'],
    'Admin\BranchController@update#1' => $row('branches'),
    'Admin\CatalogQuickAddController@updateCategory#1' => $row('categories'),
    'Admin\CatalogQuickAddController@updateAddon#1' => ['db:addons' => 'context وparam linkedProductId, ownerProductId'],
    'Admin\CouponController@store#1' => ['input:type' => 'context'],
    'Admin\CustomAlertController@validated#1' => ['input:type' => 'context'],
    'Admin\CustomerController@update#1' => $row('customers'),
    'Admin\CustomerInvoiceController@store#2' => $occasions,
    'Admin\CustomerInvoiceController@creditNote#1' => ['db:settings' => 'context: سياسةُ إشعارات الطلب مفعّلة أو لا'],
    'Admin\CustomerInvoiceController@savePreparation#1' => $occasions,
    'Admin\EmployeeController@store#1' => ['input:hired_on' => 'context'],
    'Admin\EmployeeController@update#1' => ['input:hired_on' => 'context'],
    'Admin\ExpenseTypeController@update#1' => $row('expense_types'),
    'Admin\Finance\ChartController@update#1' => $row('accounts'),
    'Admin\JobTitleController@update#1' => $row('job_titles'),
    'Admin\Marketing\MarketingController@saveStore#1' => $row('businesses'),
    'Admin\Marketing\MarketingController@saveLoyalty#1' => ['input:loyalty_redeem_mode' => 'context', 'input:loyalty_redeem_points' => 'param points', 'input:loyalty_redeem_value' => 'param pointsValue', 'input:loyalty_earn_rate' => 'param earnRate',
        'db:settings' => 'البديل المحفوظ حين يغيب المدخل: يحسبه المتحكّم قبل النداء'] + array_fill_keys(['db:businesses', 'db:plans', 'db:subscription_agreements'], 'يقرؤها Loyalty::rules لا القواعد'),
    'Admin\OrderDetailController@update#1' => $occasions,
    'Admin\Payroll\SocialProtectionRateController@store#1' => ['input:effective_from' => 'context'],
    'Admin\Payroll\SocialProtectionRateController@update#1' => ['input:effective_from' => 'context'],
    'Admin\PreparationController@invoiceDetails#1' => $occasions,
    'Admin\ProductCompositionController@updateVariant#1' => $row('product_variants', 'products'),
    'Admin\ProductCompositionController@storeRecipeItem#1' => ['db:products' => 'row', 'db:recipe_items' => 'param existingComponentId', 'input:component_product_id' => 'param existingComponentId'],
    'Admin\ProductCompositionController@syncAddons#1' => $row('products'),
    'Admin\ProductController@update#1' => ['db:products' => 'param currentBoutiqueId'],
    'Admin\PurchaseOrderController@receive#1' => $row('purchase_order_items', 'purchase_orders'),
    'Admin\Purchasing\SupplierSettlementController@pay#1' => ['db:supplier_settlements' => 'row', 'db:settings' => 'حارسُ المُنشئ: أمفتوحةٌ الميزة', 'config:storefront.supplier_bill_modes_enabled' => 'حارسُ المُنشئ: أمفتوحةٌ الميزة'],
    'Pos\MovementController@store#1' => ['db:expense_types' => 'param expenseTypes'],
    'Pos\PeripheralController@validated#1' => ['input:connection' => 'context', 'input:type' => 'context'],
    'Pos\PosController@checkout#1' => $occasions,
    'ProfileController@update#2' => ['user:id' => 'param userId', 'user:role' => 'context', 'user:email' => 'context: أتغيّر البريد', 'input:email' => 'context: أتغيّر البريد'],
    'SuperAdmin\SectorController@update#1' => ['db:sectors' => 'param code'],
    'SuperAdmin\UserController@store#1' => $user,
    'SuperAdmin\UserController@update#1' => $user,
    'Admin\TemplateController@update#1' => ['same' => 'الفاتورة والإشعار الدائن: الحقول نفسها في السجلّ'],
    'Admin\TemplateController@preview#1' => ['same' => 'الفاتورة والإشعار الدائن: الحقول نفسها في السجلّ'],
    'Support\Store\WebCheckout@validated#1' => array_fill_keys(['db:business_addons', 'db:businesses', 'db:settings', 'db:store_payment_intents', 'config:storefront.ribbon_english_checkout_businesses', 'config:whatsapp.default_country_code'], 'param (checkout_rules.ts)'),
    'Support\WhatsAppOrderCheckout@preparation#1' => $occasions,
];
