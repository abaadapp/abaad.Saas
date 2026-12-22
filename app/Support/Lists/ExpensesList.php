<?php

namespace App\Support\Lists;

use App\Models\Expense;
use App\Support\Demo;
use App\Support\ExpenseScope;
use App\Support\Exports\Dataset;
use App\Support\Exports\Workbook;
use App\Support\ListFilters;
use App\Support\Search;
use App\Support\SaudPurchases;
use App\Support\Sort;
use App\Support\SupplierBillRows;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

/**
 * المصروفاتُ المسجّلة — استعلامٌ واحد تقرؤه الشاشةُ وملفّاتُها الثلاثة.
 *
 * كانت الشاشةُ تنسخ المرشِّحاتِ في سطورها بدل `ListFilters::expenses`،
 * وكلُّ ملفٍّ يرتّب على هواه: Excel صاعدًا، وPDF نازلًا، والشاشةُ بما
 * اختار التاجر. فصار الترتيبُ والمرشِّحاتُ هنا، مرّةً واحدة.
 */
final class ExpensesList
{
    /**
     * ما يُرتَّب في قائمة المصروفات.
     *
     * والنوع نصٌّ في الصف نفسه فيُرتَّب، والمرفق لا — وجودُه من عدمه ليس ترتيبًا.
     */
    public const SORTS = [
        'reference' => 'reference',
        'due_date' => 'due_date',
        'type' => 'type',
        'amount' => 'amount',
        'status' => 'status',
    ];

    /** المرشِّحاتُ بلا ترتيب: الشهرُ والبحثُ والنوعُ والحالة */
    public static function filtered(Request $request): Builder
    {
        return ListFilters::expenses(Expense::where('business_id', self::bid()), $request);
    }

    /** وبترتيب الشاشة: الأحدثُ صرفًا ما لم يُختر غيره */
    public static function query(Request $request): Builder
    {
        $q = self::filtered($request);
        Sort::apply($q, $request, self::SORTS, fn ($w) => $w->orderByDesc('spent_at'));
        $q->orderByDesc('id');

        return $q;
    }

    /** الشهرُ المعروض — `Y-m` لشهرٍ واحد، أو `null` لغيره (`ListFilters::expensePeriod`) */
    public static function month(Request $request): ?string
    {
        $period = ListFilters::expensePeriod($request);

        return in_array($period->kind, ['month', 'previous_month'], true) ? $period->start->format('Y-m') : null;
    }

    /** صفوفُ الشاشة كلُّها بترتيبها — لورقة PDF */
    public static function rows(Request $request): array
    {
        return self::query($request)->with('branch:id,name')->get()->map(fn (Expense $e) => [
            'date' => optional($e->spent_at)->format('Y-m-d') ?? '—',
            'reference' => $e->reference,
            'type' => $e->type,
            'description' => $e->description,
            'amount' => (float) $e->amount,
            'status' => $e->status,
            'method' => $e->method,
            'employee' => $e->employee_name,
            // رواتبُ الموظفين صفوفٌ لا مجاميع — قيدُها قيدُ المسيرة
            'payroll' => $e->isPayroll(),
        ])->all();
    }

