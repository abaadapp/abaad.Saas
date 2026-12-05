<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerPaymentLink;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PaymentGateway;
use App\Models\PointTransaction;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Books;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\PaymentLinks;
use App\Support\Paymob\Amount;
use App\Support\Receivables;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * الإرجاعُ بالبنود — كلُّ شيءٍ يتحرّك مرّةً واحدة وبقدر ما رُدّ (موجزُ المالك الرابع).
 *
 *   - الإرجاعُ الكامل يعيد المستبدَلَ كلَّه بالضبط ويسحب المكتسَبَ كلَّه — لا نقطةَ زائدة.
 *   - الإرجاعاتُ المتكرّرة تجتمع على البند بالبيسة والنقطة، ولا تتجاوز ما بقي منه.
 *   - لا رصيدَ سالبًا، ولا خصمَ من نقاطٍ مستقبليّة، ولا تُمسّ حركةٌ قديمة.
 *   - والدفتر: مردوداتُ المبيعات بالصافي والضريبةُ بسعر البند المحفوظ والذمّةُ بالمجموع — قيدٌ واحد.
 *   - والمخزون لا يتحرّك: الفاتورةُ اليدويّة لم تُخرج بضاعةً أصلًا (القاعدةُ القائمة في main)،
 *     فإرجاعُها لا يُدخل ما لم يخرج.
 *   - وقطعةُ البوتيك من طلبٍ لا تُرجَع بإشعار: قاعدتُها المعتمدة (#177) تسأل عن كلّ قطعة
 *     أعادت إلى الرفّ على مسار الطلب — والإشعارُ لا يسأل، فيبقى مستحقُّ صاحبها أو يُعكس مرّتين.
 */
class AReturnByLinesMovesEachThingOnceTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $maryam;

    private int $n = 0;

    private int $order = 616300000;

    private int $tx = 7300000;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-28 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورود الإرجاع بالبنود', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الفرع']);
        foreach (['vat_enabled' => '0', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@return-lines.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->maryam = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مريم', 'phone' => '93456782', 'points' => 1000,
            'language' => 'ar', 'allow_credit_sales' => true,
        ]);

        PaymentGateway::create([
            'business_id' => $this->shop->id, 'provider' => PaymentGateway::PAYMOB, 'active' => true,
            'public_key' => 'pk', 'secret_key' => 'sk', 'hmac_secret' => 'hmac-ret',
            'card_integration_id' => '111', 'omannet_integration_id' => '222', 'apple_pay_integration_id' => '333',
            'api_key' => 'api', 'mode' => PaymentGateway::LIVE,
        ]);
        Http::fake([
            'oman.paymob.com/api/auth/tokens' => Http::response(['token' => 'tok']),
            'oman.paymob.com/api/ecommerce/payment-links' => Http::response([
                'id' => 580092, 'amount_cents' => 0, 'shorten_url' => 'https://paymob.link/ret',
                'client_url' => 'https://oman.paymob.com/ret', 'created_at' => '2026-11-28T10:00:00',
                'expires_at' => '2026-12-05T23:59:00', 'state' => 'created', 'order' => 616057602,
            ]),
        ]);

        $this->actingAs($this->owner);

        // تصحيحُ الفواتير وقواعدُ نقاط الإرجاع سياستان مطفأتان افتراضًا — يختبرهما هذا الملفُّ مشغّلتين
        $this->turnOnPolicy(\App\Models\Business::pluck('id')->all(), \App\Support\CustomerInvoiceEdits::POLICY, \App\Support\InvoiceLoyalty::RETURN_RULES);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══ أدوات ═══ */

    /** «أ» ٦ × ١٠ و«ب» ٤ × ١٠ = مئة، وخصمُ نقاطٍ بعشرة (١٠٠٠ نقطة) = تسعون */
    private function hundredWithTen(int $redeem = 1000, array $extra = []): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->maryam, [
            'issued_at' => '2026-11-28', 'redeem_points' => $redeem,
        ], [
            ['description' => 'أ', 'quantity' => 6, 'unit_price' => 10] + $extra,
            ['description' => 'ب', 'quantity' => 4, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function payByLink(CustomerInvoice $invoice): void
    {
        $link = PaymentLinks::create($this->shop->id, $this->maryam, $invoice->fresh(), null, null, $this->owner->id);
        $link->forceFill(['provider_order_id' => (string) (++$this->order)])->save();
        $obj = [
            'amount_cents' => Amount::toMinor((float) $link->amount, (string) $link->currency),
            'created_at' => '2026-11-28T10:05:00.000000', 'currency' => $link->currency,
            'error_occured' => false, 'has_parent_transaction' => false, 'id' => ++$this->tx,
            'integration_id' => 111, 'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false,
            'is_refunded' => false, 'is_standalone_payment' => true, 'is_voided' => false,
            'order' => ['id' => (int) $link->provider_order_id, 'merchant_order_id' => null],
            'owner' => 1, 'pending' => false,
            'source_data' => ['pan' => '2346', 'sub_type' => 'MasterCard', 'type' => 'card'],
            'success' => true, 'is_live' => true,
        ];
        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac-ret'), ['type' => 'TRANSACTION', 'obj' => $obj])->assertOk();
        $this->assertSame(CustomerPaymentLink::PAID, $link->fresh()->status);
    }

    /** إشعارُ إرجاعٍ يسمّي بنودَه وكميّاتِها — والمبلغُ والضريبةُ يحسبهما الخادم */
    private function returnByLines(CustomerInvoice $invoice, array $quantities, ?string $token = null)
    {
        $lines = CustomerInvoiceEdits::state($invoice->fresh())['lines'];

        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعادت العميلة بعض الورد', 'basis' => CustomerCreditNote::RETURN, 'token' => $token ?? 'rl-'.(++$this->n),
            'lines' => collect($quantities)->map(fn ($q, $i) => ['key' => $lines[$i]['key'], 'quantity' => $q])->values()->all(),
        ]);
    }

    private function points(): int
    {
        return (int) $this->maryam->fresh()->points;
    }

    private function moves(CustomerInvoice $invoice): array
    {
        $sum = fn (string $like) => (int) PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', $like)->sum('points');

        return [
            'spent' => -$sum('cinv:'.$invoice->id.':redeem'),
            'returned' => $sum('cinv:'.$invoice->id.':redeem:%'),
            'earned' => $sum('link:%'),
            'net' => $sum('cinv:'.$invoice->id.':net:%'),
        ];
    }

    private function assertBalancesAreTheirMoves(): void
    {
        $this->assertSame(
            (int) Customer::where('business_id', $this->shop->id)->sum('points') - 1000,
            (int) PointTransaction::where('business_id', $this->shop->id)->sum('points'),
            'مجموعُ الأرصدة لا يساوي مجموعَ الحركات',
        );
        $this->assertGreaterThanOrEqual(0, $this->points(), 'رصيدٌ سالب');
        $this->assertFalse(PointTransaction::where('business_id', $this->shop->id)->where('balance_after', '<', 0)->exists(), 'حركةٌ تركت رصيدًا سالبًا');
        $this->assertSame(0, DB::table('point_transactions')->whereNotNull('source_key')->select('source_key')->groupBy('source_key')->havingRaw('COUNT(*) > 1')->count(), 'حركةٌ كُتبت مرّتين');
    }

    /* ═══ الإرجاعُ الكامل ═══ */

    public function test_a_full_return_gives_back_exactly_what_was_spent_and_takes_back_all_that_was_earned(): void
    {
        $invoice = $this->hundredWithTen();
        $this->payByLink($invoice);
        $this->assertSame(450, $this->points());

        // البنودُ كلُّها بكميّاتها كلِّها: تسعون — ما دُفع بالضبط
        $this->returnByLines($invoice, [0 => 6, 1 => 4])->assertSessionHasNoErrors();
        $this->assertEqualsWithDelta(90.0, (float) CustomerCreditNote::sole()->amount, 0.0001);
        $this->assertEqualsWithDelta(0.0, (float) $invoice->fresh()->effectiveTotal(), 0.0001);

        // عاد المستبدَلُ ١٠٠٠ لا أكثر، وسُحب المكتسَبُ ٤٥٠ كلُّه — فعادت إلى ما بدأت به
        $this->assertSame(['spent' => 1000, 'returned' => 1000, 'earned' => 450, 'net' => -450], $this->moves($invoice));
        $this->assertSame(1000, $this->points());

        // ولم يبق شيءٌ يُرجَع: إرجاعٌ آخر يُردّ ولا إشعار
        $this->returnByLines($invoice, [0 => 1])->assertSessionHasErrors('lines');
        $this->assertSame(1, CustomerCreditNote::count());

        // والإلغاءُ بعد الإرجاع الكامل لا يعيد نقطةً ثانية
        try {
            CustomerInvoices::cancel($invoice->fresh(), 'أُلغيت بعد إرجاعها');
        } catch (\Throwable) {
            // الإلغاءُ قد يُردّ على فاتورةٍ عليها إشعار — المهمّ أنّه لا يعيد نقطة
        }
        $this->assertSame(1000, $this->moves($invoice)['returned']);
        $this->assertSame(1000, $this->points());
        $this->assertBalancesAreTheirMoves();
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
    }

    /* ═══ الإرجاعاتُ المتكرّرة ═══ */

    public function test_partial_returns_then_the_rest_add_up_to_the_spent_points_and_the_baisa(): void
    {
        $invoice = $this->hundredWithTen();

        // حصّةُ القطعة من خصم النقاط واحد (١٠٠ نقطة)، وصافيها ٩ — في البندين
        $steps = [
            [[0 => 1], 9.0, 100],          // «أ» ١
            [[0 => 2, 1 => 1], 36.0, 400],  // «أ» ٣ و«ب» ١
            [[0 => 3, 1 => 3], 90.0, 1000], // الباقي كلُّه
        ];
        foreach ($steps as [$quantities, $amount, $returned]) {
            $this->returnByLines($invoice, $quantities)->assertSessionHasNoErrors();
            $this->assertEqualsWithDelta($amount, (float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sum('amount'), 0.0001);
            $this->assertSame($returned, $this->moves($invoice)['returned']);
        }

        // ولا يتجاوز ما بقي: ثلاثةُ إشعاراتٍ، والمستبدَلُ كلُّه عاد مرّةً واحدة
        $this->returnByLines($invoice, [1 => 1])->assertSessionHasErrors('lines');
        $this->assertSame(3, CustomerCreditNote::count());
        $this->assertSame(1000, $this->moves($invoice)['spent']);
        $this->assertSame(1000, $this->points());
        $this->assertBalancesAreTheirMoves();
    }

    public function test_a_quantity_past_what_is_left_in_one_request_is_refused_whole(): void
    {
        $invoice = $this->hundredWithTen();
        $this->returnByLines($invoice, [0 => 4])->assertSessionHasNoErrors();

        // بقي من «أ» اثنتان: طلبُ ثلاثٍ منها مع «ب» يُردّ كلُّه — لا يصدر نصفُه
        $this->returnByLines($invoice, [0 => 3, 1 => 1])->assertSessionHasErrors('lines');
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame(400, $this->moves($invoice)['returned']);
        $this->assertBalancesAreTheirMoves();
    }

    /* ═══ لا سالبَ ولا خصمَ مستقبليّ ولا مساسَ بالقديم ═══ */

    public function test_a_customer_who_spent_what_she_earned_loses_only_what_she_holds_and_later_points_are_whole(): void
    {
        // مئةٌ بلا استبدال سُدّدت برابط: ٥٠٠ نقطة ← ١٥٠٠
        $plain = $this->hundredWithTen(0);
        $this->payByLink($plain);
        $this->assertSame(1500, $this->points());

        // صرفت ١٤٥٠ على فاتورتين — بقي ٥٠
        foreach ([1000, 450] as $spend) {
            CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->maryam, ['issued_at' => '2026-11-28', 'redeem_points' => $spend], [
                ['description' => 'أخرى', 'quantity' => 1, 'unit_price' => 30],
            ], $this->owner->id), $this->owner->id);
        }
        $this->assertSame(50, $this->points());

        // أرجعت المئةَ كلَّها: يُطلب ٥٠٠ — يُسحب ٥٠ وحده ويُكتب الباقي بعدده
        $this->returnByLines($plain, [0 => 6, 1 => 4])->assertSessionHasNoErrors();
        $this->assertSame(0, $this->points(), 'لا ينزل الرصيدُ تحت الصفر');
        $this->assertSame(-50, $this->moves($plain)['net']);
        $this->assertNotNull(
            ActivityLog::where('subject_type', 'customer_invoice')->where('subject_id', $plain->id)->where('description', 'like', 'لم يُسحب 450 نقطة%')->first(),
            'لم يُكتب ما لم يُسحب',
        );

        // ولا يُطلب من نقاطها القادمة: فاتورةٌ بعشرة تُسدَّد برابط تكسب ٥٠ كاملة
        $next = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->maryam, ['issued_at' => '2026-11-28'], [
            ['description' => 'جديدة', 'quantity' => 1, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id);
        $this->payByLink($next);
        $this->assertSame(50, $this->points());
        $this->assertSame(-50, $this->moves($plain)['net'], 'سُحب الباقي من نقاطٍ لاحقة');
        $this->assertBalancesAreTheirMoves();
    }

    public function test_a_return_appends_moves_and_never_rewrites_an_old_one(): void
    {
        $invoice = $this->hundredWithTen();
        $this->payByLink($invoice);
        $this->returnByLines($invoice, [0 => 3])->assertSessionHasNoErrors();

        $before = PointTransaction::orderBy('id')->get(['id', 'points', 'balance_after', 'source_key', 'created_at'])->toArray();
        $this->returnByLines($invoice, [1 => 2])->assertSessionHasNoErrors();
        $after = PointTransaction::orderBy('id')->get(['id', 'points', 'balance_after', 'source_key', 'created_at'])->toArray();

        $this->assertSame($before, array_slice($after, 0, count($before)), 'تبدّلت حركةٌ قديمة');
        $this->assertGreaterThan(count($before), count($after));
        // والإشعارُ الأوّل كما صدر: مبلغُه وبنودُه وقاعدتُه
        $first = CustomerCreditNote::orderBy('id')->first();
        $this->assertSame([27.0, CustomerCreditNote::POINTS_BY_LINES, 3.0], [(float) $first->amount, $first->points_rule, (float) $first->items[0]['quantity_returned']]);
        $this->assertBalancesAreTheirMoves();
    }

    /* ═══ الدفترُ والضريبةُ والمخزون ═══ */

    public function test_a_return_posts_its_net_and_its_tax_at_the_lines_saved_rate_once(): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_enabled')->update(['value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);
        $invoice = $this->hundredWithTen();
        $sales = Ledger::balance($this->shop->id, 'sales');
        $tax = Ledger::balance($this->shop->id, 'tax_payable');
        $receivable = Ledger::balance($this->shop->id, 'receivable');
        $this->assertEqualsWithDelta((float) $invoice->total, $sales + $tax, 0.0005);

        // والسعرُ تغيّر بعد الإصدار: الإرجاعُ يقرأ ما حُفظ في البند لا الإعدادات
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_rate')->update(['value' => '15']);

        // «أ» ثلاثٌ من ستّ: نصفُ صافيها ونصفُ ضريبتها المحفوظة
        $line = collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])->first();
        $this->returnByLines($invoice, [0 => 3])->assertSessionHasNoErrors();
        $note = CustomerCreditNote::sole();
        $this->assertEqualsWithDelta(round((float) $line['tax_amount'] / 2, 3), (float) $note->tax_amount, 0.0005);
        $this->assertEqualsWithDelta(round((float) $line['line_total'] / 2, 3), (float) $note->amount, 0.0005);

        // قيدٌ واحد: مردوداتُ المبيعات بالصافي، والضريبةُ بضريبته، والذمّةُ بمجموعه
        $this->assertEqualsWithDelta(round((float) $note->amount - (float) $note->tax_amount, 3), Ledger::balance($this->shop->id, 'sales_returns'), 0.0005);
        $this->assertEqualsWithDelta(round($tax - (float) $note->tax_amount, 3), Ledger::balance($this->shop->id, 'tax_payable'), 0.0005);
        $this->assertEqualsWithDelta(round($receivable - (float) $note->amount, 3), Ledger::balance($this->shop->id, 'receivable'), 0.0005);
        $this->assertSame($sales, Ledger::balance($this->shop->id, 'sales'), 'المبيعاتُ نفسُها لا تُمسّ — المردوداتُ حسابُها');
        $this->assertSame(1, DB::table('journal_entries')->where('business_id', $this->shop->id)->where('source', CustomerInvoices::SOURCE_CREDIT)->count());

        // والطلبُ نفسُه مرّةً ثانية لا يقيّد ثانيةً
        $this->returnByLines($invoice, [0 => 3], 'rl-1');
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
    }

    public function test_a_return_on_a_manual_invoice_moves_no_stock_because_none_left(): void
    {
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $rose = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 10, 'cost' => 4, 'quantity' => 20, 'tracks_stock' => true]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $branch->id, 'product_id' => $rose->id, 'quantity' => 20]);

        $invoice = $this->hundredWithTen(1000, ['product_id' => $rose->id]);
        $this->assertSame(20, (int) $rose->fresh()->quantity, 'الفاتورةُ اليدويّة لا تُخرج بضاعة (القاعدةُ القائمة)');

        $this->returnByLines($invoice, [0 => 6, 1 => 4])->assertSessionHasNoErrors();

        // لم يخرج شيءٌ فلا يدخل شيء — لا كمّيّةَ ولا حركةَ مخزون ولا تكلفة
        $this->assertSame(20, (int) $rose->fresh()->quantity);
        $this->assertSame(20, (int) BranchStock::where('product_id', $rose->id)->value('quantity'));
        $this->assertSame(0, DB::table('stock_adjustments')->where('business_id', $this->shop->id)->count());
        $this->assertSame(0.0, Ledger::balance($this->shop->id, 'inventory'));
        $this->assertBalancesAreTheirMoves();
    }

    /* ═══ قطعةُ البوتيك ═══ */

    /** طلبٌ آجلٌ لمريم ببندين: وردٌ للمتجر، وقطعةٌ لبوتيك لمى إن طُلبت — ثمّ فاتورتُه صادرةً مسدَّدةً برابط */
    private function billedOrder(bool $boutiquePiece): CustomerInvoice
    {
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $order = Order::create([
            'business_id' => $this->shop->id, 'branch_id' => Branch::where('business_id', $this->shop->id)->value('id'),
            'number' => 'S-'.(++$this->n), 'status' => 'مكتمل', 'is_held' => false,
            'payment_method' => 'آجل', 'payment_status' => 'غير مدفوع',
            'customer_id' => $this->maryam->id, 'customer_name' => $this->maryam->name,
            'subtotal' => 50, 'discount' => 0, 'tax' => 0, 'total' => 50, 'ordered_at' => now(),
        ]);
        OrderItem::create(['order_id' => $order->id, 'name' => 'ورد', 'price' => 10, 'quantity' => 2, 'cost' => 0, 'total' => 20]);
        OrderItem::create(['order_id' => $order->id, 'name' => 'حقيبة', 'price' => 30, 'quantity' => 1, 'cost' => 0, 'total' => 30]
            + ($boutiquePiece ? ['boutique_id' => $lama->id, 'boutique_name' => $lama->name, 'boutique_rate' => 20] : []));
        Books::recordSale($order);

        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
        $this->payByLink($invoice);

        return $invoice;
    }

    public function test_a_boutique_piece_from_an_order_is_not_returned_by_a_note_and_its_due_stays_whole(): void
    {
        $invoice = $this->billedOrder(true);
        $this->assertGreaterThan(0, $this->points(), 'الرابطُ أكسب نقاطًا — فالإرجاعُ بالمبلغ مردود');
        $lines = collect(CustomerInvoiceEdits::state($invoice)['lines'])->values();
        $bag = $lines->search(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة'));
        $rose = $lines->search(fn ($l) => str_starts_with((string) $l['description'], 'ورد'));

        // والشاشةُ تقول السببَ على بندها قبل أن يُطلب، والوردُ بلا سبب
        $shown = collect($this->get('/admin/customer-invoices/'.$invoice->id)->assertOk()->viewData('page')['props']['invoice']['return_lines'])->values();
        $this->assertStringContainsString('قطعة بوتيك من طلب', (string) $shown[$bag]['refused']);
        $this->assertNull($shown[$rose]['refused']);

        // الحقيبةُ قطعةُ بوتيك: تُردّ بسببها وبابِها، ولا يصدر إشعارٌ ولا تتحرّك نقطة
        $points = $this->points();
        $this->returnByLines($invoice, [$bag => 1])->assertSessionHasErrors('lines');
        $this->assertStringContainsString('قطعة بوتيك من طلب', (string) session('errors')->first('lines'));
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame($points, $this->points());

        // ومعها بندٌ غيرُها في الطلب نفسِه: يُردّ الطلبُ كلُّه — لا يصدر نصفُه
        $this->returnByLines($invoice, [$rose => 1, $bag => 1])->assertSessionHasErrors('lines');
        $this->assertSame(0, CustomerCreditNote::count());

        // والوردُ وحده من الطلب نفسِه يُرجَع — المسارُ مفتوحٌ لما ليس للبوتيك
        $this->returnByLines($invoice, [$rose => 1])->assertSessionHasNoErrors();
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertBalancesAreTheirMoves();
    }

    public function test_an_order_line_without_a_boutique_piece_is_returned_by_lines(): void
    {
        $invoice = $this->billedOrder(false);
        $lines = collect(CustomerInvoiceEdits::state($invoice)['lines'])->values();
        $bag = $lines->search(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة'));

        $this->returnByLines($invoice, [$bag => 1])->assertSessionHasNoErrors();
        $this->assertEqualsWithDelta(30.0, (float) CustomerCreditNote::sole()->amount, 0.0001);
        $this->assertBalancesAreTheirMoves();
    }
}
