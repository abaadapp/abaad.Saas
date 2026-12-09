<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Support\Books;
use App\Support\BranchReports;
use App\Support\Ledger;
use App\Support\ReportingPeriod;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * مقارنةُ الفروع تقسم «غير الموزَّع» إلى عامٍّ بصفِّ مصروف (300 إيجار)
 * وتسويات دفترٍ بلا صفٍّ ولا فرع (رواتب 550 + إهلاك 100) — ومجموعهما الرقمُ القائم.
 */
class TheBranchComparisonSplitsWhatNoBranchCarriesTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Business $other;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-03-17 12:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        $this->other = Business::create(['name' => 'جار', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Ledger::seedChart($this->other->id);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function report(?Business $b = null): array
    {
        return BranchReports::branches(($b ?? $this->shop)->id, ReportingPeriod::preset('month'));
    }

    private function rent(Business $b, float $amount, ?int $branch = null): void
    {
        $e = Expense::create(['business_id' => $b->id, 'branch_id' => $branch, 'type' => 'إيجار', 'description' => 'إيجار',
            'amount' => $amount, 'method' => 'نقدي', 'status' => Expense::PAID, 'spent_at' => now()->toDateString()]);
        Books::recordExpense($e);
    }

    private function book(Business $b, string $account, float $amount): void
    {
        Ledger::post($b->id, 'قيد', [['account' => $account, 'debit' => $amount], ['account' => 'cash', 'credit' => $amount]], now(), 'يدوي', null);
    }

    public function test_the_two_lines_split_950_into_300_and_650_and_reconcile_to_net_profit(): void
    {
        $a = Branch::create(['business_id' => $this->shop->id, 'name' => 'أ']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'ب']);
        $this->rent($this->shop, 300);
        $this->rent($this->shop, 80, $a->id);   // مباشرٌ على فرع: لا يدخل أيًّا منهما
        $this->book($this->shop, 'salaries', 550);
        $this->book($this->shop, 'depreciation', 100);

        $s = $this->report()['summary'];

        $this->assertSame(950.0, $s['unallocated'], 'the existing figure does not move');
        $this->assertSame(300.0, $s['unallocated_general']);
        $this->assertSame(650.0, $s['unallocated_ledger']);
        $this->assertEqualsWithDelta($s['unallocated'], $s['unallocated_general'] + $s['unallocated_ledger'], 0.0005);
        $this->assertSame(1030.0, $s['expenses']);

        $r = $this->report();
        $unassignedGross = $r['unassigned']['gross_profit'] ?? 0.0;
        $this->assertEqualsWithDelta(
            $s['net_profit'],
            array_sum(array_column($r['rows'], 'net_profit')) + $unassignedGross - $s['unallocated_general'] - $s['unallocated_ledger'],
            0.0005,
        );
        $this->assertSame(-1030.0, $s['net_profit']);
    }

    public function test_a_shop_with_no_branches_or_expenses_shows_zeros(): void
    {
        $s = $this->report()['summary'];

        $this->assertSame(0.0, $s['unallocated']);
        $this->assertSame(0.0, $s['unallocated_general']);
        $this->assertSame(0.0, $s['unallocated_ledger']);
    }

    public function test_another_shops_books_never_leak_into_either_line(): void
    {
        Branch::create(['business_id' => $this->shop->id, 'name' => 'أ']);
        $this->rent($this->shop, 300);
        $this->rent($this->other, 777);
        $this->book($this->other, 'salaries', 999);

        $s = $this->report()['summary'];

        $this->assertSame(300.0, $s['unallocated_general']);
        $this->assertSame(0.0, $s['unallocated_ledger']);
        $this->assertSame(777.0, $this->report($this->other)['summary']['unallocated_general']);
        $this->assertSame(999.0, $this->report($this->other)['summary']['unallocated_ledger']);
    }
}
