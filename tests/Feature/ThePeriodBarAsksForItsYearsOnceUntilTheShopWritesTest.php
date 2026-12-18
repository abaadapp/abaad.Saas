<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\User;
use App\Support\LiveStamp;
use App\Support\ReportingPeriod;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * شريطُ الفترة يسأل عن سنوات النشاط مرّةً — حتى يُكتب في النشاط شيء.
 *
 * قائمةُ السنوات تبدأ من أقدم حركةٍ في عشرة مصادر: عشرةُ استعلاماتٍ كانت تُسأل مع
 * كلّ فتحٍ لكلّ شاشةٍ فيها الشريط. فتُحفظ بختم النشاط. والحارسُ على الجهتين: أنّ
 * الفتحَ التالي لا يسأل، وأنّ سنةً أقدمَ تُكتب تُرى في الفتح الذي يليها.
 */
class ThePeriodBarAsksForItsYearsOnceUntilTheShopWritesTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-01 10:00:00');
        config(['cache.default' => 'database']);

        $this->shop = Business::create(['name' => 'متجر السنوات', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@years.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);
        $this->spend($this->shop, '2025-06-01');
        LiveStamp::flush();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_the_next_screen_asks_no_source_for_its_earliest_date(): void
    {
        $first = [];
        $asked = $this->sources(function () use (&$first) {
            $first = ReportingPeriod::years($this->shop->id);
        });

        $this->assertSame([2027, 2026, 2025], $first);
        $this->assertSame(count(ReportingPeriod::SOURCES), $asked, 'لم تُسأل المصادرُ كلُّها في الفتح الأوّل');

        $again = [];
        $this->assertSame(0, $this->sources(function () use (&$again) {
            $again = ReportingPeriod::years($this->shop->id);
        }));
        $this->assertSame($first, $again);
    }

    public function test_an_older_year_written_in_the_shop_is_in_the_very_next_screen(): void
    {
        ReportingPeriod::years($this->shop->id);

        // طلبٌ آخر أدخل مصروفًا قديمًا: كتب، وانتهى فحرّك ختمَ النشاط
        $this->spend($this->shop, '2022-03-01');
        LiveStamp::flush();

        $this->assertSame([2027, 2026, 2025, 2024, 2023, 2022], ReportingPeriod::years($this->shop->id));
    }

    public function test_a_request_that_wrote_reads_the_sources_not_what_was_kept_before_its_write(): void
    {
        ReportingPeriod::years($this->shop->id);

        $this->spend($this->shop, '2023-03-01');   // والختمُ لم يُكتب بعد: الطلبُ ما زال جاريًا

        $this->assertSame([2027, 2026, 2025, 2024, 2023], ReportingPeriod::years($this->shop->id));
    }

    public function test_one_shops_years_are_never_handed_to_another(): void
    {
        $other = Business::create(['name' => 'متجرٌ أحدث', 'type' => 'عام', 'status' => 'نشط']);
        LiveStamp::flush();

        ReportingPeriod::years($this->shop->id);

        $this->assertSame([2027], ReportingPeriod::years($other->id), 'متجرٌ بلا حركة أخذ سنواتِ غيره');
        // و«لا حركة» جوابٌ يُحفظ هو الآخر
        $this->assertSame(0, $this->sources(fn () => ReportingPeriod::years($other->id)));
    }

    public function test_the_open_period_and_the_turn_of_the_year_are_read_each_time_not_kept(): void
    {
        ReportingPeriod::years($this->shop->id);

        $this->assertSame(
            [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020],
            ReportingPeriod::years($this->shop->id, ReportingPeriod::year(2020)),
        );

        Carbon::setTestNow('2028-01-01 00:00:05');
        $this->assertSame([2028, 2027, 2026, 2025], ReportingPeriod::years($this->shop->id));
    }

    public function test_the_sources_are_asked_again_after_the_time_limit_whatever_happened(): void
    {
        ReportingPeriod::years($this->shop->id);

        // كتابةٌ لم تحرّك الختم: تُرى بعد المهلة لا قبلها
        DB::table('expenses')->where('business_id', $this->shop->id)->update(['spent_at' => '2021-01-01']);
        LiveStamp::reset();

        Carbon::setTestNow(now()->addSeconds(ReportingPeriod::FIRST_YEAR_SECONDS - 1));
        $this->assertSame([2027, 2026, 2025], ReportingPeriod::years($this->shop->id));

        Carbon::setTestNow(now()->addSeconds(2));
        $this->assertSame([2027, 2026, 2025, 2024, 2023, 2022, 2021], ReportingPeriod::years($this->shop->id));
    }

    /* ============================== أدوات ============================== */

    private function spend(Business $shop, string $date): void
    {
        Expense::create(['business_id' => $shop->id, 'type' => 'إيجار', 'description' => 'إيجار', 'amount' => 10, 'method' => 'نقدي', 'status' => 'غير مدفوع', 'spent_at' => $date]);
    }

    /** كم مصدرًا سُئل عن أقدم تاريخٍ فيه */
    private function sources(callable $work): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();

        try {
            $work();

            return count(array_filter(DB::getQueryLog(), fn (array $q) => str_contains($q['query'], 'min(')));
        } finally {
            DB::disableQueryLog();
        }
    }
}
