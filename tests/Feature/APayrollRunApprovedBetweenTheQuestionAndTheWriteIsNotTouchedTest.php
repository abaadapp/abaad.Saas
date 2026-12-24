<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\Payroll\PayrollRunController;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\SocialProtectionRate;
use App\Models\User;
use App\Support\PayrollMoney;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\BuildsAPayrollShop;
use Tests\TestCase;

/**
 * ═══ مسيرةٌ اعتُمدت بين السؤال والكتابة لا يُمسّ سطرٌ منها ═══
 *
 * الترتيبُ يُصنع في عمليّةٍ واحدة فيعمل على SQLite وPostgreSQL: بعد أوّل قراءةٍ للمسيرة في الطلب يقع فعلُ اليد
 * الأخرى كاملًا — فالفحصُ المسبق رأى «مسودة» والقفلُ يرى ما صار. والتداخلُ بعمليّتين في
 * `TwoHandsOnOnePayrollRunKeepItsLinesAndItsEntryEqualTest`.
 */
class APayrollRunApprovedBetweenTheQuestionAndTheWriteIsNotTouchedTest extends TestCase
{
    use BuildsAPayrollShop, RefreshDatabase;

    private PayrollRun $run;

    private User $salem;

    private User $late;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->buildShop();
        $this->salem = $this->employee('سالم', 333.333, 0.001);
        $this->employee('مريم', 250.105, 10.010);
        $this->late = $this->employee('متأخّر', 0);
        $this->run = $this->openRun();
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }

    /** بعد أوّل قراءةٍ لجدول المسيرات يقع `$other` مرّةً واحدة */
    private function between(callable $other): void
    {
        $done = false;
        DB::listen(function (QueryExecuted $q) use (&$done, $other) {
            if (! $done && preg_match('/^select \* from "payroll_runs"/', $q->sql)) {
                $done = true;
                $other();
            }
        });
    }

    private function approveByAnother(): void
    {
        app(PayrollRunController::class)->approve($this->run->id);
        $this->assertSame('معتمدة', $this->run->fresh()->status);
    }

    /** @return array<string, array{string, string}> */
    public static function writes(): array
    {
        $locked = 'المسيرة اعتُمدت — لا تُعدَّل سطورها';

        return ['إضافة سطر' => ['add', $locked], 'تعديل سطر' => ['update', $locked], 'حذف سطر' => ['remove', $locked],
            'حذف المسيرة' => ['destroy', 'المسيرة دخلت الدفتر — لا تُحذف']];
    }

    #[DataProvider('writes')]
    public function test_a_write_after_the_approval_it_did_not_see_is_refused(string $what, string $says): void
    {
        // رقمُ السطر يُقرأ قبل نصب المفاجأة
        $line = $this->lineOf($this->run, $this->salem)->id;
        $url = ['add' => ['post', route('admin.payroll.lines.add', $this->run->id), ['user_id' => $this->late->id, 'basic' => 100, 'allowances' => 0, 'overtime' => 0]],
            'update' => ['put', route('admin.payroll.lines.update', $line), ['basic' => 1, 'allowances' => 0, 'overtime' => 0, 'deductions' => 0]],
            'remove' => ['delete', route('admin.payroll.lines.destroy', $line), []],
            'destroy' => ['delete', route('admin.payroll.destroy', $this->run->id), []]][$what];
        $this->between(fn () => $this->approveByAnother());

        $this->{$url[0]}($url[1], $url[2])->assertSessionHas('toast', ['msg' => $says, 'type' => 'warning']);

        $run = $this->run->fresh();
        $this->assertNotNull($run, 'حُذفت مسيرةٌ معتمدة وبقي قيدُها');
        $this->assertSame(['593.449', 2], [$run->net, $run->lines()->count()]);
        $this->assertSame(593449, $run->lines->sum(fn ($l) => PayrollMoney::of($l->net)));
        $this->assertSame(['salaries' => ['d' => '593.449', 'c' => '0.000'], 'salaries_payable' => ['d' => '0.000', 'c' => '593.449']], $this->entryOf($run));
        $this->assertSame(1, JournalEntry::where('sourceable_type', PayrollRun::class)->count());
        $this->assertBalanced();
    }

    /** ما بعد الاعتماد بلا سباق — وفي متجرٍ آخر: لا كتابةَ ولا أثر */
    public function test_another_shop_can_neither_see_nor_touch_the_run(): void
    {
        $line = $this->lineOf($this->run, $this->salem)->id;
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $other->id, 'name' => 'الرئيسي']);
        $this->actingAs(User::create(['business_id' => $other->id, 'name' => 'مالكٌ آخر', 'email' => 'x@abaad.om',
            'password' => bcrypt('p'), 'role' => 'admin', 'status' => 'نشط']));
        $money = ['basic' => 1, 'allowances' => 0, 'overtime' => 0, 'deductions' => 0];

        $this->post(route('admin.payroll.lines.add', $this->run->id), ['user_id' => $this->late->id] + $money)->assertNotFound();
        $this->put(route('admin.payroll.lines.update', $line), $money)->assertNotFound();
        $this->delete(route('admin.payroll.lines.destroy', $line))->assertNotFound();
        $this->delete(route('admin.payroll.destroy', $this->run->id))->assertNotFound();
        $this->approve($this->run)->assertNotFound();

        $this->assertSame(['مسودة', '593.449', 2], [$this->run->fresh()->status, $this->run->fresh()->net, $this->run->lines()->count()]);
        $this->assertSame(0, JournalEntry::where('sourceable_type', PayrollRun::class)->count());
    }

    /**
     * والاعتماد يكتب مجموعَ النسخة المقفولة: حصّةُ الحماية تُعيد الصافي إلى رقمٍ قرأه قبل إضافةٍ سبقته بلحظة،
     * فالنسخةُ القديمة تظنّه لم يتغيّر وتُسقطه من الكتابة. (المفتاحُ غيرُ متاحٍ اليوم — والحراسةُ قبل فتحه.)
     */
    public function test_an_approval_writes_the_totals_of_the_locked_run_not_of_its_stale_copy(): void
    {
        $this->policyOn($this->business->id, 'payroll_social_protection');
        User::whereIn('name', ['سالم', 'مريم'])->update(['social_protection_covered' => true]);
        SocialProtectionRate::create(['business_id' => $this->business->id, 'branch_code' => 'old_age', 'party' => 'employee',
            'rate_percent' => 10, 'wage_basis' => 'gross', 'effective_from' => '2020-01-01']);
        // ١٠٪ من ‎333.334 و‎260.115 بالسطر ‎33.333 + 26.012
        $this->between(fn () => app(PayrollRunController::class)->addLine(
            request()->duplicate([], ['user_id' => $this->late->id, 'basic' => '59.345', 'allowances' => '0', 'overtime' => '0']), $this->run->id));

        $this->approve($this->run)->assertSessionHas('toast', fn ($t) => $t['type'] === 'success');

        $run = $this->run->fresh();
        $sum = PayrollLine::where('payroll_run_id', $run->id)->get()->sum(fn ($l) => PayrollMoney::of($l->net));
        $this->assertSame(593449, $sum, 'تغيّر التقريبُ فلم يعد الاختبارُ يصيب موضعه');
        $this->assertSame('593.449', $run->net, 'صافي المسيرة من نسخةٍ سبقت القفل');
        $this->assertSame('593.449', $this->entryOf($run)['salaries_payable']['c']);
        $this->assertBalanced();
    }
}
