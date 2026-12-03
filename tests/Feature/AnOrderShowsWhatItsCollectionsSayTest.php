<?php

namespace Tests\Feature;

use App\Models\BankAccount;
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
use App\Models\StorePaymentIntent;
use App\Models\Transaction;
use App\Models\User;
use App\Support\BoutiqueReturns;
use App\Support\Cheques;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\DocumentRenderer;
use App\Support\DocumentTemplates;
use App\Support\Ledger;
use App\Support\Lists\SalesRegister;
use App\Support\MarketingSettings;
use App\Support\OrderCorrection;
use App\Support\OrderPaymentState;
use App\Support\Store\WebCheckout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * كلمةُ السداد على الشارة تقول ما تقوله تحصيلاتُه — في كلّ شاشةٍ يُقرأ فيها حالُ السداد.
 *
 * طلبُ الدفع عند الاستلام يُكتب «غير مدفوع» يومَ يُطلب، ويُقبض مالُه بعدها على فاتورة
 * العميل. فكانت صفحةُ الطلب والصندوقُ ولوحةُ التجهيز والإيصال تقول «غير مدفوع» بعد أن
 * قُبض كلُّه. والكلمةُ تُشتقّ من التحصيلات (`OrderPaymentState`) بقاعدة سجلّ كل المبيعات
 * نفسها، ولا يُكتب شيء: حقلُ الطلب يبقى كما كُتب، ولا صفَّ ولا قيد.
 *
 * وهي نصٌّ داخل الشارة الموجودة: لا مبلغَ في ما يُرسل للشاشة، ولا سطرَ على الإيصال غيرَ
 * سطر «حالة الدفع» نفسِه.
 */
