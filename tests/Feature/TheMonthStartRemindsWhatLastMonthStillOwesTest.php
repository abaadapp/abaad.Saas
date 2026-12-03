<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\FixedAsset;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\Demo;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * أوّلُ الشهر يذكّر بما يحمله الشهرُ الماضي ولم يُقيَّد بعد.
 *
 * ربحُ الشهر لا يحمل رواتبه حتى تُعتمد مسيرتُه، ولا إهلاكَه حتى يُرحَّل —
 * ولم يكن شيءٌ يذكّر بهما. الآن ثلاثةُ تنبيهاتٍ في الجرس، مشتقّةٌ من الحال:
 * تظهر ما دام الأمرُ معلَّقًا، وتختفي وحدها بعد الاعتماد أو الترحيل.
 * لا قيدَ يُكتب ولا رقمَ يتغيّر.
 */
class TheMonthStartRemindsWhatLastMonthStillOwesTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-03-05 09:00:00');

        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
            'basic_salary' => 0, 'allowances' => 0,
        ]);
        $this->employee('سالم', 400, '2025-06-01');
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function employee(string $name, float $basic, string $since, string $status = 'نشط'): User
    {
        $e = User::create([
            'business_id' => $this->shop->id, 'name' => $name,
            'password' => bcrypt('password'), 'role' => 'cashier', 'status' => $status,
            'basic_salary' => $basic, 'allowances' => 0,
        ]);
        $e->forceFill(['created_at' => $since, 'updated_at' => $since])->saveQuietly();

        return $e;
    }

    /** @return list<string> */
    private function keys(): array
    {
        return array_values(array_map(fn ($r) => $r['key'], Demo::allNotifications()));
    }

    private function runFor(string $month, bool $approve): void
    {
        $this->post(route('admin.payroll.store'), ['period' => $month])->assertSessionHasNoErrors();
        if ($approve) {
            $run = PayrollRun::where('business_id', $this->shop->id)->whereBetween('period', [$month.'-01', $month.'-28'])->firstOrFail();
            $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();
        }
    }

    public function test_last_months_payroll_is_reminded_until_it_is_approved(): void
    {
        $this->runFor('2026-01', approve: true);

        $this->assertContains('month-payroll-2026-02-none', $this->keys());

        $this->runFor('2026-02', approve: false);
        $this->assertContains('month-payroll-2026-02-draft', $this->keys());
        $this->assertNotContains('month-payroll-2026-02-none', $this->keys());

        $run = PayrollRun::where('business_id', $this->shop->id)->whereBetween('period', ['2026-02-01', '2026-02-28'])->firstOrFail();
        $this->post(route('admin.payroll.approve', $run->id))->assertSessionHasNoErrors();

        $this->assertEmpty(array_filter($this->keys(), fn ($k) => str_starts_with($k, 'month-payroll-')));
    }

    public function test_a_shop_that_never_ran_payroll_is_not_reminded(): void
    {
        $this->assertEmpty(array_filter($this->keys(), fn ($k) => str_starts_with($k, 'month-')));
    }

    public function test_joiners_and_leavers_of_last_month_are_named_until_its_run_is_approved(): void
    {
        $this->runFor('2026-01', approve: true);
        $joined = $this->employee('ريم', 350, '2026-02-16 10:00:00');
        $left = $this->employee('خالد', 250, '2026-02-20 12:00:00', 'معطّل');
        $this->employee('قديم', 300, '2025-01-01', 'معطّل');

        $keys = $this->keys();
        $this->assertContains('month-joined-2026-02-'.$joined->id, $keys);
        $this->assertContains('month-left-2026-02-'.$left->id, $keys);
        $this->assertCount(1, array_filter($keys, fn ($k) => str_starts_with($k, 'month-left-')), 'only last month\'s leaver');

        $this->runFor('2026-02', approve: true);
        $this->assertEmpty(array_filter($this->keys(), fn ($k) => str_starts_with($k, 'month-joined-') || str_starts_with($k, 'month-left-')));
    }

    public function test_depreciation_due_is_reminded_until_it_is_posted(): void
    {
        FixedAsset::create([
            'business_id' => $this->shop->id, 'name' => 'ثلاجة عرض', 'purchased_at' => '2026-01-10',
            'cost' => 2400, 'salvage_value' => 0, 'life_months' => 24, 'status' => 'نشط',
        ]);

        $this->assertContains('month-depreciation-2026-02', $this->keys());
        $row = collect(Demo::allNotifications())->firstWhere('key', 'month-depreciation-2026-02');
        $this->assertStringContainsString('200', $row['text']);

        $this->post(route('admin.finance.assets.depreciate'), ['month' => '2026-02'])->assertSessionHasNoErrors();

        $this->assertNotContains('month-depreciation-2026-02', $this->keys());
    }

    public function test_a_cashier_without_payroll_approval_is_not_told(): void
    {
        $this->runFor('2026-01', approve: true);
        $cashier = User::where('name', 'سالم')->firstOrFail();
        $this->actingAs($cashier);

        $this->assertEmpty(array_filter($this->keys(), fn ($k) => str_starts_with($k, 'month-payroll-')));
    }
}
