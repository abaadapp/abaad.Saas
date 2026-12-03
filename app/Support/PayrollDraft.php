<?php

namespace App\Support;

use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\Setting;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

/**
 * ═══ فتحُ مسيرةِ شهرٍ مسوَّدةً — بيدٍ أو تلقائيًّا ═══
 *
 * موضعٌ واحدٌ يبني المسودّة، يستعمله زرُّ «فتح مسيرة» والأمرُ المجدول
 * (`payroll:open-drafts`)، فلا تفترق قاعدتان على من يُدخَل في المسيرة.
 *
 * والمسودّةُ **لا تقيّد شيئًا ولا تُرحِّل ولا تصرف**: سطورٌ بالرواتب المسجَّلة
 * لا غير، وللمحاسب أن يعدّلها أو يحذفها قبل الاعتماد. والفتحُ التلقائيُّ مفتاحُه
 * `payroll_auto_draft` لكلّ متجرٍ، **مطفأٌ افتراضًا** — لا يُفتح شيءٌ لمتجرٍ لم يطلبه.
 */
class PayrollDraft
{
    public const AUTO_KEY = 'payroll_auto_draft';

    /** هل طلب هذا المتجر الفتحَ التلقائيّ؟ */
    public static function autoEnabled(int $businessId): bool
    {
        return Setting::where('business_id', $businessId)->where('key', self::AUTO_KEY)->value('value') === '1';
    }

    /** الموظّفون الذين لهم راتبٌ مسجَّل — من لا راتب له لا سطر له */
    public static function payableEmployees(int $businessId)
    {
        return User::where('business_id', $businessId)
            ->where('status', 'نشط')
            ->where(fn ($q) => $q->where('basic_salary', '>', 0)->orWhere('allowances', '>', 0))
            ->orderBy('name')->get();
    }

    /**
     * يفتح مسودّةً لشهرٍ لم تُفتح له مسيرة.
     *
     * @return PayrollRun|null null = لشهرها مسيرةٌ أصلًا، أو لا موظّفَ له راتب
     */
    public static function open(int $businessId, Carbon $period, ?int $createdBy): ?PayrollRun
    {
        $period = $period->copy()->startOfMonth();

        if (PayrollRun::where('business_id', $businessId)->whereDate('period', $period)->exists()) {
            return null;
        }

        $employees = self::payableEmployees($businessId);
        if ($employees->isEmpty()) {
            return null;
        }

        try {
            return DB::transaction(function () use ($businessId, $period, $employees, $createdBy) {
                $run = PayrollRun::create([
                    'business_id' => $businessId,
                    'number' => PayrollRun::nextNumber($businessId),
                    'period' => $period->toDateString(),
                    'created_by' => $createdBy,
                ]);

                foreach ($employees as $employee) {
                    $line = new PayrollLine([
                        'payroll_run_id' => $run->id,
                        'user_id' => $employee->id,
                        // الاسم يُنسخ: موظّفٌ يُحذف حسابه لا يُفرّغ مسيرةً مضت
                        'employee_name' => $employee->name,
                        'basic' => (float) $employee->basic_salary,
                        'allowances' => (float) $employee->allowances,
                    ]);
                    $line->net = $line->computeNet();
                    $line->save();
                }

                $run->recalculate();

                return $run;
            });
        } catch (QueryException) {
            // فتحها آخرُ في اللحظة نفسها (فريدُ المتجر والشهر) — لا شيءَ يُكرَّر
            return null;
        }
    }
}
