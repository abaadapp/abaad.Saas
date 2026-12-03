<?php

namespace App\Support;

use App\Models\EmployeeAdvance;
use App\Models\Setting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * صرفُ سلفةٍ لموظّف: مدين «سلف الموظفين» دائن النقدية. مطفأ لكل متجر
 * (`employee_advances_enabled` = '1' وحده يفتحه) — لا يُصرف شيء ولا يُقيَّد قبل اعتماد المحاسب.
 * لا واجهة له بعد: الشكلُ يُعرض على المالك أولًا.
 */
class EmployeeAdvances
{
    public static function enabled(int $businessId): bool
    {
        return Setting::where('business_id', $businessId)->where('key', 'employee_advances_enabled')->value('value') === '1'
            && self::recoveryIsProperlyTreated($businessId);
    }

    /**
     * لا تُصرف سلفةٌ ما لم يكن استردادُها من الراتب معالجًا معالجةً صحيحة.
     * أقساطُ السلف تخفّض «سلف الموظفين» دائمًا أيًّا كان المفتاح؛ ويُشترط مع ذلك أن
     * يكون `payroll_deduction_treatment` مضبوطًا صراحةً على `by_type` (اعتمده المحاسب)
     * كي لا يُفتح بابُ الصرف قبل أن تُقرَّ معالجةُ باقي أنواع الخصم.
     */
    public static function recoveryIsProperlyTreated(int $businessId): bool
    {
        return Setting::where('business_id', $businessId)->where('key', 'payroll_deduction_treatment')->value('value') === 'by_type';
    }

    public static function grant(int $businessId, int $userId, float $amount, string $date, ?string $note = null, ?int $by = null): EmployeeAdvance
    {
        if (! self::enabled($businessId)) {
            throw new RuntimeException(__('سلف الموظفين غير مفعّلة لهذا المتجر.'));
        }
        $amount = round($amount, 3);
        if ($amount <= 0) {
            throw new RuntimeException(__('مبلغ السلفة يجب أن يكون أكبر من صفر.'));
        }

        return DB::transaction(function () use ($businessId, $userId, $amount, $date, $note, $by) {
            $advance = EmployeeAdvance::create([
                'business_id' => $businessId, 'user_id' => $userId, 'amount' => $amount,
                'granted_on' => $date, 'note' => $note,
            ]);
            Ledger::post($businessId, __('سلفة موظّف'), [
                ['account' => 'employee_advances', 'debit' => $amount, 'memo' => $note],
                ['account' => 'cash', 'credit' => $amount],
            ], Carbon::parse($date), 'سلفة', null, $by, $advance);

            return $advance;
        });
    }
}
