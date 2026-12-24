<?php

// T5 — بيانات اصطناعيّة لقسم «المنتجات والمخزون»، في القاعدة المعزولة وحدها. لا شيء منها من تاجرٍ حقيقيّ. idempotent:
// تنظّف ما كتبه تشغيلٌ سابق (أصناف T5-* وأقسام «T5 …» وإضافات «T5 …») ثمّ تعيد بناءه.
//
//   متجر 1 (متجر أ): ثلاثة فروع (الفرعان الأصليّان + «فرع T5 الثالث»)، أصناف من كلّ نوع، لا بوتيك.
//   متجر 2 (متجر ب): أصنافٌ قليلة — للعزل بين المتاجر.
//   متجر F (جديد): على باقةٍ ينقصها ما تُقفل به الميزات، ويؤوي بوتيكًا (صنفُ أمانةٍ مُسنَد إليه) — لما يبقى 501.
// المستخدمون: الأصليّون (admin_a, inventory_a [بلا stock.adjust], sales_a [بلا قسم المخزون], manager_a …) + admin_f@poc.test.
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Business;
use App\Models\Plan;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

$now = now();

// ───── متجر F وباقته (تُنشأ مرّةً) ─────
$lite = Plan::where('code', 'poc-lite')->first() ?? Plan::create([
    'name' => 'باقة محدودة (تجريبيّة)', 'code' => 'poc-lite', 'monthly_price' => 0, 'yearly_price' => 0,
    'max_branches' => 1, 'max_employees' => 3, 'max_products' => 6, 'features' => [], 'capabilities' => ['reports_advanced'],
    'color' => 'primary', 'is_popular' => false,
]);
$F = Business::where('name', 'متجر و — باقة محدودة')->first() ?? (function () use ($lite) {
    // المعرّف 6 ثابت: T5A تقرأ business_id = 6 صراحةً، و--clean يحذف المتجر فلا يجوز أن يتحرّك التسلسل
    $b = new Business([
    'name' => 'متجر و — باقة محدودة', 'owner_name' => 'مالك تجريبي', 'plan_id' => $lite->id, 'status' => 'نشط',
    'starts_at' => now()->subYear()->toDateString(), 'ends_at' => now()->addYear()->toDateString(), 'city' => 'مسقط',
]);
    $b->id = 6;
    $b->save();

    return $b;
})();
DB::table('businesses')->where('id', $F->id)->update(['boutiques_enabled' => true, 'plan_id' => $lite->id]);
if (! DB::table('branches')->where('business_id', $F->id)->exists()) {
    DB::table('branches')->insert(['business_id' => $F->id, 'name' => 'فرع F الوحيد', 'phone' => '90001', 'address' => 'عنوان اصطناعي', 'created_at' => $now, 'updated_at' => $now]);
}
if (! User::where('email', 'admin_f@poc.test')->exists()) {
    $pw = Hash::make(trim(file_get_contents(dirname(__DIR__).'/secrets/test-user-password.txt')));
    User::create(['business_id' => $F->id, 'name' => 'مستخدم admin_f', 'email' => 'admin_f@poc.test', 'role' => 'admin', 'status' => 'نشط', 'password' => 'x'])->forceFill(['password' => $pw])->saveQuietly();
}

// ───── تنظيف ما كتبه تشغيلٌ سابق ─────
$old = DB::table('products')->where('sku', 'like', 'T5-%')->pluck('id');
DB::table('stock_adjustments')->whereIn('product_id', $old)->delete();
DB::table('inventory_movements')->whereIn('product_id', $old)->delete();
DB::table('branch_stocks')->whereIn('product_id', $old)->delete();
DB::table('recipe_items')->whereIn('product_id', $old)->delete();
DB::table('product_variants')->whereIn('product_id', $old)->delete();
DB::table('product_addons')->whereIn('product_id', $old)->delete();
DB::table('addons')->where('name', 'like', 'T5 %')->delete();
DB::table('products')->whereIn('id', $old)->delete();
DB::table('categories')->where('name', 'like', 'T5 %')->delete();
DB::table('boutiques')->where('name', 'like', 'T5 %')->delete();
DB::table('branches')->where('name', 'فرع T5 الثالث')->delete();

