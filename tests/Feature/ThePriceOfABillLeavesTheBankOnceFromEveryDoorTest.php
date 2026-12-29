<?php

namespace Tests\Feature;

use App\Exceptions\OverlapRefused;
use App\Models\ActivityLog;
use App\Models\BankAccount;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\User;
use App\Support\Bank;
use App\Support\Books;
use App\Support\ExpenseTotals;
use App\Support\Ledger;
use App\Support\OverlapAck;
use App\Support\ReportingPeriod;
use App\Support\SupplierBillMode;
use App\Support\SupplierBillOverlap;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * الثمنُ الواحد لا يخرج من البنك مرّتين ولا يُحتسب مرّتين — من أيّ بابٍ جاء، وفي الاتّجاهين (`SupplierBillOverlap`).
 *
 * ما وقع: مصروفٌ شهريٌّ مجموعٌ وسنداتُ الشهر نفسِها مسدَّدة، فقُرئ البنكُ سالبًا والميزانُ متوازن. والتنبيهُ القديم كان في
 * نموذج المصروف وحده. فيُحرَس هنا: كلُّ باب، والسندُ بعد المصروف، وأوّلُ الشهر، والمنعُ بصلاحيةٍ وسبب، ومن لم يختر يُنبَّه فقط،
 * والإقرارُ مرّةً لسندات الشهر كلِّها، والعزلُ بين المتاجر، والبيسة.
 */
