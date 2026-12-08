<?php

namespace App\Support;

/**
 * ═══ حقولُ الجزاء الإداريّ الإلزاميّة (م63 وم65 والقرار الوزاري 618/2024) ═══
 *
 * إخطارٌ كتابيّ، وسماعٌ للعامل، وأيامٌ لا تزيد على 5 في الشهر، والأساسُ **الأجرُ الأساسي** لا الشامل.
 * يومُ الأجر = أساسي السطر ÷ أيام الشهر التقويميّ (بديل الثلاثين يومًا لم يُبنَ). تُسأل عند حفظ السطر
 * وتُسأل ثانيةً عند الاعتماد، فبندٌ حُفظ قبل تشغيل المفتاح لا يمرّ بلا حقوله.
 */
final class PenaltyRules
{
    /**
     * @param  array{amount: mixed, penalty_notice_on?: mixed, penalty_hearing_on?: mixed, penalty_days?: mixed}  $item
     * @return ?array{0: string, 1: string} [الحقل، سببُ الرفض بالعربيّة]، أو null
     */
    public static function problem(array $item, int $basicBaisa, int $daysInMonth): ?array
    {
        foreach (['penalty_notice_on', 'penalty_hearing_on', 'penalty_days'] as $field) {
            if (empty($item[$field])) {
                return [$field, __('الجزاء يتطلّب تاريخ الإخطار الكتابيّ وتاريخ سماع العامل وأيام الجزاء.')];
            }
        }
        if (substr((string) $item['penalty_hearing_on'], 0, 10) < substr((string) $item['penalty_notice_on'], 0, 10)) {
            return ['penalty_hearing_on', __('لا يسبق السماعُ الإخطارَ الكتابيّ.')];
        }

        $days100 = intdiv(PayrollMoney::of($item['penalty_days']), 10); // أيامٌ بجزأين عشريّين: 2.50 ← 250
        if ($days100 <= 0 || $days100 > 500) {
            return ['penalty_days', __('أيام الجزاء لا تزيد على 5 أيام في الشهر.')];
        }

        $cap = intdiv($basicBaisa * $days100, 100 * max(1, $daysInMonth));
        if (PayrollMoney::of($item['amount']) > $cap) {
            return ['amount', __('مبلغ الجزاء أكبر من أيامه × الأجر الأساسي اليوميّ (:cap).', ['cap' => PayrollMoney::dec($cap)])];
        }

        return null;
    }
}
