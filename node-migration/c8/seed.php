<?php

// C8 — طلباتُ القسم ونقاطُ عملائه من مسارات Laravel نفسها (الصندوق، التعليق، نقلُ الحال، تصحيحُ النقاط): فالقيودُ والحركاتُ والنقاطُ حقيقيّة.
// كلُّ طلبٍ يُعرف بـclient_uuid ‏‎c8-<مفتاح>‎؛ وc8/world.mjs يصفه بعدها (الموعد، المستلِم، البطاقة…) ولا يمسّ مبلغًا ولا حالًا ولا نقطة.
//   php c8/seed.php     بعد بذور C2 (bash c2/db.sh seed) وقبل servers.sh start أو معه؛ يخرج بـ3 إن بُذرت القاعدة من قبل
require dirname(__DIR__).'/t4/boot.php';

use App\Models\{Addon, Branch, Business, Customer, CustomOrderField, CustomOrderTemplate, Order, Product, User};
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\{Auth, Cache, DB};

if (Order::where('client_uuid', 'like', 'c8-%')->exists()) { fwrite(STDERR, "c8 seed: القاعدة مبذورة من قبل\n"); exit(3); }
if (! Business::find(7)) { fwrite(STDERR, "c8 seed: بذورُ C2 غائبة\n"); exit(2); }
config(['session.driver' => 'array', 'cache.default' => 'array', 'app.debug' => true]);
Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']);
$http = app(Illuminate\Contracts\Http\Kernel::class);
$calls = 0;
$call = function (User $u, string $method, string $uri, array $data = [], ?int $branch = null) use ($http, &$calls) {
    Cache::flush(); app()->forgetScopedInstances(); Auth::guard('web')->setUser($u->fresh()); $calls++;
    $json = str_starts_with($uri, '/pos');
    $r = Request::create($uri, $method, $data, [], [], ['HTTP_ACCEPT' => $json ? 'application/json' : 'text/html', 'HTTP_REFERER' => config('app.url').'/admin/app', 'REMOTE_ADDR' => '127.0.0.1']);
    $s = app('session')->driver(); $s->flush(); $s->start(); if ($branch) { $s->put('current_branch', $branch); }
    $res = $http->handle($r); $toast = $s->get('toast'); $errors = $s->get('errors');
    if ($res->getStatusCode() >= 400 || $errors || (is_array($toast) && ($toast['type'] ?? '') === 'danger')) {
        fwrite(STDERR, "REFUSED $method $uri ".$res->getStatusCode().' '.json_encode([$toast, $errors, $json ? json_decode($res->getContent(), true)['message'] ?? null : null, $res->exception?->getMessage()], JSON_UNESCAPED_UNICODE)."\n"); exit(1);
    }
    return $res;
};
$user = fn (string $k) => User::where('email', $k.'@poc.test')->firstOrFail();
$owner = $user('admin_a'); $ownerB = $user('admin_b'); $ownerE = $user('admin_e');
[$b1, $b2] = Branch::where('business_id', 1)->orderBy('id')->limit(2)->pluck('id')->all(); $bb = Branch::where('business_id', 2)->orderBy('id')->value('id');

// المتجر 5 بلا ضريبةٍ ولا نقاطٍ ولا سياسةٍ محاسبيّة، أيًّا كان من بذره قبلنا (C2 يشغّلها كلَّها: seed_saud.php). في لقطتنا وحدها، و`db.sh restore` يعيدها.
DB::table('settings')->where('business_id', 5)->where(fn ($q) => $q->whereIn('key', ['vat_enabled', 'vat_rate', 'vat_number', 'pay_credit', 'pay_card'])->orWhere('key', 'like', 'loyalty\_%')->orWhere('key', 'like', 'accounting\_policy.%'))->delete();