    /**
     * ما يُصدَّر: صفوفُ الشاشة كلُّها، والمدفوعُ والمستحقُّ والعددُ عليها كلِّها.
     *
     * والأعمدةُ أعمدةُ الجدول بترتيبه — المرجعُ والاستحقاقُ والنوعُ والنطاقُ
     * والمبلغُ والحالةُ والملاحظات — ومعها تاريخُ الصرف والوسيلةُ والموظّف.
     */
    public static function export(Request $request): Dataset
    {
        $period = ListFilters::expensePeriod($request);
        $withBills = SupplierBillRows::active(self::bid());
        $filtered = self::filtered($request);
        // رواتبُ الموظفين (لمن يقرؤها) صفوفٌ في الملف، تُجمع على حدة؛ وتدخل «مجاميع الفترة» أدناه كما تدخل بطاقات الشاشة
        $paid = round((float) (clone $filtered)->notPayroll()->paid()->sum('amount'), 3);
        $unpaid = round((float) (clone $filtered)->notPayroll()->unpaid()->sum('amount'), 3);
        $payroll = round((float) (clone $filtered)->whereNotNull('expenses.payroll_key')->sum('amount'), 3);
        $count = (clone $filtered)->count();

        $totals = [[Workbook::money('إجمالي المصروفات المسجلة والمدفوعة'), $paid]];
        if ($unpaid > 0) {
            $totals[] = [Workbook::money('إجمالي غير المدفوع'), $unpaid];
        }
        if ($payroll > 0) {
            $totals[] = [Workbook::money('رواتب الموظفين في الصفوف (مستحقة ومدفوعة)'), $payroll];
        }
        $totals[] = [__('عدد السجلات'), $count, Workbook::INT];

        /*
         * ومجاميعُ الفترة كما في بطاقات الشاشة — من المصدر نفسِه وبالفترة نفسِها (`ExpenseTotals`):
         * المصروفاتُ والرواتبُ (لمن يقرؤها) ومشترياتُ سعود (لمتجره). فالملفُّ والشاشةُ رقمٌ واحد.
         */
        array_push($totals, ...\App\Support\ExpenseTotals::exportLines(\App\Support\ExpenseTotals::of(self::bid(), $period, auth()->user())));

        return new Dataset(
            title: __('المصروفات المسجلة'),
            file: 'expenses',
            // `expenses-2026-09` كما كان، و`expenses-2024`، و`expenses-all`
            fileParts: $period->fileParts(),
            filters: [
                __('الفترة') => $period->label(),
                __('البحث') => Search::term($request),
                __('النوع') => $request->query('type'),
                __('الحالة') => $request->filled('status') ? __((string) $request->query('status')) : null,
            ],
            perBranch: null,
            columns: [
                __('المرجع') => Workbook::CODE,
                __('تاريخ الصرف') => Workbook::DATE,
                __('تاريخ الإستحقاق') => Workbook::DATE,
                __('النوع') => Workbook::TEXT,
                __('نطاق المصروف') => Workbook::TEXT,
                Workbook::money('المبلغ') => Workbook::MONEY,
                __('الحالة') => Workbook::TEXT,
                __('الطريقة') => Workbook::TEXT,
                __('الموظف') => Workbook::TEXT,
                __('ملاحظات') => Workbook::TEXT,
            ] + ($withBills ? [
                // متجرٌ اختار طريقةَ سندات الموردين: ما تعرضه الشاشةُ لصفوفها المشتقّة — ولغيره الملفُّ كما كان حرفًا
                __('طبيعة الشراء') => Workbook::TEXT,
                __('حالة السند') => Workbook::TEXT,
                __('الفرع') => Workbook::TEXT,
                __('الحساب المالي') => Workbook::TEXT,
                Workbook::money('المدفوع') => Workbook::MONEY,
                Workbook::money('المتبقي') => Workbook::MONEY,
            ] : []),
            rows: function () use ($request, $withBills, $period) {
                foreach (self::query($request)->with(['branch:id,name', 'allocations'])->lazy(1000) as $e) {
                    yield [
                        $e->reference, $e->spent_at, $e->due_date, $e->type, self::scopeLabel($e),
                        (float) $e->amount, __((string) $e->status), $e->method, $e->employee_name, $e->description,
                    ] + ($withBills ? [10 => null, null, null, null, null, null] : []);
                }

                // وسنداتُ الموردين المشتقّة بعد المصروفات: صفوفُ الشاشة نفسُها، بلا مرشِّحٍ يُسقطها (البحثُ والنوعُ والحالةُ للمصروفات)
                if ($withBills && self::billsInFile($request)) {
                    foreach (SupplierBillRows::exportRows(self::bid(), $period) as $r) {
                        yield [
                            $r['reference'], $r['issued_at'], $r['due_at'], __(SaudPurchases::CATEGORY), $r['branch'],
                            $r['total'], $r['state'] !== null ? \App\Support\SupplierBillState::label((string) $r['state']) : null, null, null, $r['supplier'],
                            $r['nature'], $r['state'] !== null ? \App\Support\SupplierBillState::label((string) $r['state']) : null, $r['branch'], $r['account'], $r['paid'], $r['remaining'],
                        ];
                    }
                }
            },
            totals: $totals,
            totalsColumn: 5,
        );
    }

    /** أتدخل سنداتُ الموردين الملفَّ؟ — حين لا بحثَ ولا نوعَ ولا حالةَ على المصروفات (مرشِّحاتٌ لا تعرف السندات) */
    public static function billsInFile(Request $request): bool
    {
        return ! $request->filled('q') && ! $request->filled('type') && ! $request->filled('status');
    }

    private static function scopeLabel(Expense $e): string
    {
        return match (ExpenseScope::of($e)) {
            ExpenseScope::BRANCH => (string) $e->branch?->name,
            ExpenseScope::SPLIT => __('موزع على عدة فروع'),
            default => __('النشاط بالكامل'),
        };
    }

    private static function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }
}
