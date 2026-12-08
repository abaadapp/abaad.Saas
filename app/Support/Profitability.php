<?php

namespace App\Support;

use App\Models\Expense;
use App\Models\Order;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * صافي الربح — للنشاط كلِّه أو لفرعٍ بعينه، من موضعٍ واحد.
 *
 * ═══ التعريفُ نفسُه في النظام كلّه ═══
 *
 *   صافي الإيرادات = حساباتُ الإيراد في الدفتر، دائنٌ − مدين (`Ledger::netRevenue`)
 *   إجمالي المبيعات = صافي الإيرادات + ضريبتُها في القيود نفسِها (`Ledger::outputTax`)
 *   مجمل الربح     = صافي الإيرادات − تكلفة البضاعة المباعة
 *   صافي الربح     = مجمل الربح − المصروفات التشغيليّة
 *   هامش صافي الربح = صافي الربح ÷ صافي الإيرادات × ١٠٠
 *
 * والإيرادُ من الدفتر بفرع القيد — بيعُ الصندوق والموقع والفاتورةُ اليدويّة
 * مرّةً واحدة —، والتكلفةُ من `Demo::cogsFor` — لقطةُ التكلفة يوم البيع لا
 * بطاقةُ اليوم — والمصروفُ للنشاط كلِّه من الدفتر
 * (`Ledger::operatingExpenses`). فصافي ربح النشاط كلِّه هنا هو
 * `Demo::reportSummary` حرفًا، وهو رقمُ اللوحة والمالية.
 *
 * ═══ ومصروفاتُ الفرع ما نُسب إليه وحده ═══
 *
 * المباشرُ عليه، وحصّتُه من الموزَّع. أمّا المصروفُ العامّ الذي لم يُوزَّع
 * فلا يُطرح منه — ولا يُقسَم بالتخمين، لا بالتساوي ولا بنسبة المبيعات. يُقال
 * إلى جانبه «مصروفاتٌ عامّة غير موزّعة» بمبلغها وعددها، فلا يُقرأ ربحُ
 * الفرع على أنّه يحمل كلفةَ المتجر كلِّها وهو لا يحملها.
 *
 * والمصروفُ الموزَّع يُعدّ للنشاط مرّةً واحدة: صفوفُ توزيعه نسبةٌ تحليليّة
 * تُقرأ في الفرع وحده، لا مبلغٌ يُضاف إلى المجموع.
 */
final class Profitability
{
    /**
     * أرقامُ فترةٍ لنطاقٍ — `[$start, $end)`، و`null` بلا حدّ.
     *
     * @return array{sales: float, tax: float, net_revenue: float, cogs: float, gross_profit: float, expenses: float, net_profit: float, margin: ?float, unallocated: float, unallocated_count: int}
     */
    public static function summary(int $bid, ?Carbon $start, ?Carbon $end = null, ?int $branchId = null): array
    {
        // الإيرادُ وضريبتُه من الدفتر بفرع القيد — والفرعُ هنا يُقرأ منه بلا نقص:
        // البيعةُ والفاتورةُ تُقيَّدان بفرعهما، ولا توزيعَ للإيراد كما للمصروف
        $revenue = Ledger::netRevenue($bid, $start, $end, $branchId);
        $tax = Ledger::outputTax($bid, $start, $end, $branchId);
        // وحصصُ البوتيكات المقيَّدةُ يومَ البيع في عرض الوكيل (4190) تُنقص الإيراد: المبيعاتُ إجماليٌّ لا تنقصه، وصافي الإيراد = المبيعات − الضريبة − الحصص
        $shares = Ledger::boutiqueShares($bid, $start, $end, $branchId);
        $sales = $revenue + $tax + $shares;
        $cogs = Demo::cogsFor($bid, $start, $end, $branchId);

        /*
         * والنشاطُ كلُّه من الدفتر: المصروفاتُ التشغيليّة (`Ledger::operatingExpenses`)
         * — اليدويُّ المدفوع والرواتبُ والإهلاك — لا جدولُ المصروفات وحده.
         *
         * والفرعُ على ما كان: المباشرُ وحصّتُه من الموزَّع. الدفترُ يحمل فرعًا
         * واحدًا للقيد ولا حصصَ فيه (الموزَّعُ قيدُه على النشاط —
         * `ExpenseScope::journalBranch`)، فقراءةُ الفرع منه تُسقط حصصَه.
         */
        $expenses = $branchId === null
            ? Ledger::operatingExpenses($bid, $start, $end)
            : self::attributed($bid, $start, $end, $branchId);

        // والعامُّ غيرُ الموزّع يُقال للفرع ولا يُطرح منه — وللنشاط هو من مصروفاته أصلًا
        $unallocated = $branchId === null ? null : self::unallocated($bid, $start, $end);

        return self::derive($sales, $tax, $cogs, $expenses, $shares) + [
            'unallocated' => round((float) ($unallocated['amount'] ?? 0), 3),
            'unallocated_count' => (int) ($unallocated['count'] ?? 0),
        ];
    }

