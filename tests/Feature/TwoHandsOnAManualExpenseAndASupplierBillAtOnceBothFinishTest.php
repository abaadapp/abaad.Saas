<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\User;
use App\Support\Ledger;
use App\Support\SupplierInvoices;
use App\Support\SupplierSettlements;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * مصروفٌ يدويٌّ وسندُ مورّدٍ تحت يدين حقيقيّتين في اللحظة نفسِها (PostgreSQL، عمليّاتُ PHP مستقلّة): مصروفٌ مع اعتماد سند،
 * مصروفٌ مع سدادِ سندٍ وسدادِ تسوية، ومصروفان بإقرارٍ واحدٍ متطابقان. المتوقَّع: كلتا اليدين تنتهي بلا deadlock (40P01)،
 * ولا قيدَ مكرّر ولا مصروفَ مكرّر، والدفترُ متوازن، والذمّةُ = متبقّي السندات (ترتيبُ الأقفال: المتجر ← المستند).
 */
class TwoHandsOnAManualExpenseAndASupplierBillAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    private Supplier $supplier;

    private BankAccount $bank;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباق المصروف', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'supplier_bills.mode', 'value' => json_encode(['mode' => 'monthly', 'since' => '2026-01-01T00:00:00+04:00'])]);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@expense.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->actingAs($this->owner);
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك', 'opening_balance' => 1000, 'opening_date' => '2020-01-01'])->assertSessionHasNoErrors();
        $this->bank = BankAccount::where('business_id', $this->shop->id)->firstOrFail();
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private function invoice(bool $approved, float $amount = 300, string $date = '2026-10-15'): SupplierInvoice
    {
        $i = SupplierInvoice::create(['business_id' => $this->shop->id, 'supplier_id' => $this->supplier->id,
            'supplier_ref' => 'R-'.random_int(1000, 999999), 'issued_at' => $date,
            'subtotal' => $amount, 'tax' => 0, 'total' => $amount, 'approval_status' => 'بانتظار الاعتماد', 'purchase_nature' => 'direct_nonstock']);

        return $approved ? SupplierInvoices::approve($i, $this->owner) : $i;
    }

    /** @return array<string, mixed> */
    private function ids(array $more = []): array
    {
        return ['owner' => $this->owner->id, 'bank' => $this->bank->id, 'shop' => $this->shop->id] + $more;
    }

    private const SLOW = 'App\Models\JournalEntry::created(function () { usleep(500000); });';

    /** يدُ مصروفٍ يدويٍّ من بابه الحقيقيّ (`ExpenseController::store`) */
    private const EXPENSE = <<<'PHP'
