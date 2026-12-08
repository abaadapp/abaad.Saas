<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\PayrollRun;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * رفضُ اعتماد المسيرة يراه المدير.
 *
 * صفحة الرواتب لا تعرض خطأ حقلٍ اسمه approve، فكان الرفض يقع صامتًا:
 * يضغط المدير «اعتماد»، ولا يتغيّر شيء، ولا يقول له أحدٌ لماذا. وأشدّه
 * رفضُ الشهر المقفل — يبقى الشهر بلا رواتب ولا يعلم أحد.
 *
 * فكلّ رفضٍ يصل الآن تنبيهًا أحمر بنصّه، والدفتر لا يُمسّ.
 */
class APayrollRefusalIsSeenTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-04-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
            'basic_salary' => 0, 'allowances' => 0,
        ]);
        User::create([
            'business_id' => $this->shop->id, 'name' => 'سالم',
            'password' => bcrypt('password'), 'role' => 'cashier', 'status' => 'نشط',
            'basic_salary' => 400, 'allowances' => 0,
        ]);
        $this->actingAs($owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_a_closed_month_refusal_comes_back_as_a_red_notice(): void
    {
        $this->post(route('admin.payroll.store'), ['period' => '2026-03'])->assertSessionHasNoErrors();
        Setting::create(['business_id' => $this->shop->id, 'key' => 'books_closed_through', 'value' => '2026-03-31']);

        $run = PayrollRun::firstOrFail();
        $response = $this->post(route('admin.payroll.approve', $run->id));

        $response->assertSessionHasErrors('approve');
        $toast = session('toast');
        $this->assertIsArray($toast, 'the refusal must reach the page as a toast');
        $this->assertSame('danger', $toast['type']);
        $this->assertSame(session('errors')->first('approve'), $toast['msg']);
        $this->assertNotSame('', trim($toast['msg']));

        // والرفض رفض: لا قيد، والمسيرة مسودّة كما كانت
        $this->assertSame('مسودة', $run->fresh()->status);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    public function test_an_empty_run_refusal_is_seen_too(): void
    {
        $this->post(route('admin.payroll.store'), ['period' => '2026-03'])->assertSessionHasNoErrors();
        $run = PayrollRun::with('lines')->firstOrFail();
        foreach ($run->lines as $line) {
            $this->delete(route('admin.payroll.lines.destroy', $line->id));
        }

        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasErrors('approve');

        $this->assertSame('danger', session('toast')['type'] ?? null);
        $this->assertSame('مسودة', $run->fresh()->status);
    }

    public function test_a_successful_approval_is_unchanged(): void
    {
        $this->post(route('admin.payroll.store'), ['period' => '2026-03'])->assertSessionHasNoErrors();
        $run = PayrollRun::firstOrFail();

        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();

        $this->assertSame('success', session('toast')['type']);
        $this->assertSame('معتمدة', $run->fresh()->status);
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->count());
    }
}
