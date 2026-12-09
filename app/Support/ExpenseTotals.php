<?php

namespace App\Support;

use App\Models\Expense;
use App\Models\User;

/**
 * مجاميعُ شاشة المصروفات — مصدرٌ واحدٌ تقرؤه الشاشةُ وملفّاتُ التصدير بالفترة نفسِها.
 *
 * ═══ ما يدخلها ═══
 *
 *   - المصروفاتُ المسجّلة (بلا صفوف الرواتب): المدفوعُ منها وغيرُ المدفوع بيوم صرفها.
 *   - الرواتبُ (قرارُ المالك 2026-12-07) — لمن يقرأ الرواتب وحده: المدفوعُ من عمود `payroll_paid`،
 *     والباقي «مستحقّ». مرآةٌ للعرض: الربحُ والقيودُ تقرأ المسيرةَ المعتمدة مرّةً واحدة.
 *   - مشترياتُ الموردين — لمتجر سعود وحده (`SaudPurchases::allowed`)، بيوم إصدار السند (يومُ
 *     الاعتراف)، وما دُفع منه وما بقي. وقيدُها قيدُ السند وسدادِه: لا قيدَ ثانٍ ولا تكلفة.
 *
 * ولا يقرأ مرشِّحاتِ الجدول (البحث والنوع والحالة): البطاقاتُ تجيب «كم أنفقتُ في الفترة؟» — كما
 * كانت. وصفوفُ الملفّ تتبع المرشِّحات، ومجموعُها في سطورها هي (`ExpensesList::export`).
 */
final class ExpenseTotals
{
    /**
     * @return array{
     *     paid: float, unpaid: float, count: int, open: int,
     *     expenses: array{paid: float, unpaid: float, count: int, open: int},
     *     salaries: ?array{count: int, due: float, paid: float, remaining: float, open: int},
     *     purchases: ?array{count: int, total: float, paid: float, outstanding: float}
     * }
     */
    public static function of(int $businessId, ReportingPeriod $period, ?User $user): array
    {
        $bounded = $period->start !== null || $period->end !== null;
        $base = Expense::where('business_id', $businessId)->notPayroll();
        if ($bounded) {
            $base = $period->bound($base, 'spent_at', date: true);
        }

        $expenses = [
            'paid' => round((float) (clone $base)->paid()->sum('amount'), 3),
            'unpaid' => round((float) (clone $base)->unpaid()->sum('amount'), 3),
            'count' => (clone $base)->count(),
            'open' => (clone $base)->unpaid()->count(),
        ];

        $salaries = $user?->may(Permissions::PAYROLL_VIEW)
            ? PayrollAccruals::summary($businessId, $bounded ? $period : null)
            : null;

        $purchases = SaudPurchases::allowed($businessId)
            ? SaudPurchases::totals($businessId, $period)
            : null;

        return [
            'paid' => round($expenses['paid'] + ($salaries['paid'] ?? 0.0) + ($purchases['paid'] ?? 0.0), 3),
            'unpaid' => round($expenses['unpaid'] + ($salaries['remaining'] ?? 0.0) + ($purchases['outstanding'] ?? 0.0), 3),
            'count' => $expenses['count'] + ($salaries['count'] ?? 0) + ($purchases['count'] ?? 0),
            'open' => $expenses['open'] + ($salaries['open'] ?? 0),
            'expenses' => $expenses,
            'salaries' => $salaries,
            'purchases' => $purchases,
        ];
    }

    /**
     * سطورُ «مجاميع الفترة كما في الشاشة» في ملفّ التصدير — بأرقام `of` نفسِها.
     *
     * @return list<array{0: string, 1: float|int, 2?: string}>
     */
    public static function exportLines(array $t): array
    {
        $lines = [];
        $lines[] = [Exports\Workbook::money('المصروفات المسجلة: المدفوع'), $t['expenses']['paid']];
        $lines[] = [Exports\Workbook::money('المصروفات المسجلة: المستحق'), $t['expenses']['unpaid']];
        if ($t['salaries'] !== null) {
            $lines[] = [Exports\Workbook::money('رواتب الموظفين: المدفوع'), $t['salaries']['paid']];
            $lines[] = [Exports\Workbook::money('رواتب الموظفين: المتبقي'), $t['salaries']['remaining']];
        }
        if ($t['purchases'] !== null) {
            $lines[] = [Exports\Workbook::money('مشتريات الموردين: المدفوع'), $t['purchases']['paid']];
            $lines[] = [Exports\Workbook::money('مشتريات الموردين: المتبقي'), $t['purchases']['outstanding']];
        }
        $lines[] = [Exports\Workbook::money('إجمالي المدفوع في الفترة'), $t['paid']];
        $lines[] = [Exports\Workbook::money('إجمالي المستحق في الفترة'), $t['unpaid']];
        $lines[] = [__('عدد السجلات في الفترة'), $t['count'], Exports\Workbook::INT];

        return $lines;
    }
}
