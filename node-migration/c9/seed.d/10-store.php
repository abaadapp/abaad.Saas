<?php
// C9 — متجرُ Ribbon (المتجر 5 في config/storefront.php): فئاتٌ وأصنافٌ ومقاساتٌ ومخزون
use App\Models\{Branch as B5, Business as Biz5, Category as Cat5, Product as P5, ProductVariant};
Biz5::whereKey(5)->update(['storefront_theme' => 'ribbon', 'site_slug' => 'ribbon', 'phone' => '91234567', 'address' => 'مسقط — الخوير', 'name' => 'RIBBON']);
$cats = []; foreach ([['ورد', 'Roses'], ['هدايا', 'Gifts'], ['الاضافات', 'Add-ons'], ['فارغة', null]] as [$n, $e]) $cats[] = Cat5::create(['business_id' => 5, 'name' => $n, 'name_en' => $e]);
$b5 = B5::where('business_id', 5)->orderBy('id')->pluck('id')->all(); $id['s_b1'] = $b5[0]; $id['s_b2'] = $b5[1];
foreach ([['باقة حمراء', 'Red bouquet', 0, 12.5, 0, 20, true, true], ['باقة بيضاء', 'White bouquet', 0, 9.75, 10, 5, true, true], ['علبة هدية', 'Gift box', 1, 3.255, 0, 0, true, true], ['شوكولاتة', null, 2, 1.5, 0, 50, true, true], ['شمعة', 'Candle', 2, 2, 0, 30, true, true], ['مخفيّ', 'Hidden', 0, 5, 0, 5, true, false], ['موقوف', 'Off', 1, 5, 0, 5, false, true]] as $i => [$n, $en, $c, $price, $disc, $qty, $active, $pub]) {
    $p = P5::create(['business_id' => 5, 'category_id' => $cats[$c]->id, 'name' => $n, 'name_en' => $en, 'sku' => "RB-$i", 'price' => $price, 'discount' => $disc, 'cost' => round($price / 3, 3), 'quantity' => $qty, 'active' => $active, 'published' => $pub]);
    $id["s_p$i"] = $p->id;
    foreach ($b5 as $k => $br) DB::table('branch_stocks')->insert(['business_id' => 5, 'branch_id' => $br, 'product_id' => $p->id, 'quantity' => $k ? intdiv($qty, 4) : $qty - intdiv($qty, 4), 'created_at' => now(), 'updated_at' => now()]);
}
foreach ($cats as $k => $c) $id["s_c$k"] = $c->id;
// إعداداتُ المتجر من بابه هو، ثمّ فُتح له النشر (نشرةٌ أولى) ومسودةٌ تخالفها
use App\Support\MarketingSettings as MS5; use App\Support\Store\{StoreTerms as ST5, ThemePublisher as TP5};
$owner5 = $user('admin_e');
MS5::save(5, 'website', ['store_on' => '1', 'store_theme' => 'rose', 'store_about' => 'نبذة المتجر', 'store_about_en' => 'About the shop', 'store_hours' => '9 ص – 10 م', 'store_pay_transfer' => '1', 'store_bank' => 'بنك التجربة 123', 'store_delivery_fee' => '1.500', 'store_free_delivery_over' => '25', 'store_delivery_areas' => "الخوير\nالقرم", 'store_featured' => $id['s_p1'].','.$id['s_p0'], 'store_whatsapp' => '92345678',
    'store_collections' => json_encode([['slug' => 'roses', 'title_ar' => 'ورود', 'title_en' => 'Roses', 'desc_ar' => 'وصف', 'desc_en' => '', 'image' => '', 'visible' => true, 'in_row' => true, 'products' => [$id['s_p0'], $id['s_p1']]]], JSON_UNESCAPED_UNICODE)]);
ST5::revise(5, "شروط المتجر\nسطرٌ ثانٍ", 'Shop terms', $owner5->id);
TP5::enable(Biz5::find(5), $owner5->id);
TP5::saveDraft(5, ['store_headline' => 'عنوان المسودة', 'store_block_on' => '1'], $owner5->id);
$id['v1'] = App\Models\WebsiteVersion::where('business_id', 5)->value('id');
