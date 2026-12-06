<?php

namespace Tests\Support;

use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\Ledger;

/** متجرٌ بمالكٍ وموظّفين اصطناعيّين وأدواتُ قراءة القيد — تُستعمل في اختبارات مفاتيح الرواتب الجديدة */
trait BuildsAPayrollShop
{
    use TurnsAccountingPoliciesOn;

    protected Business $business;

    protected User $owner;

    protected function buildShop(string $name = 'متجري'): void
    {
        $this->business = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o'.$this->business->id.'@abaad.om',
            'password' => bcrypt('p'), 'role' => 'admin', 'status' => 'نشط', 'basic_salary' => 0, 'allowances' => 0]);
        $this->actingAs($this->owner);
        $this->get(route('admin.payroll.index'));
    }

    protected function employee(string $name, float $basic, float $allowances = 0, array $extra = []): User
    {
        return User::create(array_merge(['business_id' => $this->business->id, 'name' => $name, 'password' => bcrypt('p'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => $basic, 'allowances' => $allowances], $extra));
    }

    /** يفتح مسيرة شهرٍ (افتراضيًا شهر اليوم) */
    protected function openRun(?string $period = null): PayrollRun
    {
        $this->post(route('admin.payroll.store'), ['period' => $period ?? now()->format('Y-m')])->assertSessionHasNoErrors();

        return PayrollRun::where('business_id', $this->business->id)->orderByDesc('id')->first();
    }

    protected function approve(PayrollRun $run)
    {
        return $this->post(route('admin.payroll.approve', $run->id));
    }

    /**
     * سطورُ القيد المقيَّد لمسيرةٍ كما هي: [رمز الحساب أو مفتاحه ← ['d' => , 'c' => ]] مجمَّعةً بحسابها.
     *
     * @return array<string, array{d: string, c: string}>
     */
    protected function entryOf(PayrollRun $run): array
    {
        $entry = JournalEntry::where('business_id', $this->business->id)
            ->where('sourceable_type', PayrollRun::class)->where('sourceable_id', $run->id)->firstOrFail();

        return $this->linesOf($entry->id);
    }

    /** @return array<string, array{d: string, c: string}> */
    protected function linesOf(int $entryId): array
    {
        $out = [];
        foreach (JournalLine::where('journal_entry_id', $entryId)->with('account')->get() as $l) {
            $key = $l->account->system_key;
            $out[$key] ??= ['d' => 0, 'c' => 0];
            $out[$key]['d'] += (float) $l->debit;
            $out[$key]['c'] += (float) $l->credit;
        }
        foreach ($out as $k => $v) {
            $out[$k] = ['d' => number_format($v['d'], 3, '.', ''), 'c' => number_format($v['c'], 3, '.', '')];
        }
        ksort($out);

        return $out;
    }

    protected function assertBalanced(): void
    {
        $this->assertTrue(Ledger::trialBalance($this->business->id)['balanced'], 'ميزان المراجعة مختلّ');
    }

    protected function lineOf(PayrollRun $run, User $employee): PayrollLine
    {
        return PayrollLine::where('payroll_run_id', $run->id)->where('user_id', $employee->id)->firstOrFail();
    }
}
