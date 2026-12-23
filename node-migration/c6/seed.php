<?php

// C6 بند ٢ — بياناتٌ اصطناعيّة لقسم الفواتير في القاعدة المعزولة وحدها. الكتابةُ كلُّها بمسارات Laravel نفسها داخل العمليّة والزمنُ مُسافَرٌ به،
// فالأرقامُ والقيودُ والحركاتُ حقيقيّة ولا صفَّ دفترٍ يُدرَج باليد؛ والبياناتُ الأمّ (أصناف، عملاء، حساب بنك) بالنماذج.
// يشغّله c6/world.mjs داخل لقطةٍ تُستعاد. يطبع خريطة المعرّفات JSON.
require dirname(__DIR__).'/t4/boot.php';

use App\Models\{Addon, BankAccount, Branch, BranchStock, Business, Currency, Customer, CustomerInvoice, CustomerPayment, DeliveryNote, Product, Project, Quotation, Setting, User};
use App\Support\Ledger;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\{Auth, Cache, DB};

if (Product::where('sku', 'like', 'C6-%')->exists()) { fwrite(STDERR, "c6 seed: القاعدة مبذورة من قبل\n"); exit(3); }
config(['session.driver' => 'array', 'cache.default' => 'array', 'app.debug' => true]);
Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']);
$http = app(Illuminate\Contracts\Http\Kernel::class);
$now0 = Carbon::now();
$at = fn (string|Carbon $when) => Carbon::setTestNow(is_string($when) ? Carbon::parse($when) : $when);
/** يومٌ قبل اليوم بـ$n */
$ago = fn (int $n) => $now0->copy()->subDays($n)->toDateString();

/** طلبٌ حقيقيّ داخل العمليّة؛ الرفضُ يوقف البذر */
$call = function (User $u, string $method, string $uri, array $data = []) use ($http) {
    Cache::flush(); app()->forgetScopedInstances(); Auth::guard('web')->setUser($u->fresh());
    $r = Request::create($uri, $method, $data, [], [], ['HTTP_ACCEPT' => 'text/html', 'HTTP_REFERER' => config('app.url').'/admin/app', 'REMOTE_ADDR' => '127.0.0.1']);
    $s = app('session')->driver(); $s->flush(); $s->start();
    $res = $http->handle($r); $errors = $s->get('errors'); $toast = $s->get('toast');
    if ($res->getStatusCode() >= 400 || $errors || (is_array($toast) && ($toast['type'] ?? '') === 'danger')) {
        fwrite(STDERR, "REFUSED $method $uri ".$res->getStatusCode().' '.json_encode([$errors, $toast, isset($res->exception) ? $res->exception->getMessage() : null], JSON_UNESCAPED_UNICODE)."\n"); exit(1);
    }
};
$last = fn (string $model, int $bid = 1) => $model::where('business_id', $bid)->latest('id')->firstOrFail();
$user = fn (string $k) => User::where('email', $k.'@poc.test')->firstOrFail();
[$owner, $ownerB, $books] = [$user('admin_a'), $user('admin_b'), $user('accountant_a')];
$id = [];

