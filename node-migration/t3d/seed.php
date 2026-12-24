<?php

// T3D — بيانات اصطناعيّة إضافيّة للمرتجع الجزئيّ وإلغاء الآجل بفاتورة: عملاء بمراجع T3D-* للمتجرين 1 و2، وتفعيل/تعطيل ميزة تعديل الأصناف يُضبط في الاختبار نفسه.
// تفترض أنّ t3/seed.php وt3c/seed.php شُغّلا قبلها. تنظّف ما كتبه تشغيلٌ سابق (t3/clean.php المشتركة).
require dirname(__DIR__).'/t4/boot.php';

use Illuminate\Support\Facades\DB;

require dirname(__DIR__).'/t3/clean.php';

// [المرجع، الاسم، آخر الهاتف، نقاط، أعمدة أخرى]
$customers = [
    ['T3D-POINTS', 'عميل نقاط للمرتجع (تجريبي)', '31', 1000, []],
    ['T3D-POOR', 'عميل بنقاطٍ قليلة (تجريبي)', '32', 0, []],
    ['T3D-CREDIT', 'آجل بفاتورة للإلغاء (تجريبي)', '33', 0, ['allow_credit_sales' => true, 'payment_terms_days' => 15]],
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
    DB::table('settings')->where('business_id', $bid)->whereIn('key', ['books_closed_through', 'vat_filed_through'])->delete();
    DB::table('businesses')->where('id', $bid)->update(['order_notes_and_edits_enabled' => false]);
    echo "shop $bid: customers ".DB::table('customers')->where('business_id', $bid)->where('customer_reference', 'like', 'T3D-%')->count()."\n";
}