// ───── C8_POLICIES (c8/policies.mjs): السياساتُ مشغَّلةٌ في متجرَي القسم من أوّل السنة، والبوتيكاتُ مصنَّفةٌ بجواب المالك كما في اختبارات Laravel ─────
if ($policies = array_filter(explode(',', (string) getenv('C8_POLICIES')))) {
    foreach ([1, 5] as $bid) { foreach ($policies as $key) {
        if (! App\Support\AccountingPolicies::available($key)) { fwrite(STDERR, "c8 seed: $key مغلقةٌ في السجلّ\n"); exit(2); }
        DB::table('settings')->insert(['business_id' => $bid, 'key' => App\Support\AccountingPolicies::PREFIX.$key, 'value' => '2026-01-01T00:00:00+04:00', 'created_at' => now(), 'updated_at' => now()]);
    } }
    App\Models\Boutique::saving(function (App\Models\Boutique $b) {
        if ($b->contract_ref !== null) { return; }
        $b->classificationEffectiveFrom = '2000-01-01'; $own = $b->presentation === App\Models\Boutique::CLASS_PRINCIPAL;
        foreach (['accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q6'] as $q) { $b->{$q} = App\Models\Boutique::YES; }
        $b->accrual_q4 = $b->accrual_q5 = $own ? App\Models\Boutique::NO : App\Models\Boutique::YES; $b->contract_ref = 'ع 1'; $b->accrual_signoff_ref = $own ? 'اعتماد 1' : null; $b->refreshClassification();
    });
}

// ───── ما لا مالَ فيه: أصنافٌ لا تُعدّ مخزونًا، وإضافةٌ، وقالب، وعملاء ─────
$product = fn (int $bid, string $name, float $price, array $more = []) => Product::create(['business_id' => $bid, 'name' => $name, 'price' => $price, 'cost' => 0, 'quantity' => 0, 'tracks_stock' => false, 'active' => true, 'sku' => 'C8-'.substr(md5($name.$bid), 0, 6)] + $more);
$P = ['flower' => $product(1, 'C8 وردة', 1.5), 'card' => $product(1, 'C8 بطاقة هديّة', 0.5, ['is_gift_card' => true]), 'gone' => $product(1, 'C8 صنفٌ حُذف', 2), 'loose' => $product(1, 'C8 خدمة', 3), 'foreign' => $product(1, 'C8 صنفٌ انتقل', 1), 'dear' => $product(1, 'C8 غالٍ', 1234.5), 'theirs' => $product(2, 'C8 صنف الجار', 2)];
$addon = Addon::create(['business_id' => 1, 'name' => 'C8 شمعة', 'name_en' => 'C8 Candle', 'price' => 1, 'active' => true]);
if (method_exists($addon, 'products')) { $addon->products()->syncWithoutDetaching([$P['flower']->id]); }
$template = CustomOrderTemplate::create(['business_id' => 1, 'name' => 'C8 باقة', 'name_en' => 'C8 Bouquet', 'modes' => ['value', 'budget'], 'default_mode' => 'value', 'allow_components' => true, 'allow_addons' => true, 'active' => true]);
$colour = $template->fields()->create(['label' => 'اللون', 'label_en' => 'Colour', 'type' => CustomOrderField::MULTI_SELECT, 'sort_order' => 0, 'active' => true]);
$red = $colour->options()->create(['label' => 'أحمر', 'label_en' => 'Red', 'active' => true]); $white = $colour->options()->create(['label' => 'أبيض', 'active' => true]);
$secret = $template->fields()->create(['label' => 'سرّ', 'type' => CustomOrderField::SHORT_TEXT, 'internal' => true, 'sort_order' => 1, 'active' => true]);
$person = fn (int $bid, string $key, array $more = []) => Customer::create(['business_id' => $bid, 'name' => 'عميل '.$key, 'language' => 'ar'] + $more);
$full = $person(1, 'كامل', ['name_en' => 'Full', 'phone' => '91230001', 'allow_credit_sales' => true]);
$gone = $person(1, 'محذوف', ['phone' => '91230009']);
$next = $person(2, 'جار', ['phone' => '91230077']);

