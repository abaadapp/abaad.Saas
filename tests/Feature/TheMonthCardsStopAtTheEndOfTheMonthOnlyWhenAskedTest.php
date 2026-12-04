<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\ReportingPeriod;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** بطاقات «هذا الشهر» بحدٍّ أعلى — بمفتاح `period_cards_bounded` (مطفأ افتراضًا). */
class TheMonthCardsStopAtTheEndOfTheMonthOnlyWhenAskedTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->actingAs(User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط']));
    }

    private function key(): void
    {
        Setting::create(['business_id' => $this->shop->id, 'key' => 'period_cards_bounded', 'value' => '1']);
    }

    public function test_without_the_key_a_quick_period_has_no_upper_bound(): void
    {
        foreach (['today', 'week', 'month', 'year'] as $r) {
            $this->assertNull(ReportingPeriod::preset($r)->end, $r);
        }
    }

    public function test_with_the_key_each_quick_period_ends_where_the_next_begins(): void
    {
        $this->key();
        $this->assertSame(now()->startOfMonth()->addMonth()->toDateString(), ReportingPeriod::preset('month')->end->toDateString());
        $this->assertSame(now()->addDay()->toDateString(), ReportingPeriod::preset('today')->end->toDateString());
        $this->assertSame(now()->startOfYear()->addYear()->toDateString(), ReportingPeriod::preset('year')->end->toDateString());
        $this->assertSame(now()->startOfWeek(Demo::WEEK_START)->addWeek()->toDateString(), ReportingPeriod::preset('week')->end->toDateString());
        $this->assertNull(ReportingPeriod::preset('all')->end);
    }

    public function test_a_future_dated_expense_enters_this_month_only_without_the_key(): void
    {
        $nextMonth = now()->startOfMonth()->addMonth()->addDays(2)->toDateString();
        $this->post(route('admin.expenses.store'), ['type' => 'إيجار', 'amount' => 300, 'status' => 'مدفوع', 'method' => 'نقدي', 'spent_at' => $nextMonth])->assertSessionHasNoErrors();

        $this->assertEqualsWithDelta(300.0, (float) Demo::reportSummary('month')['expenses'], 0.001);
        $this->key();
        $this->assertEqualsWithDelta(0.0, (float) Demo::reportSummary('month')['expenses'], 0.001);
    }

    public function test_another_shops_key_does_not_bound_this_shop(): void
    {
        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        Setting::create(['business_id' => $other->id, 'key' => 'period_cards_bounded', 'value' => '1']);
        $this->assertNull(ReportingPeriod::preset('month')->end);
    }
}