// --clean: يمسح ما كتبه هذا السكربت (ولا يعيد البناء) — يستعمله t5a/run.sh عند الانتهاء كي لا يبقى الفرع الثالث في اختبارات T4
if (in_array('--clean', $argv ?? [], true)) {
    // المتجر F ومستخدمه من صنع هذا السكربت: يُزالان كي لا يتسرّبا إلى عدّ T4 (71/73) وT4B (85)
    $fid = DB::table('businesses')->where('name', 'متجر و — باقة محدودة')->value('id');
    if ($fid) {
        DB::table('users')->where('business_id', $fid)->delete();
        foreach (['products', 'categories', 'boutiques', 'settings', 'branch_stocks', 'journal_entries', 'expenses', 'inventory_movements', 'stock_adjustments', 'activity_logs', 'accounts'] as $t) {
            if (\Illuminate\Support\Facades\Schema::hasColumn($t, 'business_id')) {
                if ($t === 'journal_entries') { DB::table('journal_lines')->whereIn('journal_entry_id', DB::table('journal_entries')->where('business_id', $fid)->pluck('id'))->delete(); }
                DB::table($t)->where('business_id', $fid)->delete();
            }
        }
        DB::table('branches')->where('business_id', $fid)->delete();
        DB::table('businesses')->where('id', $fid)->delete();
    }
    echo json_encode(['cleaned' => true])."\n";
    exit;
}

// ───── الفرع الثالث لمتجر 1 ─────
$b3 = DB::table('branches')->insertGetId(['business_id' => 1, 'name' => 'فرع T5 الثالث', 'phone' => '90003', 'address' => 'عنوان اصطناعي', 'created_at' => $now, 'updated_at' => $now]);
$branchIds = fn (int $bid) => DB::table('branches')->where('business_id', $bid)->whereNull('deleted_at')->orderBy('id')->pluck('id')->all();

$cat = function (int $bid, string $name, ?string $en, string $color) use ($now) {
    return DB::table('categories')->insertGetId(['business_id' => $bid, 'name' => $name, 'name_en' => $en, 'icon' => 'flower', 'color' => $color, 'sort_order' => 0, 'created_at' => $now, 'updated_at' => $now]);
};
$product = function (int $bid, string $sku, string $name, ?string $en, array $o = []) use ($now) {
    return DB::table('products')->insertGetId(array_merge([
        'business_id' => $bid, 'sku' => $sku, 'barcode' => '628'.str_pad((string) crc32($sku), 10, '0', STR_PAD_LEFT), 'name' => $name, 'name_en' => $en,
        'price' => '5.000', 'cost' => '2.000', 'quantity' => 100, 'alert_qty' => 10, 'tax' => null, 'discount' => 0,
        'active' => true, 'published' => true, 'pos_enabled' => true, 'tracks_stock' => true, 'category_id' => null,
        'created_at' => $now, 'updated_at' => $now,
    ], $o));
};
// يوزَّع رصيد الصنف على الفروع بنسبٍ معلومة (المجموع = quantity) — وبلا توزيع يُترك الصنف «لم يُوزَّع بعد»
$spread = function (int $bid, int $pid, array $split) use ($branchIds, $now) {
    $ids = $branchIds($bid);
    foreach ($split as $i => $qty) {
        if (isset($ids[$i])) {
            DB::table('branch_stocks')->insert(['business_id' => $bid, 'branch_id' => $ids[$i], 'product_id' => $pid, 'quantity' => $qty, 'created_at' => $now, 'updated_at' => $now]);
        }
    }
};