// ───── البيعُ من الصندوق ثمّ النقلُ بين الأحوال من صفحة الطلب ─────
$PATH = ['جديد' => [], 'مؤكّد' => ['مؤكّد'], 'قيد التجهيز' => ['قيد التجهيز'], 'جاهز' => ['مؤكّد', 'جاهز'], 'خرج للتوصيل' => ['مؤكّد', 'جاهز', 'خرج للتوصيل'], 'تم التسليم' => ['مؤكّد', 'جاهز', 'خرج للتوصيل', 'تم التسليم'], 'تعذّر التوصيل' => ['مؤكّد', 'جاهز', 'خرج للتوصيل', 'تعذّر التوصيل'], 'تم الاستلام' => ['مؤكّد', 'جاهز', 'تم الاستلام'], 'ملغي' => ['ملغي']];
$made = [];
$sell = function (string $key, string $status, array $lines, array $more = [], ?User $by = null, ?int $branch = null) use (&$made, $call, $owner, $b1, $full, $PATH) {
    $by ??= $owner; $branch ??= $b1; $prepared = $status !== 'مكتمل';
    $items = array_map(fn ($l) => ['id' => $l[0]?->id, 'name' => $l[0]?->name ?? 'C8 تنسيق', 'qty' => $l[1]] + ($l[2] ?? []), $lines);
    $flower = $prepared ? ['fulfillment_type' => 'delivery', 'scheduled_for' => Carbon::now()->addDays(3)->format('Y-m-d H:i'), 'recipient_name' => 'مستلِم', 'recipient_phone' => '90001000', 'delivery_address' => 'مسقط'] : [];
    $call($by, 'POST', '/pos/checkout', $more + $flower + ['items' => $items, 'payment_method' => 'نقدي', 'client_uuid' => 'c8-'.$key, 'customer_id' => $full->id, 'customer' => $full->name], $branch);
    $o = Order::where('client_uuid', 'c8-'.$key)->firstOrFail();
    foreach ($PATH[$status] ?? [] as $to) { $call($by, 'POST', '/admin/orders/'.$o->number.'/status', ['status' => $to]); }
    $o->refresh(); if ($o->status !== $status) { fwrite(STDERR, "c8-$key: {$o->status} لا $status\n"); exit(1); }
    return $made[$key] = $o;
};
$one = [[$P['dear'], 1]];
foreach (['new' => 'جديد', 'confirmed' => 'مؤكّد', 'prep' => 'قيد التجهيز', 'ready' => 'جاهز', 'out' => 'خرج للتوصيل', 'delivered' => 'تم التسليم', 'picked' => 'تم الاستلام', 'done' => 'مكتمل', 'cancelled' => 'ملغي',
    'nobranch' => 'تم التسليم', 'recipient' => 'جاهز', 'giftready' => 'جاهز', 'gift' => 'جديد', 'giftknown' => 'جديد', 'notgift' => 'جديد', 'giftnomode' => 'جديد', 'giftnophone' => 'جديد', 'noticed' => 'جاهز', 'token' => 'تم التسليم', 'delivery' => 'مؤكّد'] as $k => $s) { $sell($k, $s, $one); }
