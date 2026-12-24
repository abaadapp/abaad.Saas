<?php

// C2 — المتجر 5 (الذي يسمّيه config/storefront.php: سنداتُه تدخل «المصروفات الشهريّة» وتُدفع من بنكٍ يُختار)، وعليه:
//   ١) سنداتُ الموردين بكلّ أحوالها   ٢) بوتيكان قبل السياسة المحاسبيّة المتاحة على main (`boutique_line_rounding`) وبعدها   ٣) فواتيرُ تغطّيها نقاطُ الولاء كلُّها.
// يُستدعى من آخر c2/seed.php ويستعمل دوالَّه. كلُّ مالٍ من أبواب Laravel؛ والسياسةُ تُشغَّل من بابها الحقيقيّ والسجلُّ كما هو (بلا fake). وما لم يقع يوقف البذر.
use App\Models\{BankAccount, Boutique, BoutiqueSettlement, Branch, BranchStock, Category, Currency, Customer, CustomerInvoice, Order, Product, PurchaseOrder, Supplier, SupplierInvoice};
use App\Support\{AccountingPolicies, BoutiqueSwitches, Ledger};
use Illuminate\Support\Carbon;

$so = $user('admin_e'); $bid5 = (int) $so->business_id;
$need = function (bool $ok, string $what) use (&$refused) { if (! $ok) { fwrite(STDERR, "بذور سعود: $what\n".json_encode(array_slice($refused, -3), JSON_UNESCAPED_UNICODE)."\n"); exit(1); } };
$need(App\Support\SaudPurchases::allowed($bid5), 'المتجر 5 ليس في saud_purchases_expense_link_businesses');
$at('2025-11-01 09:00:00');
$was5 = (array) DB::table('businesses')->where('id', $bid5)->first(['boutiques_enabled', 'starts_at', 'plan_id']); $had5 = DB::table('settings')->where('business_id', $bid5)->pluck('value', 'key')->all(); // المتجرُ مشتركٌ مع بذور C8: إعداداتُه تُعاد في الآخر
DB::table('businesses')->where('id', $bid5)->update(['boutiques_enabled' => true, 'starts_at' => '2025-11-01', 'plan_id' => $plan->id]);
Currency::firstOrCreate(['business_id' => $bid5, 'code' => 'OMR'], ['name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]); Ledger::seedChart($bid5);
$set($bid5, ['vat_enabled' => '1', 'vat_rate' => '5', 'vat_number' => 'OM5', 'pay_credit' => '1', 'pay_card' => '1', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5', 'loyalty_redeem_min' => '10', 'loyalty_redeem_points' => '100', 'loyalty_redeem_value' => '1', 'loyalty_redeem_max_pct' => '100']);
$sb = array_map(fn (string $n) => Branch::create(['business_id' => $bid5, 'name' => $n]), ['سعود الرئيسيّ', 'سعود الثاني']);
$banks5 = array_map(function (string $n) use ($call, $so, $bid5) { $call($so, 'POST', '/admin/finance/banks', ['bank_name' => $n, 'opening_balance' => 5000, 'opening_date' => '2025-11-01']); return BankAccount::where('business_id', $bid5)->latest('id')->first(); }, ['بنك سعود أ', 'بنك سعود ب']);
$suppliers5 = array_map(fn (string $n) => Supplier::create(['business_id' => $bid5, 'name' => $n]), ['ورد الخليج', '=HYPERLINK("http://x.test","مورّد")']); // اسمٌ يبدأ بـ«=»: يُكتب في الملفّات نصًّا (#480)

// ───── ١) السندات: معلَّق، ومعتمَدٌ آجل، ومدفوعٌ فورًا من البنك الثاني، وجزئيّ من صندوقٍ ثمّ بنك، ودفعةٌ عُكست، وملغى، ومرفوض، وزائدٌ بيسةً، وعلى حدود الأشهر
$bill = function (string $ref, string $day, float $sum, float $tax, ?array $approve, array $pays = [], array $more = []) use ($call, $at, $so, $bid5, $suppliers5, $need, $now0) {
    static $n = 0; $at(Carbon::parse($day.' 12:00:00')->min($now0)); $call($so, 'POST', '/admin/purchases/invoices', $more + ['supplier_id' => $suppliers5[$n++ % 2]->id, 'supplier_ref' => $ref, 'issued_at' => $day, 'subtotal' => $sum, 'tax' => $tax], false);
    $i = SupplierInvoice::where('business_id', $bid5)->where('supplier_ref', $ref)->first(); $need($i !== null, "السند $ref");
    if ($approve !== null) { $call($so, 'POST', '/admin/purchases/invoices/'.$i->id.'/approve', $approve, false); $need($i->fresh()->approval_status === App\Support\SupplierInvoices::APPROVED, "اعتماد $ref"); }
    foreach ($pays as $k => [$when, $amount, $from, $bank]) { $at(Carbon::parse($when.' 15:00:00')->min($now0)); $was = (float) $i->fresh()->paid; $call($so, 'POST', '/admin/purchases/invoices/'.$i->id.'/pay', ['request_key' => "c2-s-$ref-$k", 'amount' => $amount, 'paid_at' => $when, 'from' => $from] + ($bank ? ['bank_account_id' => $bank->id] : []), false); $need(abs((float) $i->fresh()->paid - $was - $amount) < 0.0005, "سداد $ref/$k"); }

    return $i->fresh();
};
$now = $now0->toDateString(); $month1 = $now0->copy()->startOfMonth()->toDateString(); $last = $now0->copy()->subMonthNoOverflow()->endOfMonth()->toDateString();
$bill('S-PEND', '2026-01-10', 55.555, 0, null);
$bill('S-CREDIT', '2026-01-31', 100.105, 5.005, ['pay_now' => 0, 'bank_account_id' => $banks5[1]->id], [['2026-02-01', 40.001, 'bank', null]], ['due_at' => '2026-03-02']);
$bill('S-NOW', '2026-02-01', 300, 0, ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $banks5[1]->id]);
$bill('S-SPLIT', '2026-02-28', 33.335, 1.667, ['pay_now' => 1, 'pay_from' => 'cash', 'pay_amount' => 10.001], [['2026-03-01', 0.001, 'cash', null], ['2026-03-02', 25, 'bank', $banks5[0]]]);
$undone = $bill('S-BACK', '2026-03-15', 80, 4, ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $banks5[0]->id]);
$at('2026-03-16 10:00:00'); $e5 = App\Models\JournalEntry::where('business_id', $bid5)->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $undone->id)->where('source', App\Support\SaudPurchases::PAYMENT_SOURCE)->value('id');
$call($so, 'POST', "/admin/purchases/invoices/{$undone->id}/payments/{$e5}/reverse", ['reason' => 'دُفع خطأً'], false); $need((float) $undone->fresh()->paid === 0.0, 'عكس الدفعة');
$void5 = $bill('S-VOID', '2026-03-31', 61.5, 0, ['pay_now' => 0]); $at('2026-04-02 10:00:00'); $call($so, 'POST', '/admin/purchases/invoices/'.$void5->id.'/cancel', ['reason' => 'مكرَّر'], false); $need($void5->fresh()->approval_status === App\Support\SupplierInvoices::CANCELLED, 'إلغاء S-VOID');
$no5 = $bill('S-NO', '2026-04-01', 70, 0, null); $call($so, 'POST', '/admin/purchases/invoices/'.$no5->id.'/reject', ['reason' => 'ليس لنا'], false);
$bill('S-MAY1', '2026-05-05', 45.45, 0, ['pay_now' => 0]);
$bill('S-MAY2', '2026-05-06', 12.012, 0.601, ['pay_now' => 1, 'pay_from' => 'cash']); // بلا طبيعة: لا تُسأل إلّا بعد اختيار طريقة السندات
$bill('S-LAST', $last, 19.999, 1, ['pay_now' => 0]); $bill('S-FIRST', $month1, 21.21, 0, ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $banks5[0]->id]); $bill('S-TODAY', $now, 7.007, 0.35, ['pay_now' => 0], [[$now, 3.003, 'cash', null]]);
foreach ([['2026-02-05', 'إيجار', 90.09, 'مدفوع'], [$last, 'تسويق', 11.111, 'غير مدفوع'], [$month1, 'صيانة', 5.005, 'مدفوع'], [$now, 'إيجار', 8.888, 'غير مدفوع']] as [$day, $type, $sum, $state]) { $expense($so, $day, ['type' => $type, 'amount' => $sum, 'method' => 'نقدي', 'status' => $state, 'branch_id' => $sb[0]->id]); }