class ThePriceOfABillLeavesTheBankOnceFromEveryDoorTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    private const ACK = ['acknowledge_overlap' => 1, 'overlap_reason' => 'شراءٌ آخر'];

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function open(?string $mode): void
    {
        $this->openShop(false, $mode);
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
    }

    private function draft(float $amount, string $on = '2027-02-05'): SupplierInvoice
    {
        $chosen = SupplierBillMode::chosen($this->shop->id) !== null;
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'S-'.random_int(1000, 99999999), 'issued_at' => $on, 'subtotal' => $amount, 'tax' => 0,
        ] + ($chosen ? ['purchase_nature' => 'direct_nonstock'] : []))->assertSessionHasNoErrors();

        return SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function approve(SupplierInvoice $bill, array $more = [])
    {
        return $this->post(route('admin.purchases.invoices.approve', $bill->id), $more);
    }

    private function bill(float $amount, string $on = '2027-02-05'): SupplierInvoice
    {
        $bill = $this->draft($amount, $on);
        $this->approve($bill)->assertSessionHasNoErrors();

        return $bill->fresh();
    }

    private function pay(SupplierInvoice $bill, array $more = [])
    {
        return $this->post(route('admin.purchases.invoices.pay', $bill->id), $more + [
            'amount' => (float) $bill->total, 'paid_at' => '2027-02-10', 'from' => 'bank', 'request_key' => 'pay-'.$bill->id,
        ]);
    }

    private function spend(float $amount, array $more = [])
    {
        return $this->post(route('admin.expenses.store'), $more + ['type' => 'مواد خام', 'amount' => $amount, 'method' => 'تحويل بنكي', 'spent_at' => '2027-02-08']);
    }

    private function move(float $amount, array $more = [])
    {
        return $this->post(route('admin.finance.store'), $more + ['kind' => 'expense', 'amount' => $amount, 'side' => 'bank', 'expense_type' => 'مواد خام', 'occurred_at' => '2027-02-08']);
    }

    private function bank(): float
    {
        return Bank::total($this->shop->id);
    }

    /** @return array<string, array{0: ?string}> */
    public static function strictShops(): array
    {
        return ['direct' => [SupplierBillMode::DIRECT], 'monthly' => [SupplierBillMode::MONTHLY], 'saud' => ['saud']];
    }

    private function openStrict(string $mode): void
    {
        $this->open($mode === 'saud' ? null : $mode);

        if ($mode === 'saud') {
            config(['storefront.saud_purchases_expense_link_businesses' => [$this->shop->id]]);
        }
    }

    /* ═══════════ المصروفُ بعد السند ═══════════ */

    #[DataProvider('strictShops')]
    public function test_the_movements_screen_refuses_what_the_expenses_screen_refuses(string $mode): void
    {
        $this->openStrict($mode);
        $this->bill(100.125);
        $this->bill(60.375);
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();

        $this->spend(160.5)->assertSessionHasErrors('overlap');
        $this->move(160.5)->assertSessionHasErrors('overlap');

        $this->assertSame(1000.0, $this->bank(), 'لم يُكتب شيء');
        $this->assertSame($entries, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());

        // وببيسةٍ واحدةٍ فرقًا ليست مطابقةً تامّة
        $this->assertFalse(SupplierBillOverlap::suspects($this->shop->id, 'مواد خام', 160.499, Carbon::parse('2027-02-08'))['strict']);
        // ومصروفٌ لا شأنَ له يمرّ بلا سؤال
        $this->move(100.125, ['expense_type' => 'إيجار'])->assertSessionHasNoErrors();
        $this->assertSame(899.875, $this->bank());
    }

    /** وجدته المقارنةُ مع Node: نوعٌ اسمُه «مشتريات» بلا حسابٍ مربوط كان يمرّ من كلّ بابٍ بلا سؤال */
    public function test_a_type_named_purchases_counts_as_purchases_and_an_unknown_one_is_warned(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $bill = $this->bill(100.125);
        $hit = fn (string $type, float $a = 100.125) => SupplierBillOverlap::suspects($this->shop->id, $type, $a, Carbon::parse('2027-02-08'));

        foreach (['مشتريات', 'فواتير الموردين', 'شراء بضاعة', 'فاتورة مورّد', 'Purchases'] as $type) {
            $this->assertTrue($hit($type)['strict'] ?? null, $type);
        }
        foreach (['', 'مصروف عام', 'فواتير الورد'] as $type) {
            $this->assertSame(['unsorted', false], [$hit($type)['reason'] ?? null, $hit($type)['strict'] ?? null], $type);
            $this->assertNull($hit($type, 100.126), 'بغير المبلغ لا سؤال');
        }
        // وما رُبط بحسابه يُعرف: إيجارٌ بقدر السند معاملةٌ مستقلّة
        foreach (['إيجار', 'صيانة', 'كهرباء وماء'] as $type) {
            $this->assertNull($hit($type), $type);
        }

        // والقيدُ يبقى حيث كان: الاسمُ للفحص وحده
        $this->move(100.125, ['expense_type' => 'مشتريات'] + self::ACK)->assertSessionHasNoErrors();
        $this->assertSame(100.125, Ledger::balance($this->shop->id, 'other_expenses'));
        // وفي الاتّجاه الآخر: ما أُقرّ عنه لا يُسأل عنه عند السداد
        $this->pay($bill)->assertSessionHasNoErrors();
    }

    public function test_an_exact_match_goes_on_only_with_a_reason_and_is_kept_on_the_expense(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $a = $this->bill(100);

        $this->move(100, ['acknowledge_overlap' => 1])->assertSessionHasErrors('overlap');
        $this->move(100, self::ACK)->assertSessionHasNoErrors();

        $e = Expense::where('business_id', $this->shop->id)->sole();
        $this->assertSame([$a->id], $e->overlap_ack['invoices']);
        $this->assertSame('شراءٌ آخر', $e->overlap_ack['note']);
        $this->assertSame($this->owner->id, $e->overlap_ack['by']);
        $this->assertSame(1, ActivityLog::where('business_id', $this->shop->id)->where('description', 'like', '%رغم تنبيه%')->count());

        // وما أُقرّ عنه لا يُسأل عنه عند سداد السند
        $this->pay($a)->assertSessionHasNoErrors();
        $this->assertSame(800.0, $this->bank());
    }

    public function test_an_exact_match_needs_the_override_permission(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $this->bill(100);
        $clerk = User::create(['business_id' => $this->shop->id, 'name' => 'محاسب', 'email' => 'c'.random_int(1, 99999).'@abaad.om', 'password' => bcrypt('x'), 'role' => 'manager', 'status' => 'نشط']);
        $this->assertFalse($clerk->may('invoice.override'));

        try {
            SupplierBillOverlap::clearExpense($this->shop->id, 'مواد خام', 100, Carbon::parse('2027-02-08'), $clerk, new OverlapAck(true, 'سبب'));
            $this->fail('مضى بلا صلاحية');
        } catch (OverlapRefused $e) {
            $this->assertStringContainsString('صلاحية', $e->getMessage());
        }

        // والاشتباهُ غيرُ التامّ يمضي بإقراره وحده
        $this->assertNotNull(SupplierBillOverlap::clearExpense($this->shop->id, 'مواد خام', 70, Carbon::parse('2027-02-08'), $clerk, new OverlapAck(true)));
    }

    public function test_the_first_days_of_a_month_are_asked_about_the_month_before(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $this->bill(100, '2027-01-10');
        $this->bill(60, '2027-01-20');

        $this->spend(160, ['spent_at' => '2027-02-01'])->assertSessionHasErrors('overlap');
        $this->spend(160, ['spent_at' => '2027-02-07'])->assertSessionHasErrors('overlap');
        // وبعد أيّام السماح المفردُ مشترياتُ شهره، وما دون المطابقة التامّة وغيرُ المشتريات لا يُسأل عن شهرٍ مضى
        $this->spend(70, ['spent_at' => '2027-02-01'])->assertSessionHasNoErrors();
        $this->spend(160, ['spent_at' => '2027-02-01', 'type' => 'إيجار'])->assertSessionHasNoErrors();
        $this->spend(100, ['spent_at' => '2027-02-07'])->assertSessionHasErrors('overlap');
        $this->spend(100, ['spent_at' => '2027-02-08'])->assertSessionHasNoErrors();
    }

    /** مراجعةُ المحاسب: الصافي قبل الضريبة هو الثمنُ نفسُه، والمجموعُ يُسأل عنه طوالَ الشهر التالي، والاشتباهُ لا يحجب المطابقة */
    public function test_a_net_amount_and_last_months_sum_are_exact_matches_too(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        foreach ([[100, 5], [40, 2]] as [$net, $tax]) {
            $this->post(route('admin.purchases.invoices.store'), ['supplier_id' => $this->supplier->id, 'supplier_ref' => 'V-'.$net, 'issued_at' => '2027-01-10', 'subtotal' => $net, 'tax' => $tax, 'purchase_nature' => 'direct_nonstock', 'approve_now' => 1])->assertSessionHasNoErrors();
        }
        $this->bill(500, '2027-02-03');
        $strict = fn (float $a, string $on) => SupplierBillOverlap::suspects($this->shop->id, 'مواد خام', $a, Carbon::parse($on))['strict'] ?? null;

        $this->assertTrue($strict(147, '2027-01-31'));
        $this->assertTrue($strict(140, '2027-01-31'), 'الصافي');
        $this->assertTrue($strict(147, '2027-02-20'), 'ومجموعُ يناير في شباط — وإن كان دون سندات شباط');
        $this->assertTrue($strict(42, '2027-02-07'), 'والمفردُ في أيّامه الأولى');
        $this->assertFalse($strict(42, '2027-02-08'), 'وبعدها اشتباهٌ لا منع');
    }

    /** ومصروفٌ آجلٌ سُدّد بعد أسابيع ينتقل تاريخُه — ويبقى يُسأل عنه بشهر كتابته */
    public function test_an_expense_paid_weeks_later_still_covers_the_bills_of_its_month(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $this->spend(90, ['status' => 'غير مدفوع'])->assertSessionHasNoErrors();
        Carbon::setTestNow('2027-04-20 10:00:00');
        $this->post(route('admin.expenses.paid', Expense::where('business_id', $this->shop->id)->value('id')))->assertSessionHasNoErrors();
        $this->assertSame('2027-04-20', Expense::where('business_id', $this->shop->id)->sole()->spent_at->toDateString());

        $this->approve($this->draft(90))->assertSessionHasErrors('overlap');
    }

    /** وإقرارٌ عن اشتباهٍ لا يُغني عن مطابقةٍ تامّة */
    public function test_a_loose_acknowledgement_does_not_exempt_an_exact_match(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $a = $this->bill(100);
        $this->spend(70, ['acknowledge_overlap' => 1])->assertSessionHasNoErrors();
        $loose = Expense::where('amount', 70)->sole();
        $this->assertSame([$a->id], $loose->overlap_ack['invoices']);
        $loose->update(['amount' => 100]);
        $this->pay($a)->assertSessionHasErrors('overlap');
    }

    public function test_an_unpaid_expense_is_asked_when_it_is_paid(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $this->spend(90, ['status' => 'غير مدفوع'])->assertSessionHasNoErrors();
        $e = Expense::where('business_id', $this->shop->id)->sole();
        // سندٌ بالثمن نفسِه لا يُعتمد بعده بلا إقرار…
        $bill = $this->draft(90);
        $this->approve($bill)->assertSessionHasErrors('overlap');
        // …وإن دخل من غير هذا الباب سُئل المصروفُ عند سداده
        $bill->forceFill(['approval_status' => 'معتمد', 'approved_at' => now()])->save();
        $this->post(route('admin.expenses.paid', $e->id));
        $this->assertSame('غير مدفوع', $e->fresh()->status);
        $this->assertSame(1000.0, $this->bank());
    }

    /** وطلبٌ رُدّ لا يحجز مفتاحَه: يُعاد به نفسِه مع الإقرار فيُكتب مرّةً، وإعادتُه بعدها لا تكتب شيئًا — من كلّ بابٍ له مفتاح */
    public function test_a_refused_attempt_does_not_burn_its_key_and_its_answer_is_written_once(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $a = $this->bill(100);
        $send = fn (array $more = []) => $this->move(100, $more + ['client_uuid' => 'movement-key-1']);
        $send()->assertSessionHasErrors('overlap');
        $send(self::ACK)->assertSessionHasNoErrors();
        $send(self::ACK)->assertSessionHasNoErrors();
        $send()->assertSessionHasNoErrors();
        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame(900.0, $this->bank());

        // والسدادُ كذلك: مصروفٌ قديمٌ بلا إقرارٍ يردّه، ثمّ يمضي بالمفتاح نفسِه مرّةً
        Expense::where('business_id', $this->shop->id)->update(['overlap_ack' => null]);
        $this->pay($a)->assertSessionHasErrors('overlap');
        $this->pay($a, self::ACK)->assertSessionHasNoErrors();
        $this->pay($a)->assertSessionHasNoErrors();
        $this->assertSame(100.0, (float) $a->fresh()->paid);
        $this->assertSame(800.0, $this->bank());
    }

    /** ودرجُ الكاشير: يُقال له السببُ ومن يملك المتابعة، ولا يخرج من الدرج شيء؛ وما ليس مشترياتٍ لا يُوقفه */
    public function test_the_till_drawer_tells_the_cashier_who_can_go_on_and_takes_nothing(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        DB::table('expense_types')->insert(['business_id' => $this->shop->id, 'name' => 'مواد خام', 'created_at' => now(), 'updated_at' => now()]);
        $this->bill(12.6);
        $cashier = User::create(['business_id' => $this->shop->id, 'name' => 'كاشير', 'email' => 'k'.random_int(1, 99999).'@abaad.om', 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط']);

        try {
            Books::recordMovement($this->shop->id, ['kind' => 'expense', 'amount' => 12.6, 'side' => 'cash', 'expense_type' => 'مواد خام', 'client_uuid' => 'till-1', 'overlap' => new OverlapAck(true, 'سبب')], $cashier->id);
            $this->fail('خرج من الدرج بلا صلاحية');
        } catch (OverlapRefused $e) {
            $this->assertStringContainsString('ممن يملك صلاحية', $e->getMessage());
        }
        $this->assertSame(0.0, Ledger::balance($this->shop->id, 'cash'));
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());

        Books::recordMovement($this->shop->id, ['kind' => 'expense', 'amount' => 12.6, 'side' => 'cash', 'expense_type' => 'صيانة', 'client_uuid' => 'till-2'], $cashier->id);
        $this->assertSame(-12.6, Ledger::balance($this->shop->id, 'cash'));
    }

    /* ═══════════ السندُ بعد المصروف ═══════════ */

    #[DataProvider('strictShops')]
    public function test_a_bill_after_the_expense_that_covers_it_is_refused(string $mode): void
    {
        $this->openStrict($mode);
        $this->spend(100.125)->assertSessionHasNoErrors();
        $this->assertSame(899.875, $this->bank());

        $bill = $this->draft(100.125);
        $this->approve($bill)->assertSessionHasErrors('overlap');
        $this->assertSame('بانتظار الاعتماد', $bill->fresh()->approval_status);
        $this->assertSame(0.0, Ledger::balance($this->shop->id, 'payable'));

        $this->approve($bill, self::ACK)->assertSessionHasNoErrors();
        $this->assertSame([$bill->id], Expense::where('business_id', $this->shop->id)->sole()->overlap_ack['invoices']);
    }

    public function test_the_months_bills_are_refused_once_their_sum_is_the_expense_and_one_acknowledgement_covers_them_all(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $this->spend(60)->assertSessionHasNoErrors();
        // ثلاثون سندًا مجموعُها المصروف: آخرُها يُكمل المجموع
        $bills = collect(range(1, 29))->map(fn () => $this->bill(2));
        $last = $this->draft(2);
        $this->approve($last)->assertSessionHasErrors('overlap');
        $this->approve($last, self::ACK)->assertSessionHasNoErrors();
        $this->assertCount(30, Expense::where('business_id', $this->shop->id)->sole()->overlap_ack['invoices']);

        foreach ($bills->push($last) as $b) {
            $this->pay($b)->assertSessionHasNoErrors();
        }
        $this->assertSame(880.0, $this->bank());
    }

    public function test_paying_a_monthly_settlement_an_expense_already_covered_is_refused(): void
    {
        $this->open(SupplierBillMode::MONTHLY);
        $this->bill(100, '2027-01-10');
        $this->bill(60, '2027-01-20');
        // مصروفٌ قديمٌ كُتب قبل هذا الحارس
        $e = Expense::create(['business_id' => $this->shop->id, 'type' => 'مواد خام', 'amount' => 160, 'method' => 'بطاقة', 'status' => 'مدفوع', 'spent_at' => '2027-01-31', 'reference' => 'EXP-OLD']);
        $s = SupplierSettlement::where('business_id', $this->shop->id)->sole();
        $this->post(route('admin.purchases.settlements.approve', $s->id))->assertSessionHasNoErrors();

        $pay = ['amount' => 160, 'paid_at' => '2027-02-10', 'from' => 'bank', 'bank_account_id' => BankAccount::where('business_id', $this->shop->id)->value('id'), 'request_key' => 'settle-1'];
        $this->post(route('admin.purchases.settlements.pay', $s->id), $pay)->assertSessionHasErrors('overlap');
        $this->assertSame(1000.0, $this->bank(), 'لم يخرج شيء');
        $this->assertSame(0.0, (float) SupplierInvoice::where('business_id', $this->shop->id)->sum('paid'));

        // وبالإقرار يُسدَّد مرّةً، وإعادةُ الضغط بالمفتاح نفسِه لا تُخرج شيئًا
        $this->post(route('admin.purchases.settlements.pay', $s->id), $pay + self::ACK)->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.settlements.pay', $s->id), $pay)->assertSessionHasNoErrors();
        $this->assertSame(840.0, $this->bank());
        $this->assertCount(2, $e->fresh()->overlap_ack['invoices']);
    }

    /* ═══════════ من لم يختر، والجديد، والجار ═══════════ */

    public function test_a_shop_that_chose_nothing_is_warned_in_both_directions_and_never_blocked(): void
    {
        $this->open(null);
        $bill = $this->bill(100);
        $this->move(100)->assertSessionHasErrors('overlap');
        $this->move(100, ['acknowledge_overlap' => 1])->assertSessionHasNoErrors();

        $second = $this->draft(45, '2027-02-06');
        $this->spend(45)->assertSessionHasErrors('overlap'); // دون مجموع سندات الشهر
        $this->spend(45, ['acknowledge_overlap' => 1])->assertSessionHasNoErrors();
        $this->approve($second)->assertSessionHasErrors('overlap');
        $this->approve($second, ['acknowledge_overlap' => 1])->assertSessionHasNoErrors();
        // وقيودُه كما كانت: سندٌ بلا طبيعةٍ مخزون
        $this->assertSame(145.0, Ledger::balance($this->shop->id, 'inventory'));
        $this->pay($bill)->assertSessionHasNoErrors();
    }

    public function test_a_shop_opened_after_the_set_day_chooses_its_way_before_its_first_bill(): void
    {
        $this->open(null);
        $send = fn () => $this->post(route('admin.purchases.invoices.store'), ['supplier_id' => $this->supplier->id, 'supplier_ref' => 'N-'.random_int(1, 99999), 'issued_at' => '2027-02-05', 'subtotal' => 10, 'tax' => 0]);

        config(['storefront.supplier_bill_mode_required_from' => '2027-02-11']);
        $send()->assertSessionHasNoErrors();   // سبق اليومَ: لا يتغيّر عليه شيء

        config(['storefront.supplier_bill_mode_required_from' => '2027-02-10']);
        $send()->assertSessionHasErrors('subtotal');
        $this->assertSame(1, SupplierInvoice::where('business_id', $this->shop->id)->count());
    }

    public function test_a_neighbours_bills_and_expenses_are_never_asked_about(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $this->bill(100);
        $this->spend(33)->assertSessionHasErrors('overlap');

        $this->openShop(false, SupplierBillMode::DIRECT, 'الجار');
        $this->spend(100)->assertSessionHasNoErrors();
        $this->draft(33);
        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
    }

    public function test_an_expense_reversed_because_the_bills_cover_it_does_not_come_back_from_the_trash(): void
    {
        $this->open(SupplierBillMode::DIRECT);
        $e = Expense::create(['business_id' => $this->shop->id, 'type' => 'مواد خام', 'amount' => 100, 'method' => 'بطاقة', 'status' => 'مدفوع', 'spent_at' => '2027-02-08', 'reference' => 'EXP-9']);
        Books::recordExpense($e);
        $this->delete(route('admin.expenses.destroy', $e->id))->assertSessionHasNoErrors();
        $this->assertSame(1000.0, $this->bank());
        $this->bill(100);

        $this->post(route('admin.expenses.restore', $e->id))->assertSessionHasErrors('expense');
        $this->assertTrue($e->fresh()->trashed());
        $this->assertSame(1000.0, $this->bank());
    }

    /* ═══════════ الدورةُ كلُّها ═══════════ */

    public function test_the_whole_cycle_counts_cost_once_and_takes_the_bank_once(): void
    {
        $this->open(SupplierBillMode::MONTHLY);
        $flowers = [$this->bill(120.125, '2027-01-10'), $this->bill(79.875, '2027-01-20')];
        $cost = fn () => round((float) Ledger::operatingExpenses($this->shop->id), 3);
        $screen = fn () => ExpenseTotals::of($this->shop->id, ReportingPeriod::all(), $this->owner);

        // الاعتمادُ يكتب التكلفةَ ولا يمسّ البنك
        $this->assertSame(200.0, $cost());
        $this->assertSame(1000.0, $this->bank());
        $this->assertSame(200.0, Ledger::balance($this->shop->id, 'payable'));
        $this->assertSame([0.0, 200.0], [$screen()['paid'], $screen()['unpaid']]);

        $s = SupplierSettlement::where('business_id', $this->shop->id)->sole();
        $this->post(route('admin.purchases.settlements.approve', $s->id))->assertSessionHasNoErrors();
        $pay = ['amount' => 200, 'paid_at' => '2027-02-10', 'from' => 'bank', 'bank_account_id' => BankAccount::where('business_id', $this->shop->id)->value('id'), 'request_key' => 'cycle-1'];
        $this->post(route('admin.purchases.settlements.pay', $s->id), $pay)->assertSessionHasNoErrors();

        // السدادُ يُخرج المالَ مرّةً ولا يزيد التكلفة
        $this->assertSame(200.0, $cost());
        $this->assertSame(800.0, $this->bank());
        $this->assertSame(0.0, Ledger::balance($this->shop->id, 'payable'));
        $this->assertSame(0.0, Ledger::balance($this->shop->id, 'inventory'));
        $this->assertSame([200.0, 0.0], [$screen()['paid'], $screen()['unpaid']]);
        $this->assertCount(2, $flowers);

        // والمصروفُ المجمَّع الذي كان يُكتب فوقها يُردّ
        $this->spend(200, ['spent_at' => '2027-01-31'])->assertSessionHasErrors('overlap');
        $this->assertSame(800.0, $this->bank());
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }
}