$u = App\Models\User::findOrFail($ids['owner']);
Illuminate\Support\Facades\Auth::login($u);
$req = Illuminate\Http\Request::create('/expenses', 'POST', $ids['expense']);
$req->setLaravelSession(app('session.store'));
$req->setUserResolver(fn () => $u);
app()->instance('request', $req);
try {
    app(App\Http\Controllers\Admin\ExpenseController::class)->store($req);
    return 'stored';
} catch (Illuminate\Validation\ValidationException $e) {
    return 'invalid:'.implode('|', array_keys($e->errors()));
}
PHP;

    private function balanced(): void
    {
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced'], 'الميزان');
        $owed = round((float) SupplierInvoice::where('business_id', $this->shop->id)->where('approval_status', 'معتمد')->get()->sum(fn ($i) => $i->outstanding()), 3);
        $this->assertSame($owed, round(Ledger::account($this->shop->id, 'payable')->balance(), 3), 'الذمّة = متبقّي السندات');
    }

    public function test_a_manual_expense_and_a_bill_approval_at_once_both_finish_with_no_duplicate(): void
    {
        $bill = $this->invoice(false, 120);
        $approve = self::SLOW.<<<'PHP'

App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['invoice']), App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;
        $outs = $this->raceInProcesses([self::SLOW."\n".self::EXPENSE, $approve], $this->ids([
            'invoice' => $bill->id, 'expense' => ['type' => 'إيجار', 'amount' => 25.5, 'method' => 'نقدي', 'spent_at' => '2026-10-20'],
        ]));

        $this->assertSame(['stored', 'approved'], $outs);
        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', Expense::class)->count(), 'قيدٌ واحد للمصروف');
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', SupplierInvoice::class)->count(), 'قيدُ اعتمادٍ واحد');
        $this->balanced();
    }

    public function test_an_acknowledged_expense_over_the_bills_and_their_approval_at_once_both_finish(): void
    {
        $this->invoice(true, 100);
        $late = $this->invoice(false, 20);
        $approve = self::SLOW.<<<'PHP'

App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['invoice']), App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;
        $outs = $this->raceInProcesses([self::SLOW."\n".self::EXPENSE, $approve], $this->ids([
            'invoice' => $late->id,
            'expense' => ['type' => 'مواد خام', 'amount' => 100, 'method' => 'نقدي', 'spent_at' => '2026-10-20', 'acknowledge_overlap' => 1, 'overlap_reason' => 'شراءٌ آخر'],
        ]));

        $this->assertSame(['stored', 'approved'], $outs);
        $e = Expense::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertNotNull($e->overlap_ack, 'الإقرارُ محفوظٌ على المصروف');
        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
        $this->balanced();
    }

    public function test_a_manual_expense_and_a_bill_payment_and_a_settlement_payment_at_once_all_finish(): void
    {
        $this->invoice(true, 300);
        $this->invoice(true, 200);
        $s = SupplierSettlement::where('business_id', $this->shop->id)->firstOrFail();
        SupplierSettlements::approve($this->shop->id, $s->id, $this->owner);
        // ثمّ يبدّل المتجرُ إلى الصرف المباشر: ما اعتُمد يبقى في تسويته، والسندُ الجديد يُسدَّد منفردًا
        Setting::where('business_id', $this->shop->id)->where('key', 'supplier_bills.mode')->update(['value' => json_encode(['mode' => 'direct', 'since' => '2026-10-01T00:00:00+04:00'])]);
        $a = $this->invoice(true, 80, '2026-11-02');

        $payBill = self::SLOW.<<<'PHP'

$r = null;
App\Support\SupplierPayments::pay(App\Models\SupplierInvoice::findOrFail($ids['a']), 50, now(), 'bank', $ids['bank'], App\Models\User::findOrFail($ids['owner']), 'RACE-DIRECT', $r);
return 'paid';
PHP;
        $paySettlement = self::SLOW.<<<'PHP'

$r = null;
App\Support\SupplierSettlements::pay($ids['shop'], $ids['settlement'], ['amount' => 100, 'from' => 'bank', 'bank_account_id' => $ids['bank'], 'request_key' => 'RACE-SET', 'paid_at' => now()->toDateString()], App\Models\User::findOrFail($ids['owner']), $r);
return 'paid';
PHP;
        $outs = $this->raceInProcesses([self::SLOW."\n".self::EXPENSE, $payBill, $paySettlement], $this->ids([
            'a' => $a->id, 'settlement' => $s->id,
            'expense' => ['type' => 'إيجار', 'amount' => 40, 'method' => 'نقدي', 'spent_at' => '2026-10-20'],
        ]));

        $this->assertSame(['stored', 'paid', 'paid'], $outs);
        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame(150.0, round((float) SupplierInvoice::where('business_id', $this->shop->id)->sum('paid'), 3), 'مدفوعٌ مرّةً: ٥٠ + ١٠٠');
        $this->assertSame(50.0, (float) $a->fresh()->paid);
        // دفعةُ السند قيدٌ، ودفعةُ التسوية (١٠٠ تقع كلُّها على أقدم السندين) قيدٌ — اثنان لا أكثر
        $this->assertSame(2, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->whereNull('reverses_id')->count());
        $this->balanced();
    }

    /** والثمنُ الواحد من بابين في اللحظة نفسها: واحدةٌ تكتب والأخرى تُردّ — لا يخرج مرّتين */
    public function test_an_expense_and_the_payment_of_the_same_bill_at_once_take_the_money_once(): void
    {
        $bill = $this->invoice(true, 100);
        Setting::where('business_id', $this->shop->id)->where('key', 'supplier_bills.mode')->update(['value' => json_encode(['mode' => 'direct', 'since' => '2026-10-01T00:00:00+04:00'])]);
        $late = $this->invoice(false, 45.125);

        $approve = self::SLOW.<<<'PHP'

try {
    App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['invoice']), App\Models\User::findOrFail($ids['owner']));
    return 'approved';
} catch (App\Exceptions\OverlapRefused $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([self::SLOW."\n".self::EXPENSE, $approve], $this->ids([
            'invoice' => $late->id, 'expense' => ['type' => 'مواد خام', 'amount' => 45.125, 'method' => 'تحويل بنكي', 'spent_at' => '2026-10-31'],
        ]));

        // أيُّهما سبق إلى القفل كُتب، والآخر رُدّ — لا الاثنان ولا لا شيء
        $this->assertContains($outs, [['stored', 'refused'], ['invalid:overlap', 'approved']], json_encode($outs));
        $this->assertSame(0.0, (float) $bill->fresh()->paid);
        $this->balanced();
    }

    public function test_two_identical_acknowledged_expenses_at_once_are_two_expenses_each_with_its_one_entry(): void
    {
        $this->invoice(true, 100);
        $outs = $this->raceInProcesses([self::SLOW."\n".self::EXPENSE, self::SLOW."\n".self::EXPENSE], $this->ids([
            'expense' => ['type' => 'مواد خام', 'amount' => 100, 'method' => 'نقدي', 'spent_at' => '2026-10-20', 'acknowledge_overlap' => 1, 'overlap_reason' => 'شراءٌ آخر'],
        ]));

        // لا مفتاحَ محاولةٍ لباب المصروف اليدويّ (قائمٌ في main): إرسالان = مصروفان، لكلٍّ مرجعُه وقيدُه وإقرارُه — لا يتشاركان شيئًا
        $this->assertSame(['stored', 'stored'], $outs);
        $rows = Expense::where('business_id', $this->shop->id)->get();
        $this->assertCount(2, $rows);
        $this->assertCount(2, $rows->pluck('reference')->unique());
        $this->assertSame(2, JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', Expense::class)->count());
        $this->assertTrue($rows->every(fn ($e) => $e->overlap_ack !== null));
        $this->balanced();
    }
}
