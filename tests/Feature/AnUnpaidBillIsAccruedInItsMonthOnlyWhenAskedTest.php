<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * المصروف المستحق: بمفتاح `expense_accrual` (مطفأ افتراضًا) يُقيَّد غيرُ المدفوع يومَ استحقاقه
 * (مصروفٌ مدين / «مصروفات مستحقّة» دائن)، وسدادُه يُطفئ المستحقّ ولا يكتب مصروفًا ثانيًا.
 */
class AnUnpaidBillIsAccruedInItsMonthOnlyWhenAskedTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2026-11-28 10:00:00');
        $this->shop = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->actingAs(User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط']));
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function key(): void
    {
        $this->policyOn($this->shop->id, 'expense_accrual');
    }

    private function bill(string $on = '2026-11-25'): Expense
    {
        $this->post(route('admin.expenses.store'), [
            'type' => 'إيجار', 'amount' => 90, 'status' => 'غير مدفوع', 'spent_at' => $on,
            'due_date' => '2026-12-05',
        ])->assertSessionHasNoErrors();

        return Expense::latest('id')->firstOrFail();
    }

    /** صافي حسابٍ بمفتاحه (مدين − دائن) على قيودٍ حيّة وعكوسها معًا */
    private function net(string $key): float
    {
        $acc = \App\Models\Account::where('business_id', $this->shop->id)->where('system_key', $key)->first();
        if (! $acc) {
            return 0.0;
        }

        return round((float) JournalLine::where('account_id', $acc->id)->sum('debit') - (float) JournalLine::where('account_id', $acc->id)->sum('credit'), 3);
    }

    public function test_without_the_key_an_unpaid_bill_has_no_entry_and_is_booked_when_paid(): void
    {
        $bill = $this->bill();
        $this->assertSame(0, JournalEntry::where('sourceable_id', $bill->id)->count());

        $this->post(route('admin.expenses.paid', $bill->id))->assertSessionHasNoErrors();
        $this->assertSame(1, JournalEntry::where('sourceable_id', $bill->id)->count());
        $this->assertSame(90.0, $this->net('rent'));
        $this->assertSame(0.0, $this->net('accrued_expenses'));
        $this->assertSame('2026-11-28', $bill->fresh()->spent_at->toDateString(), 'cash basis: the date moves to the payment day, as before');
    }

    public function test_as_shipped_the_policy_is_unavailable_so_a_row_or_the_old_raw_key_changes_nothing(): void
    {
        \App\Support\AccountingPolicies::fake(null);
        foreach (['expense_accrual' => '1', \App\Support\AccountingPolicies::PREFIX.'expense_accrual' => now()->startOfSecond()->format('Y-m-d\TH:i:sP')] as $key => $value) {
            \Illuminate\Support\Facades\DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value, 'created_at' => now(), 'updated_at' => now()]);
        }
        $bill = $this->bill();

        $this->assertSame(0, JournalEntry::where('sourceable_id', $bill->id)->count(), 'a policy that is not available accrued a bill');
        $this->assertSame(0.0, $this->net('accrued_expenses'));
    }

    public function test_with_the_key_the_bill_is_expensed_in_its_own_month_and_payment_only_clears_the_accrual(): void
    {
        $this->key();
        $bill = $this->bill('2026-10-30'); // شهرٌ سابق

        $accrual = JournalEntry::where('sourceable_id', $bill->id)->sole();
        $this->assertSame('مصروف مستحق', $accrual->source);
        $this->assertSame('2026-10-30', Carbon::parse($accrual->entry_date)->toDateString());
        $this->assertSame(90.0, $this->net('rent'));
        $this->assertSame(-90.0, $this->net('accrued_expenses'));
        $this->assertSame(0.0, $this->net('cash'), 'no money left yet');

        $this->post(route('admin.expenses.paid', $bill->id))->assertSessionHasNoErrors();

        $this->assertSame(90.0, $this->net('rent'), 'the expense is recognised once, not twice');
        $this->assertSame(0.0, $this->net('accrued_expenses'), 'the accrual is cleared');
        $this->assertSame(-90.0, $this->net('cash'));
        $this->assertSame('2026-10-30', $bill->fresh()->spent_at->toDateString(), 'the expense keeps its own month');
        $settle = JournalEntry::where('sourceable_id', $bill->id)->where('source', 'مصروف')->sole();
        $this->assertSame('2026-11-28', Carbon::parse($settle->entry_date)->toDateString(), 'the settlement is dated the payment day');
    }

    public function test_paying_twice_or_deleting_reverses_everything_and_the_books_stay_balanced(): void
    {
        $this->key();
        $bill = $this->bill();
        $this->post(route('admin.expenses.paid', $bill->id))->assertSessionHasNoErrors();
        $this->post(route('admin.expenses.paid', $bill->id));
        $this->assertSame(1, JournalEntry::where('sourceable_id', $bill->id)->where('source', 'مصروف')->count());

        $this->delete(route('admin.expenses.destroy', $bill->id))->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->net('rent'));
        $this->assertSame(0.0, $this->net('accrued_expenses'));
        $this->assertSame(0.0, $this->net('cash'));
        $this->assertSame(0.0, round((float) JournalLine::sum('debit') - (float) JournalLine::sum('credit'), 3));
    }

    public function test_deleting_an_unpaid_accrued_bill_reverses_the_accrual(): void
    {
        $this->key();
        $bill = $this->bill();
        $this->assertSame(90.0, $this->net('rent'));
        $this->delete(route('admin.expenses.destroy', $bill->id))->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->net('rent'));
        $this->assertSame(0.0, $this->net('accrued_expenses'));
    }

    public function test_a_bill_recorded_before_the_key_is_still_booked_on_payment_even_if_the_key_is_turned_on_later(): void
    {
        $bill = $this->bill();
        $this->key();
        $this->post(route('admin.expenses.paid', $bill->id))->assertSessionHasNoErrors();
        $this->assertSame(90.0, $this->net('rent'));
        $this->assertSame(0.0, $this->net('accrued_expenses'));
        $this->assertSame(-90.0, $this->net('cash'));
    }
}