$at($ago(200).' 09:00:00');
$set = fn (?int $bid, array $kv) => array_map(fn ($k, $v) => Setting::updateOrCreate(['business_id' => $bid, 'key' => $k], ['value' => $v]), array_keys($kv), $kv);
$set(1, ['vat_enabled' => '1', 'vat_rate' => '5', 'pay_credit' => '1', 'pay_bank_transfer' => '1', 'pay_card' => '1', 'pay_cheque' => '1']);
$set(2, ['vat_enabled' => '0', 'pay_credit' => '1']);
foreach ([1, 2] as $bid) {
    Ledger::ensureSystemAccounts($bid);
    Currency::firstOrCreate(['business_id' => $bid, 'code' => 'OMR'], ['name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
}
$branches = Branch::where('business_id', 1)->orderBy('id')->get(); [$b1, $b2] = [$branches[0], $branches[1]];

// ── أصناف: ضريبةٌ خاصّة، وكلفةٌ بكسور، وما لا يُعدّ، وما لم يُوزَّع على فرع، ومحذوف ──
$p = [];
foreach ([['ROSE', 'باقة ورد', '12.500', '5.111', 100, null, []], ['TEN', 'عطر عود', '45.750', '22.125', 40, 10, []], ['ZERO', 'بطاقة معفاة', '0.500', '0.200', 60, 0, []], ['SERVICE', 'خدمة تنسيق', '7.000', '3.000', 0, null, ['tracks_stock' => false]],
    ['LOOSE', 'صنف لم يُوزَّع', '2.335', '1.111', 9, null, []], ['FEW', 'صنف قليل', '3.000', '1.000', 2, null, []], ['OFF', 'صنف متوقّف', '9.000', '4.000', 5, null, ['active' => false]], ['DEAD', 'صنف محذوف', '8.000', '2.000', 5, null, []]] as [$sku, $name, $price, $cost, $qty, $tax, $more]) {
    $p[$sku] = Product::create(['business_id' => 1, 'sku' => 'C6-'.$sku, 'name' => $name, 'price' => $price, 'cost' => $cost, 'quantity' => $qty, 'alert_qty' => 1, 'tax' => $tax, 'active' => true] + $more);
    if (! in_array($sku, ['LOOSE', 'SERVICE'])) { foreach ([[$b1, intdiv($qty, 2)], [$b2, $qty - intdiv($qty, 2)]] as [$b, $q]) { BranchStock::create(['business_id' => 1, 'branch_id' => $b->id, 'product_id' => $p[$sku]->id, 'quantity' => $q]); } }
}
$p['OTHER'] = Product::create(['business_id' => 2, 'sku' => 'C6-OTHER', 'name' => 'صنف الجار', 'price' => '4.000', 'cost' => '1.500', 'quantity' => 30, 'alert_qty' => 1, 'active' => true]);
$addon = Addon::create(['business_id' => 1, 'name' => 'بطاقة إهداء', 'price' => '1.250', 'active' => true]);

// ── عملاء ──
$c = [];
foreach ([['hotel', 1, ['name' => 'فندق الواحة', 'legal_name' => 'شركة فندق الواحة ش.م.م', 'contact_person' => 'أحمد', 'phone' => '91000001', 'payment_terms_days' => 30, 'tax_number' => 'OM1000', 'commercial_registration' => '12345', 'billing_address' => 'مسقط، الخوير', 'department' => 'المشتريات']],
    ['plain', 1, ['name' => 'إدارة المدرسة', 'phone' => '91000002', 'address' => 'صحار']], ['gone', 1, ['name' => 'عميل سيُحذف', 'phone' => '91000003']], ['idle', 1, ['name' => 'أبو بلا أوراق', 'phone' => '91000004']], ['other', 2, ['name' => 'عميل الجار', 'phone' => '91000005']]] as [$k, $bid, $row]) {
    $c[$k] = Customer::create(['business_id' => $bid] + $row);
}
$bank = BankAccount::create(['business_id' => 1, 'bank_name' => 'بنك اصطناعيّ', 'account_name' => 'متجر أ', 'iban' => 'OM00TEST', 'is_primary' => true]);

// ── مشاريع ──
$project = function (User $u, array $data) use ($call, $last) { $call($u, 'POST', '/admin/projects', $data); return $last(Project::class, $u->business_id); };
$pr = [
    'big' => $project($owner, ['name' => 'توريد 100% للفندق', 'customer_id' => $c['hotel']->id, 'kind' => 'توريد', 'budget' => 1000, 'starts_at' => $ago(180), 'ends_at' => $ago(-60), 'location' => 'مسقط', 'notes' => 'ملاحظة']),
    'free' => $project($owner, ['name' => 'مشروع بلا عميل', 'status' => 'معلّق', 'budget' => 0]),
    'empty' => $project($owner, ['name' => 'أعمال_صيانة', 'customer_id' => $c['plain']->id]),
    'done' => $project($owner, ['name' => 'مشروع مكتمل', 'customer_id' => $c['gone']->id, 'status' => 'مكتمل', 'budget' => 33.333]),
    'void' => $project($owner, ['name' => 'مشروع ملغى', 'status' => 'ملغى']),
    'other' => $project($ownerB, ['name' => 'مشروع الجار', 'customer_id' => $c['other']->id]),
];

// ── عروض أسعار بكلّ حال ──
$line = fn (string $d, $q, $price, array $x = []) => ['description' => $d, 'quantity' => $q, 'unit_price' => $price] + $x;
$quote = function (User $u, Customer $cu, string $day, array $items, array $more = [], ?string $status = null) use ($call, $last, $at) {
    $at($day.' 10:00:00'); $call($u, 'POST', '/admin/quotations', ['customer_id' => $cu->id, 'items' => $items] + $more); $q = $last(Quotation::class, $u->business_id);
    if ($status) { $call($u, 'POST', '/admin/quotations/'.$q->id.'/status', ['status' => $status]); }
    return $q;
};
$q = [
    'draft' => $quote($owner, $c['hotel'], $ago(3), [$line('باقة ورد', 3, 12.335, ['product_id' => $p['ROSE']->id, 'unit' => 'حبة', 'discount' => 1.005]), $line('عطر عود', 1.5, 45.75, ['product_id' => $p['TEN']->id]), $line('توصيل', 1, 2)], ['project_id' => $pr['big']->id, 'subject' => 'عرض توريد', 'terms' => 'شروط', 'notes' => 'ملاحظة العرض']),
    'sent' => $quote($owner, $c['plain'], $ago(2), [$line('خدمة', 2, 10)], ['valid_until' => $ago(-40)], 'مُرسل'),
    'today' => $quote($owner, $c['plain'], $ago(5), [$line('خدمة تنتهي اليوم', 1, 9)], ['valid_until' => $ago(0)]),
    'expired' => $quote($owner, $c['hotel'], $ago(90), [$line('قديم', 1, 77.777)], ['valid_until' => $ago(1)], 'مُرسل'),
    'accepted' => $quote($owner, $c['hotel'], $ago(20), [$line('مقبول بالحبة', 4, 25.25, ['product_id' => $p['ZERO']->id, 'unit' => 'حبة'])], ['project_id' => $pr['big']->id], 'مقبول'),
    'rejected' => $quote($owner, $c['hotel'], $ago(21), [$line('مرفوض', 1, 500)], ['project_id' => $pr['big']->id], 'مرفوض'),
    'gone' => $quote($owner, $c['gone'], $ago(22), [$line('لعميلٍ سيُحذف', 1, 5)]),
    'made' => $quote($owner, $c['hotel'], $ago(23), [$line('سيُفوتر (حبة)', 2, 15.5, ['unit' => 'حبة']), $line('بوحدة', 3, 1.115, ['unit' => 'كغ', 'discount' => 0.5])], ['project_id' => $pr['big']->id]),
    'other' => $quote($ownerB, $c['other'], $ago(4), [$line('عرض الجار', 1, 11)]),
];
for ($i = 0; $i < 18; $i++) { $quote($owner, $i % 2 ? $c['hotel'] : $c['plain'], $ago(60 + $i), [$line('تكرار '.$i, $i + 1, 1.115)], $i % 3 ? [] : ['project_id' => $pr['empty']->id], [null, 'مُرسل', 'مقبول', 'مرفوض'][$i % 4]); }
$at($ago(22).' 12:00:00'); $call($owner, 'POST', '/admin/quotations/'.$q['made']->id.'/convert');

// ── فواتير وتحصيل وإشعارات ──
$invoice = function (User $u, Customer $cu, string $day, array $items, array $more = []) use ($call, $last, $at) {
    $at($day.' 11:00:00'); $call($u, 'POST', '/admin/customer-invoices', $more + ['customer_id' => $cu->id, 'issued_at' => $day, 'issue' => true, 'payment_method' => 'آجل', 'items' => $items]); return $last(CustomerInvoice::class, $u->business_id);
};
$pay = function (CustomerInvoice $i, float $amount, string $day, array $more = []) use ($call, $at, $owner, $last) {
    $at($day.' 13:00:00'); $call($owner, 'POST', '/admin/customer-payments', $more + ['request_key' => (string) Illuminate\Support\Str::uuid(), 'customer_id' => $i->customer_id, 'customer_invoice_id' => $i->id, 'amount' => $amount, 'method' => 'نقدي']); return $last(CustomerPayment::class);
};
$attach = fn (Project $j, CustomerInvoice $i) => $call($owner, 'POST', '/admin/projects/'.$j->id.'/invoices', ['invoice_id' => $i->id]);
$goods = [$line('باقة ورد', 10, 12.5, ['product_id' => $p['ROSE']->id]), $line('عطر عود', 2, 45.75, ['product_id' => $p['TEN']->id]), $line('خدمة تنسيق', 1.5, 7, ['product_id' => $p['SERVICE']->id]), $line('بند حرّ', 3, 1.115), $line('صنف لم يُوزَّع', 4, 2.335, ['product_id' => $p['LOOSE']->id]), $line('صنف قليل', 5, 3, ['product_id' => $p['FEW']->id])];
$i = [
    'late' => $invoice($owner, $c['hotel'], $ago(100), $goods, ['branch_id' => $b2->id, 'due_at' => $ago(1), 'attention_to' => 'سالم']),
    'today' => $invoice($owner, $c['hotel'], $ago(30), [$line('تستحقّ اليوم', 1, 200)], ['due_at' => $ago(0)]),
    'paid' => $invoice($owner, $c['hotel'], $ago(40), [$line('مدفوعة', 2, 50)]),
    'part' => $invoice($owner, $c['hotel'], $ago(10), [$line('جزئيّة', 1, 300.335)]),
    'fresh' => $invoice($owner, $c['plain'], $ago(1), $goods),
    'draft' => $invoice($owner, $c['hotel'], $ago(1), [$line('مسودّة', 1, 20)], ['issue' => false]),
    'dead' => $invoice($owner, $c['hotel'], $ago(9), [$line('ستُلغى', 1, 30)]),
    'bounced' => $invoice($owner, $c['plain'], $ago(50), [$line('بشيك', 1, 60)]),
    'gone' => $invoice($owner, $c['gone'], $ago(15), [$line('لعميلٍ سيُحذف', 1, 12)]),
    'other' => $invoice($ownerB, $c['other'], $ago(3), [$line('فاتورة الجار', 5, 4, ['product_id' => $p['OTHER']->id])]),
];
foreach (['late', 'today', 'paid', 'part', 'draft', 'dead'] as $k) { $attach($pr['big'], $i[$k]); }
$attach($pr['done'], $i['gone']);
// ملغاةٌ على العميل بلا مشروع: لا تُعرض للربط
$loose = $invoice($owner, $c['hotel'], $ago(9), [$line('ملغاةٌ خارج المشاريع', 1, 3)]); $call($owner, 'POST', '/admin/customer-invoices/'.$loose->id.'/cancel', ['reason' => 'خطأ']);
$paid = $pay($i['paid'], 105, $ago(38)); $part = $pay($i['part'], 100.1, $ago(8), ['method' => 'تحويل', 'bank_account_id' => $bank->id]); $void = $pay($i['part'], 50, $ago(7));
$at($ago(6).' 09:00:00'); $call($owner, 'POST', '/admin/customer-payments/'.$void->id.'/cancel', ['reason' => 'سُجّل خطأً']);
$pay($i['late'], 20.555, $ago(5));
$at($ago(5).' 15:00:00'); $call($owner, 'POST', '/admin/customer-invoices/'.$i['part']->id.'/credit-note', ['amount' => 10.5, 'tax_amount' => 0.5, 'reason' => 'تصحيح', 'basis' => App\Models\CustomerCreditNote::ERROR, 'token' => 'c6-cn-1']);
$call($owner, 'POST', '/admin/customer-invoices/'.$i['dead']->id.'/cancel', ['reason' => 'خطأ']);

// ── طلباتُ تصحيحٍ بانتظار الاعتماد ثمّ يُطفأ الاعتمادُ الثنائيّ (يشغّله كلُّ سيناريو يحتاجه) ──
$approver = User::create(['business_id' => 1, 'name' => 'معتمِدٌ مبذور', 'email' => 'c6_seed_approver@poc.test', 'role' => 'cashier', 'status' => 'نشط', 'password' => 'x', 'permissions' => ['orders', 'financialCorrection.approve'], 'permissions_known' => '2027-01']);
$set(1, ['dual_approval_corrections' => '1']); $at($ago(4).' 09:30:00');
$forCancel = $invoice($owner, $c['hotel'], $ago(4), [$line('إلغاؤها ينتظر', 1, 40)]); $forNote = $invoice($owner, $c['plain'], $ago(4), [$line('إشعارُها ينتظر', 2, 25)]);
$call($owner, 'POST', '/admin/customer-invoices/'.$forCancel->id.'/cancel', ['reason' => 'طلبٌ للاعتماد']);
$call($books, 'POST', '/admin/customer-invoices/'.$forNote->id.'/credit-note', ['amount' => 10.5, 'tax_amount' => 0.5, 'reason' => 'خصمٌ ينتظر', 'basis' => 'discount', 'token' => 'c6-wait']);
$set(1, ['dual_approval_corrections' => '0']);
$i += ['asked' => $forCancel, 'noted' => $forNote]; $fix = App\Models\FinancialCorrection::where('business_id', 1)->orderBy('id')->pluck('id')->all();

// ── مذكّرات تسليم: جزئيّة، وثانيةٌ بعدها، وملغاة، وفي متجر الجار ──
$itemsOf = fn (CustomerInvoice $v) => $v->items()->pluck('id')->all();
$deliver = function (User $u, CustomerInvoice $v, string $day, array $q, array $more = []) use ($call, $at, $last) { $at($day.' 16:00:00'); $call($u, 'POST', '/admin/customer-invoices/'.$v->id.'/delivery-notes', ['quantities' => $q] + $more); return $last(DeliveryNote::class, $u->business_id); };
$li = $itemsOf($i['late']); $fi = $itemsOf($i['fresh']);
$n = [
    'one' => $deliver($owner, $i['late'], $ago(4), [$li[0] => 3, $li[2] => 1.5, $li[5] => 0.5], ['recipient' => 'سالم', 'driver' => 'خالد', 'delivered_at' => $ago(4), 'notes' => 'سُلّم']),
    'two' => $deliver($books, $i['late'], $ago(3), [$li[0] => 2, $li[1] => 1]),
    'void' => $deliver($owner, $i['late'], $ago(2), [$li[1] => 1]),
    'other' => $deliver($ownerB, $i['other'], $ago(2), [$itemsOf($i['other'])[0] => 2]),
];
$at($ago(1).' 08:00:00'); $call($owner, 'POST', '/admin/delivery-notes/'.$n['void']->id.'/cancel');
$c['gone']->delete(); $p['DEAD']->delete();

// ── بوّابةُ Paymob بمفاتيحَ وهميّة، وروابطُ دفعٍ كما تُحفظ بعد إنشائها (الإنشاءُ نفسُه يتّصل بالخارج فلا يُطلب هنا) ──
foreach ([1, 2] as $bid) { App\Models\PaymentGateway::create(['business_id' => $bid, 'provider' => 'paymob', 'public_key' => 'pk_fake', 'secret_key' => 'sk_fake', 'hmac_secret' => 'c6-hmac-'.$bid, 'api_key' => 'ak_fake', 'card_integration_id' => '1', 'mode' => 'live', 'active' => true]); }
$link = fn (int $bid, Customer $cu, ?CustomerInvoice $v, float $amount, string $key, array $more = []) => App\Models\CustomerPaymentLink::create($more + ['business_id' => $bid, 'customer_id' => $cu->id, 'customer_invoice_id' => $v?->id, 'reference' => 'pay-c6-'.$key, 'provider_order_id' => '9'.$cu->id.strlen($key).crc32($key), 'provider_link_id' => 'L'.$key,
    'amount' => $amount, 'currency' => 'OMR', 'status' => 'pending', 'is_live' => true, 'expires_at' => $now0->copy()->addDays(5), 'meta' => ['state' => 'created']]);
$links = ['part' => $link(1, $c['hotel'], $i['today'], 100, 'part'), 'over' => $link(1, $c['hotel'], $i['part'], 9999.125, 'over'), 'free' => $link(1, $c['plain'], null, 12.345, 'free', ['meta' => null]), 'test' => $link(1, $c['hotel'], $i['today'], 210, 'test', ['is_live' => false]),
    'late' => $link(1, $c['hotel'], $i['today'], 210, 'late', ['expires_at' => $now0->copy()->subDay(), 'status' => 'expired']), 'draft' => $link(1, $c['hotel'], $i['draft'], 21, 'draft'), 'other' => $link(2, $c['other'], $i['other'], 20, 'other')];
Carbon::setTestNow();

echo json_encode(['b1' => $b1->id, 'b2' => $b2->id, 'addon' => $addon->id, 'bank' => $bank->id, 'product' => array_map(fn ($x) => $x->id, $p), 'customer' => array_map(fn ($x) => $x->id, $c), 'project' => array_map(fn ($x) => $x->id, $pr),
    'quote' => array_map(fn ($x) => $x->id, $q), 'invoice' => array_map(fn ($x) => $x->id, $i), 'note' => array_map(fn ($x) => $x->id, $n), 'today' => $ago(0), 'link' => array_map(fn ($x) => ['id' => $x->id, 'order' => $x->provider_order_id, 'reference' => $x->reference, 'cents' => (int) round($x->amount * 1000), 'bid' => $x->business_id], $links), 'credit' => App\Models\CustomerCreditNote::where('business_id', 1)->value('id'), 'fix' => ['cancel' => $fix[0], 'note' => $fix[1]], 'payment' => ['paid' => $paid->id, 'part' => $part->id, 'void' => $void->id], 'bigDates' => [$ago(180), $ago(-60)], 'late' => $li, 'fresh' => $fi, 'draftItem' => $itemsOf($i['draft']), 'converted' => CustomerInvoice::where('business_id', 1)->where('external_reference', Quotation::find($q['made']->id)->number)->value('id')]), "\n";
