<?php

/**
 * C8 — طلباتٌ فيها قطعُ بوتيك (المتجر 5، بلا ضريبة: القطعةُ داخل باقةٍ لا تُباع في متجرٍ يحتسبها؛ ومنفردةً بضريبةٍ في المتجر 1)، من مسارات Laravel: قبل ورقة المستحقّات وبعدها ومسدَّدةً، منفردةً وفي باقة، آجلةً وملغاةً تنتظر قطعتُها جوابًا.
 * يُضمَّن من seed.php بمتغيّراته.
 */
use App\Models\{Boutique, BoutiqueSettlement, Product, RecipeItem};
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

DB::table('businesses')->where('id', 5)->update(['boutiques_enabled' => true, 'boutique_components_enabled' => true]);
$lama = Boutique::create(['business_id' => 5, 'name' => 'بوتيك C8 لمى', 'commission_rate' => 20, 'active' => true]);
$reem = Boutique::create(['business_id' => 5, 'name' => 'بوتيك C8 ريم', 'commission_rate' => 10, 'active' => true] + (getenv('C8_POLICIES') ? ['presentation' => Boutique::CLASS_PRINCIPAL] : []));
$lama->update(['returns_terms' => App\Support\BoutiqueReturns::TERMS_SELLABLE, 'returns_terms_ref' => 'ع 1']);
$piece = function (string $name, float $price, Boutique $of) use ($call, $ownerE, $be) { $call($ownerE, 'POST', '/admin/products', ['name' => $name, 'price' => $price, 'sku' => null, 'barcode' => null, 'category_id' => null, 'cost' => 0, 'quantity' => 200, 'tracks_stock' => true], $be); $p = Product::where('business_id', 5)->where('name', $name)->firstOrFail(); $p->update(['boutique_id' => $of->id]); return $p->fresh(); };
$perfume = $piece('C8 عطر لمى', 50, $lama); $silver = $piece('C8 فضّة لمى', 7, $lama); $scarf = $piece('C8 وشاح ريم', 12, $reem);
$bouquet = function (string $name, float $price, array $of) use ($product) {
    $p = $product(5, $name, $price); foreach ($of as [$part, $n]) { RecipeItem::create(['business_id' => 5, 'product_id' => $p->id, 'component_product_id' => $part->id, 'quantity' => $n, 'wastage_percent' => 0]); } return $p->fresh();
};
$duo = $bouquet('C8 باقة البوتيكين', 30, [[$silver, 1], [$scarf, 1]]); $pair = $bouquet('C8 باقة الفضّتين', 25, [[$silver, 2]]);
$put = fn (string $key, string $status, array $lines, array $more = []) => $sell($key, $status, $lines, $more + ['customer_id' => null, 'customer' => 'زائر'], $ownerE, $be);
// بوتيكان متماثلان لا يفرّقهما إلّا قاعدةُ التقريب على ورقتيهما: بيعتان بريالٍ و5 بيسات وعمولة 12.5% — على البند 0.879 و0.879، وعلى المجموعة 0.880 و0.879
[$lined, $grouped] = array_map(fn ($n) => Boutique::create(['business_id' => 5, 'name' => $n, 'commission_rate' => 12.5, 'active' => true]), ['بوتيك C8 بالبند', 'بوتيك C8 بالمجموعة']); [$beadL, $beadG] = [$piece('C8 خرزة بالبند', 1.005, $lined), $piece('C8 خرزة بالمجموعة', 1.005, $grouped)];
// الشهرُ الماضي: ورقتان، سُدّدت الثانية
$then = Carbon::now()->subMonthNoOverflow()->startOfMonth()->addDays(9)->setTime(11, 0); Carbon::setTestNow($then);
$put('b-sheet', 'مكتمل', [[$perfume, 3]]); $put('b-sheetpart', 'مكتمل', [[$perfume, 2], [$rose, 1]]); $put('b-sheetbouquet', 'مكتمل', [[$duo, 1]]); $put('b-sheetgone', 'مكتمل', [[$perfume, 2]]); $put('b-sheetgone2', 'مكتمل', [[$perfume, 3]]);
foreach ([1, 2] as $i) { $put("b-line$i", 'مكتمل', [[$beadL, 1]]); $put("b-group$i", 'مكتمل', [[$beadG, 1]]); } $put('b-line3', 'مكتمل', [[$beadL, 3]]); $put('b-group3', 'مكتمل', [[$beadG, 3]]);
$put('b-paid', 'مكتمل', [[$scarf, 2]]); $put('b-paidgone', 'مكتمل', [[$scarf, 2]]);
// المختبرُ (c8/scenarios_policies.mjs): آجلٌ بفاتورةٍ حملت ورقةُ الشهر الماضي قطعَه
if (getenv('C8_POLICIES')) { $put('b-invold', 'مكتمل', [[$perfume, 2], [$scarf, 2], [$rose, 1]], ['credit' => true, 'paid_now' => 0, 'customer_id' => $member->id, 'customer' => $member->name]);
    // تُحصَّل كلُّها: ما لم يُحصَّل ينتظر ولا تحمله الورقة (boutique_agreed_price)
    $call($ownerE, 'POST', '/admin/orders/'.$made['b-invold']->number.'/collect-on-delivery', ['amount' => (float) $made['b-invold']->total, 'method' => 'نقدي', 'request_key' => 'c8-invold'], $be); }