    /**
     * الأرقامُ المشتقّة من الأربعة — موضعٌ واحد للصفّ والجملة والمقارنة.
     *
     * والهامشُ يُشتقّ لا يُجمع: هامشُ الشهر صافيه على صافي إيراداته، لا
     * متوسّطُ هوامش أيّامه. وبلا إيرادٍ موجب لا هامش (`null`) — نسبةٌ من صفر
     * لا تعني شيئًا، ومن سالبٍ تقلب إشارتها.
     *
     * @return array{sales: float, tax: float, net_revenue: float, cogs: float, gross_profit: float, expenses: float, net_profit: float, margin: ?float}
     */
    public static function derive(float $sales, float $tax, float $cogs, float $expenses, float $shares = 0.0): array
    {
        $netRevenue = round($sales - $tax - $shares, 3);
        $gross = round($netRevenue - $cogs, 3);
        $net = round($gross - $expenses, 3);

        return [
            'sales' => round($sales, 3),
            'tax' => round($tax, 3),
            'net_revenue' => $netRevenue,
            'cogs' => round($cogs, 3),
            'gross_profit' => $gross,
            'expenses' => round($expenses, 3),
            'net_profit' => $net,
            'margin' => $netRevenue > 0 ? round($net / $netRevenue * 100, 1) : null,
        ] + (abs($shares) >= 0.0005 ? ['boutique_shares' => round($shares, 3)] : []);
    }

