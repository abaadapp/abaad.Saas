<?php

// T3B — بيانات اصطناعيّة للعميل المسجَّل والآجل والولاء في القاعدة المعزولة وحدها: عملاء وكوبون محدود لكلّ عميل للمتجرين 1 و2.
// لا شيء منها من تاجرٍ حقيقيّ. تُعاد إلى حالها الأولى في كلّ تشغيل. تفترض أنّ t3/seed.php شُغّل قبلها (الأصناف والكوبونات).
require dirname(__DIR__).'/t4/boot.php';

use Illuminate\Support\Facades\DB;

// ما كتبه تشغيلٌ سابق: بيعات المتجرين بقيودها وحركاتها ونقاطها وسنداتها
require dirname(__DIR__).'/t3/clean.php';

// [المرجع، الاسم، الاسم الإنجليزيّ، آخر الهاتف، نقاط، لغة، أعمدة أخرى]
$customers = [
    ['T3B-PTS', 'عميل بنقاط (تجريبي)', 'Points Customer', '01', 1000, 'ar', []],
    ['T3B-ZERO', 'عميل بلا نقاط (تجريبي)', null, '02', 0, 'ar', []],
    ['T3B-FEW', 'عميل بنقاط قليلة (تجريبي)', null, '03', 150, 'en', []],
    ['T3B-BLOCK', 'عميل موقوف البيع (تجريبي)', null, '04', 400, 'ar', ['alert_type' => 'block', 'alert_reason' => 'شيكات مرتجعة (تجريبي)']],
    ['T3B-WARN', 'عميل عليه تنبيه (تجريبي)', null, '05', 0, 'ar', ['alert_type' => 'warning', 'alert_reason' => 'يتأخّر في الاستلام (تجريبي)']],
    ['T3B-MONTH', 'شركة فوترة شهريّة بحدّ (تجريبي)', 'Monthly Co', '06', 500, 'ar', ['allow_credit_sales' => true, 'credit_limit' => '20.000', 'monthly_billing' => true, 'payment_terms_days' => 30, 'customer_type' => 'شركة']],
    ['T3B-MONTHNL', 'شركة فوترة شهريّة بلا حدّ (تجريبي)', null, '07', 0, 'ar', ['allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30]],
    ['T3B-INVOICE', 'عميل آجل بفاتورة (تجريبي)', null, '08', 0, 'ar', ['allow_credit_sales' => true, 'credit_limit' => '50.000', 'payment_terms_days' => 15]],
    ['T3B-NOCREDIT', 'عميل بلا آجل (تجريبي)', null, '09', 0, 'ar', []],
    ['T3B-NOLANG', 'عميل بلا لغة (تجريبي)', null, '10', 0, null, []],
    ['T3B-NOPHONE', 'عميل بلا هاتف (تجريبي)', null, null, 300, 'ar', []],
    ['T3B-TWIN', 'اسم مكرّر (تجريبي)', null, '12', 0, 'ar', []],
    ['T3B-TWIN2', 'اسم مكرّر (تجريبي)', null, '13', 0, 'ar', []],
];
foreach ([1, 2] as $bid) {
    foreach ($customers as [$ref, $name, $en, $tail, $points, $lang, $extra]) {
        DB::table('customers')->updateOrInsert(['business_id' => $bid, 'customer_reference' => $ref], $extra + [
            'name' => $name, 'name_en' => $en, 'phone' => $tail === null ? null : '9'.$bid.'0000'.$tail, 'points' => $points, 'language' => $lang,
            'alert_type' => null, 'alert_reason' => null, 'allow_credit_sales' => false, 'credit_limit' => null, 'monthly_billing' => false,
            'payment_terms_days' => null, 'customer_type' => 'فرد', 'deleted_at' => null, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }
    // كوبون مرّةً لكلّ عميل
    DB::table('coupons')->updateOrInsert(['business_id' => $bid, 'code' => 'T3BONCE'], [
        'type' => 'نسبة', 'value' => '10', 'min_order' => '0', 'max_uses' => null, 'used_count' => 0, 'per_customer_limit' => 1, 'per_customer_since' => null,
        'expires_at' => null, 'active' => true, 'created_at' => now(), 'updated_at' => now(),
    ]);
    DB::table('coupons')->where('business_id', $bid)->where('code', 'like', 'T3%')->where('code', '!=', 'T3USED')->update(['used_count' => 0]);
    echo "shop $bid: customers ".DB::table('customers')->where('business_id', $bid)->where('customer_reference', 'like', 'T3B-%')->count()."\n";
}
