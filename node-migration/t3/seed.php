<?php

// T3 — بيانات اصطناعيّة للبيع في القاعدة المعزولة وحدها: أصناف وكوبونات للمتجرين 1 و2.
// لا شيء منها من تاجرٍ حقيقيّ. تُعاد إلى حالها الأولى في كلّ تشغيل (idempotent).
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Coupon;
use App\Models\Product;
use App\Support\Ledger;
use Illuminate\Support\Facades\DB;

// [sku, name, price, cost, qty, tax, discount, extra]
$products = [
    ['T3-ROSE', 'ورد أحمر (تجريبي)', '2.500', '1.100', 1000, null, 0, []],
    ['T3-BAISA', 'شريط بالبيسة (تجريبي)', '0.335', '0.111', 5000, null, 0, []],
    ['T3-DISC', 'باقة مخفّضة (تجريبي)', '12.345', '6.789', 500, null, 15, []],
    ['T3-EXEMPT', 'صنف معفى (تجريبي)', '1.000', '0.400', 300, 0, 0, []],
    ['T3-TEN', 'صنف بنسبة عشرة (تجريبي)', '7.777', '3.333', 400, 10, 0, []],
    ['T3-SERVICE', 'خدمة بلا مخزون (تجريبي)', '3.000', '0.000', 0, null, 0, ['tracks_stock' => false]],
    ['T3-STOPPED', 'صنف موقوف (تجريبي)', '1.000', '0.500', 10, null, 0, ['active' => false]],
    ['T3-WEBONLY', 'صنف للموقع فقط (تجريبي)', '1.000', '0.500', 10, null, 0, ['pos_enabled' => false]],
    ['T3-LOW', 'صنف قليل (تجريبي)', '4.000', '2.000', 2, null, 0, []],
    ['T3-THIRD', 'ثلث بيسة (تجريبي)', '0.333', '0.167', 5000, 7.5, 33.333, []],
];
$coupons = [
    ['T3PCT10', 'نسبة', '10', '0', null, true, null],
    ['T3PCT33', 'نسبة', '33.333', '0', null, true, null],
    ['T3FIX', 'مبلغ', '1.505', '0', null, true, null],
    ['T3BIG', 'مبلغ', '9999', '0', null, true, null],
    ['T3MIN50', 'نسبة', '10', '50', null, true, null],
    ['T3OFF', 'نسبة', '10', '0', null, false, null],
    ['T3OLD', 'نسبة', '10', '0', null, true, '2020-01-01 00:00:00'],
    ['T3USED', 'نسبة', '10', '0', 1, true, null],
];

// وكوبونٌ لا يملكه إلا متجرٌ واحد — يُجرَّب من المتجر الآخر
$own = fn (int $bid) => ['T3ONLY'.$bid, 'نسبة', '50', '0', null, true, null];

// بيعاتُ تشغيلٍ سابق تُزال بقيودها وحركاتها — وإلّا بقيت فواتيرُ قديمة بلا قيد حين ينظّف اختبارٌ آخر (T2) دفترَ المتجرين، فيسقط فحصُ «كلّ فاتورة بقيدها»
$old = DB::table('orders')->whereIn('business_id', [1, 2])->pluck('id');
DB::table('journal_entries')->where('sourceable_type', App\Models\Order::class)->whereIn('sourceable_id', $old)->delete();
DB::table('transactions')->whereIn('order_id', $old)->delete();
DB::table('inventory_movements')->whereIn('product_id', DB::table('products')->where('sku', 'like', 'T3-%')->pluck('id'))->delete();
DB::table('activity_logs')->whereIn('business_id', [1, 2])->where('action', 'checkout')->delete();
DB::table('orders')->whereIn('id', $old)->delete();

// توزيع الفروع يعود إلى «لم يُوزَّع بعد» — ليُختبر أوّلُ توزيعٍ في كلّ تشغيل
DB::table('branch_stocks')->whereIn('product_id', DB::table('products')->where('sku', 'like', 'T3-%')->pluck('id'))->delete();

foreach ([1, 2] as $bid) {
    Ledger::seedChart($bid);
    foreach ($products as [$sku, $name, $price, $cost, $qty, $tax, $discount, $extra]) {
        DB::table('products')->updateOrInsert(['business_id' => $bid, 'sku' => $sku], [
            'name' => $name, 'price' => $price, 'cost' => $cost, 'quantity' => $qty, 'alert_qty' => 0,
            'tax' => $tax, 'discount' => $discount, 'active' => $extra['active'] ?? true,
            'published' => true, 'tracks_stock' => $extra['tracks_stock'] ?? true,
            'pos_enabled' => $extra['pos_enabled'] ?? true, 'deleted_at' => null,
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }
    foreach ([...$coupons, $own($bid)] as [$code, $type, $value, $min, $max, $active, $expires]) {
        DB::table('coupons')->updateOrInsert(['business_id' => $bid, 'code' => $code], [
            'type' => $type, 'value' => $value, 'min_order' => $min, 'max_uses' => $max,
            'used_count' => $code === 'T3USED' ? 1 : 0, 'expires_at' => $expires, 'active' => $active,
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }
    echo "shop $bid: products ".Product::where('business_id', $bid)->count().', coupons '.Coupon::where('business_id', $bid)->count()."\n";
}
echo json_encode(DB::table('products')->whereIn('business_id', [1, 2])->orderBy('id')->get(['id', 'business_id', 'sku'])->all())."\n";