class AnOrderShowsWhatItsCollectionsSayTest extends TestCase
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
        $this->shop = Business::create(['name' => 'متجر السداد', 'type' => 'عام', 'status' => 'نشط', 'site_slug' => 'paystate', 'tier' => 'gold',
            'storefront_theme' => Business::THEME_RIBBON, 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        MarketingSettings::save($this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'paystate@abaad.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true, 'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        // صنفُ المتجر 15.000 وصنفُ بوتيك لمى 10.000 — الطلب 25.000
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

    private function cod(string $phone = '96899110001'): Order
    {
        return WebCheckout::place($this->shop->fresh(), [
            'items' => [['id' => $this->vase->id, 'variant_id' => null, 'qty' => 1], ['id' => $this->ring->id, 'variant_id' => null, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => $phone, 'date' => '2027-02-11',
        ], 'ar');
    }

    private function invoice(Order ...$orders): CustomerInvoice
    {
        $customer = Customer::findOrFail($orders[0]->fresh()->customer_id);

        return CustomerInvoices::consolidate($customer, array_map(fn (Order $o) => $o->id, $orders), [], $this->owner->id);
    }

    private function collect(CustomerInvoice $invoice, float $amount, array $extra = []): CustomerPayment
    {
        $customer = Customer::findOrFail($invoice->customer_id);

        return CustomerPayments::record($this->shop->id, $customer, $amount, $extra + ['method' => 'نقدي'], [$invoice->id => $amount], $this->owner->id);
    }

    /** ما يكتبه النظامُ من مالٍ وحركة — يُعدّ قبل القراءة وبعدها */
    private function written(): array
    {
        return [
            'payments' => DB::table('customer_payments')->count(),
            'allocations' => DB::table('customer_payment_allocations')->count(),
            'transactions' => DB::table('transactions')->count(),
            'entries' => DB::table('journal_entries')->count(),
            'notes' => DB::table('customer_credit_notes')->count(),
            'payment_status' => DB::table('orders')->orderBy('id')->pluck('payment_status')->all(),
        ];
    }

    /** حالُ الطلب كما تقوله كلُّ شاشة */
    private function screens(Order $order): array
    {
        $order = $order->fresh();
        $admin = $this->get(route('admin.orders.show', $order->number))->assertOk()->viewData('page')['props']['order']['pay_state'];
        $pos = $this->withSession(['current_branch' => $this->branch->id])
            ->get(route('pos.order-details', $order->number))->assertOk()->viewData('page')['props']['order']['pay_state'];
        $board = collect($this->get(route('admin.preparation.index'))->assertOk()->viewData('page')['props']['orders'])
            ->firstWhere('number', $order->number)['pay_state'] ?? null;
        $strip = DocumentRenderer::saleStrip($this->shop->id, $order->load('items'),
            array_merge(DocumentTemplates::settings($this->shop->id, 'sale'), ['show_payment_status' => true]), 80);
        $row = collect(SalesRegister::rows(Request::create('/admin/sales', 'GET')))->firstWhere('number', $order->number);
        // وشاشةُ السجلّ نفسُها (صفحةٌ لا ملفّ) — ما يراه التاجر في الجدول
        $screenRow = collect($this->get(route('admin.customerInvoices.sales'))->assertOk()->viewData('page')['props']['rows'])
            ->firstWhere('number', $order->number);

        return ['admin' => $admin, 'pos' => $pos, 'board' => $board, 'strip' => $strip, 'register' => $row['pay_state'] ?? null,
            'registerPay' => $row['pay'] ?? null, 'registerScreen' => $screenRow['pay'] ?? null];
    }

    /** كلُّ شاشةٍ تقول الشيءَ نفسَه — والسجلُّ معها — ولا مبلغَ في ما يُرسل لها */
    private function assertSays(Order $order, string $state, ?string $label = null, ?string $marker = null, ?string $chequeMarker = null, bool $onBoard = true): array
    {
        $before = $this->written();
        $s = $this->screens($order);
        $this->assertSame($before, $this->written(), 'قراءةُ الشاشات كتبت شيئًا');

        $label ??= $state;
        foreach (['admin' => $s['admin'], 'pos' => $s['pos']] + ($onBoard ? ['board' => $s['board']] : []) as $where => $pay) {
            $this->assertNotNull($pay, "لا حالَ سدادٍ في «{$where}»");
            $this->assertSame($state, $pay['state'], "«{$where}» تقول حالًا أخرى");
            $this->assertSame($label, $pay['label'], "«{$where}» تكتب على الشارة غيرَ ما يُقال");
            $this->assertSame($marker, $pay['marker'], "«{$where}»: علامةُ الاسترداد");
            $this->assertSame($chequeMarker, $pay['cheque_marker'], "«{$where}»: علامةُ الشيك");
            // لا مبلغَ ولا حقلَ جديدًا: أربعةُ مفاتيحَ نصّيّة لا غير
            $this->assertSame(['cheque_marker', 'label', 'marker', 'state'], collect(array_keys($pay))->sort()->values()->all(), "«{$where}» تُرسل غيرَ الكلمات");
        }
        $this->assertSame($state, $s['register'], 'سجلُّ كل المبيعات يقول غيرَ ما تقوله الشاشة');
        $this->assertSame($s['admin'], $s['registerPay'], 'ملفُّ السجلّ يكتب على الشارة غيرَ ما تكتبه صفحةُ الطلب');
        $this->assertSame($s['admin'], $s['registerScreen'], 'جدولُ السجلّ يكتب على الشارة غيرَ ما تكتبه صفحةُ الطلب');
        $text = implode(' · ', array_filter([$label, $marker, $chequeMarker]));
        $this->assertStringContainsString('<td class="l">'.$text.'</td>', $s['strip'], 'الإيصال يطبع كلمةً أخرى');
        // وبلا سطرٍ جديدٍ على الإيصال: لا مبلغَ مقبوضًا ولا متبقّيًا ولا رصيدًا
        $this->assertStringNotContainsString('data-pay=', $s['strip'], 'الإيصال زاد سطرًا');

        return $s['admin'];
    }

    private function bank(): BankAccount
    {
        return BankAccount::create(['business_id' => $this->shop->id, 'bank_name' => 'بنك مسقط', 'label' => 'الرئيسي', 'active' => true, 'is_primary' => true]);
    }

    private function tillSale(string $uuid, int $qty = 1, array $extra = []): Order
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => $qty, 'price' => 15]],
            'payment_method' => 'نقدي', 'client_uuid' => $uuid,
        ] + $extra)->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    /* ═══════════ ١) طلبُ الدفع عند الاستلام: من «غير مدفوع» إلى «مدفوع» بفاتورته ═══════════ */

    public function test_a_cod_order_reads_its_invoice_from_unpaid_to_paid_on_every_screen(): void
    {
        $order = $this->cod();
        $this->assertSame(25.0, (float) $order->total);
        $this->assertSays($order, OrderPaymentState::UNPAID);

        $invoice = $this->invoice($order);
        $this->assertSays($order, OrderPaymentState::UNPAID);

        Carbon::setTestNow(Carbon::parse('2027-02-13 10:00:00', 'Asia/Muscat'));
        $this->collect($invoice, 10);
        $this->assertSays($order, OrderPaymentState::PARTIAL);

        Carbon::setTestNow(Carbon::parse('2027-03-02 10:00:00', 'Asia/Muscat'));
        $this->collect($invoice, 15);
        $this->assertSays($order, OrderPaymentState::PAID);

        // والحقلُ كما كُتب يومَ البيع — معناه للدفتر «بيعةٌ آجلة»، ولا يُقلب
        $this->assertSame('غير مدفوع', $order->fresh()->payment_status);
        $this->assertSame(2, DB::table('customer_payments')->count(), 'تحصيلان لا ثالث');
    }

    public function test_a_second_collection_attempt_leaves_the_order_paid_once(): void
    {
        $order = $this->cod();
        $invoice = $this->invoice($order);
        $this->collect($invoice, 25);

        try {
            // قد يردّها إصلاحُ التحصيل المكرّر، وقد تمرّ رصيدًا للعميل — والعرضُ واحدٌ في الحالين
            $this->collect($invoice->fresh(), 25);
        } catch (\Throwable) {
        }

        $this->assertSays($order, OrderPaymentState::PAID);
    }

    /* ═══════════ ٢) الملغى ملغى — قُبض أو لم يُقبض، ولا يعني ذلك أنّه رُدّ ═══════════ */

    public function test_a_cancelled_order_reads_cancelled_whether_or_not_it_was_paid(): void
    {
        $never = $this->cod('96899110003');
        OrderCorrection::cancel($never->fresh(), 'لم يحضر', true);
        // لا «غير مدفوع» عن طلبٍ أُلغي ولم يُقبض
        $this->assertSays($never, OrderPaymentState::VOID, onBoard: false);

        $paid = $this->cod('96899110004');
        $this->collect($this->invoice($paid), 25);
        OrderCorrection::cancel($paid->fresh(), 'أُعيد', true);
        // وطلبٌ قُبض مالُه ثمّ أُلغي: «ملغى» حالَ الطلب — لا «مسترد»، فالمالُ رصيدٌ للعميل لم يُردّ
        $this->assertSays($paid, OrderPaymentState::VOID, onBoard: false);
        $this->assertSame(0, DB::table('transactions')->where('kind', Transaction::ORDER_REFUND)->count());
    }

    public function test_a_cancelled_till_sale_reads_cancelled_not_paid(): void
    {
        $order = $this->tillSale('paystate-cancel-cash');
        $this->assertSame(15.0, round(Ledger::balance($this->shop->id, 'cash'), 3));
        $this->assertSays($order, OrderPaymentState::PAID, onBoard: false);

        OrderCorrection::cancel($order->fresh(), 'تراجع الزبون', true);

        // كان الإيصالُ يطبع «مدفوع» عن بيعةٍ أُلغيت
        $this->assertSays($order, OrderPaymentState::VOID, onBoard: false);
        $this->assertSame(0.0, round(Ledger::balance($this->shop->id, 'cash'), 3), 'الدفترُ يقول الشيءَ نفسَه: الصندوقُ صفر');
    }

    /* ═══════════ ٣) المردودُ نقدًا بعد تصحيح — كلمةٌ في الشارة نفسها ═══════════ */

    public function test_a_refund_after_a_paid_sale_says_partly_refunded_and_a_whole_one_says_refunded(): void
    {
        $order = $this->tillSale('paystate-refund', 3);
        $item = $order->items()->firstOrFail();

        OrderCorrection::setQuantity($order->fresh(), $item, 1, 'أعاد قطعتين', 'refunded', 'نقدي');
        $this->assertSays($order, OrderPaymentState::PAID, marker: OrderPaymentState::PARTLY_REFUNDED, onBoard: false);

        // وما رُدّ كلُّه (لم يبقَ من قيمته شيء) يُسمّى باسمه بدل «مدفوع»
        DB::table('orders')->where('id', $order->id)->update(['total' => 0]);
        $pay = OrderPaymentState::of($order->fresh());
        $this->assertSame('مسترد بالكامل', $pay['label']);
        $this->assertNull($pay['marker']);
    }

    /* ═══════════ ٤) ما قُبض عند البيع ═══════════ */

    public function test_a_card_paid_web_order_is_paid_without_an_invoice(): void
    {
        $payload = [
            'items' => [['id' => $this->vase->id, 'variant_id' => null, 'qty' => 1], ['id' => $this->ring->id, 'variant_id' => null, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => 'card', 'name' => 'سارة', 'phone' => '96899110002', 'date' => '2027-02-11',
        ];
        $intent = StorePaymentIntent::create(['business_id' => $this->shop->id, 'reference' => 'paystate-card-1', 'amount' => 25, 'currency' => 'OMR',
            'status' => StorePaymentIntent::PAID, 'provider_transaction_id' => '990001', 'payload' => $payload, 'lang' => 'ar']);
        $order = WebCheckout::place($this->shop->fresh(), $payload, 'ar', paid: true, intent: $intent);

        $this->assertSays($order, OrderPaymentState::PAID);
    }

    public function test_a_till_credit_sale_follows_its_invoice(): void
    {
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'credit_limit' => null]);
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 15], ['id' => $this->ring->id, 'name' => 'خاتم', 'qty' => 1, 'price' => 10]],
            'payment_method' => 'نقدي', 'client_uuid' => 'paystate-credit', 'customer_id' => $company->id, 'credit' => true,
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $invoice = CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($order->id))->firstOrFail();

        $this->assertSays($order, OrderPaymentState::UNPAID, onBoard: false);
        $this->collect($invoice, 25);
        $this->assertSays($order, OrderPaymentState::PAID, onBoard: false);
    }

    /* ═══════════ ٥) الشيك: تحت التحصيل يُقال باسمه لا «مدفوع»، والمرتجعُ ليس شيئًا ═══════════ */

    public function test_a_pending_cheque_never_reads_as_paid_and_a_cleared_one_does(): void
    {
        $bank = $this->bank();
        $order = $this->cod();
        $invoice = $this->invoice($order);
        $cheque = $this->collect($invoice, 25, ['method' => 'شيك', 'bank_account_id' => $bank->id, 'occurred_at' => now()->toDateString()]);

        // الكلمةُ «شيك تحت التحصيل» — لا «مدفوع» في أيّ شاشة ولا على الإيصال
        $this->assertSays($order, OrderPaymentState::PAID, OrderPaymentState::CHEQUE_PENDING);
        $this->assertSame('شيك تحت التحصيل', OrderPaymentState::CHEQUE_PENDING);

        // والملفُّ المصدَّر يكتب ما تكتبه الشاشة
        $cells = [];
        foreach ((SalesRegister::export(Request::create('/admin/sales', 'GET'))->rows)() as $line) {
            $cells[$line['cells'][0]] = $line['cells'][8];
        }
        $this->assertSame('شيك تحت التحصيل', $cells[$order->fresh()->number]);

        // وقاعدةُ الدفتر ومرشّحُ السجلّ لا يتغيّران: «مدفوع» في المرشّح يضمّه كما كان
        $paid = collect(SalesRegister::rows(Request::create('/admin/sales', 'GET', ['payment_state' => OrderPaymentState::PAID])))->pluck('number');
        $this->assertContains($order->fresh()->number, $paid->all());

        // صُرف: صار «مدفوع»
        Cheques::clear($cheque->fresh(), now()->toDateString(), $bank->id, $this->owner->id);
        $this->assertSays($order, OrderPaymentState::PAID);
    }

    public function test_a_partly_paid_invoice_with_a_pending_cheque_adds_the_cheque_word_to_the_same_badge(): void
    {
        $bank = $this->bank();
        $order = $this->cod();
        $invoice = $this->invoice($order);
        $this->collect($invoice, 10, ['method' => 'شيك', 'bank_account_id' => $bank->id, 'occurred_at' => now()->toDateString()]);

        $this->assertSays($order, OrderPaymentState::PARTIAL, chequeMarker: OrderPaymentState::CHEQUE_PENDING);
    }

    public function test_a_bounced_cheque_counts_nothing(): void
    {
        $bank = $this->bank();
        $order = $this->cod();
        $invoice = $this->invoice($order);
        $cheque = $this->collect($invoice, 25, ['method' => 'شيك', 'bank_account_id' => $bank->id, 'occurred_at' => now()->toDateString()]);
        Cheques::bounce($cheque->fresh(), 'رُدّ من البنك', $this->owner->id);

        $this->assertSays($order, OrderPaymentState::UNPAID);
    }

    public function test_the_register_file_and_a_standalone_invoice_name_a_pending_cheque_and_a_cancelled_cheque_counts_nothing(): void
    {
        $bank = $this->bank();
        $cheque = ['method' => 'شيك', 'bank_account_id' => $bank->id, 'occurred_at' => now()->toDateString()];
        $order = $this->cod();
        $this->collect($this->invoice($order), 25, $cheque);

        // فاتورةٌ مستقلّة (بلا طلب) سُدّ بعضُها بشيك، وأخرى سُدّت كلُّها بشيك
        $customer = Customer::findOrFail($order->fresh()->customer_id);
        $part = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $customer, ['issued_at' => now()->toDateString()], [
            ['description' => 'باقة', 'quantity' => 1, 'unit_price' => 20, 'tax_rate' => 0],
        ], $this->owner->id))->fresh();
        $this->collect($part, 5, $cheque);
        $whole = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $customer, ['issued_at' => now()->toDateString()], [
            ['description' => 'باقة', 'quantity' => 1, 'unit_price' => 30, 'tax_rate' => 0],
        ], $this->owner->id))->fresh();
        $this->collect($whole, 30, $cheque);

        $rows = collect(SalesRegister::rows(Request::create('/admin/sales', 'GET')))->keyBy('number');
        $this->assertSame(OrderPaymentState::PAID, $rows[$whole->number]['pay_state'], 'مرشِّحُ السجلّ على قاعدة الدفتر');
        $this->assertSame(OrderPaymentState::CHEQUE_PENDING, $rows[$whole->number]['pay']['label']);
        $this->assertSame(OrderPaymentState::PARTIAL, $rows[$part->number]['pay']['label']);
        $this->assertSame(OrderPaymentState::CHEQUE_PENDING, $rows[$part->number]['pay']['cheque_marker']);

        $cells = [];
        foreach ((SalesRegister::export(Request::create('/admin/sales', 'GET'))->rows)() as $line) {
            $cells[$line['cells'][0]] = $line['cells'][8];
        }
        $this->assertSame(OrderPaymentState::CHEQUE_PENDING, $cells[$order->fresh()->number]);
        $this->assertSame(OrderPaymentState::CHEQUE_PENDING, $cells[$whole->number]);
        $this->assertSame(OrderPaymentState::PARTIAL.' · '.OrderPaymentState::CHEQUE_PENDING, $cells[$part->number]);

        // وشيكٌ أُلغي تحصيلُه لا يُعدّ شيئًا
        $payment = CustomerPayment::where('business_id', $this->shop->id)->whereHas('allocations', fn ($q) => $q->where('customer_invoice_id', $whole->id))->firstOrFail();
        CustomerPayments::cancel($payment, 'خطأ في الإدخال', $this->owner->id);
        $row = collect(SalesRegister::rows(Request::create('/admin/sales', 'GET')))->firstWhere('number', $whole->number);
        $this->assertSame(OrderPaymentState::UNPAID, $row['pay']['label']);
    }

    /* ═══════════ ٦) فاتورةٌ لطلبين ═══════════ */

    public function test_an_invoice_for_two_orders_gives_both_the_invoices_word(): void
    {
        $first = $this->cod();
        Carbon::setTestNow(Carbon::parse('2027-02-10 11:00:00', 'Asia/Muscat'));
        $second = $this->cod();
        $invoice = $this->invoice($first, $second);

        $this->assertSays($first, OrderPaymentState::UNPAID);
        $this->collect($invoice, 30);
        // قُبض 30 من 50 — حالُ الفاتورة كما كانت (قاعدةُ السجلّ): «مدفوع جزئيًا» عن الطلبين معًا
        foreach ([$first, $second] as $order) {
            $this->assertSays($order, OrderPaymentState::PARTIAL);
        }
        // وما يجمعه السجلّ لم يتغيّر
        $totals = SalesRegister::totals(Request::create('/admin/sales', 'GET'));
        $this->assertSame(30.0, $totals['collected']);
        $this->assertSame(20.0, $totals['outstanding']);

        $this->collect($invoice->fresh(), 20);
        foreach ([$first, $second] as $order) {
            $this->assertSays($order, OrderPaymentState::PAID);
        }
    }

    public function test_a_cancelled_invoice_returns_the_order_to_unpaid(): void
    {
        $order = $this->cod();
        $invoice = $this->invoice($order);
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);

        $this->assertSays($order, OrderPaymentState::UNPAID);
    }

    /* ═══════════ ٧) ما لا يتغيّر ═══════════ */

    public function test_the_finance_summary_and_transactions_keep_their_words_and_numbers(): void
    {
        $order = $this->cod();
        $this->collect($this->invoice($order), 25);

        $summary = $this->get(route('admin.finance.summary', ['range' => 'month']))->assertOk()->viewData('page')['props'];
        $this->assertArrayNotHasKey('money', $summary, 'الملخّصُ المالي لا يتغيّر في هذا الطلب');
        $tx = $this->get(route('admin.finance.transactions'))->assertOk()->viewData('page')['props']['summary'];
        $this->assertSame(['in', 'out', 'transfers'], array_keys($tx));
    }
}
