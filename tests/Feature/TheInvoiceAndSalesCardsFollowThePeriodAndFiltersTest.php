<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Support\Books;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Lists\SalesRegister;
use App\Support\OrderStatus;
use App\Support\PosTerminal;
use App\Support\Receivables;
use App\Support\SalesChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * بطاقاتُ «فواتير العملاء» و«جميع عمليات البيع» تتبع الفترةَ والمرشِّحات، وتساوي مجموعَ الاستعلام كلِّه.
 *
 * ═══ ما يُحرس ═══
 *
 *   - تغييرُ الفترة يغيّر البطاقات (فواتير ومبيعات)، والمسودّةُ والملغاةُ خارج الفواتير.
 *   - والبطاقاتُ مجموعُ ما رُشّح لا مجموعُ الصفحة (٢٢ فاتورةً وصفحةٌ من عشرين).
 *   - والإشعارُ الدائن يُنقص، والمحصَّلُ ما خُصّص، والمقبوضُ في الفترة رقمٌ آخر بتاريخ القبض.
 *   - وفاتورةُ طلبِ الصندوق لا تُعدّ بيعًا ثانيًا، وما بلا مصدر محفوظ يبقى «غير محدّد».
 *   - ولا يُقرأ متجرٌ آخر في رقمٍ ولا بطاقة، و`Receivables::totals` لم يتغيّر.
 */
