<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\SupplierSettlementPayment;
use App\Models\User;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\SupplierInvoices;
use App\Support\SupplierSettlements;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * التسويةُ الشهريّة تحت يدين حقيقيّتين في اللحظة نفسِها (PostgreSQL، عمليّاتُ PHP مستقلّة): دفعةٌ بالمفتاح نفسِه،
 * ودفعتان بمفتاحين على المستحقّ نفسِه، واعتمادُ سندين لشهرٍ واحدٍ معًا (تسويةٌ واحدة)، ودفعةٌ مع عكس، واعتمادُ التسوية
 * مع اعتماد سندٍ متأخّر، وسدادٌ مع إلغاء سند. المتوقَّع: كلٌّ تنتهي بلا deadlock (40P01)، ولا يُدفع فوق المستحقّ،
 * وتستقرّ القاعدةُ على حالٍ واحدةٍ متّسقة.
 */
class TwoHandsOnASettlementAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    private BankAccount $bank;

    private Supplier $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباق التسويات', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'supplier_bills.mode', 'value' => json_encode(['mode' => 'monthly', 'since' => '2026-01-01T00:00:00+04:00'])]);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@settle.test',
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

    /** سندٌ لشهرٍ مضى (فتسويتُه جاهزةٌ دائمًا) */
    private function invoice(bool $approved, float $amount = 300, string $date = '2026-10-15'): SupplierInvoice
    {
        $i = SupplierInvoice::create(['business_id' => $this->shop->id, 'supplier_id' => $this->supplier->id,
            'supplier_ref' => 'R-'.random_int(1000, 99999), 'issued_at' => $date,
            'subtotal' => $amount, 'tax' => 0, 'total' => $amount, 'approval_status' => 'بانتظار الاعتماد', 'purchase_nature' => 'direct_nonstock']);

        return $approved ? SupplierInvoices::approve($i, $this->owner) : $i;
    }

    private function approvedSettlement(): SupplierSettlement
    {
        $s = SupplierSettlement::where('business_id', $this->shop->id)->firstOrFail();
        SupplierSettlements::approve($this->shop->id, $s->id, $this->owner);

        return $s->fresh();
    }

    /** @return array<string, mixed> */
    private function ids(array $more = []): array
    {
        return ['owner' => $this->owner->id, 'bank' => $this->bank->id, 'shop' => $this->shop->id] + $more;
    }

    private function bal(): float
    {
        return round(Bank::leaf($this->shop->id, $this->bank->id)->balance(), 3);
    }

    private function liveLines(): float
    {
        return round((float) DB::table('supplier_settlement_payment_lines as l')
            ->join('supplier_settlement_payments as p', 'p.id', '=', 'l.payment_id')
            ->where('p.business_id', $this->shop->id)->whereNull('p.reversed_at')->sum('l.amount'), 3);
    }

    private const SLOW = 'App\Models\JournalEntry::created(function () { usleep(600000); });';

    private const PAY = <<<'PHP'
