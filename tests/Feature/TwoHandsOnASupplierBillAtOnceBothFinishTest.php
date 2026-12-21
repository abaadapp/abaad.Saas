<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\SupplierInvoices;
use App\Support\SupplierPayments;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * سندُ المورّد تحت يدين حقيقيّتين في اللحظة نفسِها (PostgreSQL، عمليّاتُ PHP مستقلّة): «اعتمادٌ وسداد» بالمفتاح نفسِه،
 * ودفعتان على المتبقّي نفسِه، واعتمادٌ مع إلغاء، وسدادٌ مع عكس. المتوقَّع: كلٌّ تنتهي بلا deadlock،
 * ولا يخرج مالٌ مرّتين، ولا يُدفع فوق السند، وتستقرّ القاعدةُ على حالٍ واحدةٍ متّسقة.
 */
class TwoHandsOnASupplierBillAtOnceBothFinishTest extends TestCase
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
        $this->shop = Business::create(['name' => 'سباق السندات', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'supplier_bills.mode', 'value' => json_encode(['mode' => 'direct', 'since' => '2027-01-01T00:00:00+04:00'])]);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@bills.test',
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

    private function invoice(bool $approved): SupplierInvoice
    {
        $i = SupplierInvoice::create(['business_id' => $this->shop->id, 'supplier_id' => $this->supplier->id,
            'supplier_ref' => 'R-'.random_int(1000, 99999), 'issued_at' => now()->toDateString(),
            'subtotal' => 300, 'tax' => 0, 'total' => 300, 'approval_status' => 'بانتظار الاعتماد', 'purchase_nature' => 'direct_nonstock']);

        return $approved ? SupplierInvoices::approve($i, $this->owner) : $i;
    }

    /** @return array<string, mixed> */
    private function ids(SupplierInvoice $i, array $more = []): array
    {
        return ['invoice' => $i->id, 'owner' => $this->owner->id, 'bank' => $this->bank->id, 'shop' => $this->shop->id] + $more;
    }

    private function bal(): float
    {
        return round(Bank::leaf($this->shop->id, $this->bank->id)->balance(), 3);
    }

    private function live(SupplierInvoice $i): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('sourceable_id', $i->id)->where('sourceable_type', SupplierInvoice::class)
            ->where('source', 'سداد مورّد')->whereNull('reverses_id')->whereNull('reversed_at')->count();
    }

    private const SLOW = 'App\Models\JournalEntry::created(function () { usleep(600000); });';

    public function test_one_approve_and_pay_sent_twice_at_once_approves_and_pays_once(): void
    {
        $i = $this->invoice(false);
        $body = self::SLOW.<<<'PHP'

$r = null;
$inv = App\Models\SupplierInvoice::findOrFail($ids['invoice']);
$out = App\Support\SupplierPayments::approve($inv, App\Models\User::findOrFail($ids['owner']), null,
    ['now' => true, 'from' => 'bank', 'bank_account_id' => $ids['bank'], 'request_key' => 'RACE-AP'], $r);
return $r ? 'replay' : 'new';
PHP;
        $outs = $this->raceInProcesses([$body, $body], $this->ids($i));
        sort($outs);

        $this->assertSame(['new', 'replay'], $outs);
        $this->assertSame(1, $this->live($i));
        $this->assertSame(700.0, $this->bal());
        $this->assertSame(300.0, (float) $i->fresh()->paid);
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')->count());
    }

    public function test_two_different_payments_of_the_whole_balance_never_pay_past_the_bill(): void
    {
        $i = $this->invoice(true);
        $body = self::SLOW.<<<'PHP'

try {
    App\Support\SupplierPayments::pay(App\Models\SupplierInvoice::findOrFail($ids['invoice']), 300, now(), 'bank',
        $ids['bank'], App\Models\User::findOrFail($ids['owner']), 'RACE-'.$hand);
    return 'paid';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([$body, $body], $this->ids($i));
        sort($outs);

        $this->assertSame(['paid', 'refused'], $outs);
        $this->assertSame(300.0, (float) $i->fresh()->paid);
        $this->assertSame(1, $this->live($i));
        $this->assertSame(700.0, $this->bal());
    }

    public function test_an_approve_and_a_cancel_at_once_settle_on_one_consistent_state(): void
    {
        $i = $this->invoice(false);
        $approve = self::SLOW.<<<'PHP'

App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['invoice']), App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;
        $cancel = <<<'PHP'
try {
    App\Support\SupplierInvoices::cancel(App\Models\SupplierInvoice::findOrFail($ids['invoice']), 'س', App\Models\User::findOrFail($ids['owner']));
    return 'cancelled';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([$approve, $cancel], $this->ids($i), [], [0.0, 0.3]);

        $this->assertSame('approved', $outs[0]);
        $payable = round(Ledger::account($this->shop->id, 'payable')->balance(), 3);
        if ($outs[1] === 'cancelled') {
            $this->assertSame('ملغاة', $i->fresh()->approval_status);
            $this->assertSame(0.0, $payable);
        } else {
            $this->assertSame('معتمد', $i->fresh()->approval_status);
            $this->assertSame(300.0, $payable);
        }
    }

    public function test_a_payment_and_a_reversal_at_once_leave_paid_equal_to_the_live_payments(): void
    {
        $i = $this->invoice(true);
        $first = SupplierPayments::pay($i, 100, now(), 'bank', $this->bank->id, $this->owner, 'FIRST');
        $pay = self::SLOW.<<<'PHP'

App\Support\SupplierPayments::pay(App\Models\SupplierInvoice::findOrFail($ids['invoice']), 200, now(), 'bank',
    $ids['bank'], App\Models\User::findOrFail($ids['owner']), 'SECOND');
return 'paid';
PHP;
        $reverse = <<<'PHP'
App\Support\SupplierPayments::reversePayment(App\Models\SupplierInvoice::findOrFail($ids['invoice']), (int) $ids['entry'], 'ر', App\Models\User::findOrFail($ids['owner']));
return 'reversed';
PHP;
        $outs = $this->raceInProcesses([$pay, $reverse], $this->ids($i, ['entry' => $first->id]), [], [0.0, 0.2]);

        $this->assertSame(['paid', 'reversed'], $outs);
        $this->assertSame(200.0, (float) $i->fresh()->paid);
        $this->assertSame(1, $this->live($i));
        $this->assertSame(800.0, $this->bal());
    }
}