$sell('b2', 'جاهز', $one, [], null, $b2); $sell('b2done', 'مكتمل', $one, [], null, $b2);
$sell('nophone', 'تم التسليم', $one, ['customer_id' => null, 'customer' => 'زائر']);
$sell('gonecustomer', 'جاهز', $one, ['customer_id' => $gone->id, 'customer' => $gone->name]); $gone->delete();
foreach (['written', 'halfwritten', 'allwritten'] as $k) { $sell($k, 'مكتمل', $k === 'halfwritten' ? [[$P['flower'], 1], [$P['loose'], 1]] : [[$P['flower'], 1]]); }
$sell('foreignitem', 'مكتمل', [[$P['foreign'], 1]]);
$sell('neighbour', 'جديد', [[$P['theirs'], 1]], ['customer_id' => $next->id, 'customer' => $next->name], $ownerB, $bb);
$candle = ['addons' => [['addon_id' => $addon->id, 'qty' => 1]]]; $lines = [[$P['flower'], 2]];
$sell('p-late', 'قيد التجهيز', [[$P['flower'], 2, $candle + ['note' => 'بلا شوك']]]); $sell('p-today', 'جاهز', [[$P['flower'], 1, $candle]]);
$sell('p-soon', 'جديد', [[$P['card'], 1, ['note' => 'أيّ نصّ']], [$P['gone'], 1, ['note' => 'أهلًا']], [$P['loose'], 1, ['note' => 'كلّ عام وأنتم بخير']], [$P['flower'], 1, ['note' => 'أهلًا']], [$P['loose'], 1, ['note' => 'غيره']], [$P['foreign'], 1]], ['customer_id' => null, 'customer' => 'زائر']);
$sell('p-tomorrow', 'خرج للتوصيل', $lines, [], null, $b2); $sell('p-later', 'تعذّر التوصيل', $lines);
$sell('p-nodate', 'مؤكّد', [
    [null, 1, ['custom' => ['template_id' => $template->id, 'mode' => 'value', 'price' => 9.5, 'base_value' => 9.5, 'fields' => [['field_id' => $colour->id, 'value' => [$red->id, $white->id]], ['field_id' => $secret->id, 'value' => 'همسة']], 'components' => [['product_id' => $P['flower']->id, 'quantity' => 3.5], ['product_id' => $P['loose']->id, 'quantity' => 1]]]]],
    [null, 1, ['custom' => ['mode' => 'value', 'price' => 4, 'flower_value' => 4, 'colors' => ['أحمر', 'أصفر'], 'packaging_label' => 'كرافت', 'florist_notes' => 'رطّبها']]],
]);
foreach (['p-odd' => 'مؤكّد', 'p-noprep' => 'مؤكّد', 'p-closed' => 'تم الاستلام', 'p-cancelled' => 'ملغي', 'p-pdf' => 'مؤكّد', 'p-missing' => 'مؤكّد', 'p-plaincard' => 'مؤكّد'] as $k => $s) { $sell($k, $s, $lines); }
$sell('p-png', 'تم الاستلام', $lines, [], null, $b2);
foreach (['p-credit' => $b1, 'p-creditwalk' => $b1, 'p-creditb2' => $b2] as $k => $b) { $sell($k, 'مؤكّد', $lines, ['credit' => true, 'paid_now' => 0], null, $b); }
$sell('p-neighbour', 'جديد', [[$P['theirs'], 1]], ['customer_id' => $next->id, 'customer' => $next->name], $ownerB, $bb);
foreach (['held', 'p-held'] as $k) {
    $call($owner, 'POST', '/pos/hold', ['items' => [['id' => $P['flower']->id, 'name' => $P['flower']->name, 'qty' => 1]], 'customer' => $full->name], $b1);
    Order::where('business_id', 1)->where('is_held', true)->latest('id')->first()->forceFill(['client_uuid' => 'c8-'.$k])->save();
}
$P['gone']->update(['image' => 'products/gone.jpg']); $P['gone']->delete(); $P['foreign']->update(['business_id' => 2, 'image' => 'products/theirs.jpg', 'is_gift_card' => true]);