// ───── ٢) البوتيكات: نسبٌ وأسعارٌ يفترق فيها تقريبُ البند عن تقريب المجموع؛ بيعٌ قبل السياسة، وفي يومها قبل لحظتها وبعدها، وبعدها
$at('2026-02-01 08:00:00'); $c5 = Category::create(['business_id' => $bid5, 'name' => 'سعود']);
$q5 = [Boutique::create(['business_id' => $bid5, 'name' => 'بوتيك ثلث', 'commission_rate' => 33.33, 'active' => true]), Boutique::create(['business_id' => $bid5, 'name' => 'بوتيك ثمن', 'name_en' => 'Eighth', 'commission_rate' => 12.5, 'active' => true])];
$p5 = []; foreach ([['third', 'سوار', 1.005, 0, 0], ['odd', 'خاتم', 0.333, 0, 0], ['eighth', 'وشاح', 7.77, 0, 1], ['own', 'وردة سعود', 2.5, 0.777, null]] as [$k, $n5, $price, $cost, $q]) { $p5[$k] = Product::create(['business_id' => $bid5, 'sku' => 'C2-S'.$k, 'name' => $n5, 'price' => $price, 'cost' => $cost, 'quantity' => 1000, 'alert_qty' => 1, 'category_id' => $c5->id, 'active' => true, 'published' => true, 'pos_enabled' => true, 'boutique_id' => $q === null ? null : $q5[$q]->id]); foreach ($sb as $b5) { BranchStock::create(['business_id' => $bid5, 'branch_id' => $b5->id, 'product_id' => $p5[$k]->id, 'quantity' => 500]); } }
$sell5 = function (string $when, int $b, array $l, array $x = []) use ($sell, $so, $sb, $p5, $need) { $o = $sell($so, $sb[$b], $when, array_map(fn ($r) => [$p5[$r[0]], $r[1]], $l), $x['payment_method'] ?? 'نقدي', $x, false); $need($o !== null, 'بيع '.$when); return $o; };
$settle5 = function (int $q, string $period, string $when) use ($call, $at, $so, $q5, $bid5, $need) { $at($when); $call($so, 'POST', '/admin/products/boutiques/'.$q5[$q]->id.'/settle', ['period' => $period], false); $s = BoutiqueSettlement::where('business_id', $bid5)->where('boutique_id', $q5[$q]->id)->where('period', $period)->first(); $need($s !== null, "ورقة $period"); return $s; };
$basket = [['third', 1], ['odd', 1], ['eighth', 1], ['own', 1]];
foreach (['2026-02-03', '2026-02-14', '2026-02-28'] as $k => $d) { $sell5("$d 1$k:00:00", $k % 2, $basket); $sell5("$d 1$k:30:00", 1, [['third', 3], ['odd', 5]]); }
$paid5 = $settle5(0, '2026-02', '2026-03-02 09:00:00'); if ($paid5->expense_id) { $at('2026-03-03 09:00:00'); $call($so, 'POST', '/admin/expenses/'.$paid5->expense_id.'/paid', ['method' => 'نقدي'], false); }
$sell5('2026-03-05 09:59:59', 0, $basket); $gone5 = $sell5('2026-03-04 12:00:00', 1, [['third', 1], ['eighth', 3]]);
$at('2026-03-05 10:00:00'); $call($so, 'POST', '/admin/settings/accounting-policies', ['key' => BoutiqueSwitches::LINE_ROUNDING, 'enabled' => 1, 'confirm' => 1]);
$need(AccountingPolicies::on($bid5, BoutiqueSwitches::LINE_ROUNDING), 'سياسة التقريب');
$sell5('2026-03-05 10:00:01', 0, $basket); for ($k = 6; $k < 26; $k++) { $sell5(sprintf('2026-03-%02d 1%d:15:00', $k, $k % 9), $k % 2, [[['third', 'odd', 'eighth'][$k % 3], 1 + $k % 4], ['odd', 1]]); }
$at('2026-03-26 09:00:00'); $call($so, 'DELETE', '/admin/orders/'.$gone5->number, ['reason' => 'اختبار'], false); // أُلغيت قبل ورقتها
foreach ([0, 1] as $q) { $settle5($q, '2026-03', '2026-04-02 09:00:0'.$q); }
foreach ([$last.' 20:00:00', $month1.' 00:00:00', $now0->copy()->subMinutes(30)->toDateTimeString()] as $k => $when) { $sell5($when, $k % 2, $basket); }

