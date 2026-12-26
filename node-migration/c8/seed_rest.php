<?php

/**
 * C8 — بيعٌ لا يبلغه الصندوقُ وحدَه: طلباتُ موقعٍ بالبطاقة عبر Paymob بقيودها الثلاثة، وإضافةٌ تأكل قطعةَ بوتيك. يُضمَّن من seed.php بمتغيّراته.
 * لا اتّصالَ بالمزوّد: النيّةُ المدفوعةُ صفٌّ يُكتب هنا، والقيدُ من `Books::recordSale` نفسِها.
 */
use App\Models\{Addon, JournalEntry, Order, StorePaymentIntent};
use App\Support\{Books, SalesChannel};
use Illuminate\Support\Facades\DB;

$site = function (string $key, array $lines, bool $paid, bool $clearing) use ($sell) {
    $o = $sell($key, 'مؤكّد', $lines, ['payment_method' => 'بطاقة']); DB::table('orders')->where('id', $o->id)->update(['channel' => SalesChannel::WEBSITE]); $o->refresh();
    if ($clearing) {
        // أوّلُ ترحيلٍ لبيعة الموقع: مدينُه «Paymob تحت التسوية»
        $was = JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $o->id)->pluck('id'); DB::table('journal_lines')->whereIn('journal_entry_id', $was)->delete(); DB::table('journal_entries')->whereIn('id', $was)->delete();
        Books::recordSale($o);
        if (! Books::heldByPaymob($o)) { fwrite(STDERR, "c8-$key: لم يُدَن مالُه عند Paymob\n"); exit(1); }
    }
    if ($paid) { StorePaymentIntent::create(['business_id' => 1, 'reference' => 'C8-'.$key, 'payload' => [], 'amount' => $o->total, 'status' => StorePaymentIntent::PAID, 'provider_order_id' => '9'.$o->id, 'provider_transaction_id' => '8'.$o->id, 'order_id' => $o->id, 'paid_at' => $o->created_at]); }
    return $o;
};
$site('w-pay', [[$box, 3], [$P['loose'], 1]], true, true); $site('w-rich', [[$mixed, 3, $toy], [$box, 1]], true, true);
$site('w-bank', [[$box, 3], [$P['loose'], 1]], true, false); // رُحّلت إلى البنك قبل حساب التسوية
$site('w-door', [[$box, 3], [$P['loose'], 1]], false, false); // دُفعت عند الباب بالشبكة: لا نيّةَ لها
// إضافةٌ مخزونُها قطعةُ بوتيك: مستحقُّها على صفّ الإضافة
$charm = Addon::create(['business_id' => 5, 'name' => 'C8 تعليقة فضّة', 'price' => 9, 'active' => true, 'inventory_product_id' => $silver->id, 'inventory_quantity' => 1]);
if (method_exists($charm, 'products')) { $charm->products()->syncWithoutDetaching([$rose->id]); }
$put('b-charm', 'خرج للتوصيل', [[$rose, 1, ['addons' => [['addon_id' => $charm->id, 'qty' => 2]]]], [$rose, 2], [$pair, 1]]);
// أزواجٌ تردّ إلى الرفوف نفسِها بترتيبٍ معكوس (c8/deadlocks.mjs): صنفان، وموادُّ تنسيق، وإضافةٌ وحدها وصنف، ووصفةٌ وصنف؛ وبيعةٌ بنقاطٍ لا رفَّ لها
$arranged = fn (array $of) => [null, 1, ['custom' => ['template_id' => $template->id, 'mode' => 'value', 'price' => 9.5, 'base_value' => 9.5, 'components' => array_map(fn ($p) => ['product_id' => $p->id, 'quantity' => 2, 'restockable' => true], $of)]]]; $lonely = [null, 3, ['addon_id' => $bear->id, 'name' => 'C8 دبدوب']];
foreach (['items' => [[$box, 1], [$stem, 1]], 'addon' => [$lonely, [$stem, 1]], 'recipe' => [[$mixed, 1], [$box, 1]]] as $k => $of) { $sell("w-{$k}1", 'مكتمل', $of); $sell("w-{$k}2", 'مكتمل', array_reverse($of)); }
$sell('w-parts1', 'مؤكّد', [$arranged([$stem, $box])]); $sell('w-parts2', 'مؤكّد', [$arranged([$box, $stem])]);
$sell('w-coupon', 'مكتمل', [[$box, 1], [$P['loose'], 1]], ['coupon_code' => 'C8CUT']); // العلبةُ تُردّ قبل الكوبون: كتابتُها البطيئةُ هي ما بين قفل المتجر والكوبون
// ما تكشف به صفحاتُ القراءة شروطَها (c8/mutants_pages.mjs)، والمالُ كلُّه من مسارات Laravel: طلبٌ حُصّلت فاتورتُه نقدًا وفيها إضافةٌ وحدها، وطلبٌ أُلغيت فاتورتُه ثمّ صدرت له أخرى حُصّل بعضُها
$collect = function (string $k, float $amount) use (&$made, $call, $owner, $b1) { $call($owner, 'POST', '/admin/orders/'.$made[$k]->number.'/collect-on-delivery', ['amount' => $amount, 'method' => 'نقدي', 'request_key' => "c8-tie-$k"], $b1); };
$sell('w-cash', 'مؤكّد', [[$box, 1], $lonely], ['credit' => true, 'paid_now' => 0]); $collect('w-cash', (float) $made['w-cash']->total);
$sell('w-rebill', 'مؤكّد', [[$box, 2]], ['credit' => true, 'paid_now' => 0]); $voided = App\Models\CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($made['w-rebill']->id))->firstOrFail();
$call($owner, 'POST', "/admin/customer-invoices/{$voided->id}/cancel", ['reason' => 'خطأ'], $b1); $collect('w-rebill', 2.1);
// آجلٌ بتنسيقٍ حقولُه مملوءة: تُكتب في بنود فاتورته
$sell('w-arr', 'مؤكّد', [[null, 1, ['custom' => ['template_id' => $template->id, 'mode' => 'value', 'price' => 9.5, 'base_value' => 9.5, 'fields' => [['field_id' => $colour->id, 'value' => [$red->id, $white->id]], ['field_id' => $secret->id, 'value' => 'همسة']]]]]], ['credit' => true, 'paid_now' => 0]);
// باقةُ بوتيكٍ فيها مادّةٌ للمحلّ بتكلفة: تكلفةُ البند منهما
$ribbon = $product(5, 'C8 شريط البوّابة', 1); $ribbon->update(['cost' => 2]); $bouquet('C8 باقةٌ وشريط', 28, [[$silver, 1], [$ribbon, 1]]);
// صنفٌ أقدمُ من مادّة وصفته: يُقفل قبلها، ومن نسيه قفل المادّةَ أوّلًا (c8/deadlocks.mjs)
$elder = $product(1, 'C8 باقةٌ أقدمُ من مادّتها', 5); $newer = $make('C8 مادّةٌ أحدث', 1, ['cost' => 0.2, 'quantity' => 60]); App\Models\RecipeItem::create(['business_id' => 1, 'product_id' => $elder->id, 'component_product_id' => $newer->id, 'quantity' => 2, 'wastage_percent' => 0]);
