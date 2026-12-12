<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueAmountCap;
use App\Support\CreditNoteOrders;
use App\Support\CustomerInvoices;
use App\Support\DocumentEntryMatch;
use App\Support\Ledger;
use App\Support\OrderStatus;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * سباقاتٌ حقيقيّة على PostgreSQL للحالة ٣ (عمليّات PHP مستقلّة): خصمان على سقفٍ واحد، وخصمٌ مع تصحيح الطلب.
 * (الخصمُ مع إلغاء الطلب في سباقٍ يحتاج قفلَ الترتيب — PR مستقلّ — فلا يُودَع هنا.)
 */
class CaseThreeRacesTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $silver;

    private Product $vase;

    private const DISCOUNT = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', 'POST', [], [], [],
    ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['reason' => 'خصم', 'basis' => 'discount', 'token' => 'race-'.$ids['invoice'].'-'.$hand, 'amount' => $ids['amount'], 'tax_amount' => 0, 'order_id' => $ids['order']]));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return 'http '.$response->getStatusCode();
PHP;

    private const CORRECT = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
try {
    $order = App\Models\Order::findOrFail($ids['order']);
    App\Support\OrderCorrection::setQuantity($order, $order->items()->where('product_id', $ids['rose'])->firstOrFail(), 2, 'تصحيح');
    return 'corrected';
} catch (Throwable $e) {
    return 'refused: '.mb_substr($e->getMessage(), 0, 80);
}
PHP;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سقفٌ يتسابق عليه', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cap@race.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111115', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 80, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        // المعالجة (ب) مشغّلةٌ في هذه السباقات (سجلٌّ بديل في الأب وفي كلّ عمليّة: `raceInProcesses`)
        $this->turnOnPolicy($this->shop->id, BoutiqueAmountCap::POLICY);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    private function mixed(): array
    {
        $this->actingAs($this->owner);
        $this->withSession(['current_branch' => (int) Branch::value('id')])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->silver->id, 'name' => $this->silver->name, 'qty' => 1, 'price' => 80],
                ['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 4, 'price' => 10],
            ],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('r', true),
        ])->assertOk();
        $order = Order::latest('id')->firstOrFail();
        $billed = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();

        return [$billed, $order, ['invoice' => $billed->id, 'order' => $order->id, 'owner' => $this->owner->id, 'branch' => (int) Branch::value('id'), 'rose' => $this->vase->id, 'amount' => 30]];
    }

    private function assertBooksBalanced(): void
    {
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count(), 'قيدٌ غير متوازن');
    }

    public function test_two_discounts_racing_for_one_order_cap_write_exactly_one(): void
    {
        foreach ([[0.0, 0.0], [0.0, 0.02], [0.02, 0.0]] as $gaps) {
            [$billed, $order, $ids] = $this->mixed();
            $outs = $this->raceInProcesses([self::DISCOUNT, self::DISCOUNT], $ids, [BoutiqueAmountCap::POLICY], $gaps);
            $this->assertEmpty(array_filter($outs, fn ($o) => ! in_array($o, ['http 302', 'http 422'], true)), 'لا خطأَ خادمٍ ولا جمود: '.json_encode($outs));
            $this->assertSame(1, DB::table('customer_credit_note_orders')->where('order_id', $order->id)->count());
            $this->assertEqualsWithDelta(30.0, (float) DB::table('customer_credit_note_orders')->where('order_id', $order->id)->sum('amount'), 0.0005);
            $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
            $this->assertBooksBalanced();
        }
    }

    public function test_a_discount_racing_a_quantity_correction_of_its_order_never_deadlocks_nor_corrupts(): void
    {
        foreach ([[0.0, 0.0], [0.0, 0.02], [0.02, 0.0]] as $gaps) {
            [$billed, $order, $ids] = $this->mixed();
            $outs = $this->raceInProcesses([self::DISCOUNT, self::CORRECT], $ids, [BoutiqueAmountCap::POLICY], $gaps);
            $this->assertStringNotContainsString('deadlock', strtolower(implode(' ', $outs)), 'جمود: '.json_encode($outs));
            $this->assertContains($outs[0], ['http 302', 'http 422'], json_encode($outs));
            $this->assertStringStartsWith('refused', $outs[1], 'a billed order refuses the correction: '.json_encode($outs));
            $this->assertEqualsWithDelta(120.0, (float) $order->fresh()->total, 0.0005);
            $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
            $this->assertBooksBalanced();
        }
    }

    private const CANCEL = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
