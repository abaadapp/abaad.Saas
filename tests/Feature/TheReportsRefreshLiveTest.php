<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JobTitle;
use App\Models\Plan;
use App\Models\User;
use App\Support\PlanFeatures;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * التحديثُ الحيّ لصفحات التقارير يقرأ من الخادم شيئين:
 *
 *  ١) `period.next_boundary` — لحظةُ انتقال الفترة الحيّة (الشهر الجاري) ولا حدَّ لشهرٍ مضى.
 *  ٢) إعادةُ تحميلٍ جزئيّة بالخصائص المسمّاة (`only`) تردّ أرقامَها وحدها.
 */
class TheReportsRefreshLiveTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $business = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط', 'plan_id' => Plan::create(['name' => 'كل القدرات', 'monthly_price' => 0, 'yearly_price' => 0, 'capabilities' => PlanFeatures::keys()])->id]);
        Branch::create(['business_id' => $business->id, 'name' => 'الرئيسي']);
        JobTitle::create(['business_id' => $business->id, 'name' => 'مدير', 'role' => 'admin']);

        $this->actingAs(User::create([
            'business_id' => $business->id, 'name' => 'المالك', 'email' => 'owner@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]));
    }

    /** طلبُ Inertia (XHR) — لا صفحةَ HTML كاملة فلا يلزم بناءُ Vite */
    private function inertia(string $url, array $headers = []): TestResponse
    {
        // نسخةُ الأصول كما يحسبها الوسيطُ نفسه — وإلّا ردّ 409 (نسخةٌ قديمة)
        $version = (string) app(HandleInertiaRequests::class)->version(request());

        return $this->get($url, $headers + ['X-Inertia' => 'true', 'X-Inertia-Version' => $version]);
    }

    public function test_a_live_period_carries_its_next_boundary_and_a_past_month_does_not(): void
    {
        $live = $this->inertia(route('admin.reports.customers', ['range' => 'month']))->json('props.period');
        $past = $this->inertia(route('admin.reports.customers', ['period' => 'month', 'month' => '2025-09']))->json('props.period');

        $this->assertTrue($live['live']);
        $this->assertNotEmpty($live['next_boundary']);
        $this->assertNotFalse(strtotime($live['next_boundary']));
        $this->assertGreaterThan(time(), strtotime($live['next_boundary']));

        $this->assertFalse($past['live']);
        $this->assertNull($past['next_boundary']);
    }

    public function test_a_partial_reload_returns_the_named_data_props_only(): void
    {
        $response = $this->inertia(route('admin.reports.customers', ['range' => 'month']), [
            'X-Inertia-Partial-Component' => 'Admin/Reports/Customers',
            'X-Inertia-Partial-Data' => 'rows,summary,period,liveStamp',
        ])->assertOk();

        $props = $response->json('props');

        $this->assertArrayHasKey('rows', $props);
        $this->assertArrayHasKey('summary', $props);
        $this->assertArrayHasKey('period', $props);
        $this->assertArrayHasKey('liveStamp', $props);
        $this->assertNotEmpty($props['period']['next_boundary']);
        // ما لم يُطلب لا يُحسب ولا يُرسل
        $this->assertArrayNotHasKey('auth', $props);
        $this->assertArrayNotHasKey('rangeLabel', $props);
    }
}