// ───── فواتيرُ عملاءَ لا تغطّي طلبًا: لكلّ مهمّة تجهيزٍ فاتورتُها ─────
$bill = fn (User $by, Customer $c, float $price, int $branch) => $call($by, 'POST', '/admin/customer-invoices', ['customer_id' => $c->id, 'issue' => true, 'payment_method' => 'آجل', 'branch_id' => $branch, 'items' => [['description' => 'C8 خدمة', 'quantity' => 1, 'unit_price' => $price]]], $branch);
// ───── طلباتٌ تُلغى: ما يُردّ منها إلى الرفّ والدفتر والنقاط والكوبون ─────
$make = function (string $name, float $price, array $more = [], ?int $at = null) use ($call, $owner, $b1) { $call($owner, 'POST', '/admin/products', ['name' => $name, 'price' => $price, 'sku' => null, 'barcode' => null, 'category_id' => null] + $more + ['tracks_stock' => true], $at ?? $b1); return Product::where('business_id', 1)->where('name', $name)->firstOrFail(); };
$stem = $make('C8 ساق', 1, ['cost' => 0.4, 'quantity' => 500]); $box = $make('C8 علبة', 3, ['cost' => 1.25, 'quantity' => 100]);
$rich = $make('C8 باقةٌ بوصفة', 12, ['tracks_stock' => false, 'composition' => ['variants' => [['name' => 'كبير', 'name_en' => null, 'sku' => null, 'price' => 20], ['name' => 'وسط', 'name_en' => null, 'sku' => null, 'price' => 15]], 'recipe' => [['component_product_id' => $stem->id, 'quantity' => 2.35, 'wastage_percent' => 7], ['component_product_id' => $box->id, 'quantity' => 0.5], ['component_product_id' => $stem->id, 'quantity' => 5.2, 'variant_index' => 0]]]]);
$mixed = $make('C8 تشكيلة', 7, ['tracks_stock' => false, 'composition' => ['recipe' => [['component_product_id' => $stem->id, 'quantity' => 1.15, 'wastage_percent' => 7]]]]);
[$big, $middle] = $rich->variants()->orderBy('id')->pluck('id')->all();
$bear = Addon::create(['business_id' => 1, 'name' => 'C8 دبدوب', 'price' => 2, 'active' => true, 'inventory_product_id' => $box->id, 'inventory_quantity' => 0.4]);
App\Models\Coupon::create(['business_id' => 1, 'code' => 'C8CUT', 'type' => 'نسبة', 'value' => 10, 'active' => true, 'per_customer_limit' => 5, 'per_customer_since' => now()]);
DB::table('businesses')->whereIn('id', [1, 5])->update(['order_notes_and_edits_enabled' => true]);
$fixed = fn (int $n) => [null, $n, ['custom' => ['template_id' => $template->id, 'mode' => 'value', 'price' => 9.5, 'base_value' => 9.5, 'components' => [['product_id' => $stem->id, 'quantity' => 3.5, 'restockable' => false], ['product_id' => $box->id, 'quantity' => 1.3, 'restockable' => true], ['product_id' => $stem->id, 'quantity' => 2.2, 'restockable' => true]]]]];
$toy = ['addons' => [['addon_id' => $bear->id, 'qty' => 3]]];
$sell('s-box', 'مكتمل', [[$box, 3]], ['coupon_code' => 'C8CUT']); $far = $make('C8 علبةُ الفرع', 4, ['cost' => 2, 'quantity' => 30], $b2); $sell('s-boxb2', 'جاهز', [[$far, 2]], [], null, $b2);
$sell('s-rich', 'مؤكّد', [[$mixed, 3, $toy], [$rich, 2, ['variant_id' => $big]], [$rich, 1, ['variant_id' => $middle]], [$box, 1, $toy]]);
$sell('s-twotoy', 'مكتمل', [[null, 1, ['addon_id' => $bear->id, 'name' => 'C8 دبدوب']], [null, 1, ['addon_id' => $bear->id, 'name' => 'C8 دبدوب آخر']]]); $sell('s-toy', 'مكتمل', [[null, 3, ['addon_id' => $bear->id, 'name' => 'C8 دبدوب']]]); $sell('s-fixed', 'مؤكّد', [$fixed(2), [$box, 2]]);
$sell('s-after', 'مكتمل', [[$box, 2]]); $sell('s-back', 'مكتمل', [[$box, 4]]); $sell('s-gone', 'مكتمل', [[$box, 1], [$P['loose'], 1]]);
$edit = function (string $k, int $q, array $more) use (&$made, $call, $owner, $b1) { $call($owner, 'PUT', '/admin/orders/'.$made[$k]->number.'/items/'.$made[$k]->items()->value('id'), ['quantity' => $q, 'reason' => 'زاد واحدة'] + $more, $b1); };
$edit('s-after', 3, ['settle' => 'due']); $call($owner, 'POST', '/admin/orders/'.$made['s-after']->number.'/balance', ['payment_method' => 'نقدي', 'reason' => 'دفع الباقي'], $b1); $edit('s-back', 2, ['settle' => 'refunded', 'payment_method' => 'نقدي']);
// ما تعرضه اللوحةُ من أحوال الدفع: باقٍ عليه، ومردودٌ بعضُه، وشيكٌ لم يُحصَّل
foreach (['q-due', 'q-part'] as $k) { $sell($k, 'مؤكّد', [[$box, 3]]); } $edit('q-due', 4, ['settle' => 'due']); $edit('q-part', 1, ['settle' => 'refunded', 'payment_method' => 'نقدي']);
$sell('q-cheque', 'مؤكّد', [[$box, 2]], ['credit' => true, 'paid_now' => 0]); $held = App\Models\CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($made['q-cheque']->id))->firstOrFail();
$call($owner, 'POST', '/admin/customer-payments', ['request_key' => (string) Illuminate\Support\Str::uuid(), 'customer_id' => $full->id, 'customer_invoice_id' => $held->id, 'amount' => (float) $held->total, 'method' => 'شيك', 'cheque_number' => '77', 'cheque_due_at' => now()->addDays(20)->toDateString()], $b1);
$sell('q-addon', 'مؤكّد', [[$P['flower'], 2, $candle], [$box, 1, $toy]], ['credit' => true, 'paid_now' => 0]);
// آجلٌ خُصم منه وسُمّي الخصمُ عنه: الإشعارُ وقيدُه من مسارهما، والرابطُ وحده يُدرج لأنّ سياسةَ تسميته (‎boutique_order_scoped_notes‎) غيرُ متاحةٍ بعد؛ فيُلغى الطلبُ بقيدٍ معكوسٍ إلّا ما خُصم (‎Ledger::reversePartly‎)
foreach (['q-cut' => 1.05, 'q-cutall' => 6.3] as $k => $off) {
    $sell($k, 'مؤكّد', [[$box, 2]], ['credit' => true, 'paid_now' => 0]); $its = App\Models\CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($made[$k]->id))->firstOrFail();
    $call($owner, 'POST', "/admin/customer-invoices/{$its->id}/credit-note", ['amount' => $off, 'tax_amount' => round($off / 21, 3), 'reason' => 'خصم', 'basis' => App\Models\CustomerCreditNote::DISCOUNT, 'token' => "c8-$k"], $b1);
    $note = $its->creditNotes()->firstOrFail(); DB::table('customer_credit_note_orders')->insert(['business_id' => 1, 'customer_credit_note_id' => $note->id, 'customer_invoice_id' => $its->id, 'order_id' => $made[$k]->id, 'mode' => 'issue', 'amount' => $note->amount, 'tax_amount' => $note->tax_amount, 'reason' => 'خصم', 'linked_by' => $owner->id, 'created_at' => now(), 'updated_at' => now()]);
}
foreach (range(1, 14) as $i) { $bill($owner, $full, 10 + $i, $b1); }
// سنداتُ القسم نفسِه، ريالٌ على كلّ فاتورةٍ منها: عليها تُعلَّق روابطُ الدفع في world.mjs فلا تمسّ سنداتِ بذور غيرنا
foreach (App\Models\CustomerInvoice::where('customer_id', $full->id)->whereDoesntHave('orders')->orderBy('id')->limit(12)->get() as $i => $mine) {
    $call($owner, 'POST', '/admin/customer-payments', ['request_key' => "c8-link-$i", 'customer_id' => $full->id, 'customer_invoice_id' => $mine->id, 'amount' => 1 + $i / 10, 'method' => 'بطاقة'], $b1);
}