try {
    App\Support\OrderCorrection::cancel(App\Models\Order::findOrFail($ids['order']), 'إلغاء');
    return 'cancelled';
} catch (Throwable $e) {
    return (str_contains($e->getMessage(), '40P01') ? 'deadlock' : 'refused: '.mb_substr($e->getMessage(), 0, 80));
}
PHP;

    public function test_two_cancellations_of_a_discounted_order_at_once_write_one_cancellation(): void
    {
        foreach ([[0.0, 0.0], [0.0, 0.02]] as $gaps) {
            [$billed, $order, $ids] = $this->mixed();
            CustomerInvoices::creditNote($billed->fresh(), 10, 0, 'خصم', $this->owner->id, basis: 'discount', forOrderId: $order->id);
            $before = DB::table('journal_entries')->count();

            $outs = $this->raceInProcesses([self::CANCEL, self::CANCEL], $ids, [BoutiqueAmountCap::POLICY], $gaps);

            $this->assertStringNotContainsString('deadlock', strtolower(implode(' ', $outs)), json_encode($outs));
            $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
            $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $billed->id)->where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->count(), 'one cancellation note: '.json_encode($outs));
            // وسطرُ إلغاء الطلب في السجلّ واحد (الخدمةُ تكتبه تحت قفل الطلب، فالثاني يرى «ملغى» ويخرج)
            $this->assertSame(1, DB::table('activity_logs')->where('action', 'deleted')->where('subject_type', 'order')->where('subject_id', $order->id)->count(), 'one activity line: '.json_encode($outs));
            // البيعة والتكلفة: عكسٌ واحدٌ لكلٍّ
            $this->assertSame(2, DB::table('journal_entries')->count() - $before, 'two reversals only (sale partly, cost): '.json_encode($outs));
            $this->assertEqualsWithDelta(0.0, Ledger::balance($this->shop->id, 'receivable'), 0.0005);
            $this->assertEqualsWithDelta(0.0, Ledger::balance($this->shop->id, 'sales') - Ledger::balance($this->shop->id, 'sales_returns'), 0.0005);
            $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
            $this->assertBooksBalanced();
        }
    }

    /**
     * خصمٌ يسمّي طلبًا وإلغاءُ الطلب نفسِه معًا: يجمّد 40P01 على main بلا قفل الطلب أوّلًا (#401). فيُشغَّل حين يوجد
     * `CreditNoteOrders::lockOrderFirst` (بعد دمج #401)، أو بـ`CASE3_FORCE_RACE=1` لإثبات أنّه أحمرُ بدونه. والتخطّي ليس نجاحًا.
     */
    public function test_a_discount_and_the_cancel_of_its_order_end_on_one_consistent_state(): void
    {
        if (! method_exists(CreditNoteOrders::class, 'lockOrderFirst') && getenv('CASE3_FORCE_RACE') !== '1') {
            $this->markTestSkipped('يحتاج #401 (قفل الطلب أوّلًا) — بدونه يجمّد 40P01 كما على main');
        }

        foreach ([[0.0, 0.0], [0.0, 0.02], [0.02, 0.0], [0.0, 0.05]] as $gaps) {
            [$billed, $order, $ids] = $this->mixed();
            $ids['amount'] = 10;

            $outs = $this->raceInProcesses([self::DISCOUNT, self::CANCEL], $ids, [BoutiqueAmountCap::POLICY], $gaps);

            $this->assertStringNotContainsString('deadlock', strtolower(implode(' ', $outs)), 'جمود: '.json_encode($outs));
            $this->assertContains($outs[0], ['http 302', 'http 422'], json_encode($outs));
            $this->assertSame('cancelled', $outs[1], json_encode($outs));
            $manual = CustomerCreditNote::where('customer_invoice_id', $billed->id)->where('source', CustomerInvoices::NOTE_MANUAL)->count();
            // سبق الخصمُ فالإلغاءُ بالباقي 110، أو سبق الإلغاءُ فرُدّ الخصمُ والإلغاءُ بـ120
            $this->assertEqualsWithDelta($manual ? 110.0 : 120.0, (float) CustomerCreditNote::where('customer_invoice_id', $billed->id)->where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->firstOrFail()->amount, 0.0005, json_encode($outs));
            $this->assertEqualsWithDelta(0.0, Ledger::balance($this->shop->id, 'receivable'), 0.0005, json_encode($outs));
            $this->assertEqualsWithDelta(0.0, Ledger::balance($this->shop->id, 'sales') - Ledger::balance($this->shop->id, 'sales_returns'), 0.0005, json_encode($outs));
            $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id), json_encode($outs));
            $this->assertBooksBalanced();
        }
    }

    public function test_two_cancellations_of_a_plain_order_at_once_restore_stock_and_write_one_line_once(): void
    {
        foreach ([[0.0, 0.0], [0.0, 0.02]] as $gaps) {
            $this->actingAs($this->owner);
            $before = (float) $this->vase->fresh()->quantity;
            $this->withSession(['current_branch' => (int) Branch::value('id')])->postJson('/pos/checkout', [
                'items' => [['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 2, 'price' => 10]],
                'payment_method' => 'نقدي', 'credit' => false, 'paid_now' => 20, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('p', true),
            ])->assertOk();
            $order = Order::latest('id')->firstOrFail();
            $ids = ['order' => $order->id, 'owner' => $this->owner->id, 'branch' => (int) Branch::value('id')];

            $outs = $this->raceInProcesses([self::CANCEL, self::CANCEL], $ids, [BoutiqueAmountCap::POLICY], $gaps);

            $this->assertStringNotContainsString('deadlock', strtolower(implode(' ', $outs)), json_encode($outs));
            $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
            // هنا لا فاتورةَ تردّ الثاني: حارسُه الوحيد إعادةُ قراءة الحال تحت القفل — فالمخزون يعود مرّةً والسطر مرّةً
            $this->assertEqualsWithDelta($before, (float) $this->vase->fresh()->quantity, 0.0005, 'stock restored once: '.json_encode($outs));
            $this->assertSame(1, DB::table('activity_logs')->where('action', 'deleted')->where('subject_type', 'order')->where('subject_id', $order->id)->count(), json_encode($outs));
            $this->assertBooksBalanced();
        }
    }
}
