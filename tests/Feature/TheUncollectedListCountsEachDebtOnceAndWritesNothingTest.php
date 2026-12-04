<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoicePreparation;
use App\Models\CustomerPayment;
use App\Models\CustomerPaymentLink;
use App\Models\Order;
use App\Models\User;
use App\Models\WhatsAppOrderSession;
use App\Support\Books;
use App\Support\Cheques;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\Receivables;
use App\Support\UncollectedList;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * «الطلبات والفواتير غير المحصّلة» — كلُّ دَينٍ مرّةً، ومجموعُها رقمُ الذمم، ولا تكتب شيئًا.
 *
 * ═══ ما يُثبَت ═══
 *
 *   ١ — الصفوفُ من `Receivables` وحدها: الفاتورةُ الصادرةُ بباقيها، والطلبُ الآجلُ الذي
 *       لم يُفوتَر، وما بقي على فاتورةٍ دُفعت ثمّ زادت. والطلبُ المفوتَرُ في فاتورته
 *       وحدها — ولو جمعت الفاتورةُ طلبين.
 *   ٢ — مجموعُ «المتبقّي» هو `Receivables::outstanding` للنطاق نفسِه، والمطابقةُ بالدفتر نظيفة.
 *   ٣ — الحالُ: غيرُ مدفوع، ومدفوعٌ جزئيًّا، وشيكٌ تحت التحصيل، والدفعُ عند الاستلام.
 *       والشيكُ المعلَّقُ يُقرأ مسدَّدًا في الفاتورة (`paidSql`) فلا يُطرح ثانيةً — يُقال بجواره.
 *   ٤ — المصدرُ من أعمدةٍ قائمة: الصندوق، والموقع، واتساب، والفاتورةُ اليدويّة، والمجمَّعة.
 *   ٥ — الفرعُ فرعُ الفاتورة أو الطلب كما في `outstanding`، ومتجرٌ آخر لا يظهر أبدًا.
 *   ٦ — فتحُ القائمة لا يكتب صفًّا ولا يغيّر صفًّا: لا قيد، ولا حالَ رابط.
 */