// ───── النقاط: من باب تصحيحها، إلى رصيدٍ معلوم ─────
$balance = function (User $by, Customer $c, int $want) use ($call) {
    $d = $want - (int) $c->fresh()->points;
    if ($d !== 0) { $call($by, 'POST', "/admin/customers/{$c->id}/points-adjust", ['direction' => $d > 0 ? 'add' : 'deduct', 'points' => abs($d), 'reason' => 'رصيد اختبار']); }
    if ((int) $c->fresh()->points !== $want) { fwrite(STDERR, "رصيد {$c->name}\n"); exit(1); }
};
$balance($owner, $full, 120); $balance($ownerB, $next, 50);

// ───── بوّابةُ العملاء (المتجر 5): زبونٌ له مشترياتٌ ونقاطٌ بأنواع حركاتها، وزبونان برقمٍ واحد ─────
$be = Branch::where('business_id', 5)->orderBy('id')->value('id') ?? Branch::create(['business_id' => 5, 'name' => 'فرع البوّابة'])->id;
$rose = $product(5, 'C8 وردة البوّابة', 2.5); $member = Customer::create(['business_id' => 5, 'name' => 'زبون داخل', 'phone' => '95550002', 'language' => 'ar']); $balance($ownerE, $member, 400);
$twin = fn (string $n) => Customer::create(['business_id' => 5, 'name' => $n, 'phone' => '95550077', 'language' => 'en']); $older = $twin('توأم قديم'); $newer = $twin('توأم أحدث');
$old = Carbon::now();
foreach (range(1, 13) as $i) {
    Carbon::setTestNow($old->copy()->subDays(40 - 3 * $i)->setTime(9 + $i % 8, 5 * $i % 60));
    $sell('m'.$i, 'مكتمل', [[$rose, $i]], ['customer_id' => $member->id, 'customer' => $member->name] + (in_array($i, [5, 9], true) ? ['redeem_points' => 100] : []), $ownerE, $be);
}
Carbon::setTestNow($old->copy()->subDays(60)); foreach (range(1, 40) as $i) { $sell('x'.$i, 'مكتمل', [[$rose, 1]], ['customer_id' => $member->id, 'customer' => $member->name], $ownerE, $be); } // فوق سقف الصفحة
Carbon::setTestNow($old->copy()->subDays(2)); $member->update(['allow_credit_sales' => true]); $sell('mcredit', 'مكتمل', [[$rose, 2]], ['customer_id' => $member->id, 'customer' => $member->name, 'credit' => true, 'paid_now' => 0], $ownerE, $be); // تغطّيها فاتورة
$bill($ownerE, $member, 30, $be); $call($ownerE, 'POST', '/admin/customer-invoices/'.App\Models\CustomerInvoice::where('customer_id', $member->id)->latest('id')->value('id').'/credit-note', ['amount' => 4.5, 'tax_amount' => 0, 'reason' => 'تصحيح', 'basis' => App\Models\CustomerCreditNote::ERROR, 'token' => 'c8-credit'], $be); Carbon::setTestNow($old);
$call($ownerE, 'DELETE', '/admin/orders/'.$made['m5']->number, [], $be); // تُردّ نقاطُه المستبدَلة وتُسحب المكتسبة
$sell('twin1', 'مكتمل', [[$rose, 1]], ['customer_id' => $newer->id, 'customer' => $newer->name], $ownerE, $be); Carbon::setTestNow($old->copy()->subDays(90)); $sell('twin2', 'مكتمل', [[$rose, 1]], ['customer_id' => $older->id, 'customer' => $older->name], $ownerE, $be); Carbon::setTestNow();
require __DIR__.'/seed_boutique.php';
require __DIR__.'/seed_rest.php';
$off = DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')->where('e.posted', true)->whereIn('e.business_id', [1, 2, 5])->selectRaw('sum(l.debit) - sum(l.credit) as d')->value('d');
if (abs((float) $off) > 0.0005) { fwrite(STDERR, "الميزان: $off\n"); exit(1); }
echo 'c8 seed: '.(count($made) + 2)." طلبًا، $calls طلب HTTP، والدفترُ متوازن\n";
