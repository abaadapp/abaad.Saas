<?php

namespace App\Support;

use App\Models\Business;
use App\Models\EmployeeAdvance;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * صرفُ سلفةٍ لموظّف: مدين «سلف الموظفين» دائن النقدية. سياسةٌ في سجلّ السياسات
 * (`employee_advances_enabled`)، مطفأةٌ لكلّ متجر وغيرُ متاحةٍ حتى يعتمدها المحاسب — لا يُصرف شيء
 * ولا يُقيَّد قبل ذلك. وتعتمد على `payroll_deduction_treatment`.
 */
class EmployeeAdvances
{
    public static function enabled(int $businessId): bool
    {
        return PayrollSwitches::on($businessId, PayrollSwitches::ADVANCES)
            && self::recoveryIsProperlyTreated($businessId);
    }

    /**
     * لا تُصرف سلفةٌ ما لم يكن استردادُها من الراتب معالجًا معالجةً صحيحة.
     * أقساطُ السلف تخفّض «سلف الموظفين» دائمًا أيًّا كان المفتاح؛ ويُشترط مع ذلك أن
     * تكون سياسةُ `payroll_deduction_treatment` مشغّلة (اعتمدها المحاسب)
     * كي لا يُفتح بابُ الصرف قبل أن تُقرَّ معالجةُ باقي أنواع الخصم.
     */
    public static function recoveryIsProperlyTreated(int $businessId): bool
    {
        return PayrollSwitches::on($businessId, PayrollSwitches::DEDUCTION_TREATMENT);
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
            // السياسةُ تُسأل ثانيةً تحت قفل المتجر — فلا يقع تبديلُها بين السؤال الأوّل والقيد
            Business::whereKey($businessId)->lockForUpdate()->first();
            if (! self::enabled($businessId)) {
                throw new RuntimeException(__('سلف الموظفين غير مفعّلة لهذا المتجر.'));
            }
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