class TheUncollectedListCountsEachDebtOnceAndWritesNothingTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Business $other;

    private User $owner;

    private Customer $customer;

    private Customer $monthly;

    private Branch $muscat;

    private Branch $sohar;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-20 10:00:00');
        app()->setLocale('ar');

        [$this->shop, $this->owner] = $this->business('ورد القائمة', 'uc-owner@abaadapp.om');
        [$this->other] = $this->business('متجر الجار', 'uc-other@abaadapp.om');
        $this->muscat = Branch::create(['business_id' => $this->shop->id, 'name' => 'مسقط']);
        $this->sohar = Branch::create(['business_id' => $this->shop->id, 'name' => 'صحار']);
        $this->customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'وزارة الثقافة', 'allow_credit_sales' => true]);
        $this->monthly = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة الشهر', 'allow_credit_sales' => true, 'monthly_billing' => true]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════ أدوات ═══════════ */

    private function business(string $name, string $email): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($shop->id);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        $owner = User::create([
            'business_id' => $shop->id, 'name' => 'صاحب '.$name, 'email' => $email,
            'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        return [$shop, $owner];
    }

    private function invoice(float $total, ?Branch $branch = null, ?Customer $customer = null, ?Business $shop = null, ?string $due = null, ?string $issued = null): CustomerInvoice
    {
        $shop ??= $this->shop;
        $customer ??= $shop->is($this->shop) ? $this->customer
            : Customer::create(['business_id' => $shop->id, 'name' => 'عميل الجار '.++$this->n]);
        $by = (int) User::where('business_id', $shop->id)->value('id');
        $draft = CustomerInvoices::create($shop->id, $customer, array_filter([
            'branch_id' => $branch?->id, 'due_at' => $due, 'issued_at' => $issued,
        ], fn ($v) => $v !== null), [
            ['description' => 'توريد زهور', 'quantity' => 1, 'unit_price' => $total, 'tax_rate' => 0],
        ], $by);

        return CustomerInvoices::issue($draft, $by)->fresh();
    }

    private function order(float $total, string $channel = 'pos', string $payment = 'غير مدفوع', string $method = 'نقدي', ?Branch $branch = null, ?Customer $customer = null, float $due = 0.0, ?Business $shop = null): Order
    {
        $shop ??= $this->shop;
        $order = Order::create([
            'business_id' => $shop->id, 'branch_id' => $branch?->id ?? ($shop->is($this->shop) ? $this->muscat->id : null),
            'channel' => $channel, 'customer_id' => $customer?->id, 'customer_name' => $customer?->name ?? 'عميل نقدي',
            'number' => 'UC-'.++$this->n, 'status' => 'مكتمل', 'payment_status' => $payment, 'is_held' => false,
            'payment_method' => $method, 'subtotal' => $total, 'discount' => 0, 'tax' => 0, 'total' => $total,
            'balance_due' => $due, 'ordered_at' => now(),
        ]);
        Books::recordSale($order);

        return $order->fresh();
    }

    /** بيعٌ آجلٌ من الصندوق — والصندوقُ يُصدر ورقتَه لحظةَ البيع (`PosController`) */
    private function posCredit(float $total, ?Branch $branch = null): array
    {
        $order = $this->order($total, 'pos', 'غير مدفوع', 'نقدي', $branch, $this->customer);
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();

        return [$order, $invoice];
    }

    private function collect(CustomerInvoice $invoice, float $amount, string $method = 'نقدي'): CustomerPayment
    {
        return CustomerPayments::record($this->shop->id, $invoice->customer, $amount,
            ['method' => $method, 'occurred_at' => today()->toDateString(), 'auto_allocate' => false],
            [$invoice->id => $amount], $this->owner->id);
    }

    private function link(CustomerInvoice $invoice, array $over = []): CustomerPaymentLink
    {
        return CustomerPaymentLink::create($over + [
            'business_id' => $invoice->business_id, 'customer_id' => $invoice->customer_id, 'customer_invoice_id' => $invoice->id,
            'reference' => 'PL-UC-'.++$this->n, 'amount' => (float) $invoice->total, 'currency' => 'OMR',
            'status' => CustomerPaymentLink::PENDING, 'is_live' => true, 'expires_at' => now()->addDays(3),
        ]);
    }

    private function page(?int $branch = null, ?User $as = null): array
    {
        $response = $this->actingAs($as ?? $this->owner)->withSession(['current_branch' => $branch])
            ->get(route('admin.finance.uncollected'))->assertOk();

        return $response->viewData('page')['props'];
    }

    /** @return array<string, array<string, mixed>> */
    private function rows(array $props): array
    {
        return collect($props['rows'])->keyBy('key')->all();
    }

    private function receivableInBooks(): float
    {
        return round(Ledger::balance($this->shop->id, 'receivable'), 3);
    }

    /** المتجرُ كلُّه بأصنافه — كلُّ صفٍّ يعرفه أحدُ مصادر الذمم */
    private function everyKind(): array
    {
        $k = [];
        $k['manual'] = $this->invoice(100, $this->muscat);
        $k['partial'] = $this->invoice(80, $this->muscat);
        $this->collect($k['partial'], 30);
        $k['cheque'] = $this->invoice(50, $this->sohar);
        $this->collect($k['cheque'], 20, Cheques::METHOD);
        $k['chequeOnly'] = $this->invoice(40, $this->sohar);
        $this->collect($k['chequeOnly'], 40, Cheques::METHOD);
        [$k['posOrder'], $k['posInvoice']] = $this->posCredit(60);
        $k['a'] = $this->order(25, 'pos', 'غير مدفوع', 'نقدي', $this->muscat, $this->monthly);
        $k['b'] = $this->order(35, 'pos', 'غير مدفوع', 'نقدي', $this->sohar, $this->monthly);
        $k['consolidated'] = CustomerInvoices::consolidate($this->monthly, [$k['a']->id, $k['b']->id], [], $this->owner->id)->fresh();
        $k['whatsapp'] = $this->invoice(33, $this->muscat);
        $k['whatsapp']->forceFill(['form_token' => 'whatsapp-order:'.$k['whatsapp']->id])->save();
        $k['session'] = $this->invoice(12, $this->muscat);
        $chat = DB::table('whatsapp_chats')->insertGetId([
            'business_id' => $this->shop->id, 'phone_number_id' => 'pn-uc', 'source_mode' => 'own',
            'customer_phone' => '96891234567', 'created_at' => now(), 'updated_at' => now(),
        ]);
        WhatsAppOrderSession::create([
            'business_id' => $this->shop->id, 'chat_id' => $chat, 'customer_phone' => '96891234567',
            'state' => WhatsAppOrderSession::PAID, 'customer_invoice_id' => $k['session']->id,
        ]);
        $k['monthlyOrder'] = $this->order(45, 'pos', 'غير مدفوع', 'نقدي', $this->muscat, $this->monthly);
        $k['cod'] = $this->order(30, 'website', 'غير مدفوع', 'نقدي', $this->muscat, $this->customer);
        $k['transfer'] = $this->order(22, 'website', 'غير مدفوع', 'تحويل بنكي', $this->sohar, $this->customer);
        $k['balance'] = $this->order(90, 'pos', 'مدفوع', 'نقدي', $this->muscat, $this->customer, 15);

        // وما لا يُعدّ: المسدَّدة، والملغاة، والمسودّة، والطلبُ المدفوع، ومتجرُ الجار
        $k['paid'] = $this->invoice(10, $this->muscat);
        $this->collect($k['paid'], 10);
        $k['cancelled'] = $this->invoice(70, $this->muscat);
        CustomerInvoices::cancel($k['cancelled'], 'خطأ في الإدخال', $this->owner->id);
        $k['draft'] = CustomerInvoices::create($this->shop->id, $this->customer, [], [
            ['description' => 'مسودّة', 'quantity' => 1, 'unit_price' => 55, 'tax_rate' => 0],
        ], $this->owner->id);
        $k['cash'] = $this->order(18, 'pos', 'مدفوع', 'نقدي', $this->muscat);
        $k['theirs'] = $this->invoice(999, null, null, $this->other);
        $k['theirOrder'] = $this->order(77, 'website', 'غير مدفوع', 'نقدي', null,
            Customer::create(['business_id' => $this->other->id, 'name' => 'زبون الجار']), 0.0, $this->other);

        return $k;
    }

    /* ═══════════ ١ و٢ و٣ و٤ — كلُّ دَينٍ مرّة، والمجموعُ رقمُ الذمم ═══════════ */

    public function test_every_debt_shows_once_with_its_status_and_source_and_the_total_is_the_receivables_figure(): void
    {
        $k = $this->everyKind();
        $props = $this->page();
        $rows = $this->rows($props);

        $expect = [
            'invoice:'.$k['manual']->id => [UncollectedList::MANUAL, UncollectedList::UNPAID, 100.0, 0.0, 0.0],
            'invoice:'.$k['partial']->id => [UncollectedList::MANUAL, UncollectedList::PARTIAL, 50.0, 30.0, 0.0],
            'invoice:'.$k['cheque']->id => [UncollectedList::MANUAL, UncollectedList::CHEQUE, 30.0, 20.0, 20.0],
            'invoice:'.$k['chequeOnly']->id => [UncollectedList::MANUAL, UncollectedList::CHEQUE, 0.0, 40.0, 40.0],
            'invoice:'.$k['posInvoice']->id => [UncollectedList::POS_CREDIT, UncollectedList::UNPAID, 60.0, 0.0, 0.0],
            'invoice:'.$k['consolidated']->id => [UncollectedList::FROM_ORDERS, UncollectedList::UNPAID, 60.0, 0.0, 0.0],
            'invoice:'.$k['whatsapp']->id => [UncollectedList::WHATSAPP, UncollectedList::UNPAID, 33.0, 0.0, 0.0],
            'invoice:'.$k['session']->id => [UncollectedList::WHATSAPP, UncollectedList::UNPAID, 12.0, 0.0, 0.0],
            'order:'.$k['monthlyOrder']->id => [UncollectedList::POS_CREDIT, UncollectedList::UNPAID, 45.0, 0.0, 0.0],
            'order:'.$k['cod']->id => [UncollectedList::WEBSITE_COD, UncollectedList::COD, 30.0, 0.0, 0.0],
            'order:'.$k['transfer']->id => [UncollectedList::WEBSITE, UncollectedList::UNPAID, 22.0, 0.0, 0.0],
            'order:'.$k['balance']->id => [UncollectedList::ORDER_BALANCE, UncollectedList::PARTIAL, 15.0, 75.0, 0.0],
        ];

        $this->assertEqualsCanonicalizing(array_keys($expect), array_keys($rows), 'صفوفٌ غيرُ المتوقَّعة');
        foreach ($expect as $key => [$source, $status, $remaining, $paid, $cheque]) {
            $this->assertSame([$source, $status, $remaining, $paid, $cheque], [
                $rows[$key]['source'], $rows[$key]['status'], $rows[$key]['remaining'], $rows[$key]['paid'], $rows[$key]['cheque_pending'],
            ], $key);
        }

        // والطلبُ المفوتَرُ في فاتورته وحدها — طلبُ الصندوق، وطلبا الورقة المجمَّعة
        foreach (['posOrder', 'a', 'b'] as $covered) {
            $this->assertArrayNotHasKey('order:'.$k[$covered]->id, $rows, "الطلب {$covered} عُدّ مع فاتورته");
        }
        $this->assertSame([$k['a']->number, $k['b']->number], $rows['invoice:'.$k['consolidated']->id]['orders']);

        // والمجموعُ رقمُ الذمم نفسُه — ورقمُ الدفتر
        $this->assertSame(457.0, $props['totals']['remaining']);
        $this->assertSame(Receivables::outstanding($this->shop->id), $props['totals']['remaining']);
        $this->assertSame(Receivables::totals($this->shop->id)['total'], $props['totals']['remaining']);
        $this->assertSame(457.0, $this->receivableInBooks());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);

        // والشيكاتُ بجواره لا منه
        $this->assertSame(60.0, $props['totals']['cheques']);
        $this->assertSame(12, $props['totals']['count']);
        $this->assertSame(2, $props['totals']['by_status'][UncollectedList::CHEQUE]['count']);
        $this->assertSame(30.0, $props['totals']['by_status'][UncollectedList::CHEQUE]['remaining']);
        $this->assertSame(1, $props['totals']['by_status'][UncollectedList::COD]['count']);
    }

    public function test_an_order_and_its_invoice_count_once_even_when_one_invoice_covers_several_orders(): void
    {
        [$order, $invoice] = $this->posCredit(60);
        $a = $this->order(25, 'pos', 'غير مدفوع', 'نقدي', $this->muscat, $this->monthly);
        $b = $this->order(35, 'pos', 'غير مدفوع', 'نقدي', $this->muscat, $this->monthly);
        $before = $this->page()['totals']['remaining'];
        $this->assertSame(120.0, $before, 'قبل الفوترة: طلبُ الصندوق في فاتورته والطلبان آجلان');

        $paper = CustomerInvoices::consolidate($this->monthly, [$a->id, $b->id], [], $this->owner->id);
        $props = $this->page();
        $rows = $this->rows($props);

        $this->assertEqualsCanonicalizing(['invoice:'.$invoice->id, 'invoice:'.$paper->id], array_keys($rows));
        $this->assertSame(120.0, $props['totals']['remaining'], 'الفوترةُ ضاعفت الدَّين');
        $this->assertSame(Receivables::outstanding($this->shop->id), $props['totals']['remaining']);
        $this->assertSame(120.0, $this->receivableInBooks());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);

        // وسدادُ نصف الورقة المجمَّعة يُنقصها هي — ولا يعود طلبٌ منها صفًّا
        $this->collect($paper->fresh(), 30);
        $rows = $this->rows($props = $this->page());
        $this->assertSame(UncollectedList::PARTIAL, $rows['invoice:'.$paper->id]['status']);
        $this->assertSame(30.0, $rows['invoice:'.$paper->id]['remaining']);
        $this->assertSame(90.0, $props['totals']['remaining']);
        $this->assertSame(Receivables::outstanding($this->shop->id), $props['totals']['remaining']);
        $this->assertArrayNotHasKey('order:'.$order->id, $rows);
    }

    public function test_a_pending_cheque_is_said_beside_the_remaining_and_is_never_subtracted_twice(): void
    {
        $invoice = $this->invoice(50, $this->muscat);
        $cheque = $this->collect($invoice, 20, Cheques::METHOD);

        $row = $this->rows($props = $this->page())['invoice:'.$invoice->id];
        // الفاتورةُ تقرأ الشيكَ مسدَّدًا — والقائمةُ تقول الباقيَ نفسَه ولا تطرحه ثانيةً
        $this->assertSame([UncollectedList::CHEQUE, 30.0, 20.0, 20.0], [$row['status'], $row['remaining'], $row['paid'], $row['cheque_pending']]);
        $this->assertSame($invoice->fresh()->outstanding(), $row['remaining']);
        $this->assertSame(30.0, $props['totals']['remaining']);
        $this->assertSame(20.0, $props['totals']['cheques']);
        $this->assertSame(30.0, $this->receivableInBooks(), 'الدفترُ نقل العشرين إلى «شيكات تحت التحصيل»');

        // يرتدّ — فيعود الدَّينُ كلُّه على العميل، ولا شيك
        Cheques::bounce($cheque, 'لا رصيد', $this->owner->id);
        $row = $this->rows($props = $this->page())['invoice:'.$invoice->id];
        $this->assertSame([UncollectedList::UNPAID, 50.0, 0.0, 0.0], [$row['status'], $row['remaining'], $row['paid'], $row['cheque_pending']]);
        $this->assertSame(Receivables::outstanding($this->shop->id), $props['totals']['remaining']);
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);

        // وشيكٌ ثانٍ يُصرف — مالٌ وصل، فلا «تحت التحصيل»
        $second = $this->collect($invoice->fresh(), 20, Cheques::METHOD);
        Cheques::clear($second, null, null, $this->owner->id);
        $row = $this->rows($this->page())['invoice:'.$invoice->id];
        $this->assertSame([UncollectedList::PARTIAL, 30.0, 0.0], [$row['status'], $row['remaining'], $row['cheque_pending']]);
    }

    public function test_cash_on_delivery_is_only_an_unpaid_cash_website_order(): void
    {
        $cod = $this->order(30, 'website', 'غير مدفوع', 'نقدي', $this->muscat, $this->customer);
        $transfer = $this->order(22, 'website', 'غير مدفوع', 'تحويل بنكي', $this->muscat, $this->customer);
        $till = $this->order(45, 'pos', 'غير مدفوع', 'نقدي', $this->muscat, $this->monthly);

        $rows = $this->rows($this->page());

        $this->assertSame(UncollectedList::COD, $rows['order:'.$cod->id]['status']);
        $this->assertSame(UncollectedList::WEBSITE_COD, $rows['order:'.$cod->id]['source']);
        $this->assertSame(UncollectedList::UNPAID, $rows['order:'.$transfer->id]['status']);
        $this->assertSame(UncollectedList::UNPAID, $rows['order:'.$till->id]['status'], 'البيعُ الآجل في الصندوق نقديٌّ غيرُ مدفوع ولا استلامَ فيه');
        $this->assertSame(UncollectedList::POS_CREDIT, $rows['order:'.$till->id]['source']);
    }

    /* ═══════════ ٥ — الفرعُ ومتجرُ الجار ═══════════ */

    public function test_the_branch_scope_is_the_one_receivables_outstanding_reads(): void
    {
        $this->invoice(100, $this->muscat);
        $this->invoice(70, $this->sohar);
        $unattributed = $this->invoice(20);
        $this->order(30, 'website', 'غير مدفوع', 'نقدي', $this->muscat, $this->customer);
        $this->order(22, 'website', 'غير مدفوع', 'تحويل بنكي', $this->sohar, $this->customer);
        $this->order(90, 'pos', 'مدفوع', 'نقدي', $this->sohar, $this->customer, 15);

        $all = $this->page();
        $this->assertSame(257.0, $all['totals']['remaining']);
        $this->assertSame(Receivables::outstanding($this->shop->id), $all['totals']['remaining']);
        $this->assertArrayHasKey('invoice:'.$unattributed->id, $this->rows($all));

        foreach ([[$this->muscat, 130.0], [$this->sohar, 107.0]] as [$branch, $total]) {
            $props = $this->page($branch->id);
            $this->assertSame($total, $props['totals']['remaining'], $branch->name);
            $this->assertSame(Receivables::outstanding($this->shop->id, $branch->id), $props['totals']['remaining'], $branch->name);
            $this->assertSame([$branch->id], collect($props['rows'])->pluck('branch_id')->unique()->values()->all(), $branch->name);
            // والفاتورةُ بلا فرعٍ في «كل الفروع» وحده
            $this->assertArrayNotHasKey('invoice:'.$unattributed->id, $this->rows($props));
            $this->assertSame($branch->name, $props['scope']);
        }
    }

    public function test_another_shops_debts_never_show(): void
    {
        $k = $this->everyKind();
        $props = $this->page();

        $this->assertArrayNotHasKey('invoice:'.$k['theirs']->id, $this->rows($props));
        $this->assertArrayNotHasKey('order:'.$k['theirOrder']->id, $this->rows($props));
        $this->assertNotContains('999', array_map(fn ($r) => (string) $r['total'], $props['rows']));

        // وصاحبُ الجار يرى ما له وحده
        $their = User::where('business_id', $this->other->id)->first();
        $theirs = $this->page(null, $their);
        $this->assertEqualsCanonicalizing(
            ['invoice:'.$k['theirs']->id, 'order:'.$k['theirOrder']->id],
            array_keys($this->rows($theirs)),
        );
        $this->assertSame(Receivables::outstanding($this->other->id), $theirs['totals']['remaining']);

        // وفرعُ متجرٍ آخر في الجلسة لا يفتح شيئًا: يُقرأ «كل الفروع» لمتجره هو
        $foreign = Branch::create(['business_id' => $this->other->id, 'name' => 'فرع الجار']);
        $this->assertSame($props['totals']['remaining'], $this->page($foreign->id)['totals']['remaining']);
    }

    /* ═══════════ ٦ — فتحُ القائمة لا يكتب شيئًا ═══════════ */

    /** عددُ صفوف كلّ جدول، وبصمةُ ما قد يُحدَّث بلا صفٍّ جديد */
    private function snapshot(): array
    {
        $tables = collect(Schema::getTables())
            ->filter(fn ($t) => in_array($t['schema'] ?? 'main', ['main', 'public'], true))
            ->pluck('name')->sort()->values();

        $counts = $tables->mapWithKeys(fn ($t) => [$t => DB::table($t)->count()])->all();
        $prints = collect([
            'customer_invoices', 'customer_payments', 'customer_payment_allocations', 'customer_payment_links',
            'customer_credit_notes', 'customer_invoice_preparations', 'orders', 'journal_entries', 'journal_lines',
            'customers', 'activity_logs', 'users',
        ])->mapWithKeys(fn ($t) => [$t => md5(json_encode(DB::table($t)->orderBy('id')->get()))])->all();

        return [$counts, $prints];
    }

    public function test_reading_the_list_writes_no_row_and_changes_no_row(): void
    {
        $k = $this->everyKind();
        // ورابطٌ انقضت مهلتُه وما زال «معلَّقًا» — من يستدعي `expireDue` يغيّره، والقراءةُ لا
        $stale = $this->link($k['manual'], ['expires_at' => now()->subDay()]);
        $this->link($k['partial']);
        [$counts, $prints] = $this->snapshot();
        $this->assertGreaterThan(20, count($counts));
        $this->assertGreaterThan(0, $counts['journal_entries']);

        $this->page();
        $this->page($this->muscat->id);
        $this->page($this->sohar->id);

        [$countsAfter, $printsAfter] = $this->snapshot();
        $this->assertSame($counts, $countsAfter, 'فتحُ القائمة كتب صفًّا');
        $this->assertSame($prints, $printsAfter, 'فتحُ القائمة غيّر صفًّا');
        $this->assertSame(CustomerPaymentLink::PENDING, $stale->fresh()->status);
    }

    /* ═══════════ الروابط والتنبيهات ═══════════ */

    public function test_an_open_link_is_said_on_its_invoice_and_two_review_flags_are_read_from_existing_columns(): void
    {
        $open = $this->invoice(40, $this->muscat);
        $this->link($open, ['amount' => 25]);
        // رابطٌ انقضت مهلتُه لا يُقال إنّه ينتظر — بشرط `PaymentLinks::awaiting` نفسِه
        $stale = $this->invoice(15, $this->muscat);
        $this->link($stale, ['expires_at' => now()->subHour()]);

        $paid = $this->invoice(10, $this->muscat);
        $this->collect($paid, 10);
        $openOnPaid = $this->link($paid);

        $late = $this->invoice(20, $this->muscat);
        $payment = $this->collect($late, 20, 'تحويل بنكي');
        $latePaid = $this->link($late, [
            'status' => CustomerPaymentLink::PAID, 'paid_at' => now(), 'expires_at' => now()->subDay(),
            'customer_payment_id' => $payment->id,
        ]);
        CustomerInvoicePreparation::create([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $late->id, 'branch_id' => $this->muscat->id,
            'fulfillment_type' => 'delivery', 'scheduled_for' => now()->addDay(),
        ]);

        $props = $this->page();
        $rows = $this->rows($props);

        $this->assertSame(25.0, $rows['invoice:'.$open->id]['link_pending']);
        $this->assertNull($rows['invoice:'.$stale->id]['link_pending']);
        $this->assertSame([$openOnPaid->reference], array_column($props['flags']['open_link_on_paid'], 'reference'));
        $this->assertSame([$latePaid->reference], array_column($props['flags']['late_paid_link_unprepared'], 'reference'));

        // وتُفعَّل المهمّةُ بيد — فلا تنبيه
        CustomerInvoicePreparation::where('customer_invoice_id', $late->id)->update(['activated_at' => now()]);
        $this->assertSame([], $this->page()['flags']['late_paid_link_unprepared']);
    }

    /* ═══════════ العمر ═══════════ */

    public function test_age_uses_the_receivables_buckets(): void
    {
        $late = $this->invoice(10, $this->muscat, null, null, now()->subDays(45)->toDateString(), now()->subDays(50)->toDateString());
        $soon = $this->invoice(10, $this->muscat, null, null, now()->addDays(5)->toDateString());
        Carbon::setTestNow(now()->addDays(3));
        $order = $this->order(10, 'website', 'غير مدفوع', 'نقدي', $this->muscat, $this->customer);

        $rows = $this->rows($this->page());

        $this->assertSame('31_60', $rows['invoice:'.$late->id]['bucket']);
        $this->assertSame($late->fresh()->daysOverdue(), $rows['invoice:'.$late->id]['days_overdue']);
        $this->assertSame(53, $rows['invoice:'.$late->id]['age_days']);
        $this->assertSame('not_due', $rows['invoice:'.$soon->id]['bucket']);
        $this->assertSame(3, $rows['invoice:'.$soon->id]['age_days']);
        $this->assertSame('not_due', $rows['order:'.$order->id]['bucket']);
        $this->assertSame(0, $rows['order:'.$order->id]['age_days']);
        $this->assertSame(array_column(Receivables::BUCKETS, 'key'), array_map(fn ($d) => Receivables::bucketOf($d), [0, 1, 31, 61, 91]));
    }

    /* ═══════════ وما يمرّ في متغيّرٍ مترجَم ═══════════ */

    public function test_every_label_passed_through_a_variable_has_english(): void
    {
        $en = json_decode((string) file_get_contents(base_path('lang/en.json')), true);
        $labels = [
            ...array_values(UncollectedList::STATUSES),
            ...array_values(UncollectedList::SOURCES),
            ...array_column(Receivables::BUCKETS, 'label'),
            Permissions::ACTIONS[Permissions::RECEIVABLES_UNCOLLECTED_VIEW],
            Permissions::ACTION_HINTS[Permissions::RECEIVABLES_UNCOLLECTED_VIEW],
        ];

        $missing = array_values(array_filter($labels, fn ($l) => trim((string) ($en[$l] ?? '')) === ''));
        $this->assertSame([], $missing);
    }
}
