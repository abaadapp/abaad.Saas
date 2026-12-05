<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\ExpensePrepaidRelease;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * المصروف المقدَّم: بمفتاح `expense_prepaid` (مطفأ افتراضًا) يُقيَّد أصلًا ثمّ يُحرَّر على أشهره، شهرًا بعد شهر.
 */
class AnExpensePaidAheadIsReleasedOverItsMonthsOnlyWhenAskedTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2026-11-10 09:00:00');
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
        $this->policyOn($this->shop->id, 'expense_prepaid');
    }

    private function annualRent(array $over = []): Expense
    {
        $this->post(route('admin.expenses.store'), $over + [
            'type' => 'إيجار', 'amount' => 1200, 'status' => 'مدفوع', 'spent_at' => '2026-11-01', 'prepaid_months' => 12,
        ])->assertSessionHasNoErrors();

        return Expense::latest('id')->firstOrFail();
    }

    private function net(string $key): float
    {
        $acc = Account::where('business_id', $this->shop->id)->where('system_key', $key)->first();

        return $acc ? round((float) JournalLine::where('account_id', $acc->id)->sum('debit') - (float) JournalLine::where('account_id', $acc->id)->sum('credit'), 3) : 0.0;
    }

    public function test_without_the_key_the_field_is_ignored_and_the_expense_is_ordinary(): void
    {
        $e = $this->annualRent();
        $this->assertNull($e->prepaid_months);
        $this->assertSame(1200.0, $this->net('rent'));
        $this->assertSame(0.0, $this->net('prepaid_expenses'));
        $this->assertSame(0, ExpensePrepaidRelease::count());
    }

    public function test_as_shipped_the_policy_is_unavailable_so_a_row_or_the_old_raw_key_changes_nothing(): void
    {
        \App\Support\AccountingPolicies::fake(null);
        foreach (['expense_prepaid' => '1', \App\Support\AccountingPolicies::PREFIX.'expense_prepaid' => now()->startOfSecond()->format('Y-m-d\TH:i:sP')] as $key => $value) {
            \Illuminate\Support\Facades\DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value, 'created_at' => now(), 'updated_at' => now()]);
        }
        $e = $this->annualRent();

        $this->assertNull($e->prepaid_months);
        $this->assertSame(1200.0, $this->net('rent'));
        $this->assertSame(0, ExpensePrepaidRelease::count());
    }

    public function test_with_the_key_the_payment_is_an_asset_and_only_the_due_month_is_expensed(): void
    {
        $this->key();
        $e = $this->annualRent();

        $this->assertSame(12, ExpensePrepaidRelease::where('expense_id', $e->id)->count());
        $this->assertEqualsWithDelta(1200.0, (float) ExpensePrepaidRelease::where('expense_id', $e->id)->sum('amount'), 0.0001);
        $this->assertSame(100.0, $this->net('rent'), 'November only');
        $this->assertSame(1100.0, $this->net('prepaid_expenses'));
        $this->assertSame(-1200.0, $this->net('cash'));
        $this->assertSame(1, ExpensePrepaidRelease::where('expense_id', $e->id)->whereNotNull('journal_entry_id')->count());
    }

    public function test_the_monthly_command_releases_each_new_month_once_and_is_idempotent(): void
    {
        $this->key();
        $e = $this->annualRent();

        Carbon::setTestNow('2027-02-01 06:00:00');
        $this->artisan('expenses:release-prepaid')->assertSuccessful();
        $this->artisan('expenses:release-prepaid')->assertSuccessful();

        $this->assertSame(400.0, $this->net('rent'), 'Nov, Dec, Jan, Feb');
        $this->assertSame(800.0, $this->net('prepaid_expenses'));
        $this->assertSame(4, ExpensePrepaidRelease::where('expense_id', $e->id)->whereNotNull('journal_entry_id')->count());
    }

    public function test_an_odd_amount_is_split_so_the_months_add_up_exactly(): void
    {
        $this->key();
        $e = $this->annualRent(['amount' => 100, 'prepaid_months' => 3]);
        $amounts = ExpensePrepaidRelease::where('expense_id', $e->id)->orderBy('month')->pluck('amount')->map(fn ($a) => (float) $a)->all();
        $this->assertSame([33.333, 33.333, 33.334], $amounts);
    }

    public function test_deleting_it_reverses_the_payment_and_every_release_and_stops_future_ones(): void
    {
        $this->key();
        $e = $this->annualRent();
        Carbon::setTestNow('2027-01-01 06:00:00');
        $this->artisan('expenses:release-prepaid')->assertSuccessful();

        // الحذفُ عبر الأشهر يسأل عن شهر التصحيح وسببه — القاعدةُ القائمة لكلّ مصروف
        $this->delete(route('admin.expenses.destroy', $e->id), ['correction' => \App\Support\BooksPeriod::CURRENT, 'correction_reason' => 'اختبار'])->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->net('rent'));
        $this->assertSame(0.0, $this->net('prepaid_expenses'));
        $this->assertSame(0.0, $this->net('cash'));

        Carbon::setTestNow('2027-05-01 06:00:00');
        $this->artisan('expenses:release-prepaid')->assertSuccessful();
        $this->assertSame(0.0, $this->net('rent'), 'nothing is released for a deleted expense');
        $this->assertSame(0.0, round((float) JournalLine::sum('debit') - (float) JournalLine::sum('credit'), 3));
    }

    public function test_an_unpaid_bill_cannot_be_prepaid(): void
    {
        $this->key();
        $this->post(route('admin.expenses.store'), ['type' => 'إيجار', 'amount' => 1200, 'status' => 'غير مدفوع', 'prepaid_months' => 12])
            ->assertSessionHasErrors('prepaid_months');
        $this->assertSame(0, Expense::count());
    }

    public function test_the_release_entries_are_balanced_and_dated_in_their_months(): void
    {
        $this->key();
        $e = $this->annualRent();
        Carbon::setTestNow('2027-01-15 06:00:00');
        $this->artisan('expenses:release-prepaid')->assertSuccessful();
        $dates = JournalEntry::where('sourceable_id', $e->id)->where('source', 'تحرير مصروف مقدّم')->orderBy('entry_date')
            ->pluck('entry_date')->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))->all();
        $this->assertSame(['2026-11-01', '2026-12-01', '2027-01-01'], $dates);
        $this->assertSame(0.0, round((float) JournalLine::sum('debit') - (float) JournalLine::sum('credit'), 3));
    }
}