class TheInvoiceAndSalesCardsFollowThePeriodAndFiltersTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Business $other;

    private Branch $muscat;

    private User $owner;

    private Customer $customer;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-20 10:00:00');
        app()->setLocale('ar');

        [$this->shop, $this->owner, $this->muscat] = $this->open('ورود', 'o@cards.om');
        [$this->other] = $this->open('غريب', 'x@cards.om');

        $this->customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة النخيل', 'phone' => '91234567', 'allow_credit_sales' => true]);
        $this->product = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 500, 'alert_qty' => 2, 'active' => true]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $this->product->id, 'quantity' => 250]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: Branch} */
    private function open(string $name, string $email): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'مسقط']);
        Ledger::seedChart($shop->id);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'صاحب '.$name, 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner, $branch];
    }

    private function invoice(float $price, string $at, ?string $due = null, bool $issue = true, ?Business $shop = null, ?Customer $customer = null): CustomerInvoice
    {
        $shop ??= $this->shop;
        $customer ??= $shop->is($this->shop) ? $this->customer : Customer::create(['business_id' => $shop->id, 'name' => 'ع', 'phone' => '92222222', 'allow_credit_sales' => true]);
        $draft = CustomerInvoices::create($shop->id, $customer, ['issued_at' => $at, 'due_at' => $due], [
            ['description' => 'تنسيق', 'quantity' => 1, 'unit_price' => $price, 'tax_rate' => 0],
        ], $this->owner->id);

        return $issue ? CustomerInvoices::issue($draft, $this->owner->id) : $draft;
    }

    private function pay(CustomerInvoice $invoice, float $amount, string $on): void
    {
        CustomerPayments::record($this->shop->id, $this->customer, $amount, ['method' => 'نقدي', 'occurred_at' => $on], [$invoice->id => $amount], $this->owner->id);
    }

    private function order(float $total, string $at, ?string $channel, string $status = OrderStatus::PENDING, ?Business $shop = null): Order
    {
        $shop ??= $this->shop;
        $branch = $shop->is($this->shop) ? $this->muscat : Branch::where('business_id', $shop->id)->first();
        $order = Order::create([
            'business_id' => $shop->id, 'number' => 'T-'.uniqid(), 'customer_name' => 'ليلى', 'customer_id' => null,
            'employee_name' => 'س', 'user_id' => null, 'branch_id' => $branch->id, 'branch' => $branch->name,
            'channel' => $channel, 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع',
            'subtotal' => $total, 'discount' => 0, 'tax' => 0, 'delivery_fee' => 0, 'total' => $total, 'is_held' => false,
            'ordered_at' => $at.' 11:00:00', 'status' => $status,
        ]);
        Books::recordSale($order);

        return $order;
    }

    /** بيعةُ صندوقٍ آجلةٌ تُصدر الفاتورةُ لها (`fromOrder`) — بيعةٌ واحدةٌ ومعها مستندُ تحصيل */
    private function tillSaleWithInvoice(): Order
    {
        $this->activatePosDevice($this->shop->id, $this->muscat->id);
        $number = $this->actingAs($this->owner)->withCredentials()->postJson(route('pos.checkout'), [
            'items' => [['id' => $this->product->id, 'name' => $this->product->name, 'qty' => 4]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 10, 'customer_id' => $this->customer->id, 'customer_language' => 'ar',
        ])->assertOk()->json('invoice');

        return Order::where('business_id', $this->shop->id)->where('number', $number)->firstOrFail();
    }

    private function stats(array $q = [], ?User $as = null): array
    {
        return $this->actingAs($as ?? $this->owner)->get(route('admin.customerInvoices.index', $q + ['per_page' => 20]))
            ->assertOk()->viewData('page')['props']['stats'];
    }

    private function sales(array $q = [], string $route = 'admin.customerInvoices.sales'): array
    {
        unset($this->defaultCookies[PosTerminal::COOKIE]);

        return $this->actingAs($this->owner)->get(route($route, $q))->assertOk()->viewData('page')['props'];
    }

    /* ============================== فواتير العملاء ============================== */

    /** ثلاثُ فواتير صادرة، ومسودّةٌ وملغاةٌ وإشعارٌ دائنٌ ومتجرٌ آخر — والفترةُ تغيّر كلَّ بطاقة */
    public function test_the_invoice_cards_follow_the_period_and_leave_out_drafts_cancelled_and_other_shops(): void
    {
        $a = $this->invoice(100, '2026-09-10', '2026-09-25');
        $this->pay($a, 40, '2026-10-02');
        $b = $this->invoice(200, '2026-10-05', '2026-10-10');
        CustomerInvoices::creditNote($b, 20, 0, 'مردود', $this->owner->id, basis: 'return');
        $c = $this->invoice(50, '2026-10-12', '2026-11-12');
        $this->pay($c, 50, '2026-10-15');
        $this->invoice(999, '2026-10-06', issue: false);
        CustomerInvoices::cancel($this->invoice(70, '2026-10-07'), 'خطأ', $this->owner->id);
        $this->invoice(500, '2026-10-08', shop: $this->other);

        // كل الفترات (الافتراضيّ): أ + ب (١٨٠ بعد الإشعار) + ج
        $this->assertEquals([
            'count' => 3, 'invoiced' => 330.0, 'collected' => 90.0, 'remaining' => 240.0,
            'overdue_count' => 2, 'overdue_amount' => 240.0, 'collected_in_period' => 90.0,
        ], $this->stats());

        // أكتوبر: ب وج — والمقبوضُ في أكتوبر دفعتا ٤٠ (على فاتورة سبتمبر) و٥٠
        $this->assertEquals([
            'count' => 2, 'invoiced' => 230.0, 'collected' => 50.0, 'remaining' => 180.0,
            'overdue_count' => 1, 'overdue_amount' => 180.0, 'collected_in_period' => 90.0,
        ], $this->stats(['period' => 'month', 'month' => '2026-10']));

        // سبتمبر: أ وحدها، وما قُبض فيه صفر — القبضُ كان في أكتوبر
        $this->assertEquals([
            'count' => 1, 'invoiced' => 100.0, 'collected' => 40.0, 'remaining' => 60.0,
            'overdue_count' => 1, 'overdue_amount' => 60.0, 'collected_in_period' => 0.0,
        ], $this->stats(['period' => 'month', 'month' => '2026-09']));

        // والرابطُ القديم من/إلى فترةٌ مخصّصةٌ كما كان
        $this->assertSame(1, $this->stats(['from' => '2026-10-10', 'to' => '2026-10-31'])['count']);

        // والمرشِّحاتُ تدخل: «مدفوعة» لا يبقى منها إلّا ج
        $paid = $this->stats(['state' => 'مدفوعة']);
        $this->assertEquals([1, 50.0, 50.0, 0.0, 0], [$paid['count'], $paid['invoiced'], $paid['collected'], $paid['remaining'], $paid['overdue_count']]);

        // والمسودّةُ والملغاةُ لا تُجمعان وإن اختارهما المرشِّح — صفرٌ لا رقمٌ مختلق
        $this->assertSame(0, $this->stats(['status' => CustomerInvoice::DRAFT])['count']);
        $this->assertSame(0, $this->stats(['status' => CustomerInvoice::CANCELLED])['count']);

        // والذممُ الحاليّة باقيةٌ في الماليّة كما كانت — لا تتبع الفترة؛ وبطاقاتُها الأربع رُفعت
        // من صفحة الفواتير وحدها (قرار المالك 2026-12-08) فلا تُرسل معها
        $this->assertSame(240.0, Receivables::totals($this->shop->id)['total']);
        $props = $this->actingAs($this->owner)->get(route('admin.customerInvoices.index', ['period' => 'month', 'month' => '2026-09']))->viewData('page')['props'];
        $this->assertArrayNotHasKey('totals', $props);
        $this->assertSame('month', $props['period']['kind']);
    }

    /** البطاقاتُ للاستعلام كلِّه لا للصفحة — اثنتان وعشرون فاتورةً وصفحةٌ من عشرين */
    public function test_the_invoice_cards_sum_the_whole_filtered_result_not_the_page(): void
    {
        for ($i = 0; $i < 22; $i++) {
            $this->invoice(10, '2026-08-01');
        }

        $props = $this->actingAs($this->owner)->get(route('admin.customerInvoices.index', ['period' => 'month', 'month' => '2026-08', 'per_page' => 20]))
            ->assertOk()->viewData('page')['props'];

        $this->assertCount(20, $props['invoices']);
        $this->assertSame(22, $props['pagination']['total']);
        $this->assertSame(22, $props['stats']['count']);
        $this->assertEquals(220.0, $props['stats']['invoiced']);
        $this->assertEquals(220.0, $props['stats']['remaining']);
    }

    /** والبطاقاتُ تساوي ما يقوله كلُّ صفٍّ في القائمة (المتبقّي والمتأخّر) — لا حسابٌ ثانٍ */
    public function test_the_cards_equal_the_sum_of_the_listed_rows(): void
    {
        $a = $this->invoice(100, '2026-09-10', '2026-09-25');
        $this->pay($a, 30, '2026-09-12');
        $this->invoice(80, '2026-10-01', '2026-10-05');
        $this->invoice(60, '2026-10-02', '2026-12-01');

        $props = $this->actingAs($this->owner)->get(route('admin.customerInvoices.index', ['per_page' => 100]))->viewData('page')['props'];
        $rows = collect($props['invoices'])->where('status', CustomerInvoice::ISSUED);

        $this->assertEquals(round($rows->sum('total'), 3), $props['stats']['invoiced']);
        $this->assertEquals(round($rows->sum('paid'), 3), $props['stats']['collected']);
        $this->assertEquals(round($rows->sum('outstanding'), 3), $props['stats']['remaining']);
        $late = $rows->where('days_overdue', '>', 0);
        $this->assertSame($late->count(), $props['stats']['overdue_count']);
        $this->assertEquals(round($late->sum('outstanding'), 3), $props['stats']['overdue_amount']);
    }

    /* ============================== جميع عمليات البيع ============================== */

    public function test_the_sales_cards_follow_the_period_split_by_source_and_never_guess_an_unknown_source(): void
    {
        $this->order(30, '2026-10-05', SalesChannel::POS);
        $this->order(20, '2026-10-06', SalesChannel::WEBSITE);
        $this->order(10, '2026-10-07', null);
        $this->order(60, '2026-10-08', SalesChannel::WEBSITE, OrderStatus::CANCELLED);
        $this->invoice(100, '2026-10-09');
        $this->order(15, '2026-09-10', SalesChannel::POS);
        $this->order(999, '2026-10-05', SalesChannel::POS, shop: $this->other);
        $this->invoice(777, '2026-10-05', shop: $this->other);

        $all = $this->sales()['totals'];
        $this->assertEquals([175.0, 5, 35.0], [$all['sales'], $all['live_count'], $all['average']]);
        $this->assertEquals(
            ['pos' => 45.0, 'website' => 20.0, 'invoice' => 100.0, 'unknown' => 10.0],
            array_map(fn ($s) => $s['sales'], $all['by_source']),
        );
        $this->assertEqualsWithDelta($all['sales'], array_sum(array_column($all['by_source'], 'sales')), 0.0005);
        $this->assertSame(1, $all['cancelled']);

        $oct = $this->sales(['period' => 'month', 'month' => '2026-10']);
        $this->assertEquals([160.0, 4, 40.0, 30.0, 10.0], [
            $oct['totals']['sales'], $oct['totals']['live_count'], $oct['totals']['average'],
            $oct['totals']['by_source']['pos']['sales'], $oct['totals']['by_source']['unknown']['sales'],
        ]);

        $sep = $this->sales(['period' => 'month', 'month' => '2026-09'])['totals'];
        $this->assertEquals([15.0, 1, 15.0, 15.0], [$sep['sales'], $sep['live_count'], $sep['average'], $sep['by_source']['pos']['sales']]);

        // وتبويبُ الموقع بابٌ واحد: فيه الموقعُ وحده، ولا يُجمع إليه ما بلا مصدر
        $web = $this->sales(['period' => 'month', 'month' => '2026-10'], 'admin.customerInvoices.websiteOrders')['totals'];
        $this->assertEquals([20.0, 20.0, 0.0, 0.0, 0.0], [
            $web['sales'], $web['by_source']['website']['sales'], $web['by_source']['pos']['sales'],
            $web['by_source']['invoice']['sales'], $web['by_source']['unknown']['sales'],
        ]);
    }

    /** والبطاقاتُ تساوي ما في الصفوف كلِّها — لا صفحةٍ واحدة — ومن نفس مصدر الجدول */
    public function test_the_sales_cards_equal_the_whole_result_not_the_page(): void
    {
        for ($i = 0; $i < 22; $i++) {
            $this->order(10, '2026-10-05', SalesChannel::POS);
        }

        $props = $this->sales(['per_page' => 20]);

        $this->assertCount(20, $props['rows']);
        $this->assertSame(22, $props['pagination']['total']);
        $this->assertSame(22, $props['totals']['live_count']);
        $this->assertEquals(220.0, $props['totals']['sales']);
        $this->assertEquals(220.0, $props['totals']['by_source']['pos']['sales']);
        $this->assertEquals(10.0, $props['totals']['average']);
    }

    /** طلبُ الصندوق وفاتورتُه بيعةٌ واحدة — لا تُعدّ الفاتورةُ مرّةً ثانية في أيّ بطاقة */
    public function test_a_till_order_and_its_invoice_are_counted_once(): void
    {
        $order = $this->tillSaleWithInvoice();
        $this->assertNotNull($order->customerInvoices()->first());
        $this->invoice(100, '2026-10-20');

        $totals = $this->sales()['totals'];

        $this->assertSame(2, $totals['live_count']);
        $this->assertEquals(round((float) $order->total + 100, 3), $totals['sales']);
        $this->assertEquals(round((float) $order->total, 3), $totals['by_source']['pos']['sales']);
        $this->assertSame(1, $totals['by_source']['pos']['count']);
        $this->assertEquals(100.0, $totals['by_source']['invoice']['sales']);
        $this->assertSame(1, $totals['by_source']['invoice']['count']);
    }

    /**
     * البطاقاتُ الثماني من كلّ باب — والفاتورةُ المربوطةُ بطلب موقعٍ أو صندوق لا تُعدّ مرّتين،
     * والمحصَّلُ والمتبقّي يتمّمان المبيعات — والجدولُ والتصديرُ يقولان ما تقوله البطاقات
     * (طلب المالك 2026-12-08، البندان ٦ و٧).
     */
    public function test_every_card_from_every_source_matches_the_table_and_the_export_with_no_double_count(): void
    {
        $till = $this->tillSaleWithInvoice();                                    // صندوقٌ آجلٌ بفاتورته
        $this->order(30, '2026-10-05', SalesChannel::POS);                       // صندوقٌ مدفوع
        $web = $this->order(20, '2026-10-06', SalesChannel::WEBSITE);            // موقعٌ…
        $web->forceFill(['customer_id' => $this->customer->id, 'payment_status' => 'غير مدفوع'])->save();
        OrderItem::create(['order_id' => $web->id, 'product_id' => $this->product->id, 'name' => 'باقة ورد', 'price' => 20, 'quantity' => 1, 'cost' => 4, 'total' => 20]);
        $webInvoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($web->fresh(), [], $this->owner->id), $this->owner->id); // …بفاتورته
        $standalone = $this->invoice(100, '2026-10-09');                          // فاتورةٌ مستقلّة…
        $this->pay($standalone, 40, '2026-10-10');                               // …سُدّد بعضُها
        $this->order(10, '2026-10-07', null);                                     // بلا مصدر
        $this->order(60, '2026-10-08', SalesChannel::WEBSITE, OrderStatus::CANCELLED); // ملغاة

        $this->assertTrue($webInvoice->orders()->whereKey($web->id)->exists(), 'فاتورةُ الموقع مربوطةٌ بطلبه');

        $props = $this->sales(['per_page' => 100]);
        $t = $props['totals'];

        // لا تكرار: كلُّ بيعةٍ في بابها مرّةً واحدة — فاتورةُ الموقع والصندوق في بابيهما لا في «فواتير العملاء»
        $this->assertEquals(20.0, $t['by_source']['website']['sales']);
        $this->assertSame(1, $t['by_source']['website']['count']);
        $this->assertEquals(round((float) $till->total + 30, 3), $t['by_source']['pos']['sales']);
        $this->assertSame(2, $t['by_source']['pos']['count']);
        $this->assertEquals(100.0, $t['by_source']['invoice']['sales']);
        $this->assertSame(1, $t['by_source']['invoice']['count']);
        $this->assertEquals(10.0, $t['by_source']['unknown']['sales']);
        $this->assertSame(5, $t['live_count']);
        $this->assertSame(1, $t['cancelled']);
        $this->assertEqualsWithDelta($t['sales'], array_sum(array_column($t['by_source'], 'sales')), 0.0005);
        $this->assertEqualsWithDelta($t['sales'] / 5, $t['average'], 0.0005);
        // والمحصَّلُ والمتبقّي يتمّمان المبيعات
        $this->assertEqualsWithDelta($t['sales'], $t['collected'] + $t['outstanding'], 0.0005);

        // الجدولُ: صفوفُه كلُّها (والملغاةُ موسومة) — مجموعُ غير الملغى = البطاقة، وعددُها = العدد
        $rows = collect($props['rows']);
        $live = $rows->where('cancelled', false);
        $this->assertSame($t['live_count'], $live->count());
        $this->assertSame($t['cancelled'], $rows->where('cancelled', true)->count());
        $this->assertEqualsWithDelta($t['sales'], $live->sum('amount'), 0.0005);

        // التصدير: ذيلُه أرقامُ البطاقات نفسُها، وصفوفُه صفوفُ الجدول
        $this->actingAs($this->owner);
        $data = SalesRegister::export(Request::create('/admin/customer-invoices/sales', 'GET'));
        $foot = collect($data->totals)->mapWithKeys(fn ($r) => [(string) $r[0] => $r[1]]);
        $this->assertEquals(array_values([
            $t['sales'], $t['by_source']['website']['sales'], $t['by_source']['invoice']['sales'], $t['by_source']['pos']['sales'],
            $t['live_count'], $t['average'], $t['collected'], $t['outstanding'], $t['cancelled'],
        ]), $foot->values()->all());
        $exported = iterator_to_array(($data->rows)(), false);
        $this->assertCount($rows->count(), $exported);
        $amounts = array_map(fn ($r) => (float) $r['cells'][7], array_filter($exported, fn ($r) => $r['fill'] === null));
        $this->assertEqualsWithDelta($t['sales'], array_sum($amounts), 0.0005);
    }

    /** وإشعارُ دائنٍ على فاتورةٍ مستقلّة يُنقص بابَها، لا غيرَه */
    public function test_a_credit_note_reduces_its_own_source_only(): void
    {
        $this->order(30, '2026-10-05', SalesChannel::POS);
        $invoice = $this->invoice(100, '2026-10-09');
        CustomerInvoices::creditNote($invoice, 40, 0, 'مردود', $this->owner->id, basis: 'return');

        $totals = $this->sales()['totals'];

        $this->assertEquals([90.0, 30.0, 60.0], [$totals['sales'], $totals['by_source']['pos']['sales'], $totals['by_source']['invoice']['sales']]);
    }

    /** ومتجرٌ آخر لا يرى أرقامَ هذا ولا يقرؤها هذا */
    public function test_another_shop_reads_only_its_own_cards(): void
    {
        $this->order(30, '2026-10-05', SalesChannel::POS);
        $this->invoice(100, '2026-10-05');
        $this->order(7, '2026-10-05', SalesChannel::WEBSITE, shop: $this->other);
        $this->invoice(5, '2026-10-05', shop: $this->other);

        $theirs = User::where('business_id', $this->other->id)->firstOrFail();

        $sales = $this->actingAs($theirs)->get(route('admin.customerInvoices.sales'))->assertOk()->viewData('page')['props']['totals'];
        $this->assertEquals([12.0, 2], [$sales['sales'], $sales['live_count']]);

        $this->assertEquals([1, 5.0], [$this->stats(as: $theirs)['count'], $this->stats(as: $theirs)['invoiced']]);
        $this->assertEquals([1, 100.0], [$this->stats()['count'], $this->stats()['invoiced']]);
    }

    /**
     * كلُّ بابٍ يتبع الفترة (قرار المالك 2026-12-08): اليوم، أمس، الشهر، الشهر السابق، السنة، السنة السابقة —
     * والأبوابُ الأربعة تُرسل ولو صفرًا، وما قُيّد في الشهر القادم لا يدخل «هذا الشهر»،
     * و«عدد عمليات البيع» غيرُ الملغاة والمتوسّطُ عليه والملغاةُ وحدها.
     */
    public function test_each_source_card_follows_every_period_and_the_count_leaves_cancelled_out(): void
    {
        $this->order(20, '2026-10-20', SalesChannel::POS);                          // اليوم
        $this->order(5, '2026-10-20', SalesChannel::POS, OrderStatus::CANCELLED);   // ملغاة اليوم
        $this->order(30, '2026-10-19', SalesChannel::WEBSITE);                      // أمس
        $this->invoice(40, '2026-09-15');                                            // الشهر السابق
        $this->order(99, '2026-11-03', SalesChannel::POS);                          // الشهر القادم (مسبقًا)
        $this->order(7, '2025-06-01', SalesChannel::WEBSITE);                       // السنة السابقة

        $at = fn (array $q) => $this->sales($q)['totals'];
        $src = fn (array $t) => array_map(fn ($s) => $s['sales'], $t['by_source']);

        $today = $at(['range' => 'today']);
        $this->assertSame(['pos' => 20.0, 'website' => 0.0, 'invoice' => 0.0, 'unknown' => 0.0], $src($today));
        $this->assertSame(1, $today['live_count']);
        $this->assertSame(1, $today['cancelled']);
        $this->assertEqualsWithDelta(20.0, $today['average'], 0.001);

        $this->assertSame(['pos' => 0.0, 'website' => 30.0, 'invoice' => 0.0, 'unknown' => 0.0], $src($at(['period' => 'yesterday'])));

        $month = $at(['range' => 'month']);
        $this->assertSame(['pos' => 20.0, 'website' => 30.0, 'invoice' => 0.0, 'unknown' => 0.0], $src($month), 'بيعُ الشهر القادم دخل هذا الشهر');
        $this->assertEqualsWithDelta(50.0, $month['sales'], 0.001);
        $this->assertSame(2, $month['live_count']);
        $this->assertEqualsWithDelta(25.0, $month['average'], 0.001);

        $this->assertSame(['pos' => 0.0, 'website' => 0.0, 'invoice' => 40.0, 'unknown' => 0.0], $src($at(['period' => 'previous_month'])));
        $this->assertSame(['pos' => 119.0, 'website' => 30.0, 'invoice' => 40.0, 'unknown' => 0.0], $src($at(['range' => 'year'])));
        $this->assertSame(['pos' => 0.0, 'website' => 7.0, 'invoice' => 0.0, 'unknown' => 0.0], $src($at(['period' => 'previous_year'])));
        $this->assertSame(['pos' => 0.0, 'website' => 0.0, 'invoice' => 0.0, 'unknown' => 0.0], $src($at(['period' => 'custom', 'from' => '2024-01-01', 'to' => '2024-12-31'])), 'الأبوابُ تُرسل ولو صفرًا');

        // والجدولُ يحمل الفترةَ نفسَها: صفوفُ اليوم بالملغاة (تُعرض)، وعددُها = الحيّة + الملغاة
        $page = $this->sales(['range' => 'today']);
        $this->assertSame(2, $page['pagination']['total']);
        $this->assertSame(['range' => 'today'], array_intersect_key($page['filters'], ['range' => 1]));
    }
}
