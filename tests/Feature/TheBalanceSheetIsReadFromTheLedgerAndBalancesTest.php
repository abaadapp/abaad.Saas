<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** الميزانية العمومية: قراءةٌ من الدفتر، تتوازن، وتعزل المتاجر، ولا تكتب شيئًا. */
class TheBalanceSheetIsReadFromTheLedgerAndBalancesTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = $this->makeShop('متجري', 'o@abaad.om');
    }

    private function makeShop(string $name, string $email): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $b->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($b->id);
        User::create(['business_id' => $b->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط']);

        return $b;
    }

    private function sheet(?string $asOf = null)
    {
        return $this->get(route('admin.finance.balanceSheet', $asOf ? ['as_of' => $asOf] : []));
    }

    public function test_an_empty_shop_shows_a_balanced_sheet_of_zeros(): void
    {
        $this->actingAs(User::where('email', 'o@abaad.om')->first());
        $this->sheet()->assertOk()->assertInertia(fn ($p) => $p->component('Admin/Finance/BalanceSheet')
            ->where('balanced', true)->where('totalAssets', 0)->where('totalRight', 0));
    }

    public function test_assets_equal_liabilities_plus_equity_plus_the_period_result(): void
    {
        $this->actingAs(User::where('email', 'o@abaad.om')->first());
        $bid = $this->shop->id;
        Ledger::post($bid, 'رأس مال', [['account' => 'cash', 'debit' => 1000], ['account' => 'capital', 'credit' => 1000]], now(), 'يدوي');
        Ledger::post($bid, 'مصروف', [['account' => 'cash', 'credit' => 100], ['account' => 'rent', 'debit' => 100]], now(), 'يدوي');

        // الغد: SQLite يخزّن التاريخ `Y-m-d 00:00:00` فلا تُقارَن قيود اليوم نفسه نصيًّا بـ`Y-m-d` (PostgreSQL عمودُه date)
        $this->sheet(now()->addDay()->toDateString())->assertInertia(fn ($p) => $p->where('balanced', true)
            ->where('totalAssets', 900)->where('periodResult', -100)->where('totalEquity', 900)->where('totalRight', 900));
    }

    public function test_the_as_of_date_leaves_out_later_entries(): void
    {
        $this->actingAs(User::where('email', 'o@abaad.om')->first());
        $bid = $this->shop->id;
        Ledger::post($bid, 'رأس مال', [['account' => 'cash', 'debit' => 500], ['account' => 'capital', 'credit' => 500]], \Illuminate\Support\Carbon::parse('2026-01-10'), 'يدوي');
        Ledger::post($bid, 'رأس مال ٢', [['account' => 'cash', 'debit' => 300], ['account' => 'capital', 'credit' => 300]], \Illuminate\Support\Carbon::parse('2026-03-10'), 'يدوي');

        $this->sheet('2026-02-01')->assertInertia(fn ($p) => $p->where('totalAssets', 500)->where('balanced', true));
        $this->sheet('2026-04-01')->assertInertia(fn ($p) => $p->where('totalAssets', 800));
    }

    public function test_another_shops_entries_never_appear_and_viewing_writes_nothing(): void
    {
        $other = $this->makeShop('آخر', 'x@abaad.om');
        Ledger::post($other->id, 'سرّي', [['account' => 'cash', 'debit' => 9999], ['account' => 'capital', 'credit' => 9999]], now(), 'يدوي');
        $this->actingAs(User::where('email', 'o@abaad.om')->first());
        $before = JournalEntry::count();

        $this->sheet()->assertInertia(fn ($p) => $p->where('totalAssets', 0));
        $this->assertSame($before, JournalEntry::count());
    }

    public function test_an_entry_dated_on_the_as_of_day_is_included_on_both_engines(): void
    {
        $this->actingAs(User::where('email', 'o@abaad.om')->first());
        Ledger::post($this->shop->id, 'اليوم', [['account' => 'cash', 'debit' => 40], ['account' => 'capital', 'credit' => 40]], now(), 'يدوي');

        $this->sheet(now()->toDateString())->assertInertia(fn ($p) => $p->where('totalAssets', 40)->where('balanced', true));
        $this->assertSame(40.0, Ledger::balance($this->shop->id, 'cash', now()));
    }
}
