<?php
// C9 — ما تراه واجهةُ Ribbon للزبون: صورٌ ومقاساتٌ وإضافاتٌ وتقييماتٌ ومبيعاتٌ سابقة وصفحاتٌ قانونيّة وكوبونات وبوّابةُ دفعٍ مطفأة
use App\Models\{Addon, Coupon as Cp6, Customer as Cu6, Order as O6, OrderItem as OI6, PaymentGateway as PG6, Product as P6, ProductVariant as PV6, Review as R6};
use App\Support\Store\StoreLegal as SL6;
P6::whereKey($id['s_p0'])->update(['image' => 'products/c9/a.png', 'description' => "وصفٌ <b>للباقة</b>\nسطرٌ ثانٍ", 'description_en' => "Red & white\nline", 'description_web_enabled' => true]);
P6::whereKey($id['s_p1'])->update(['image' => 'products/c9/b.png']); P6::whereKey($id['s_p2'])->update(['image' => 'https://picsum.photos/seed/x/400/400']);
foreach ([['صغير', 'Small', 9.5, 'RB-0-S'], ['كبير', 'Large', 15.25, 'RB-0-L'], ['نافد "x"', null, 20, null]] as $k => [$n, $e, $p, $sku]) $id["s_v$k"] = PV6::create(['business_id' => 5, 'product_id' => $id['s_p0'], 'name' => $n, 'name_en' => $e, 'price' => $p, 'sku' => $sku, 'active' => $k < 2, 'sort_order' => $k])->id;
foreach ([['بطاقة تهنئة', 'Greeting card', 0.5, null, 'all'], ['بالون', 'Balloon', 1.25, $id['s_p4'], 'all'], ['للكاشير فقط', null, 2, null, 'all'], ['لصنفٍ بعينه', 'Special', 3, null, 'selected']] as $k => [$n, $e, $p, $inv, $scope])
    $id["s_a$k"] = Addon::create(['business_id' => 5, 'name' => $n, 'name_en' => $e, 'price' => $p, 'icon' => 'gift', 'active' => true, 'inventory_product_id' => $inv, 'inventory_quantity' => $inv ? 1 : null, 'scope' => $scope, 'pos_enabled' => true, 'web_enabled' => $k !== 2])->id;
DB::table('product_addons')->insert(['business_id' => 5, 'product_id' => $id['s_p1'], 'addon_id' => $id['s_a3'], 'sort_order' => 1, 'created_at' => now(), 'updated_at' => now()]);
$cu6 = Cu6::create(['business_id' => 5, 'name' => 'زبونة Ribbon', 'phone' => '96891112233', 'points' => 0]); $id['s_cust'] = $cu6->id;
$o6 = O6::create(['business_id' => 5, 'number' => 'C9-RB-1', 'customer_id' => $cu6->id, 'customer_name' => $cu6->name, 'employee_name' => 'x', 'branch' => 'x', 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع', 'subtotal' => 22, 'total' => 22, 'status' => 'مكتمل', 'ordered_at' => now()->subDays(3)]);
foreach ([[0, 1, 12.5], [1, 3, 9.75]] as [$k, $q, $p]) $it6 = OI6::create(['order_id' => $o6->id, 'product_id' => $id["s_p$k"], 'name' => "صنف $k", 'quantity' => $q, 'price' => $p, 'total' => $q * $p]);
$id['s_order'] = $o6->id; $id['s_token'] = App\Support\Store\WebCheckout::token($o6);
foreach ([[5, 'رائعة جدًا <3', 'منشور', 'order', null], [4, 'جميل', 'منشور', 'order', null], [1, 'لا يظهر', 'معلّق', 'order', null], [5, "ممتاز\nسطر", 'منشور', 'product', $it6->id], [3, null, 'منشور', 'product', null], [2, 'Nice', 'منشور', 'product', null]] as $k => [$r, $c, $s, $t, $item])
    R6::create(['business_id' => 5, 'customer_id' => $k % 2 ? null : $cu6->id, 'author_name' => $k % 2 ? "زائر $k" : null, 'product_id' => $t === 'product' ? $id['s_p1'] : null, 'order_id' => $item ? $o6->id : null, 'order_item_id' => $item, 'rating' => $r, 'comment' => $c, 'status' => $s, 'type' => $t, 'reply' => $k === 0 ? 'شكرًا لك' : null, 'replied_at' => $k === 0 ? now() : null]);
foreach ([['WEB10', 'نسبة', 10, 0, null, null], ['FIX2', 'مبلغ', 2, 5, null, null], ['OLD', 'نسبة', 50, 0, null, '-1 day'], ['ONCE', 'مبلغ', 1.5, 0, 1, null], ['BIG', 'مبلغ', 500, 0, null, null]] as [$c, $t, $v, $min, $max, $exp]) Cp6::create(['business_id' => 5, 'code' => $c, 'type' => $t, 'value' => $v, 'min_order' => $min, 'max_uses' => $max, 'used_count' => 0, 'active' => true, 'expires_at' => $exp ? now()->modify($exp) : null]);
PG6::create(['business_id' => 5, 'provider' => 'paymob', 'public_key' => 'pk_synthetic', 'secret_key' => 'sk_synthetic', 'hmac_secret' => 'hm_synthetic', 'card_integration_id' => '111', 'omannet_integration_id' => '222', 'active' => false]);
App\Support\MarketingSettings::save(5, 'website', ['store_legal_name' => 'مؤسسة Ribbon', 'store_legal_email' => 'legal@example.test']);
foreach (['privacy', 'deletion', 'terms'] as $k) if ($k !== 'terms') SL6::publish(5, SL6::KINDS[$k === 'privacy' ? 0 : 1], "# عنوان\nفقرةٌ عن **{اسم}** <b>\n- بند\n- بند 2\n\n[رابط](https://example.test)", "# Title\nBody **{name}**\n- a\n- b", $owner5->id);
$id['s2_svc'] = P6::create(['business_id' => 2, 'name' => 'خدمةُ تغليف', 'price' => 4, 'cost' => 1, 'quantity' => 0, 'active' => true, 'published' => true, 'tracks_stock' => false])->id;
// جداولُ بالشكل الذي يحفظه المتجر: يستعملها سيناريو الدفع
$w7 = fn ($d) => array_fill(0, 7, $d);
$id['sched'] = App\Support\Store\DeliverySchedule::validated(json_encode(['delivery' => $w7([['from' => '09:00', 'to' => '12:00', 'id' => 'slot1', 'ar' => 'صباحًا', 'en' => 'Morning'], ['from' => '13:00', 'to' => '18:00', 'id' => 'slot2']]), 'pickup' => $w7([['from' => '12:00', 'to' => '23:00', 'id' => 'slot3', 'ar' => 'مساءً']]), 'lead' => 60]));
$id['s_terms'] = App\Support\Store\StoreTerms::current(5)->id;
$id['s_card'] = P6::create(['business_id' => 5, 'category_id' => $cats[1]->id, 'name' => 'كرت هدية', 'name_en' => 'Gift card', 'price' => 1, 'cost' => 0, 'quantity' => 0, 'active' => true, 'published' => true, 'tracks_stock' => false, 'is_gift_card' => true])->id;