// ───── متجر 1 ─────
$c1 = $cat(1, 'T5 ورود', 'T5 Flowers', 'rose');
$c2 = $cat(1, 'T5 هدايا', null, 'gold');
$c3 = $cat(1, 'T5 فارغ', 'T5 Empty', 'blue');
$p = [];
$p['normal'] = $product(1, 'T5-NORMAL', 'وردة عاديّة (T5)', 'Plain rose (T5)', ['quantity' => 60, 'alert_qty' => 10, 'cost' => '1.250', 'price' => '3.500', 'category_id' => $c1]);
$spread(1, $p['normal'], [30, 20, 10]);
$p['low'] = $product(1, 'T5-LOW', 'صنف منخفض (T5)', 'Low stock (T5)', ['quantity' => 4, 'alert_qty' => 10, 'cost' => '2.500', 'price' => '6.000', 'category_id' => $c1]);
$spread(1, $p['low'], [3, 1, 0]);
$p['out'] = $product(1, 'T5-OUT', 'صنف نافد (T5)', null, ['quantity' => 0, 'alert_qty' => 5, 'cost' => '3.000', 'category_id' => $c2]);
$spread(1, $p['out'], [0, 0, 0]);
$p['neg'] = $product(1, 'T5-NEG', 'رصيد سالب (T5)', null, ['quantity' => -3, 'alert_qty' => 5, 'cost' => '1.000', 'category_id' => $c2]);
$spread(1, $p['neg'], [-3]);
$p['service'] = $product(1, 'T5-SERVICE', 'خدمة تغليف (T5)', 'Wrapping service (T5)', ['quantity' => 12, 'tracks_stock' => false, 'cost' => '0.500', 'price' => '1.500', 'category_id' => $c2]);
$p['nobranch'] = $product(1, 'T5-NOBRANCH', 'لم يُوزَّع على الفروع (T5)', null, ['quantity' => 25, 'cost' => '4.000', 'price' => '9.000', 'category_id' => $c1]);
$p['zerocost'] = $product(1, 'T5-ZEROCOST', 'تكلفة صفر (T5)', null, ['quantity' => 40, 'cost' => '0.000', 'price' => '2.000', 'category_id' => $c1]);
$spread(1, $p['zerocost'], [40]);
$p['alert0'] = $product(1, 'T5-ALERT0', 'حدّ تنبيه صفر (T5)', null, ['quantity' => 2, 'alert_qty' => 0, 'cost' => '1.111', 'price' => '2.222']);
$spread(1, $p['alert0'], [2]);
$p['variants'] = $product(1, 'T5-VARIANTS', 'باقة بمقاسات (T5)', 'Sized bouquet (T5)', ['quantity' => 50, 'cost' => '6.000', 'price' => '15.000', 'discount' => 10, 'tax' => 5, 'category_id' => $c2]);
$spread(1, $p['variants'], [25, 25]);
$p['recipe'] = $product(1, 'T5-RECIPE', 'باقة بوصفة (T5)', 'Recipe bouquet (T5)', ['quantity' => 0, 'tracks_stock' => true, 'cost' => '0.000', 'price' => '20.000', 'category_id' => $c2]);
$p['deleted'] = $product(1, 'T5-DELETED', 'صنف محذوف (T5)', null, ['quantity' => 7, 'deleted_at' => $now]);
$p['inactive'] = $product(1, 'T5-INACTIVE', 'صنف معطَّل (T5)', null, ['quantity' => 15, 'active' => false, 'published' => false, 'pos_enabled' => false, 'category_id' => $c1]);
$spread(1, $p['inactive'], [15]);
$p['arabic'] = $product(1, 'T5-ARABIC', 'ورد جوري أحمر', 'Red Damask', ['quantity' => 33, 'cost' => '0.833', 'price' => '1.999', 'category_id' => $c1]);
$spread(1, $p['arabic'], [33]);
// صفحات كثيرة: ثلاثون صنفًا مرقَّمًا لتجربة الترقيم (12 للمنتجات و25 للمخزون)
for ($i = 1; $i <= 30; $i++) {
    $id = $product(1, sprintf('T5-BULK-%02d', $i), "صنف مجمّع $i (T5)", $i % 3 === 0 ? "Bulk item $i (T5)" : null, ['quantity' => $i * 3, 'alert_qty' => 20, 'cost' => number_format($i / 8, 3, '.', ''), 'price' => number_format($i * 0.75, 3, '.', ''), 'category_id' => $i % 2 ? $c1 : $c2]);
    $spread(1, $id, [$i * 2, $i]);
}
// أسماء لاتينيّة بحالات حروف مختلطة: يفرّق ترتيبُ Collator('ar') عن ترتيب البايتات (Zebra قبل apple في البايتات وبعدها في Collator)
foreach ([['T5-CASE-1', 'Zebra bouquet (T5)'], ['T5-CASE-2', 'apple bouquet (T5)'], ['T5-CASE-3', 'Banana bouquet (T5)'], ['T5-CASE-4', 'ورد أبيض (T5)'], ['T5-CASE-5', 'Éclair (T5)']] as [$sku, $nm]) {
    $id = $product(1, $sku, $nm, null, ['quantity' => 5, 'cost' => '1.000']);
    $spread(1, $id, [3, 2]);
}
DB::table('product_variants')->insert([
    ['business_id' => 1, 'product_id' => $p['variants'], 'name' => 'صغير', 'name_en' => 'Small', 'sku' => 'T5-V-S', 'price' => '12.000', 'active' => true, 'sort_order' => 1, 'created_at' => $now, 'updated_at' => $now, 'deleted_at' => null],
    ['business_id' => 1, 'product_id' => $p['variants'], 'name' => 'كبير', 'name_en' => 'Large', 'sku' => 'T5-V-L', 'price' => '18.000', 'active' => true, 'sort_order' => 2, 'created_at' => $now, 'updated_at' => $now, 'deleted_at' => null],
    ['business_id' => 1, 'product_id' => $p['variants'], 'name' => 'محذوف', 'name_en' => null, 'sku' => null, 'price' => '1.000', 'active' => true, 'sort_order' => 3, 'created_at' => $now, 'updated_at' => $now, 'deleted_at' => $now],
]);
DB::table('recipe_items')->insert([
    ['business_id' => 1, 'product_id' => $p['recipe'], 'component_product_id' => $p['normal'], 'quantity' => '6', 'wastage_percent' => '10', 'sort_order' => 1, 'created_at' => $now, 'updated_at' => $now],
    ['business_id' => 1, 'product_id' => $p['recipe'], 'component_product_id' => $p['zerocost'], 'quantity' => '2.5', 'wastage_percent' => '0', 'sort_order' => 2, 'created_at' => $now, 'updated_at' => $now],
]);
// إضافات: عامّة، ومحدّدة بأصناف (مربوطة)، وخاصّة بصنف، ومرتبطة بصنف مخزون، وموقوفة
$addon = fn (array $o) => DB::table('addons')->insertGetId(array_merge(['business_id' => 1, 'name' => 'T5 إضافة', 'name_en' => null, 'price' => '0.500', 'icon' => 'plus', 'active' => true, 'inventory_product_id' => null, 'product_id' => null, 'inventory_quantity' => null, 'scope' => 'all', 'pos_enabled' => true, 'web_enabled' => false, 'created_at' => $now, 'updated_at' => $now], $o));
$a1 = $addon(['name' => 'T5 شريط هدايا', 'name_en' => 'T5 Gift ribbon', 'price' => '0.750']);
$a2 = $addon(['name' => 'T5 بطاقة', 'scope' => 'selected', 'price' => '0.250']);
$a3 = $addon(['name' => 'T5 قاعدة خاصّة', 'product_id' => $p['normal'], 'price' => '1.000']);
$a4 = $addon(['name' => 'T5 مخزونيّة', 'inventory_product_id' => $p['zerocost'], 'inventory_quantity' => '2', 'price' => '1.250', 'web_enabled' => true]);
$a5 = $addon(['name' => 'T5 موقوفة', 'active' => false, 'pos_enabled' => false]);
DB::table('product_addons')->insert([
    ['business_id' => 1, 'product_id' => $p['normal'], 'addon_id' => $a2, 'sort_order' => 1, 'created_at' => $now, 'updated_at' => $now],
    ['business_id' => 1, 'product_id' => $p['variants'], 'addon_id' => $a2, 'sort_order' => 1, 'created_at' => $now, 'updated_at' => $now],
]);
// تعديلات وحركات (للشاشة وللتحقّق من الفروع)
$ids = $branchIds(1);
$by = (int) DB::table('users')->where('email', 'admin_a@poc.test')->value('id');
foreach ([
    ['T5-SA-0001', $p['normal'], $ids[0], '-2', 'تلف', '1.250', 'كُسرت في النقل', '2026-12-10 10:00:00'],
    ['T5-SA-0002', $p['low'], $ids[1], '+3', 'جرد', '2.500', null, '2026-12-11 11:30:00'],
    ['T5-SA-0003', $p['normal'], $ids[2], '-1', 'فقد', '1.250', null, '2026-12-12 09:15:00'],
    ['T5-SA-0004', $p['arabic'], $ids[0], '+5', 'استلام', '0.833', 'دفعة أولى', '2026-12-13 16:45:00'],
] as [$num, $pid, $br, $delta, $reason, $cost, $notes, $at]) {
    DB::table('stock_adjustments')->insert(['business_id' => 1, 'branch_id' => $br, 'product_id' => $pid, 'number' => $num, 'quantity_delta' => $delta, 'cost_at_time' => $cost, 'reason' => $reason, 'notes' => $notes, 'created_by' => $by, 'adjusted_at' => $at, 'created_at' => $at, 'updated_at' => $at]);
}
// 110 تعديلًا: تتجاوز سقف per_page (100) لاختبار الترقيم والسقف
for ($i = 1; $i <= 110; $i++) {
    $at = sprintf('2026-11-%02d %02d:00:00', 1 + ($i % 28), $i % 24);
    DB::table('stock_adjustments')->insert(['business_id' => 1, 'branch_id' => $ids[$i % 3], 'product_id' => $p['normal'], 'number' => sprintf('T5-SA-B%03d', $i), 'quantity_delta' => ($i % 2 ? '-' : '+').(1 + $i % 4), 'cost_at_time' => '1.250', 'reason' => ['تلف', 'فقد', 'جرد', 'إهداء', 'تصحيح'][$i % 5], 'notes' => $i % 7 ? null : 'ملاحظة '.$i, 'created_by' => $by, 'adjusted_at' => $at, 'created_at' => $at, 'updated_at' => $at]);
}
DB::table('inventory_movements')->insert([
    ['business_id' => 1, 'product_id' => $p['normal'], 'product_name' => 'وردة عاديّة (T5)', 'sku' => 'T5-NORMAL', 'type' => 'بيع', 'quantity' => '-2', 'employee_name' => 'مستخدم admin_a', 'branch_id' => $ids[0], 'note' => null, 'created_at' => '2026-12-14 10:00:00', 'updated_at' => '2026-12-14 10:00:00'],
    ['business_id' => 1, 'product_id' => $p['normal'], 'product_name' => 'وردة عاديّة (T5)', 'sku' => 'T5-NORMAL', 'type' => 'استلام', 'quantity' => '+20', 'employee_name' => 'مستخدم admin_a', 'branch_id' => $ids[1], 'note' => 'دفعة', 'created_at' => '2026-12-15 10:00:00', 'updated_at' => '2026-12-15 10:00:00'],
]);