    /** الطلباتُ المباعة في الفترة والنطاق */
    public static function orders(int $bid, ?Carbon $start, ?Carbon $end = null, ?int $branchId = null)
    {
        return Order::where('business_id', $bid)->sold()
            ->when($start, fn ($q) => $q->where('ordered_at', '>=', $start))
            ->when($end, fn ($q) => $q->where('ordered_at', '<', $end))
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId));
    }

    /**
     * المصروفاتُ المدفوعة في الفترة — كلُّ مصروفٍ مرّةً واحدة.
     *
     * ومعها ورقةُ البوتيك التي قُيّدت يومَ صدورها (`Boutiques::accruedExpenseIds`)
     * ولو لم تُسدَّد: مصروفُها في الدفتر من يومها، وربحُ المتجر يعدّه منه، فلو
     * انتظر الفرعُ سدادَها لَقرأ ربحًا أعلى من ربح متجره. وسدادُها لا يُضيف
     * صفًّا ولا يغيّر يومَها، فلا تُعدّ مرّتين.
     *
     * والتاريخُ يُقارَن تاريخًا: `spent_at` عمودُ يوم، وقياسُه ببداية الفترة
     * ساعةً (`00:00:00`) يُسقط على SQLite مصروفَ اليوم الأوّل — نصٌّ أقصرُ من
     * نصّ — وعلى PostgreSQL لا يُسقطه. فالمقارنةُ بالتاريخ وحده تصدق على الاثنين.
     */
    public static function expenses(int $bid, ?Carbon $start, ?Carbon $end = null)
    {
        return Expense::where('expenses.business_id', $bid)->notPayroll()
            ->where(fn ($q) => $q->paid()->orWhereIn('expenses.id', Boutiques::accruedExpenseIds($bid)))
            ->when($start, fn ($q) => $q->where('spent_at', '>=', $start->toDateString()))
            ->when($end, fn ($q) => $q->where('spent_at', '<', $end->toDateString()));
    }

    /** مصروفاتُ الفرع: المباشرُ عليه وحصّتُه من الموزَّع — ناقصًا ما ردّه مرتجعُ بوتيك */
    public static function attributed(int $bid, ?Carbon $start, ?Carbon $end, int $branchId): float
    {
        $direct = (float) self::expenses($bid, $start, $end)->where('expenses.branch_id', $branchId)->sum('amount');
        $returned = (float) self::returned($bid, $start, $end, $branchId)->sum('amount');

        return round($direct + (float) self::shares($bid, $start, $end, $branchId)->sum('a.amount') - $returned
            + (float) self::atSale($bid, $start, $end, $branchId)->sum(DB::raw('journal_lines.credit - journal_lines.debit'))
            - (float) self::atSaleOnSheets($bid, $start, $end, $branchId)->sum('l.settled_net')
            - (float) self::itemsAtSaleOnSheets($bid, $start, $end, $branchId)->sum('oi.boutique_accrued'), 3);
    }

    /**
     * وما في مصروفات الأوراق ممّا قُيّد يومَ بيع بنودها (`BoutiqueSaleAccrual`) — بفرع طلب البند حيث حُمّلت الورقةُ على فروعها.
     *
     * الدفترُ يقرؤه يومَ البيع: في الإيراد بعرض الوكيل (4190) وفي تكلفة البضاعة بعرض الأصيل (5110) بفرع القيد،
     * فيُطرح من مصروف الورقة التي حملته — فلا يُعدّ مرّتين ولا في شهر الورقة.
     */
    public static function itemsAtSaleOnSheets(int $bid, ?Carbon $start, ?Carbon $end, ?int $branchId)
    {
        $scoped = fn ($q) => $q->whereNotNull('expenses.branch_id')
            ->orWhereExists(fn ($a) => $a->selectRaw('1')->from('expense_branch_allocations as eba')->whereColumn('eba.expense_id', 'expenses.id'));

        return self::expenses($bid, $start, $end)->toBase()
            ->join('boutique_settlements as bs', 'bs.expense_id', '=', 'expenses.id')
            ->join('order_items as oi', 'oi.boutique_settlement_id', '=', 'bs.id')
            ->whereNotNull('oi.boutique_accrued')
            // وفرعُ البند فرعُ طلبه — بلا ربطٍ بجدول الطلبات: `status` فيه يُربك مقياسَ «المدفوع» في المصروفات
            ->when($branchId !== null,
                fn ($q) => $q->whereIn('oi.order_id', Order::where('business_id', $bid)->where('branch_id', $branchId)->select('id'))->where($scoped),
                fn ($q) => $q->whereNot($scoped));
    }

    /**
     * نصيبُ البوتيكات المقيَّدُ مع فواتير العملاء — بيوم قيده وفرعِ فاتورته، بعد ما رُدّ منه.
     *
     * الدفترُ يعدّه مصروفًا من يومها (`BoutiqueInvoiceDues::accrue`)، والفرعُ يقرأ جدولَ
     * المصروفات: ولا صفَّ له فيه حتّى تحمله ورقة. فيُقرأ من قيده هنا، ويُطرح من مصروف
     * الورقة التي تحمله (`atSaleOnSheets`) — فلا يُعدّ مرّتين ولا في شهر الورقة.
     */
    public static function atSale(int $bid, ?Carbon $start, ?Carbon $end, ?int $branchId)
    {
        return BoutiqueInvoiceDues::recognised($bid, $start, $end)
            ->when($branchId !== null, fn ($q) => $q->where('journal_entries.branch_id', $branchId), fn ($q) => $q->whereNull('journal_entries.branch_id'));
    }

    /** وما في مصروفات الأوراق منه — بفرع بنده حيث حُمّلت الورقةُ على فروعها، وعامًّا في ورقةٍ عامّة */
    public static function atSaleOnSheets(int $bid, ?Carbon $start, ?Carbon $end, ?int $branchId)
    {
        $scoped = fn ($q) => $q->whereNotNull('expenses.branch_id')
            ->orWhereExists(fn ($a) => $a->selectRaw('1')->from('expense_branch_allocations as eba')->whereColumn('eba.expense_id', 'expenses.id'));

        return self::expenses($bid, $start, $end)->toBase()
            ->join('boutique_settlements as bs', 'bs.expense_id', '=', 'expenses.id')
            ->join('boutique_invoice_lines as l', 'l.boutique_settlement_id', '=', 'bs.id')
            ->whereNotNull('l.accrued_on')
            ->when($branchId !== null, fn ($q) => $q->where('l.branch_id', $branchId)->where($scoped), fn ($q) => $q->whereNot($scoped));
    }

    /**
     * مرتجعاتُ بوتيكٍ بعد أوراقها دخل أثرُها الدفترَ — بيوم دخوله وفرعِ ورقتها.
     *
     * الإشعارُ يُنقص حصّةَ البوتيك من مصروفات النشاط في الدفتر (دائن حساب
     * الحصّة). والفرعُ يقرأ جدولَ المصروفات لا الدفتر، فيُنقص منه هنا — وإلّا
     * حمل الفرعُ حصّةَ بيعٍ أُلغي وقرأ ربحًا أقلّ من ربح متجره. و`null` لورقةٍ
     * عامّةٍ بلا توزيع: يُنقص من العامّ.
     */
    public static function returned(int $bid, ?Carbon $start, ?Carbon $end, ?int $branchId)
    {
        return BoutiqueReturns::booked($bid, $start, $end)
            ->when($branchId !== null, fn ($q) => $q->where('branch_id', $branchId), fn ($q) => $q->whereNull('branch_id'));
    }

    /**
     * حصصُ فرعٍ من المصروفات الموزَّعة المدفوعة — والمحذوفُ لا حصّةَ له.
     *
     * الحصّةُ لا تُحسب وحدها: تُقرأ من مصروفها الأب، فما حُذف منه (`deleted_at`)
     * أو لم يُدفع بعد لا يُقرأ له شيء — إلّا ورقةَ بوتيكٍ قُيّدت (انظر `expenses`).
     */
    public static function shares(int $bid, ?Carbon $start, ?Carbon $end, int $branchId)
    {
        return self::expenses($bid, $start, $end)
            ->join('expense_branch_allocations as a', 'a.expense_id', '=', 'expenses.id')
            ->where('a.branch_id', $branchId);
    }

    /**
     * المصروفاتُ العامّة غير الموزّعة — لا فرعَ لها ولا توزيع.
     *
     * @return array{amount: float, count: int}
     */
    public static function unallocated(int $bid, ?Carbon $start, ?Carbon $end = null): array
    {
        $q = self::expenses($bid, $start, $end)->whereNull('expenses.branch_id')->whereDoesntHave('allocations');
        $returned = (float) self::returned($bid, $start, $end, null)->sum('amount');

        // وما قُيّد مع فاتورةٍ بلا فرع، ناقصًا ما حُمّل منه على ورقةٍ عامّة
        $atSale = (float) self::atSale($bid, $start, $end, null)->sum(DB::raw('journal_lines.credit - journal_lines.debit'))
            - (float) self::atSaleOnSheets($bid, $start, $end, null)->sum('l.settled_net')
            - (float) self::itemsAtSaleOnSheets($bid, $start, $end, null)->sum('oi.boutique_accrued');

        return ['amount' => round((float) (clone $q)->sum('amount') - $returned + $atSale, 3), 'count' => (clone $q)->count()];
    }

    /**
     * صفوفُ الزمن — ساعاتُ اليوم، أو أيّامُ الأسبوع والشهر، أو أشهرُ السنة والعمر.
     *
     * والمصروفُ يقع في عمود يومه (`spent_at`) كاملًا، وحصصُه كذلك: لا يُفرَش
     * إيجارُ الشهر على أيّامه. ويومُ المصروف لا ساعةَ فيه، فيقع في «اليوم» على
     * أوّل ساعاته.
     *
     * واستعلامٌ واحد لكلّ رقمٍ لا لكلّ عمود — والتكلفةُ من `Demo::cogsByBucket`،
     * وهي `cogsFor` نفسُها مقسومة.
     *
     * @return list<array<string, mixed>>
     */
    public static function rows(int $bid, string|ReportingPeriod $range, ?int $branchId = null): array
    {
        // والفترةُ بحدّيها: الزرُّ السريع بلا نهايةٍ كما كان، وسبتمبرُ بنهايته
        $period = Demo::period($range);
        [$unit, $axisStart, $axisEnd] = self::axis($bid, $period, $branchId);
        $start = $period->start;
        $end = $period->end;

        // الإيرادُ وضريبتُه من الدفتر — كجملتهما في `summary`، فيساوي مجموعُ الصفوف جملتَها
        $revenue = Ledger::creditByBucket(Ledger::revenueLines($bid, $start, $end, $branchId), $unit);
        $taxes = Ledger::creditByBucket(Ledger::outputTaxLines($bid, $start, $end, $branchId), $unit);
        // حصصُ البوتيكات المقيَّدةُ يومَ البيع — تُردّ إلى المبيعات وتُطرح من صافي الإيراد، كجملتها في `summary`
        $shares = array_map(fn (float $v) => -$v, Ledger::creditByBucket(Ledger::boutiqueShareLines($bid, $start, $end, $branchId), $unit));

        $cogs = Demo::cogsByBucket($bid, $start, $end, $branchId, null, $unit);

        // ويومُ المصروف لا ساعةَ فيه: يقع في أوّل ساعات اليوم
        $expenseBucket = $unit === 'hour' ? "'00'" : Demo::bucketSql('spent_at', $unit);
        // والنشاطُ كلُّه من الدفتر بتاريخ القيد — كجملته في `summary`، فيساوي مجموعُ الصفوف جملتَها
        $expenses = $branchId === null
            ? Ledger::operatingExpensesByBucket($bid, $unit === 'hour' ? "'00'" : Demo::bucketSql('journal_entries.entry_date', $unit), $start, $end)
            : self::bucketSums(
                self::expenses($bid, $start, $end)->where('expenses.branch_id', $branchId)
                    ->selectRaw("{$expenseBucket} as bucket, SUM(amount) as v"),
            );

        if ($branchId !== null) {
            foreach (self::bucketSums(self::shares($bid, $start, $end, $branchId)->selectRaw("{$expenseBucket} as bucket, SUM(a.amount) as v")) as $key => $v) {
                $expenses[$key] = ($expenses[$key] ?? 0.0) + $v;
            }

            // ومرتجعُ البوتيك في عمود يوم دخوله الدفترَ — كجملته في `attributed`
            $returnBucket = $unit === 'hour' ? "'00'" : Demo::bucketSql('booked_at', $unit);
            foreach (self::bucketSums(self::returned($bid, $start, $end, $branchId)->selectRaw("{$returnBucket} as bucket, SUM(amount) as v")) as $key => $v) {
                $expenses[$key] = ($expenses[$key] ?? 0.0) - $v;
            }

            // وما قُيّد للبوتيكات مع فواتيرها في عمود يوم قيده، ويُطرح من عمود ورقته
            $entryBucket = $unit === 'hour' ? "'00'" : Demo::bucketSql('journal_entries.entry_date', $unit);
            foreach (self::bucketSums(self::atSale($bid, $start, $end, $branchId)->selectRaw("{$entryBucket} as bucket, SUM(journal_lines.credit - journal_lines.debit) as v")) as $key => $v) {
                $expenses[$key] = ($expenses[$key] ?? 0.0) + $v;
            }
            $sheetBucket = $unit === 'hour' ? "'00'" : Demo::bucketSql('expenses.spent_at', $unit);
            foreach (self::bucketSums(self::atSaleOnSheets($bid, $start, $end, $branchId)->selectRaw("{$sheetBucket} as bucket, SUM(l.settled_net) as v")) as $key => $v) {
                $expenses[$key] = ($expenses[$key] ?? 0.0) - $v;
            }
            foreach (self::bucketSums(self::itemsAtSaleOnSheets($bid, $start, $end, $branchId)->selectRaw("{$sheetBucket} as bucket, SUM(oi.boutique_accrued) as v")) as $key => $v) {
                $expenses[$key] = ($expenses[$key] ?? 0.0) - $v;
            }
        }

        $rows = [];
        $cursor = $axisStart->copy();
        $first = true;

        while ($cursor->lte($axisEnd)) {
            [$key, $label] = match ($unit) {
                'hour' => [$cursor->format('H'), $cursor->format('H').':00'],
                'month' => [$cursor->format('Y-m'), $cursor->translatedFormat('F Y')],
                default => [$cursor->format('Y-m-d'), $cursor->translatedFormat('l j F')],
            };

            $tax = (float) ($taxes[$key] ?? 0);
            $spent = (float) ($expenses[$key] ?? 0);

            /*
             * والمصروفُ بلا تاريخ يقع في أوّل أعمدة «كل الفترات» — هو فيها
             * ولا يومَ له. وبلا ذلك يُعدّ في الجملة ويغيب عن الصفوف، فلا يساوي
             * مجموعُها جملتَها.
             */
            if ($first && $period->kind === 'all') {
                $spent += (float) ($expenses[''] ?? 0);
            }

            $rows[] = ['key' => $key, 'period' => $label] + self::derive(
                (float) ($revenue[$key] ?? 0) + $tax + (float) ($shares[$key] ?? 0),
                $tax,
                (float) ($cogs[$key] ?? 0),
                $spent,
                (float) ($shares[$key] ?? 0),
            );

            $first = false;
            $cursor = match ($unit) {
                'hour' => $cursor->addHour(),
                'month' => $cursor->addMonthNoOverflow(),
                default => $cursor->addDay(),
            };
        }

        return $rows;
    }

    /**
     * محورُ الزمن ودقّتُه — والعمرُ كلُّه من أوّل حركةٍ في النطاق.
     *
     * @return array{0: string, 1: Carbon, 2: Carbon}
     */
    public static function axis(int $bid, string|ReportingPeriod $range, ?int $branchId = null): array
    {
        $period = Demo::period($range);

        /*
         * وفترةٌ بحدّين — شهرٌ بعينه أو سنةٌ أو نطاق — محورُها حدّاها.
         *
         * والدقّةُ تتبع الطول كما تتبعه الأزرار: يومٌ بالساعات، وما دون
         * شهرين بالأيّام، وما فوقه بالأشهر — اثنا عشر عمودًا لسنةٍ لا
         * ثلاثمئةٍ وخمسةٌ وستّون.
         */
        if (! $period->preset && $period->kind !== 'all' && $period->start !== null && $period->end !== null) {
            $last = $period->end->copy()->subDay();
            $days = (int) round($period->start->diffInDays($period->end));

            return match (true) {
                $days <= 1 => ['hour', $period->start->copy(), $period->start->copy()->setTime(23, 0)],
                $days <= 62 => ['day', $period->start->copy(), $last->startOfDay()],
                default => ['month', $period->start->copy()->startOfMonth(), $last->startOfMonth()],
            };
        }

        return match ($period->kind) {
            'today' => ['hour', now()->startOfDay(), now()->startOfDay()->setTime(23, 0)],
            'week' => ['day', now()->startOfWeek(Demo::WEEK_START)->startOfDay(), now()->endOfWeek(Demo::WEEK_END)->startOfDay()],
            'year' => ['month', now()->startOfYear(), now()->endOfYear()->startOfMonth()],
            'all' => ['month', self::firstMonth($bid, $branchId), now()->startOfMonth()],
            default => ['day', now()->startOfMonth(), now()->endOfMonth()->startOfDay()],
        };
    }

    /** أوّلُ شهرٍ فيه بيعٌ أو إيرادٌ أو مصروفٌ في النطاق — أو هذا الشهر */
    private static function firstMonth(int $bid, ?int $branchId): Carbon
    {
        $order = self::orders($bid, null, null, $branchId)->min('ordered_at');
        $revenue = Ledger::revenueLines($bid, null, null, $branchId)->min('journal_entries.entry_date');
        // وأوّلُ مصروفٍ من مصدره: الدفترُ للنشاط كلِّه، والجدولُ للفرع
        $expense = $branchId === null
            ? Ledger::operatingExpenseLines($bid)->min('journal_entries.entry_date')
            : self::expenses($bid, null)->min('spent_at');

        $dates = array_filter([$order, $revenue, $expense]);
        $first = $dates === [] ? now() : Carbon::parse(min(array_map(fn ($d) => Carbon::parse($d)->toDateTimeString(), $dates)));

        return $first->copy()->startOfMonth()->min(now()->startOfMonth());
    }

    /** @return array<string, float> */
    private static function bucketSums($query): array
    {
        return $query->groupBy('bucket')->get()
            ->mapWithKeys(fn ($r) => [(string) $r->bucket => (float) $r->v])->all();
    }
}
