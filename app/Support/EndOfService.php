<?php

namespace App\Support;

use App\Models\Business;
use App\Models\EosbSettlement;
use App\Models\PayrollLine;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * ═══ مكافأة نهاية الخدمة (م61 من قانون العمل 53/2023) — لمن عُلِّم «مشمولًا» فقط ═══
 *
 * الاستحقاقُ شهريًّا: الأساسيُّ في سطر المسيرة ÷ 12 — «عن كلّ عامٍ وعن كسور العام بنسبة المدّة».
 * لا «سنةٌ مكتملة» ولا فصلَ بين ما قبل 2023 وبعدها (النصُّ لا يذكرهما). وأساسُ السطر هو ما حُسب
 * في المسيرة (مجزَّأً إن كان الحساب الجزئيّ مشغّلًا) — فلا تُطبَّق النسبةُ مرّتين.
 *
 * والتسوية: مدين 2250 بقدر الرصيد، وما زاد عليه مدين 5210. ورصيدُ الموظف = ما قُيّد على سطور
 * مسيراتٍ اعتُمدت − ما حُرِّر في تسوياتٍ سابقة. لا قيدَ «تحرير» لما زاد من الرصيد على المدفوع (قرارٌ يدويّ).
 */
final class EndOfService
{
    public static function accrual(int $basicBaisa): int
    {
        return $basicBaisa > 0 ? PayrollMoney::divide($basicBaisa, 12) : 0;
    }

    /** رصيدُ الموظف في المخصّص بالبيسة */
    public static function balance(int $businessId, int $userId): int
    {
        $accrued = PayrollLine::whereHas('run', fn ($q) => $q->where('business_id', $businessId)->where('status', '!=', 'مسودة'))
            ->where('user_id', $userId)->whereNotNull('eosb_accrued')->pluck('eosb_accrued')
            ->sum(fn ($v) => PayrollMoney::of($v));
        $released = EosbSettlement::where('business_id', $businessId)->where('user_id', $userId)->pluck('released')
            ->sum(fn ($v) => PayrollMoney::of($v));

        return (int) $accrued - (int) $released;
    }

    /**
     * يسوّي مكافأةً لموظف: يدفع `$amount` (بيسة) ويحرّر من المخصّص بقدر الرصيد ويقيّد الزيادةَ مصروفًا.
     *
     * @throws RuntimeException
     */
    public static function settle(int $businessId, int $userId, int $amount, string $paidOn, string $method, ?string $note, ?int $by): EosbSettlement
    {
        if ($amount <= 0) {
            throw new RuntimeException(__('مبلغ التسوية يجب أن يكون أكبر من صفر.'));
        }

        return DB::transaction(function () use ($businessId, $userId, $amount, $paidOn, $method, $note, $by) {
            // السياسةُ تُسأل تحت قفل المتجر — القفلُ الذي يأخذه الدفتر قبل كلّ قيد
            Business::whereKey($businessId)->lockForUpdate()->first();
            if (! PayrollSwitches::on($businessId, PayrollSwitches::EOSB)) {
                throw new RuntimeException(__('استحقاق مكافأة نهاية الخدمة غير مفعّل لهذا المتجر.'));
            }
            $employee = User::where('business_id', $businessId)->lockForUpdate()->find($userId);
            if (! $employee) {
                throw new RuntimeException(__('اختر موظّفًا من المتجر.'));
            }

            $balance = max(0, self::balance($businessId, $userId));
            $released = min($amount, $balance);
            $shortfall = $amount - $released;

            $settlement = EosbSettlement::create([
                'business_id' => $businessId, 'user_id' => $userId,
                'amount' => PayrollMoney::dec($amount), 'released' => PayrollMoney::dec($released), 'shortfall' => PayrollMoney::dec($shortfall),
                'paid_on' => $paidOn, 'method' => $method, 'note' => $note, 'created_by' => $by,
            ]);

            $lines = [];
            if ($released > 0) {
                $lines[] = ['account' => 'eosb_provision', 'debit' => PayrollMoney::amount($released), 'memo' => $employee->name];
            }
            if ($shortfall > 0) {
                $lines[] = ['account' => 'eosb_expense', 'debit' => PayrollMoney::amount($shortfall), 'memo' => $employee->name];
            }
            $lines[] = ['account' => $method === 'بنكي' ? 'bank' : 'cash', 'credit' => PayrollMoney::amount($amount)];

            Ledger::post($businessId, __('تسوية مكافأة نهاية الخدمة :n', ['n' => $employee->name]), $lines, Carbon::parse($paidOn), 'رواتب', null, $by, $settlement);

            return $settlement;
        });
    }
}
