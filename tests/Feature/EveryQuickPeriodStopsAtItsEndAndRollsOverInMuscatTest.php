<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\User;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\ReportingPeriod;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * الفتراتُ بحدّين لجميع التجار — وتنتقل وحدها عند حدّها بتوقيت مسقط (قرار المالك 2026-12-08).
 *
 *   - كلُّ زرٍّ سريع (اليوم، الأسبوع، الشهر، السنة) له نهايةٌ: بدايةُ التالي — فلا يدخل الحاليَّ ما قُيّد في القادم.
 *   - أمس والأسبوعُ السابق والسنةُ السابقة أنواعٌ بحدّين.
 *   - `next_boundary`: منتصفُ الليل، والأحد، وأوّلُ الشهر، وأوّلُ يناير — والفترةُ التاريخيّة لا تنتقل.
 */
class EveryQuickPeriodStopsAtItsEndAndRollsOverInMuscatTest extends TestCase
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

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function at(string $muscat): void
    {
        Carbon::setTestNow(Carbon::parse($muscat, 'Asia/Muscat'));
    }

    public function test_the_app_reads_time_in_muscat(): void
    {
        $this->assertSame('Asia/Muscat', config('app.timezone'));
    }

    public function test_every_quick_period_ends_where_the_next_begins_for_every_shop(): void
    {
        $this->at('2026-12-08 10:00:00'); // ثلاثاء

        $this->assertSame('2026-12-09 00:00:00', ReportingPeriod::preset('today')->end->format('Y-m-d H:i:s'));
        $this->assertSame('2026-12-13 00:00:00', ReportingPeriod::preset('week')->end->format('Y-m-d H:i:s'));
        $this->assertSame('2026-12-06', ReportingPeriod::preset('week')->start->toDateString(), 'الأسبوع يبدأ الأحد');
        $this->assertSame('2027-01-01 00:00:00', ReportingPeriod::preset('month')->end->format('Y-m-d H:i:s'));
        $this->assertSame('2027-01-01 00:00:00', ReportingPeriod::preset('year')->end->format('Y-m-d H:i:s'));
        $this->assertNull(ReportingPeriod::preset('all')->end);
        $this->assertNull(ReportingPeriod::preset('all')->start);
    }

    public function test_a_next_month_expense_does_not_enter_this_month_and_the_ledger_is_untouched(): void
    {
        $nextMonth = now()->startOfMonth()->addMonth()->addDays(2)->toDateString();
        $this->post(route('admin.expenses.store'), ['type' => 'إيجار', 'amount' => 300, 'status' => 'مدفوع', 'method' => 'نقدي', 'spent_at' => $nextMonth])->assertSessionHasNoErrors();

        $this->assertEqualsWithDelta(0.0, (float) Demo::reportSummary('month')['expenses'], 0.001, 'إيجار الشهر القادم لا يدخل هذا الشهر');
        $this->assertEqualsWithDelta(300.0, (float) Demo::reportSummary('all')['expenses'], 0.001, 'والقيد باقٍ كما هو في كل الفترات');
        $this->assertEqualsWithDelta(300.0, (float) Demo::reportSummary(ReportingPeriod::month(substr($nextMonth, 0, 7)))['expenses'], 0.001);
    }

    public function test_yesterday_previous_week_and_previous_year_have_two_bounds(): void
    {
        $this->at('2026-12-08 10:00:00');

        $y = ReportingPeriod::fromQuery(['period' => 'yesterday']);
        $this->assertSame(['2026-12-07', '2026-12-08'], [$y->start->toDateString(), $y->end->toDateString()]);

        $w = ReportingPeriod::fromQuery(['period' => 'previous_week']);
        $this->assertSame(['2026-11-29', '2026-12-06'], [$w->start->toDateString(), $w->end->toDateString()]);

        $py = ReportingPeriod::fromQuery(['period' => 'previous_year']);
        $this->assertSame(['2025-01-01', '2026-01-01'], [$py->start->toDateString(), $py->end->toDateString()]);

        // والمقارنةُ بما قبلها بالشكل نفسه
        $this->assertSame('2026-12-06', $y->previous()[0]->toDateString());
        $this->assertSame('2026-11-22', $w->previous()[0]->toDateString());
        $this->assertSame('2024-01-01', $py->previous()[0]->toDateString());

        foreach (['yesterday', 'previous_week', 'previous_year'] as $kind) {
            $this->assertTrue(ReportingPeriod::EVERYTHING[$kind], $kind);
            $this->assertFalse(ReportingPeriod::fromQuery(['period' => $kind])->isLive(), 'ماضيةٌ لا تُستطلع');
        }
    }

    public function test_today_rolls_over_at_muscat_midnight(): void
    {
        $this->at('2026-12-08 23:59:59');
        $today = ReportingPeriod::preset('today')->toArray();
        $this->assertSame(Carbon::parse('2026-12-09 00:00:00', 'Asia/Muscat')->toIso8601String(), $today['next_boundary']);
        $this->assertStringEndsWith('+04:00', $today['next_boundary'], 'لحظةٌ مطلقة بإزاحة مسقط');

        $this->at('2026-12-09 00:00:01');
        $after = ReportingPeriod::preset('today');
        $this->assertSame('2026-12-09', $after->start->toDateString(), 'اليومُ الجديد بعد منتصف الليل بلا تحديثٍ يدويّ للرابط');
        $this->assertSame('2026-12-08', ReportingPeriod::yesterday()->start->toDateString());
    }

    public function test_week_rolls_on_sunday_month_on_the_first_and_year_in_january(): void
    {
        $this->at('2026-12-12 23:00:00'); // سبت
        $this->assertSame(Carbon::parse('2026-12-13 00:00:00', 'Asia/Muscat')->toIso8601String(), ReportingPeriod::preset('week')->toArray()['next_boundary']);
        $this->at('2026-12-13 00:00:05'); // الأحد
        $this->assertSame('2026-12-13', ReportingPeriod::preset('week')->start->toDateString());

        $this->at('2026-11-30 22:00:00');
        $this->assertSame(Carbon::parse('2026-12-01 00:00:00', 'Asia/Muscat')->toIso8601String(), ReportingPeriod::preset('month')->toArray()['next_boundary']);
        $this->at('2026-12-01 00:00:05');
        $this->assertSame('2026-12-01', ReportingPeriod::preset('month')->start->toDateString());
        $this->assertSame('2026-11-01', ReportingPeriod::previousMonth()->start->toDateString());

        $this->at('2026-12-31 23:59:00');
        $this->assertSame(Carbon::parse('2027-01-01 00:00:00', 'Asia/Muscat')->toIso8601String(), ReportingPeriod::preset('year')->toArray()['next_boundary']);
        $this->at('2027-01-01 00:00:05');
        $this->assertSame('2027-01-01', ReportingPeriod::preset('year')->start->toDateString());
        $this->assertSame('2026-01-01', ReportingPeriod::previousYear()->start->toDateString());
    }

    public function test_a_historical_or_custom_period_stays_fixed(): void
    {
        $this->at('2026-12-08 10:00:00');

        foreach ([
            ['period' => 'custom', 'from' => '2025-09-10', 'to' => '2025-10-17'],
            ['period' => 'month', 'month' => '2025-09'],
            ['period' => 'year', 'year' => '2024'],
            ['period' => 'month_range', 'month_from' => '2025-03', 'month_to' => '2025-08'],
            ['period' => 'all'],
        ] as $query) {
            $p = ReportingPeriod::fromQuery($query)->toArray();
            $this->assertNull($p['next_boundary'], json_encode($query));
            $this->assertFalse($p['live'], json_encode($query));
        }

        // وبعد منتصف الليل تبقى حدودُها كما هي
        $before = ReportingPeriod::fromQuery(['period' => 'custom', 'from' => '2025-09-10', 'to' => '2025-10-17']);
        $this->at('2026-12-09 00:00:05');
        $after = ReportingPeriod::fromQuery(['period' => 'custom', 'from' => '2025-09-10', 'to' => '2025-10-17']);
        $this->assertEquals([$before->start, $before->end], [$after->start, $after->end]);
    }

    public function test_a_quick_period_still_says_up_to_today(): void
    {
        $this->at('2026-12-08 10:00:00');
        $this->assertSame('2026-12-08', ReportingPeriod::preset('month')->toDate());
        $this->assertTrue(ReportingPeriod::preset('month')->toArray()['live']);
    }
}