// ───── متجر 2 ─────
$c21 = $cat(2, 'T5 ورود', null, 'rose');
foreach ([['T5-B-ONE', 'صنف المتجر الثاني (T5)', 30, '1.500', $c21], ['T5-B-TWO', 'صنف ثانٍ للمتجر الثاني (T5)', 2, '0.700', $c21]] as [$sku, $name, $qty, $cost, $cid]) {
    $id = $product(2, $sku, $name, null, ['quantity' => $qty, 'cost' => $cost, 'category_id' => $cid]);
    $spread(2, $id, [$qty]);
}
$addon2 = DB::table('addons')->insertGetId(['business_id' => 2, 'name' => 'T5 إضافة المتجر الثاني', 'price' => '0.300', 'icon' => 'plus', 'active' => true, 'scope' => 'all', 'pos_enabled' => true, 'web_enabled' => false, 'created_at' => $now, 'updated_at' => $now]);

// ───── متجر F: بوتيك وصنف أمانة ─────
$bq = DB::table('boutiques')->insertGetId(['business_id' => $F->id, 'name' => 'T5 بوتيك الورد', 'name_en' => 'T5 Rose Boutique', 'commission_rate' => '15', 'active' => true, 'created_at' => $now, 'updated_at' => $now]);
$fcat = $cat($F->id, 'T5 ورود', null, 'rose');
$fp = $product($F->id, 'T5-F-OWN', 'صنف المحلّ (T5)', null, ['quantity' => 9, 'cost' => '1.000', 'category_id' => $fcat]);
$spread($F->id, $fp, [9]);
$fq = $product($F->id, 'T5-F-CONSIGNED', 'قطعة بوتيك (T5)', null, ['quantity' => 5, 'cost' => '8.000', 'boutique_id' => $bq, 'category_id' => $fcat]);
$spread($F->id, $fq, [5]);

echo json_encode(['shopF' => (int) $F->id, 'products1' => DB::table('products')->where('business_id', 1)->where('sku', 'like', 'T5-%')->count(), 'ids' => $p], JSON_UNESCAPED_UNICODE)."\n";
