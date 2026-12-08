<?php

namespace App\Support;

use App\Models\Business;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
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
    public const AUTO_KEY = PayrollSwitches::AUTO_DRAFT;

    /** القيمة الوحيدة المعتمدة: أيامُ التقويم. وغيابُ المفتاح = الراتب كاملًا كما كان. */
    public const PRORATION_KEY = PayrollSwitches::PRORATION;

    /** هل طلب هذا المتجر الفتحَ التلقائيّ؟ */
    public static function autoEnabled(int $businessId): bool
    {
        return PayrollSwitches::on($businessId, PayrollSwitches::AUTO_DRAFT);
    }

    /** هل طلب هذا المتجر حسابَ الشهر الجزئيّ من تاريخَي التعيين والمغادرة؟ */
    public static function prorating(int $businessId): bool
    {
        return PayrollSwitches::on($businessId, PayrollSwitches::PRORATION);
    }

    /**
     * الموظّفون الذين لهم راتبٌ مسجَّل — من لا راتب له لا سطر له.
     *
     * وبمفتاح الحساب الجزئيّ وشهرٍ معلوم: من غادر قبل الشهر أو عُيّن بعده لا سطر له،
     * ومن غادر **خلال** الشهر أو بعده يدخل ولو صارت حالتُه غيرَ نشط (كان يسقط من المسيرة).
     */
    public static function payableEmployees(int $businessId, ?Carbon $period = null, ?bool $prorate = null)
    {
        $salaried = fn ($q) => $q->where('basic_salary', '>', 0)->orWhere('allowances', '>', 0);
        $q = User::where('business_id', $businessId)->where($salaried);

        if ($period !== null && ($prorate ?? self::prorating($businessId))) {
            $start = $period->copy()->startOfMonth()->toDateString();
            $end = $period->copy()->endOfMonth()->toDateString();
            $q->where(fn ($w) => $w->where('status', 'نشط')->orWhere('left_on', '>=', $start))
                ->where(fn ($w) => $w->whereNull('hired_on')->orWhere('hired_on', '<=', $end))
                ->where(fn ($w) => $w->whereNull('left_on')->orWhere('left_on', '>=', $start));
        } else {
            $q->where('status', 'نشط');
        }

        return $q->orderBy('name')->get();
    }

    /**
     * حصّةُ الشهر: أيامُ العمل الفعليّة ÷ أيامِ الشهر (تقويميّة). 1.0 = الشهرُ كاملًا.
     *
     * @return array{0: float, 1: int, 2: int} [النسبة، الأيام، أيام الشهر]
     */
    public static function share(User $employee, Carbon $period): array
    {
        $first = $period->copy()->startOfMonth();
        $last = $period->copy()->endOfMonth();
        $from = $employee->hired_on && $employee->hired_on->gt($first) ? $employee->hired_on->copy() : $first;
        $to = $employee->left_on && $employee->left_on->lt($last) ? $employee->left_on->copy() : $last;
        $total = $first->daysInMonth;
        $days = $to->lt($from) ? 0 : min($total, (int) $from->startOfDay()->diffInDays($to->startOfDay()) + 1);

        return [$days / $total, $days, $total];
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

        try {
            $opened = DB::transaction(function () use ($businessId, $period, $createdBy) {
                // السياسةُ تُقرأ مرّةً هنا تحت قفل المتجر، ويُبنى بها من يدخل المسيرة وحصّةُ كلّ سطر معًا
                Business::whereKey($businessId)->lockForUpdate()->first();
                $prorate = self::prorating($businessId);
                $employees = self::payableEmployees($businessId, $period, $prorate);
                if ($employees->isEmpty()) {
                    return null;
                }

                $run = PayrollRun::create([
                    'business_id' => $businessId,
                    'number' => PayrollRun::nextNumber($businessId),
                    'period' => $period->toDateString(),
                    'created_by' => $createdBy,
                ]);

                foreach ($employees as $employee) {
                    [$share, $days, $total] = $prorate ? self::share($employee, $period) : [1.0, 0, 0];
                    $line = new PayrollLine([
                        'payroll_run_id' => $run->id,
                        'user_id' => $employee->id,
                        // الاسم يُنسخ: موظّفٌ يُحذف حسابه لا يُفرّغ مسيرةً مضت
                        'employee_name' => $employee->name,
                        'basic' => round((float) $employee->basic_salary * $share, 3),
                        'allowances' => round((float) $employee->allowances * $share, 3),
                        // يُرى في السطر لماذا نقص: الراتبُ المسجَّل × أيامٌ من أيام الشهر
                        'notes' => $share < 1.0 ? __('حصّة جزئية: :d من :t يومًا', ['d' => $days, 't' => $total]) : null,
                    ]);
                    $line->net = $line->computeNet();
                    $line->save();
                }

                $run->recalculate();

                return $run;
            });

            // ومصروفُ راتب كلّ موظّفٍ في الشهر يتبع سطرَه من الآن
            if ($opened) {
                PayrollAccruals::safely($businessId, $period);
            }

            return $opened;
        } catch (QueryException) {
            // فتحها آخرُ في اللحظة نفسها (فريدُ المتجر والشهر) — لا شيءَ يُكرَّر
            return null;
        }
    }
}