$sheet = function (Boutique $b) use ($call, $ownerE, $then) { $call($ownerE, 'POST', "/admin/products/boutiques/{$b->id}/settle", ['period' => $then->format('Y-m')]); return BoutiqueSettlement::where('boutique_id', $b->id)->latest('id')->firstOrFail(); };
Carbon::setTestNow($then->copy()->addMonthNoOverflow()->startOfMonth()->setTime(9, 0)); $sheet($grouped); $rule = ['business_id' => 5, 'key' => 'accounting_policy.boutique_line_rounding']; if (! getenv('C8_POLICIES')) { DB::table('settings')->insert($rule + ['value' => '2026-01-01T00:00:00+04:00', 'created_at' => now(), 'updated_at' => now()]); } $sheet($lined); if (! getenv('C8_POLICIES')) { DB::table('settings')->where($rule)->update(['value' => '']); } // القاعدةُ تُختم على الورقة يومَ تُصدر
$sheet($lama); $paid = $sheet($reem); $call($ownerE, 'POST', "/admin/expenses/{$paid->expense_id}/paid", ['method' => 'نقدي'], $be); Carbon::setTestNow();
// هذا الشهر: قبل ورقتها
$put('b-done', 'مكتمل', [[$perfume, 3]]); $put('b-ready', 'جاهز', [[$perfume, 2], [$rose, 1]]); $put('b-out', 'خرج للتوصيل', [[$perfume, 3]]); $put('b-duo', 'مكتمل', [[$duo, 1]]); $put('b-pair', 'خرج للتوصيل', [[$pair, 2]]); $put('b-new', 'جديد', [[$pair, 1], [$scarf, 1]]);
$put('b-credit', 'مؤكّد', [[$perfume, 2], [$rose, 1]], ['credit' => true, 'paid_now' => 0, 'customer_id' => $member->id, 'customer' => $member->name]);
// رحلةُ الشهر الجاري لورقةٍ لم تصدر: آجلٌ يُسلَّم ويُقبض، وبيعٌ يُنقص بعد تسليمه، وبيعٌ يُلغى بعد دفعه، وما يبقى تحمله الورقة
$put('b-trip', 'مؤكّد', [[$beadL, 1], [$rose, 1]], ['credit' => true, 'paid_now' => 0, 'customer_id' => $member->id, 'customer' => $member->name]);
$put('b-tripcut', 'خرج للتوصيل', [[$beadL, 3], [$rose, 1]]); $put('b-tripgone', 'خرج للتوصيل', [[$beadL, 1]]); $put('b-tripstay', 'مكتمل', [[$beadL, 1]]);
// ملغاةٌ تنتظر قطعتُها جوابًا: لم يُتحقَّق منها، وإشعارٌ على ورقةٍ أو على ما سُدّد
$put('b-unsure', 'خرج للتوصيل', [[$perfume, 3]]); $put('b-unsurepair', 'خرج للتوصيل', [[$pair, 2]]); $put('b-unsureduo', 'مكتمل', [[$duo, 1]]);
foreach (['b-unsure', 'b-unsurepair', 'b-unsureduo', 'b-sheetgone', 'b-sheetgone2', 'b-paidgone'] as $k) {
    $done = $made[$k]->status === 'مكتمل'; $call($ownerE, $done ? 'DELETE' : 'POST', '/admin/orders/'.$made[$k]->number.($done ? '' : '/status'), $done ? [] : ['status' => 'ملغي'], $be);
}
// ومنفردةً في متجرٍ يحتسب الضريبة (المتجر 1)
$bag = $make('C8 حقيبة ريم', 20, ['cost' => 0, 'quantity' => 50]); $bag->update(['boutique_id' => Boutique::create(['business_id' => 1, 'name' => 'بوتيك C8 بضريبة', 'commission_rate' => 15, 'active' => true])->id]); $bag = $bag->fresh();
$sell('v-one', 'مكتمل', [[$bag, 1]]); $sell('v-many', 'مكتمل', [[$bag, 3]]);
$tripOf = Boutique::create(['business_id' => 1, 'name' => 'بوتيك C8 رحلة', 'commission_rate' => 12.5, 'active' => true]); $gem = $make('C8 خرزة الرحلة', 1.005, ['cost' => 0, 'quantity' => 80]); $gem->update(['boutique_id' => $tripOf->id]); $gem = $gem->fresh();
$sell('v-trip', 'مؤكّد', [[$gem, 1], [$box, 1]], ['credit' => true, 'paid_now' => 0]); $sell('v-tripcut', 'خرج للتوصيل', [[$gem, 3], [$box, 1]]); $sell('v-tripgone', 'خرج للتوصيل', [[$gem, 1]]); $sell('v-tripstay', 'مكتمل', [[$gem, 1]]);
// المختبر: آجلاتٌ بفواتيرها قبل ورقتها — منفردةً وفي باقة، وبضريبةٍ مضافةٍ ومشمولة (العمولةُ قبل الضريبة لا تفترق إلّا فيها)
if (getenv('C8_POLICIES')) {
    $owed = ['credit' => true, 'paid_now' => 0, 'customer_id' => $member->id, 'customer' => $member->name];
    $put('b-inv', 'مكتمل', [[$beadL, 3], [$perfume, 2], [$rose, 1]], $owed); $put('b-invpair', 'مكتمل', [[$pair, 2], [$duo, 1], [$scarf, 1]], $owed);
    $sell('v-inv', 'مكتمل', [[$gem, 3], [$bag, 2], [$box, 1]], ['credit' => true, 'paid_now' => 0]);
    $mode = DB::table('settings')->where('business_id', 1)->where('key', 'tax_mode')->value('value'); App\Models\Setting::updateOrCreate(['business_id' => 1, 'key' => 'tax_mode'], ['value' => 'inclusive']);
    $sell('v-inc', 'مكتمل', [[$gem, 3], [$bag, 1], [$box, 1]], ['credit' => true, 'paid_now' => 0]); $sell('v-inccash', 'مكتمل', [[$gem, 3]]);
    $mode === null ? DB::table('settings')->where('business_id', 1)->where('key', 'tax_mode')->delete() : App\Models\Setting::updateOrCreate(['business_id' => 1, 'key' => 'tax_mode'], ['value' => $mode]);
}