$r = null;
try {
    App\Support\SupplierSettlements::pay($ids['shop'], $ids['settlement'], ['amount' => $ids['amount'], 'from' => 'bank',
        'bank_account_id' => $ids['bank'], 'request_key' => $ids['key'] ?? ('K-'.$hand), 'paid_at' => now()->toDateString()],
        App\Models\User::findOrFail($ids['owner']), $r);
    return $r ? 'replay' : 'new';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;

    public function test_one_settlement_payment_sent_twice_at_once_is_written_once(): void
    {
        $a = $this->invoice(true, 100);
        $b = $this->invoice(true, 200);
        $s = $this->approvedSettlement();

        $body = self::SLOW."\n".self::PAY;
        $outs = $this->raceInProcesses([$body, $body], $this->ids(['settlement' => $s->id, 'amount' => 250, 'key' => 'RACE-SAME']));
        sort($outs);

        $this->assertSame(['new', 'replay'], $outs);
        $this->assertSame(1, SupplierSettlementPayment::where('business_id', $this->shop->id)->count());
        $this->assertSame(2, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->count());
        $this->assertSame([100.0, 150.0], [(float) $a->fresh()->paid, (float) $b->fresh()->paid]);
        $this->assertSame(750.0, $this->bal());
    }

    public function test_two_different_payments_of_the_whole_due_never_pay_past_it(): void
    {
        $this->invoice(true, 100);
        $this->invoice(true, 200);
        $s = $this->approvedSettlement();

        $body = self::SLOW."\n".self::PAY;
        $outs = $this->raceInProcesses([$body, $body], $this->ids(['settlement' => $s->id, 'amount' => 300]));
        sort($outs);

        $this->assertSame(['new', 'refused'], $outs);
        $this->assertSame(300.0, round((float) SupplierInvoice::where('business_id', $this->shop->id)->sum('paid'), 3));
        $this->assertSame(700.0, $this->bal());
        $this->assertSame(0.0, round(Ledger::account($this->shop->id, 'payable')->balance(), 3));
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    public function test_two_bills_of_one_month_approved_at_once_open_one_settlement(): void
    {
        $x = $this->invoice(false, 100);
        $y = $this->invoice(false, 50);
        $body = self::SLOW.<<<'PHP'

App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['invoice'.$hand]), App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;
        $outs = $this->raceInProcesses([$body, $body], $this->ids(['invoice0' => $x->id, 'invoice1' => $y->id]));

        $this->assertSame(['approved', 'approved'], $outs);
        $this->assertSame(1, SupplierSettlement::where('business_id', $this->shop->id)->count());
        $sid = SupplierSettlement::where('business_id', $this->shop->id)->value('id');
        $this->assertSame([$sid, $sid], [$x->fresh()->settlement_id, $y->fresh()->settlement_id]);
    }

    public function test_a_payment_and_its_reversal_at_once_leave_paid_equal_to_the_live_payments(): void
    {
        $a = $this->invoice(true, 300);
        $s = $this->approvedSettlement();
        $first = SupplierSettlements::pay($this->shop->id, $s->id, ['amount' => 100, 'from' => 'bank', 'bank_account_id' => $this->bank->id, 'request_key' => 'FIRST', 'paid_at' => now()->toDateString()], $this->owner);

        $pay = self::SLOW."\n".self::PAY;
        $reverse = <<<'PHP'
App\Support\SupplierSettlements::reversePayment($ids['shop'], $ids['settlement'], $ids['payment'], 'ر', App\Models\User::findOrFail($ids['owner']));
return 'reversed';
PHP;
        $outs = $this->raceInProcesses([$pay, $reverse], $this->ids(['settlement' => $s->id, 'amount' => 200, 'key' => 'SECOND', 'payment' => $first->id]), [], [0.0, 0.2]);

        $this->assertSame(['new', 'reversed'], $outs);
        $this->assertSame(200.0, (float) $a->fresh()->paid);
        $this->assertSame(200.0, $this->liveLines());
        $this->assertSame(800.0, $this->bal());
        $this->assertSame(100.0, round(Ledger::account($this->shop->id, 'payable')->balance(), 3));
    }

    public function test_approving_the_settlement_and_a_late_bill_at_once_leaves_the_late_one_in_exactly_one(): void
    {
        $this->invoice(true, 100);
        $late = $this->invoice(false, 40);
        $s = SupplierSettlement::where('business_id', $this->shop->id)->firstOrFail();

        $approve = 'App\Models\SupplierSettlement::updated(function () { usleep(600000); });'."\n".<<<'PHP'
App\Support\SupplierSettlements::approve($ids['shop'], $ids['settlement'], App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;
        $lateHand = <<<'PHP'
App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['late']), App\Models\User::findOrFail($ids['owner']));
return 'late';
PHP;
        $outs = $this->raceInProcesses([$approve, $lateHand], $this->ids(['settlement' => $s->id, 'late' => $late->id]), [], [0.0, 0.2]);

        $this->assertSame(['approved', 'late'], $outs);
        $s = $s->fresh();
        $this->assertSame('معتمدة', $s->status);
        $lateSid = (int) $late->fresh()->settlement_id;
        if ($lateSid === (int) $s->id) {
            $this->assertSame([2, 140.0], [(int) $s->approved_count, (float) $s->approved_total]);   // سبق الاعتمادَ فدخل المجمَّد
        } else {
            $sup = SupplierSettlement::where('business_id', $this->shop->id)->where('sequence', 2)->firstOrFail();
            $this->assertSame([(int) $sup->id, 'مفتوحة', 1, 100.0], [$lateSid, $sup->status, (int) $s->approved_count, (float) $s->approved_total]);
        }
        $this->assertSame(0, SupplierInvoice::where('business_id', $this->shop->id)->whereNull('settlement_id')->count());
    }

    public function test_a_settlement_payment_and_a_bill_cancel_at_once_finish_consistently(): void
    {
        $a = $this->invoice(true, 100);
        $b = $this->invoice(true, 200);
        $s = $this->approvedSettlement();

        $pay = self::SLOW."\n".self::PAY;
        $cancel = <<<'PHP'
try {
    App\Support\SupplierInvoices::cancel(App\Models\SupplierInvoice::findOrFail($ids['cancel']), 'س', App\Models\User::findOrFail($ids['owner']));
    return 'cancelled';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;
        // يدفع 100 (الأقدم: a) ويلغي b المختلف عنه — لا يتقاطعان على سند، ويصطفّان على المتجر لا على السند
        $outs = $this->raceInProcesses([$pay, $cancel], $this->ids(['settlement' => $s->id, 'amount' => 100, 'cancel' => $b->id]), [], [0.0, 0.2]);

        $this->assertSame(['new', 'cancelled'], $outs);
        $this->assertSame([100.0, 'ملغاة'], [(float) $a->fresh()->paid, $b->fresh()->approval_status]);
        $this->assertSame(0.0, round(Ledger::account($this->shop->id, 'payable')->balance(), 3));
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }
}
