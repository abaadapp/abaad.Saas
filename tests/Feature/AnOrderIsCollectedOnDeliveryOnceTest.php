<?php

namespace Tests\Feature;

use App\Exceptions\CollectionRefused;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueReturns;
use App\Support\CollectOnDelivery;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\OrderCorrection;
use App\Support\OrderPaymentState;
use App\Support\OrderStatus;
use App\Support\Permissions;
use App\Support\Receivables;
use App\Support\Store\WebCheckout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * «قبض عند التسليم» — مالُ طلبٍ آجلٍ يُسجَّل مرّةً واحدة، بخدمة التحصيل نفسِها.
 *
 * طلبُ الدفع عند الاستلام بخمسةٍ وعشرين: دخلُه كُتب يومَ طُلب، وذمّتُه على العميل. والزرُّ
 * يُصدر فاتورتَه إن لم تكن، ويسجّل التحصيلَ عليها بمفتاح المحاولة وبصمتها — فلا تحصيلَ
 * ثانٍ ولا دخلَ ثانٍ، ولا ما فوق الباقي إلّا بطلبٍ صريح. ويحترم صلاحيةَ التحصيل وإصدارِ
 * الفاتورة والفرع. والتسليمُ وحده لا يكتب قبضًا.
 */
class AnOrderIsCollectedOnDeliveryOnceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $vase;

    private Product $ring;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow(Carbon::parse('2027-02-10 10:00:00', 'Asia/Muscat'));
        $this->shop = Business::create(['name' => 'متجر التسليم', 'type' => 'عام', 'status' => 'نشط', 'site_slug' => 'cod-collect', 'tier' => 'gold',
            'storefront_theme' => Business::THEME_RIBBON, 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        MarketingSettings::save($this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cod-owner@abaad.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true, 'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهرية', 'price' => 15, 'cost' => 5, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $this->ring = Product::create(['business_id' => $this->shop->id, 'name' => 'خاتم', 'price' => 10, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id]);
        $this->actingAs($this->owner);
        session(['current_branch' => null]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** باقي فاتورة الطلب كما يقرؤه الدفتر — حالُ الطلب على الشارة لا تحمل مبلغًا */
    private function remaining(Order $order): float
    {
        $id = DB::table('customer_invoice_orders')->where('order_id', $order->id)->value('customer_invoice_id');

        return round((float) DB::table('customer_invoices')->where('id', $id)->selectRaw(CustomerInvoice::outstandingSql().' as o')->value('o'), 3);
    }

    private function cod(string $phone = '96899130001'): Order
    {
        return WebCheckout::place($this->shop->fresh(), [
            'items' => [['id' => $this->vase->id, 'variant_id' => null, 'qty' => 1], ['id' => $this->ring->id, 'variant_id' => null, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => $phone, 'date' => '2027-02-11',
        ], 'ar');
    }

    private function staff(array $permissions): User
    {
        static $n = 0;
        $n++;

        return User::create(['business_id' => $this->shop->id, 'name' => 'مندوب '.$n, 'email' => 'cod-staff'.$n.'@abaad.test',
            'password' => bcrypt('x'), 'role' => 'delivery', 'status' => 'نشط', 'permissions' => $permissions]);
    }

    private function collect(Order $order, float $amount, ?string $key = null, array $extra = []): TestResponse
    {
        return $this->from(route('admin.orders.show', $order->number))->post(route('admin.orders.collectOnDelivery', $order->number), $extra + [
            'amount' => $amount, 'method' => 'نقدي', 'request_key' => $key ?? (string) Str::uuid(),
        ]);
    }

    /** ما يكتبه المال — يُعدّ قبل الضغط وبعده */
    private function books(): array
    {
        $bid = $this->shop->id;

        return [
            'invoices' => DB::table('customer_invoices')->where('business_id', $bid)->count(),
            'payments' => DB::table('customer_payments')->where('business_id', $bid)->count(),
            'allocations' => DB::table('customer_payment_allocations')->count(),
            'entries' => DB::table('journal_entries')->where('business_id', $bid)->count(),
            'transactions' => DB::table('transactions')->where('business_id', $bid)->count(),
            'revenue' => Ledger::netRevenue($bid),
            'receivable' => round(Receivables::outstanding($bid), 3),
            'credit' => round(Receivables::credit($bid), 3),
        ];
    }

    private function refused(TestResponse $response, string $says): void
    {
        $response->assertSessionHasErrors('amount');
        $this->assertStringContainsString($says, (string) session('errors')->first('amount'));
    }

    /* ═══════════ ١) طلبٌ بلا فاتورة: يُصدرها ويحصّل عليها — مرّةً واحدة، بلا دخلٍ ثانٍ ═══════════ */

    public function test_an_order_without_an_invoice_is_invoiced_and_collected_once_without_new_income(): void
    {
        $order = $this->cod();
        $offer = $this->get(route('admin.orders.show', $order->number))->assertOk()->viewData('page')['props']['collectOnDelivery'];
        $this->assertTrue($offer['may']);
        $this->assertTrue($offer['issues_invoice'], 'يُقال قبل الضغط إنّ الزرّ يُصدر الفاتورة');
        $this->assertSame(25.0, $offer['due']);

        $before = $this->books();
        $key = (string) Str::uuid();
        $this->collect($order, 25, $key)->assertSessionHasNoErrors();
        $after = $this->books();

        // فاتورةٌ واحدة، وتحصيلٌ واحد بمبلغه — والدخلُ كما كُتب يومَ البيع
        $this->assertSame($before['invoices'] + 1, $after['invoices']);
        $this->assertSame($before['payments'] + 1, $after['payments']);
        $this->assertSame($before['revenue'], $after['revenue'], 'القبضُ عند التسليم كتب دخلًا ثانيًا');
        $this->assertSame($before['transactions'], $after['transactions'], 'القبضُ كتب صفَّ حركةٍ جديدًا');
        $this->assertSame(round($before['receivable'] - 25, 3), $after['receivable']);

        // ويُسجَّل الموظّفُ والمبلغُ والوقتُ والوسيلة
        $payment = CustomerPayment::where('business_id', $this->shop->id)->sole();
        $this->assertSame($this->owner->id, (int) $payment->created_by);
        $this->assertSame(25.0, (float) $payment->amount);
        $this->assertSame('نقدي', $payment->method);
        $this->assertSame('2027-02-10', Carbon::parse($payment->occurred_at)->toDateString());
        $this->assertTrue(DB::table('activity_logs')->where('business_id', $this->shop->id)->where('subject_type', 'order')
            ->where('subject_id', $order->id)->where('description', 'like', '%قبضًا عند التسليم%'.$payment->number.'%')->exists());

        $this->assertSame(OrderPaymentState::PAID, OrderPaymentState::of($order->fresh())['state']);
        $this->assertSame('غير مدفوع', $order->fresh()->payment_status, 'حقلُ البيعة الآجلة لا يُقلب');
        $this->assertNull($this->get(route('admin.orders.show', $order->number))->viewData('page')['props']['collectOnDelivery'], 'لا زرَّ لطلبٍ سُدّد');

        // ضغطةٌ ثانية بالمفتاح نفسِه: تُردّ الأولى ولا يُكتب شيء
        $this->collect($order, 25, $key)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        $this->assertSame($after, $this->books());

        // ومفتاحٌ آخر على طلبٍ سُدّد: يُردّ بأنّ الفاتورة مدفوعة
        $this->refused($this->collect($order, 25), 'مدفوعة بالكامل');
        $this->assertSame($after, $this->books());
    }

    /* ═══════════ ١ب) خدمةُ التحصيل المحميّة وحدها — لا كتابةَ موازية ═══════════ */

    public function test_the_door_writes_money_only_through_the_protected_collection_service(): void
    {
        // في المصدر: نداءٌ واحدٌ لـ`CustomerPayments::record`، ولا كتابةَ مالٍ بغيره في الباب ولا في خدمته
        $service = (string) file_get_contents(app_path('Support/CollectOnDelivery.php'));
        $door = (string) file_get_contents(app_path('Http/Controllers/Admin/CollectOnDeliveryController.php'));
        $code = fn (string $src) => (string) preg_replace('~/\*.*?\*/|//[^\n]*~s', '', $src);
        $this->assertSame(1, substr_count($code($service), 'CustomerPayments::record('), 'الخدمةُ لا تنادي خدمةَ التحصيل مرّةً واحدة');
        foreach ([$code($service), $code($door)] as $src) {
            foreach (['CustomerPayment::create', 'CustomerPayment::insert', 'CustomerPayment::forceCreate', 'new CustomerPayment', 'CustomerPaymentAllocation',
                "'customer_payments'", "'customer_payment_allocations'", 'Ledger::post', 'JournalEntry', 'Books::', '->allocations()'] as $forbidden) {
                $this->assertStringNotContainsString($forbidden, $src, "كتابةُ مالٍ موازية في باب القبض: {$forbidden}");
            }
        }
        $this->assertSame(0, substr_count($code($door), 'CustomerPayments::record('), 'البابُ يكتب المالَ بنفسه بدل خدمته');

        // وفي الأثر: ما كُتب هو ما تكتبه خدمةُ التحصيل — مفتاحُه وبصمتُه وقيدُه بمصدرها وسطرُ نشاطها
        $order = $this->cod();
        $key = (string) Str::uuid();
        $this->collect($order, 25, $key)->assertSessionHasNoErrors();
        $payment = CustomerPayment::where('business_id', $this->shop->id)->sole();
        $invoice = CustomerInvoice::where('business_id', $this->shop->id)->sole();

        $this->assertSame($key, $payment->request_key);
        $this->assertSame(CustomerPayments::fingerprint($this->shop->id, (int) $order->customer_id, 25.0, 'نقدي',
            ['method' => 'نقدي', 'bank_account_id' => null, 'cheque_due_at' => null, 'notes' => null], [$invoice->id => 25.0], false, $this->owner->id),
            $payment->request_fingerprint, 'التحصيلُ لم يُكتب ببصمة خدمة التحصيل');
        $this->assertTrue(DB::table('journal_entries')->where('business_id', $this->shop->id)->where('source', CustomerPayments::SOURCE)
            ->where('sourceable_type', CustomerPayment::class)->where('sourceable_id', $payment->id)->exists(), 'لا قيدَ لخدمة التحصيل');
        $this->assertTrue(DB::table('activity_logs')->where('business_id', $this->shop->id)->where('subject_type', 'customer_payment')
            ->where('subject_id', $payment->id)->exists(), 'لا سطرَ نشاطٍ لخدمة التحصيل');
    }

    /* ═══════════ ٢) الجزئيّ والباقي — ولا شيءَ فوقه إلّا بطلبٍ صريح ═══════════ */

    public function test_a_partial_collection_leaves_the_rest_and_nothing_goes_past_it_unless_asked(): void
    {
        $order = $this->cod();
        $this->collect($order, 10)->assertSessionHasNoErrors();
        $pay = OrderPaymentState::of($order->fresh());
        $this->assertSame(OrderPaymentState::PARTIAL, $pay['state']);
        $this->assertSame(15.0, $this->remaining($order));
        $this->assertSame(15.0, $this->get(route('admin.orders.show', $order->number))->viewData('page')['props']['collectOnDelivery']['due']);

        // أكثرُ من الباقي بلا الخيار: يُردّ ولا يُكتب شيء
        $before = $this->books();
        $this->refused($this->collect($order, 20), '15');
        $this->assertSame($before, $this->books());

        // ومع «اترك المبلغ الزائد رصيدًا للعميل»: يُخصَّص الباقي، والزائدُ رصيدٌ — لا دخل
        $this->collect($order, 20, null, ['leave_excess' => true])->assertSessionHasNoErrors();
        $after = $this->books();
        $this->assertSame(OrderPaymentState::PAID, OrderPaymentState::of($order->fresh())['state']);
        $this->assertSame(round($before['credit'] + 5, 3), $after['credit']);
        $this->assertSame($before['revenue'], $after['revenue']);
        $this->assertSame(1, CustomerInvoice::where('business_id', $this->shop->id)->count(), 'فاتورةٌ واحدة للطلب');
    }

    public function test_a_refused_first_collection_leaves_no_orphan_invoice(): void
    {
        $order = $this->cod();
        $before = $this->books();

        // الطلبُ بلا فاتورة، والمبلغُ فوق إجماليّه: يُردّ — ولا تبقى فاتورةٌ صدرت له
        $this->refused($this->collect($order, 30), '25');
        $this->assertSame($before, $this->books());
        $this->assertSame(0, CustomerInvoice::where('business_id', $this->shop->id)->count());
    }

    public function test_the_same_key_with_another_amount_is_refused_and_writes_nothing(): void
    {
        $order = $this->cod();
        $key = (string) Str::uuid();
        $this->collect($order, 10, $key)->assertSessionHasNoErrors();
        $once = $this->books();

        $this->refused($this->collect($order, 15, $key), 'بتفاصيل أخرى');
        $this->assertSame($once, $this->books());
    }

    public function test_a_matching_collection_under_another_key_is_asked_about_and_written_only_when_confirmed_new(): void
    {
        $order = $this->cod();
        $this->collect($order, 10)->assertSessionHasNoErrors();
        $once = $this->books();

        // مندوبٌ وكاشيرٌ يقبضان العشرةَ نفسَها من جهازين: يُسأل الثاني ولا يُكتب شيء
        $this->collect($order, 10)->assertSessionHasErrors('duplicate');
        $this->assertStringContainsString('هذا تحصيل جديد', (string) session('errors')->first('duplicate'));
        $this->assertSame($once, $this->books());

        // «هذا تحصيل جديد»: قسطٌ ثانٍ حقيقيّ — يُكتب، ولا يتجاوز الباقي
        $this->collect($order, 10, null, ['confirm_new' => true])->assertSessionHasNoErrors();
        $this->assertSame(5.0, $this->remaining($order));
        $this->assertSame($once['payments'] + 1, $this->books()['payments']);
    }

    /* ═══════════ ٢ب) الذرّيّة: فشلٌ بعد إصدار الفاتورة وقبل كتابة التحصيل ═══════════ */

    /**
     * الفاتورةُ والتحصيلُ في معاملةٍ واحدة (`CollectOnDelivery::collect`): سقوطُ التحصيل بعد أن
     * صدرت الفاتورة يُرجع الاثنين معًا — فلا تبقى فاتورةٌ يتيمة ولا نصفُ قبض. وإعادةُ المحاولة
     * بالمفتاح نفسِه بعدها تُصدر فاتورةً واحدة وتكتب تحصيلًا واحدًا.
     */
    public function test_a_failure_after_the_invoice_and_before_the_collection_leaves_neither_and_a_retry_writes_each_once(): void
    {
        $order = $this->cod();
        $before = $this->books();
        $key = (string) Str::uuid();
        $issued = 0;
        CustomerInvoice::created(function () use (&$issued) {
            $issued++;
        });
        // تسقط كتابةُ التحصيل نفسُها — بعد أن صدرت الفاتورة في المعاملة
        CustomerPayment::creating(function () {
            throw new \RuntimeException('انقطع الاتصال بالقاعدة');
        });

        $this->refused($this->collect($order, 25, $key), 'انقطع الاتصال بالقاعدة');
        $this->assertSame(1, $issued, 'لم تصل المحاولةُ إلى إصدار الفاتورة — الاختبار لا يختبر ما يقول');
        $this->assertSame($before, $this->books(), 'بقي أثرٌ من محاولةٍ سقطت');
        $this->assertSame(0, CustomerInvoice::where('business_id', $this->shop->id)->count(), 'بقيت فاتورةٌ يتيمة');
        $this->assertSame(OrderPaymentState::UNPAID, OrderPaymentState::of($order->fresh())['state']);

        // عاد الاتصال: المفتاحُ نفسُه يكتب مرّةً واحدة — فاتورةٌ واحدة وتحصيلٌ واحد
        CustomerPayment::flushEventListeners();
        $this->collect($order, 25, $key)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
        $this->assertSame(1, CustomerInvoice::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, CustomerPayment::where('business_id', $this->shop->id)->count());
        // وإعادةٌ ثالثة بالمفتاح نفسِه: تُردّ الأولى ولا تكتب
        $once = $this->books();
        $this->collect($order, 25, $key)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        $this->assertSame($once, $this->books());
    }

    /** ردٌّ ضاع: الخادمُ كتب والمتصفّحُ لم يرَ — والإعادةُ بالمفتاح نفسِه تُردّ الأولى ولا تُصدر شيئًا */
    public function test_a_lost_reply_then_a_retry_with_the_same_key_writes_nothing_more(): void
    {
        $order = $this->cod();
        $key = (string) Str::uuid();
        $this->collect($order, 10, $key)->assertSessionHasNoErrors();
        $once = $this->books();
        $this->assertSame(1, $once['invoices']);

        foreach ([1, 2] as $_) {
            $this->collect($order, 10, $key)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        }
        $this->assertSame($once, $this->books(), 'الإعادةُ بالمفتاح نفسِه كتبت فاتورةً أو تحصيلًا');
        $this->assertSame(15.0, $this->remaining($order));
    }

    /* ═══════════ ٣) الصلاحيات والفروع ═══════════ */

    public function test_it_needs_the_collect_permission_and_invoicing_needs_its_own(): void
    {
        $order = $this->cod();
        $before = $this->books();

        // مندوبٌ بلا «تسجيل تحصيل من عميل»: لا زرَّ يُفتح، والبابُ ٤٠٣
        $driver = $this->staff(['dashboard', 'orders', 'preparation']);
        $this->actingAs($driver);
        $offer = $this->get(route('admin.orders.show', $order->number))->assertOk()->viewData('page')['props']['collectOnDelivery'];
        $this->assertFalse($offer['may']);
        $this->assertStringContainsString('تسجيل تحصيل من عميل', $offer['refusal'], 'يُقال للمندوب ما ينقصه أوّلًا');
        // ولا يُكشف له ما قُبض: لا المتبقّي ولا رقمُ فاتورة الطلب
        $this->assertNull($offer['due']);
        $this->assertNull($offer['invoice']);
        $this->collect($order, 25)->assertForbidden();
        // والخدمةُ نفسُها تردّه — لا البابُ وحده: من يناديها من موضعٍ آخر لا يتجاوز الصلاحية
        $orderInvoiced = $this->cod('96899130009');
        CustomerInvoices::consolidate(Customer::findOrFail($orderInvoiced->customer_id), [$orderInvoiced->id], [], $this->owner->id);
        try {
            CollectOnDelivery::collect($orderInvoiced->fresh(), $driver, ['amount' => 25, 'method' => 'نقدي', 'request_key' => (string) Str::uuid()]);
            $this->fail('الخدمة قبضت ممّن لا يملك التحصيل');
        } catch (CollectionRefused $e) {
            $this->assertStringContainsString('تسجيل تحصيل من عميل', $e->getMessage());
        }
        $before = $this->books();

        // يملك التحصيلَ لا الإصدار، والطلبُ بلا فاتورة: يُردّ بسببه
        $collector = $this->staff(['dashboard', 'orders', 'preparation', Permissions::CUSTOMER_PAYMENT_CREATE]);
        $this->actingAs($collector);
        $offer = $this->get(route('admin.orders.show', $order->number))->viewData('page')['props']['collectOnDelivery'];
        $this->assertFalse($offer['may']);
        $this->assertStringContainsString('إصدار فاتورة عميل', $offer['refusal']);
        $this->refused($this->collect($order, 25), 'إصدار فاتورة عميل');
        $this->assertSame($before, $this->books());
        $this->assertFalse($collector->fresh()->may(Permissions::CUSTOMER_INVOICE_ISSUE), 'لم تُمنح صلاحيةٌ في الطريق');

        // صدرت فاتورتُه بيد من يملكها: يقبضه من يملك التحصيل وحده
        CustomerInvoices::consolidate(Customer::findOrFail($order->customer_id), [$order->id], [], $this->owner->id);
        $this->collect($order, 25)->assertSessionHasNoErrors();
        $this->assertSame($collector->id, (int) CustomerPayment::where('business_id', $this->shop->id)->sole()->created_by);
    }

    public function test_a_collector_bound_to_another_branch_cannot_collect_this_branchs_order(): void
    {
        $order = $this->cod();
        $order->forceFill(['branch_id' => $this->branch->id])->save();
        $there = Branch::create(['business_id' => $this->shop->id, 'name' => 'السيب']);
        $away = $this->staff(['dashboard', 'orders', Permissions::CUSTOMER_PAYMENT_CREATE, Permissions::CUSTOMER_INVOICE_ISSUE]);
        $away->branches()->attach($there->id);
        $this->actingAs($away);
        $before = $this->books();

        $this->refused($this->collect($order, 25), 'فرعٍ لست مُسنَدًا إليه');
        $this->assertSame($before, $this->books());

        $local = $this->staff(['dashboard', 'orders', Permissions::CUSTOMER_PAYMENT_CREATE, Permissions::CUSTOMER_INVOICE_ISSUE]);
        $local->branches()->attach($this->branch->id);
        $this->actingAs($local);
        $this->collect($order, 25)->assertSessionHasNoErrors();
    }

    /* ═══════════ ٤) ما لا يُقبض عند تسليمه ═══════════ */

    public function test_a_cancelled_a_shared_and_a_card_paid_order_are_not_collected_here(): void
    {
        $cancelled = $this->cod('96899130002');
        OrderCorrection::cancel($cancelled->fresh(), 'لم يحضر', true);
        $this->assertNull($this->get(route('admin.orders.show', $cancelled->number))->viewData('page')['props']['collectOnDelivery']);
        $this->refused($this->collect($cancelled, 25), 'ملغى');

        // فاتورةٌ تجمعه بغيره: نصيبُه منها تقدير — تُحصَّل من صفحتها
        $first = $this->cod('96899130003');
        $second = $this->cod('96899130003');
        CustomerInvoices::consolidate(Customer::findOrFail($first->customer_id), [$first->id, $second->id], [], $this->owner->id);
        $before = $this->books();
        $this->refused($this->collect($first, 25), 'مع طلباتٍ أخرى');
        $this->assertSame($before, $this->books());

        // ودفعُ الكاشير النقديّ مدفوعٌ عند بيعه — لا يُقبض ثانيةً
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 15]],
            'payment_method' => 'نقدي', 'client_uuid' => 'cod-cash-sale',
        ])->assertOk();
        $cash = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->assertNull($this->get(route('admin.orders.show', $cash->number))->viewData('page')['props']['collectOnDelivery']);
        $this->refused($this->collect($cash, 15), 'لم يُبع آجلًا');
    }

    /* ═══════════ ٥) التسليمُ وحده لا يكتب قبضًا ═══════════ */

    public function test_delivering_the_order_alone_records_no_collection(): void
    {
        $order = $this->cod();
        $before = $this->books();

        // طلبُ استلامٍ من المحل: جاهزٌ ثمّ «تم الاستلام» — الزبونُ أخذه ولم يُسجَّل مالُه
        foreach ([OrderStatus::PREPARING, OrderStatus::READY, OrderStatus::PICKED_UP] as $status) {
            $this->post(route('admin.orders.status', $order->number), ['status' => $status])->assertSessionHasNoErrors();
        }

        $this->assertSame(OrderStatus::PICKED_UP, $order->fresh()->status);
        $after = $this->books();
        $this->assertSame($before, $after, 'نقلُ الحال وحده كتب شيئًا');
        $this->assertSame($before['invoices'], $after['invoices'], 'نقلُ الحال أصدر فاتورة');
        $this->assertSame($before['payments'], $after['payments'], 'التسليمُ كتب تحصيلًا');
        $this->assertSame($before['receivable'], $after['receivable']);
        $this->assertSame(OrderPaymentState::UNPAID, OrderPaymentState::of($order->fresh())['state']);
        // والزرُّ باقٍ بعد التسليم — بالمبلغ كلِّه
        $this->assertSame(25.0, $this->get(route('admin.orders.show', $order->number))->viewData('page')['props']['collectOnDelivery']['due']);
    }

    /* ═══════════ ٦) لوحةُ التجهيز ═══════════ */

    public function test_the_board_offers_it_on_the_card_and_the_options_once(): void
    {
        $order = $this->cod();
        $props = $this->get(route('admin.preparation.index'))->assertOk()->viewData('page')['props'];
        $card = collect($props['orders'])->firstWhere('number', $order->number);
        $this->assertTrue($card['collect_on_delivery']['may']);
        $this->assertSame(25.0, $card['collect_on_delivery']['due']);
        $this->assertContains('نقدي', $props['collectOptions']['methods']);

        $this->collect($order, 25)->assertSessionHasNoErrors();
        $props = $this->get(route('admin.preparation.index'))->viewData('page')['props'];
        $this->assertNull(collect($props['orders'])->firstWhere('number', $order->number)['collect_on_delivery']);
    }
}