// ───── ٣) النقاطُ تغطّي الفاتورة كلَّها: إجماليُّها صفرٌ فلا قيدَ لها، وهي شراءٌ يُعدّ للعميل
$rich5 = Customer::create(['business_id' => $bid5, 'name' => 'عميل النقاط', 'phone' => '92555501', 'language' => 'ar', 'allow_credit_sales' => true]); $rich5->forceFill(['points' => 100000])->save();
$only5 = Customer::create(['business_id' => $bid5, 'name' => 'عميل فاتورةٍ صفريّة وحدها', 'phone' => '92555502', 'language' => 'ar', 'allow_credit_sales' => true]); $only5->forceFill(['points' => 100000])->save();
$zero = function (Customer $c, string $day, array $items, ?int $points, bool $full = true) use ($call, $at, $so, $bid5, $sb, $need, $now0) {
    $at(Carbon::parse($day.' 16:00:00')->min($now0)); $call($so, 'POST', '/admin/customer-invoices', ['customer_id' => $c->id, 'branch_id' => $sb[0]->id, 'issued_at' => $day, 'issue' => 1, 'payment_method' => 'آجل', 'redeem_points' => $points, 'items' => $items, 'form_token' => 'c2-z-'.$c->id.$day.count($items)], false);
    $v = CustomerInvoice::where('business_id', $bid5)->where('customer_id', $c->id)->latest('id')->first(); $need($v !== null && $v->status === CustomerInvoice::ISSUED && $v->issued_at->toDateString() === $day, "فاتورة نقاط $day");
    $entry = DB::table('journal_entries')->where('sourceable_type', CustomerInvoice::class)->where('sourceable_id', $v->id)->where('source', App\Support\CustomerInvoices::SOURCE)->exists();
    $need((int) $v->loyalty_points > 0 && ((float) $v->total <= 0) === $full && $entry !== $full, "النقاط $day: إجماليّ {$v->total} ونقاط {$v->loyalty_points}"); return $v;
};
$line = fn (string $n, float $q, float $p) => ['description' => $n, 'quantity' => $q, 'unit_price' => $p];
$zero($rich5, '2026-02-28', [$line('باقة', 1, 10)], 1000); $zero($rich5, '2026-03-31', [$line('باقة', 3, 3.33), $line('بطاقة', 1, 0.01)], 1000);
$zero($only5, '2026-06-15', [$line('باقة', 2, 12.5)], 2500); $zero($rich5, '2026-06-16', [$line('باقة', 1, 20)], 500, false); $zero($rich5, $now, [$line('باقة', 1, 5)], 500);
$back5 = $zero($rich5, '2026-07-01', [$line('أُلغيت', 1, 6)], 600); $at('2026-07-02 10:00:00'); $call($so, 'POST', '/admin/customer-invoices/'.$back5->id.'/cancel', ['reason' => 'اختبار'], false); $need($back5->fresh()->status === CustomerInvoice::CANCELLED, 'إلغاء فاتورة النقاط');
$free5 = $sell5('2026-07-03 11:00:00', 0, [['own', 4]], ['customer_id' => $rich5->id, 'redeem_points' => 1000, 'redeem_discount' => 10]); $need((float) $free5->total === 0.0, 'بيعةُ صندوقٍ بالنقاط كلِّها: '.$free5->total);
// يُعاد المتجرُ كما كان إلّا ما كُتب فيه من مالٍ والسياسةَ المشغَّلة: c8/seed.php يبني عليه بإعداداته الأصليّة (ضريبةٌ مطفأة ونقاطٌ بالافتراض)
DB::table('businesses')->where('id', $bid5)->update($was5); foreach (DB::table('settings')->where('business_id', $bid5)->where('key', 'not like', 'accounting_policy%')->get() as $x) { array_key_exists($x->key, $had5) ? DB::table('settings')->where('id', $x->id)->update(['value' => $had5[$x->key]]) : DB::table('settings')->where('id', $x->id)->delete(); }
$at($now0); $need(Ledger::trialBalance($bid5)['balanced'], 'الميزان'); $stats['saud'] = ['bills' => SupplierInvoice::where('business_id', $bid5)->count(), 'sheets' => BoutiqueSettlement::where('business_id', $bid5)->count()];
