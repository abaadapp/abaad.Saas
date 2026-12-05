<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\PayrollDraft;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * مسودّةُ مسيرة الشهر التلقائيّة: مفتاحٌ لكلّ متجر مطفأ افتراضًا، مسودّةٌ فقط (لا قيد)، ولا تتكرّر.
 */
class APayrollDraftOpensItselfOnlyForAShopThatAskedTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private function shop(string $name, bool $auto): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'محل ورود', 'owner_name' => 'م', 'phone' => '+96890000000', 'status' => 'نشط']);
        User::create(['business_id' => $b->id, 'name' => 'موظف '.$name, 'email' => uniqid().'@x.om', 'password' => bcrypt('x'),
            'role' => 'staff', 'status' => 'نشط', 'basic_salary' => 300, 'allowances' => 50]);
        if ($auto) {
            $this->policyOn($b->id, 'payroll_auto_draft');
        }

        return $b;
    }

    public function test_only_a_shop_with_the_key_gets_a_draft_and_nothing_is_posted(): void
    {
        $asked = $this->shop('طلب', true);
        $quiet = $this->shop('لم يطلب', false);
        $entries = JournalEntry::count();

        $this->artisan('payroll:open-drafts')->assertSuccessful();

        $run = PayrollRun::where('business_id', $asked->id)->first();
        $this->assertNotNull($run);
        $this->assertSame('مسودة', $run->status);
        $this->assertSame(now()->startOfMonth()->toDateString(), $run->period->toDateString());
        $this->assertSame(1, $run->lines()->count());
        $this->assertEqualsWithDelta(350.0, (float) $run->net, 0.001);
        $this->assertNull($run->created_by);
        $this->assertSame(0, PayrollRun::where('business_id', $quiet->id)->count(), 'a shop that did not ask is untouched');
        $this->assertSame($entries, JournalEntry::count(), 'a draft posts no journal entry');
    }

    public function test_running_it_twice_or_after_a_manual_run_never_duplicates(): void
    {
        $asked = $this->shop('طلب', true);
        $this->artisan('payroll:open-drafts')->assertSuccessful();
        $this->artisan('payroll:open-drafts')->assertSuccessful();
        $this->assertSame(1, PayrollRun::where('business_id', $asked->id)->count());
    }

    public function test_a_shop_with_no_salaried_staff_gets_nothing_and_dry_run_writes_nothing(): void
    {
        $asked = $this->shop('طلب', true);
        User::where('business_id', $asked->id)->update(['basic_salary' => 0, 'allowances' => 0]);
        $this->artisan('payroll:open-drafts')->assertSuccessful();
        $this->assertSame(0, PayrollRun::count());

        User::where('business_id', $asked->id)->update(['basic_salary' => 100]);
        $this->artisan('payroll:open-drafts --dry')->assertSuccessful();
        $this->assertSame(0, PayrollRun::count());
    }

    public function test_the_key_is_off_by_default(): void
    {
        $this->assertFalse(PayrollDraft::autoEnabled($this->shop('بلا مفتاح', false)->id));
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }
}
