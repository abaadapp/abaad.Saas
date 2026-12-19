<?php

// T3C — بيانات اصطناعيّة لفواتير العملاء (الآجل) والتحصيل والإلغاء في القاعدة المعزولة وحدها: عملاء بمراجع T3C-* للمتجرين 1 و2.
// تفترض أنّ t3/seed.php شُغّل قبلها (الأصناف والكوبونات). تنظّف ما كتبه تشغيلٌ سابق (t3/clean.php المشتركة) فلا تكسر T3 ولا T3B.
require dirname(__DIR__).'/t4/boot.php';

use Illuminate\Support\Facades\DB;

require dirname(__DIR__).'/t3/clean.php';

// [المرجع، الاسم، آخر الهاتف، نقاط، أعمدة أخرى]
$customers = [
    ['T3C-INV', 'آجل بفاتورة وأجل 15 يومًا (تجريبي)', '21', 0, ['allow_credit_sales' => true, 'payment_terms_days' => 15]],
    ['T3C-NOTERMS', 'آجل بلا أجل ولا حدّ (تجريبي)', '22', 0, ['allow_credit_sales' => true]],
    ['T3C-LIMIT', 'آجل بحدّ 20 (تجريبي)', '23', 0, ['allow_credit_sales' => true, 'credit_limit' => '20.000', 'payment_terms_days' => 30]],
    ['T3C-POINTS', 'عميل نقاط للإلغاء (تجريبي)', '24', 1000, []],
    ['T3C-SECOND', 'آجل ثانٍ للتحصيل (تجريبي)', '25', 0, ['allow_credit_sales' => true, 'payment_terms_days' => 7]],
    ['T3C-DETAILS', 'آجل ببيانات كاملة (تجريبي)', '26', 0, ['allow_credit_sales' => true, 'payment_terms_days' => 45, 'legal_name' => 'شركة التفاصيل ش.م.م', 'tax_number' => 'OM1234567', 'commercial_registration' => 'CR-889',
        'billing_address' => 'مسقط — الخوير', 'department' => 'المشتريات', 'contact_person' => 'سالم']],
];
foreach ([1, 2] as $bid) {
    foreach ($customers as [$ref, $name, $tail, $points, $extra]) {
        DB::table('customers')->updateOrInsert(['business_id' => $bid, 'customer_reference' => $ref], $extra + [
            'name' => $name, 'name_en' => null, 'phone' => '9'.$bid.'0000'.$tail, 'points' => $points, 'language' => 'ar',
            'alert_type' => null, 'alert_reason' => null, 'allow_credit_sales' => false, 'credit_limit' => null, 'monthly_billing' => false,
            'payment_terms_days' => null, 'customer_type' => 'فرد', 'legal_name' => null, 'tax_number' => null, 'commercial_registration' => null,
            'billing_address' => null, 'department' => null, 'contact_person' => null, 'deleted_at' => null, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }
    DB::table('coupons')->where('business_id', $bid)->where('code', 'like', 'T3%')->where('code', '!=', 'T3USED')->update(['used_count' => 0]);
    echo "shop $bid: customers ".DB::table('customers')->where('business_id', $bid)->where('customer_reference', 'like', 'T3C-%')->count()."\n";
}
