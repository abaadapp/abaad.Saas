<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\BankStatementLine;
use App\Models\Branch;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Expense;
use App\Models\Order;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Season;
use App\Models\StockAdjustment;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * بياناتُ التقارير — لكلّ تقريرٍ مؤشّراتُه وصفوفُه ومنتقياتُه.
 *
 * وكان لكلٍّ من هذه بطاقةٌ في الفهرس تقود إلى **شاشة قسمه**: «تقرير الطلبات»
 * يفتح شاشة إدارة الطلبات، وفيها زرُّ تعديلٍ وزرُّ حذف. فمن دخل ليقرأ وجد
 * نفسه في موضع الكتابة — والتقرير قراءةٌ لا إدارة.
 *
 * وأثقلُ من ذلك أنّ شاشة القسم لا تُجيب سؤال التقرير: لا فترةَ تُختار، ولا
 * مؤشّراتٍ تُقرأ بنظرة، ولا مجاميعَ في أسفل عمود. جدولُ إدارةٍ لا تقرير.
 *
 * فصار لكلٍّ بياناتُه هنا: مصدرٌ واحد يقرؤه المتحكّم، ويُختبر بلا شاشة.
 */
class ReportData
{
    /**
     * سقفُ الصفوف في أيّ تقرير.
     *
     * ويُقال على الشاشة حين يُبلَغ لا يُخفى: جدولٌ مبتورٌ بلا ما يقول ذلك
     * يُقرأ على أنه كلّ ما في المتجر، ويُبنى عليه قرار.
     */
    public const LIMIT = 500;

    /**
     * سقفُ الصفوف الآن — `LIMIT` للشاشة، ولا سقفَ للتصدير (`uncapped`).
     *
     * الشاشةُ تعرض خمسمئةً وتقول إنّها مبتورة؛ والملفُّ وعدُه «كلُّ ما طابق»:
     * كان يُقصّ عند الخمسمئة نفسها بصمت، ومحاسبٌ يجمع عمودًا مبتورًا لا يعرف
     * أنّه مبتور. والملفُّ الآن بلا سقف بصيغه الثلاث: Excel وCSV يُكتبان صفًّا
     * صفًّا، وPDF يحمل الكلَّ أو يُرفض برسالة (`Exports\PdfRows`).
     */
    private static ?int $cap = self::LIMIT;

    /**
     * يقرأ التقرير بلا سقف الشاشة — لملفّات التصدير كلِّها.
     *
     * @template T
     *
     * @param  callable(): T  $read
     * @return T
     */
    public static function uncapped(callable $read): mixed
    {
        $previous = self::$cap;
        self::$cap = null;

        try {
            return $read();
        } finally {
            self::$cap = $previous;
        }
    }

    /** السقفُ عددًا يُمرَّر إلى `limit()` و`take()` */
    private static function cap(): int
    {
        return self::$cap ?? PHP_INT_MAX;
    }

    /**
     * الفترةُ التي تقرؤها الدالّة — من `_period` إن مُرّرت، وإلّا من `range`.
     *
     * `ReportPageController` و`ReportDownloadController` يقرآن الرابطَ مرّةً
     * (`ReportingPeriod::fromQuery`) ويمرّرانها هنا في `_period`. ومن يقرأ
     * هذه الدوالّ بـ`['range' => 'month']` — اللوحةُ والنُّسخُ والاختبارات —
     * يجد الزرَّ السريع نفسَه: البدايةُ نفسُها بلا نهاية، كما كانت.
     */
    private static function period(array $filters, string $default = 'month'): ReportingPeriod
    {
        $period = $filters['_period'] ?? null;

        return $period instanceof ReportingPeriod
            ? $period
            : ReportingPeriod::preset(is_string($filters['range'] ?? null) ? $filters['range'] : $default);
    }

    /**
     * مدّةٌ بحدّين في رأس الملفّ — وباسمها إن كان لها اسم.
     *
     * «سبتمبر 2025 (2025-09-01 → 2025-09-30)»: الاسمُ يُقرأ والحدّان يُتحقَّق
     * منهما. والمدّةُ المخصّصة والزرُّ السريع بحدّيهما كما كانا. و«كل
     * الفترات» بلا حدّين تُكتب باسمها وحده.
     */
    private static function datesLabel(array $filters, ?string $from, ?string $to): string
    {
        $period = $filters['_period'] ?? null;

        if ($from === null || $to === null) {
            return $period instanceof ReportingPeriod ? $period->label() : __('كل الفترات');
        }

        $dates = $from.' → '.$to;

        return $period instanceof ReportingPeriod && ! $period->preset && $period->kind !== 'custom'
            ? $period->label().' ('.$dates.')'
            : $dates;
    }

    /** قيمةُ منتقًى إن كانت غير فارغة — و«الكل» ليست قيمة */
    private static function pick(array $filters, string $key): ?string
    {
        $value = $filters[$key] ?? null;

        return is_string($value) && $value !== '' ? $value : null;
    }

    /** صفوفٌ مع خبرِ بترها */
    private static function capped(Collection $rows, int $total): array
    {
        return [
            'rows' => $rows->values()->all(),
            'truncated' => $total > self::cap() ? ['shown' => $rows->count(), 'total' => $total] : null,
        ];
    }

    private static function branchOptions(int $bid): array
    {
        return Branch::where('business_id', $bid)->orderBy('id')
            ->get(['id', 'name'])->map(fn ($b) => ['value' => (string) $b->id, 'label' => $b->name])->all();
    }

    private static function categoryOptions(int $bid): array
    {
        return Category::where('business_id', $bid)->orderBy('name')
            ->get(['id', 'name', 'name_en'])->map(fn ($c) => ['value' => (string) $c->id, 'label' => CategoryName::display($c->name, $c->name_en, app()->getLocale())])->all();
    }

    /* ==================== ضريبة القيمة المضافة ==================== */

    /**
     * إقرارُ ضريبة القيمة المضافة — ما حصّلتَه وما دفعتَه، والفرقُ المستحقّ.
     *
     * والوعاء يُقرأ من حيث حُسبت الضريبة نفسها: `subtotal - discount`، وهو
     * ما مرّ على `PosController::taxFor` بالضبط. ولو قيس بـ`total - tax`
     * لَدخلت رسومُ التوصيل في الوعاء وهي لم تُضرَّب أصلًا، فيخرج رقمٌ لا
     * تُصدّقه الضريبةُ المحصّلة بجواره.
     *
     * ورسومُ التوصيل تُعرض في عمودها لهذا السبب: النظام لا يفرض عليها ضريبة،
     * فمن كانت جهتُه الضريبية ترى غير ذلك يجب أن يراها مفصولةً لا مذابةً في
     * رقمٍ يظنّه صحيحًا.
     *
     * وضريبةُ المدخلات من **سندات المورّدين** لا من تقديرٍ بالنسبة: كانت
     * تُقدَّر بضرب إجمالي أوامر الشراء في النسبة (انظر `Demo::vatReport`)،
     * وذاك رقمٌ مخترَع — أمرُ شراءٍ ليس فاتورةً ضريبية، ولا كلُّ مورّدٍ
     * مسجَّل. والسند يحمل ضريبتَه مكتوبةً كما أصدرها المورّد.
     */
    public static function vat(int $bid, array $filters): array
    {
        $period = self::period($filters);

        // والسنداتُ بيومها: `issued_at` تاريخٌ بلا ساعة — والحدّان نفسُهما
        $orders = $period->bound(Order::where('business_id', $bid)->sold(), 'ordered_at');
        $invoices = $period->bound(SupplierInvoice::where('business_id', $bid), 'issued_at', date: true);

        $sold = (clone $orders)->get(['ordered_at', 'subtotal', 'discount', 'tax', 'delivery_fee']);

        /*
         * وضريبةُ المدخلات من السندات **المعتمَدة** وحدها.
         *
         * كان الإقرار يجمع كلَّ سندٍ في الجدول أيًّا كانت حاله. فسندٌ رُفض —
         * والرفضُ لا قيدَ له — أو أُلغي — والإلغاءُ يعكس قيدَه — تبقى ضريبتُه
         * مخصومةً في الإقرار: يُخصَم ما لا يُملَك خصمُه، وهي مخالفةٌ لا
         * يكتشفها التاجر إلا عند التدقيق.
         *
         * والمعلَّقُ لا يُخصَم أيضًا — والدفترُ لا يعرفه: الذمّةُ لا تُقيَّد
         * إلا بالاعتماد، فخصمُ ضريبته يجعل الإقرارَ يسبق الدفتر. ويُقال عددُه
         * وضريبتُه على الشاشة كي لا يُقرأ الرقمُ ناقصًا بلا سبب.
         */
        $bought = (clone $invoices)->where('approval_status', SupplierInvoices::APPROVED)
            ->get(['id', 'issued_at', 'subtotal', 'tax']);

        /*
         * ═══ والمخصومُ ما رحّله الدفتر إلى «ضريبة المدخلات»، لا المكتوبُ على السند ═══
         *
         * السندُ يحمل ضريبةَ المورّد مكتوبةً أيًّا كان حالُ المتجر. لكنّ الاعتمادَ
         * يسأل `Vat::enabled` يومَه: متجرٌ غير مسجَّلٍ تدخل الضريبةُ في كلفة
         * بضاعته ولا يُقيَّد منها شيءٌ في 1250 (`SupplierInvoices::approve`).
         * فكان الإقرارُ يخصم ما لا يملك المتجرُ خصمَه، ويخالف الدفترَ بالفرق.
         * فيُقرأ لكلّ سندٍ ما رُحّل منه فعلًا — وعكسُه إن أُلغي يُنقصه.
         *
         * وسندٌ معتمَدٌ لا قيدَ له أصلًا (سبق الدفترَ) لا يقول الدفترُ عنه
         * شيئًا، فتبقى ضريبتُه المكتوبة كما كانت.
         */
        $posted = self::postedInputTax($bid, $bought->pluck('id'));

        // والمعلَّقُ يُذكر بضريبته متى كانت ستُخصم عند اعتماده — لا والضريبةُ مطفأة
        $waiting = Vat::enabled($bid)
            ? (clone $invoices)->where('approval_status', SupplierInvoices::PENDING)->get(['tax'])
            : collect();

        /*
         * الصفوف شهريّة لا يوميّة.
         *
         * والإقرار في عُمان يُقدَّم ربعَ سنويّ، فمن اختار «السنة» يجمع ثلاثةَ
         * أسطرٍ بعينها ويقرأ رُبعَه. واليوميُّ يعطيه ثلاثمئة سطرٍ لا يجمع
         * منها شيئًا.
         */
        $months = [];

        foreach ($sold as $order) {
            $key = optional($order->ordered_at)->format('Y-m') ?? '—';
            $months[$key] ??= self::vatRow($key);
            $months[$key]['taxable'] += (float) $order->subtotal - (float) $order->discount;
            $months[$key]['output'] += (float) $order->tax;
            $months[$key]['delivery'] += (float) $order->delivery_fee;
        }

        /*
         * ═══ وفواتيرُ العملاء اليدويّة وإشعاراتُ الدائن — من قيودها ═══
         *
         * الطلباتُ وحدها كانت تُسقطها: فاتورةٌ يدويّةٌ بلا طلب تُرحِّل ضريبتَها
         * في «ضريبة مستحقّة» (`CustomerInvoices::post`) ولا يراها الإقرار،
         * وإشعارُ الدائن يُنقصها ولا يُنقص الإقرار. فيفترق الإقرارُ عن الدفتر
         * بضريبةٍ مستحقّةٍ لم تُعلَن.
         *
         * وتُقرأ من الدفتر لا من الأوراق (`CustomerInvoices::ledgerLines`):
         * الفاتورةُ يومَ إصدارها، والإشعارُ يومَه، وإلغاءُ الفاتورة عكسٌ في
         * يومه — كما يقرؤها `Ledger::outputTax`. والفاتورةُ المولودة من طلبٍ
         * لا قيدَ لها، فلا تُعدّ ثانيةً بعد طلبها.
         *
         * والوعاءُ سطرُ الإيراد في القيد نفسه: «المبيعات» دائنٌ بالصافي بعد
         * الخصم، و«مردودات المبيعات» مدينٌ بصافي الإشعار.
         */
        $documents = $period->bound(CustomerInvoices::ledgerLines($bid), 'je.entry_date', date: true)
            ->where(fn ($q) => $q->where('a.system_key', 'tax_payable')->orWhere('a.type', Ledger::REVENUE_TYPE))
            ->get(['je.entry_date', 'a.system_key', 'journal_lines.credit', 'journal_lines.debit']);

        foreach ($documents as $line) {
            $key = substr((string) $line->entry_date, 0, 7);
            $months[$key] ??= self::vatRow($key);
            $net = (float) $line->credit - (float) $line->debit;

            if ($line->system_key === 'tax_payable') {
                $months[$key]['output'] += $net;
            } else {
                $months[$key]['taxable'] += $net;
            }
        }

        foreach ($bought as $invoice) {
            $key = optional($invoice->issued_at)->format('Y-m') ?? '—';
            $months[$key] ??= self::vatRow($key);
            $months[$key]['purchases'] += (float) $invoice->subtotal;
            $months[$key]['input'] += $posted[$invoice->id] ?? (float) $invoice->tax;
        }

        krsort($months);

        $rows = collect($months)->map(function ($row) {
            foreach (['taxable', 'output', 'delivery', 'purchases', 'input'] as $key) {
                $row[$key] = round($row[$key], 3);
            }

            $row['due'] = round($row['output'] - $row['input'], 3);

            return $row;
        })->values();

        $output = round((float) $rows->sum('output'), 3);
        $input = round((float) $rows->sum('input'), 3);

        return array_merge(self::capped($rows, $rows->count()), [
            'summary' => [
                'taxable' => round((float) $rows->sum('taxable'), 3),
                'output' => $output,
                'purchases' => round((float) $rows->sum('purchases'), 3),
                'input' => $input,
                'delivery' => round((float) $rows->sum('delivery'), 3),
                /*
                 * والصافي قد يكون سالبًا — وهو ليس خطأً.
                 *
                 * موسمٌ اشترى فيه التاجر أكثر ممّا باع يجعل مدخلاته أكبر من
                 * مخرجاته، فيكون له رصيدٌ **مستردّ** لا مبلغٌ يدفعه. وعرضُه
                 * صفرًا أو بقيمةٍ مطلقة يجعله يدفع ما لا يجب.
                 */
                'due' => round($output - $input, 3),
                // ما ينتظر الاعتماد: يُقال ولا يُخصَم — انظر أعلاه
                'pending' => $waiting->count(),
                'pendingTax' => round((float) $waiting->sum('tax'), 3),
                'rate' => (float) (Demo::vatSettings()['rate'] ?? 0),
                'number' => (string) (Demo::vatSettings()['number'] ?? ''),
            ],
            'options' => [],
        ]);
    }

    /**
     * ضريبةُ المدخلات التي رحّلها الدفترُ لكلّ سند مورّد: سندٌ ← مبلغ.
     *
     * من سطور «ضريبة المدخلات» (`tax_input`) في قيود السند نفسه — اعتمادُه
     * وعكسُه إن أُلغي (العكسُ يحمل مصدرَ أصله). ومن دفتر هذا المتجر وحده.
     * وكلُّ سندٍ له قيدٌ يُذكر ولو بصفر: صفرٌ قاله الدفتر، والغائبُ لم يقل.
     *
     * وسندٌ اعتُمد قبل 2026-09-19 (42c2ccea) رحّل ضريبتَه مدينةً على «ضريبة
     * مستحقّة» (`tax_payable`) لا على حسابها — فهي في الدفتر، تُنقص المستحقَّ
     * مباشرة. فتُقرأ من الحسابين، وإلّا سقطت من الإقرار ضريبةٌ رحّلها الدفتر.
     *
     * @param  Collection<int, int>  $ids
     * @return array<int, float>
     */
    private static function postedInputTax(int $bid, Collection $ids): array
    {
        if ($ids->isEmpty()) {
            return [];
        }

        return DB::table('journal_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('journal_entries.business_id', $bid)
            ->where('accounts.business_id', $bid)
            ->where('journal_entries.posted', true)
            ->where('journal_entries.sourceable_type', SupplierInvoice::class)
            ->whereIn('journal_entries.sourceable_id', $ids->all())
            ->groupBy('journal_entries.sourceable_id')
            ->selectRaw("journal_entries.sourceable_id as invoice_id, sum(case when accounts.system_key in ('tax_input', 'tax_payable') then journal_lines.debit - journal_lines.credit else 0 end) as tax")
            ->pluck('tax', 'invoice_id')
            ->map(fn ($tax) => round((float) $tax, 3))
            ->all();
    }

    /** صفُّ شهرٍ فارغ — والاسم يُقرأ بالعربية لا «2026-08» */
    private static function vatRow(string $key): array
    {
        return [
            'id' => $key,
            'month' => $key === '—' ? '—' : Carbon::createFromFormat('Y-m', $key)->translatedFormat('F Y'),
            'taxable' => 0.0,
            'output' => 0.0,
            'delivery' => 0.0,
            'purchases' => 0.0,
            'input' => 0.0,
            'due' => 0.0,
        ];
    }

    /* ============================ وسائل الدفع ============================ */

    public static function payments(int $bid, array $filters): array
    {
        $methods = Demo::paymentMethods(self::period($filters), $bid);

        $rows = collect($methods)->map(fn ($m) => [
            'id' => $m['key'],
            'name' => $m['name'],
            'total' => round((float) $m['total'], 3),
            'count' => (int) $m['count'],
            'percent' => (int) $m['percent'],
        ])->sortByDesc('total')->values();

        $top = $rows->first();

        return array_merge(self::capped($rows, $rows->count()), [
            'summary' => [
                'total' => round((float) $rows->sum('total'), 3),
                'count' => (int) $rows->sum('count'),
                // «النشطة» ما تحرّك منها فعلًا: عددُ الصفوف ثابتٌ مهما كان في الدرج
                'active' => $rows->where('count', '>', 0)->count(),
                'topName' => ($top['count'] ?? 0) > 0 ? $top['name'] : null,
                'topTotal' => ($top['count'] ?? 0) > 0 ? $top['total'] : 0.0,
            ],
            'options' => [],
        ]);
    }

    /* =========================== أداء الموظفين =========================== */

    public static function staff(int $bid, array $filters): array
    {
        $rows = collect(Demo::staffPerformance(self::period($filters), $bid));
        $total = (float) $rows->sum('sales');

        /*
         * المتوسّط على من باع لا على من في الكشف: قسمةُ المبيعات على الجميع
         * تُظهر البائعين أضعف ممّا هم كلّما كبر عدد غير البائعين.
         */
        $sellers = $rows->where('orders', '>', 0)->values();

        return array_merge(self::capped($rows, $rows->count()), [
            'summary' => [
                'total' => round($total, 3),
                'staff' => $rows->count(),
                'sellers' => $sellers->count(),
                'average' => $sellers->count() > 0 ? round($total / $sellers->count(), 3) : 0.0,
                'topName' => $sellers->first()['name'] ?? null,
                'topSales' => $sellers->first()['sales'] ?? 0.0,
            ],
            'options' => [],
        ]);
    }

    /* ====================== العملاء الأكثر إنفاقًا ====================== */

    public static function customers(int $bid, array $filters): array
    {
        $period = self::period($filters);

        // سقفٌ يُقال على الشاشة لا يُخفى: قائمةُ «الأكثر إنفاقًا» مبتورةٌ عمدًا
        $limit = 50;
        $spend = collect(Demo::customerSpend($period, $bid));
        $rows = $spend->take($limit)->values()->map(fn ($c, $i) => ['id' => $i + 1] + $c);

        /*
         * والبطاقاتُ على كلّ من اشترى في الفترة — لا على الخمسين.
         *
         * كانت تُجمع من صفوف الجدول: «إجمالي الإنفاق» يُقرأ إنفاقَ العملاء
         * كلِّهم وهو إنفاقُ أعلاهم وحدهم، و«عملاء اشتروا» لا يتجاوز خمسين
         * أبدًا. وهي الآن من القائمة نفسِها بلا حدّ (`Demo::customerSpend`):
         * الطلباتُ وفواتيرُ العملاء اليدويّة ناقصًا إشعاراتِ الدائن — ومن
         * لم يُحسب له في الفترة إلا إشعارٌ لم «يشترِ» فيها.
         */
        $total = (float) $spend->sum('total');
        $orders = (int) $spend->sum('orders');
        $all = (object) ['n' => $spend->where('orders', '>', 0)->count()];

        return array_merge(self::capped($rows, $rows->count()), [
            'limit' => $limit,
            'summary' => [
                'total' => round($total, 3),
                'customers' => (int) ($all->n ?? 0),
                'orders' => $orders,
                'average' => $orders > 0 ? round($total / $orders, 3) : 0.0,
            ],
            'options' => [],
        ]);
    }

    /* ========================== تحليلات الهالك ========================== */

    /**
     * الهالك — ستُّ قراءاتٍ على الصفوف نفسها، لا جدولٌ واحد.
     *
     * ومرشّحاتُه مدّةٌ بحدّين لا فترةً مسمّاة: الشاشة تقارن المدّة بسابقتها،
     * والمقارنةُ تفقد معناها بلا حدّين. فتُقرأ `from` و`to` كما تقرؤهما
     * الشاشة بالضبط — انظر WasteAnalyticsController — فلا يخرج الملفّ بمدّةٍ
     * غير التي كانت معروضة.
     */
    public static function waste(int $bid, array $filters): array
    {
        // و«كل الفترات» (`_period` بلا بداية) بلا حدّين — لا شهرٌ إلى اليوم
        $all = ($filters['_period'] ?? null) instanceof ReportingPeriod && $filters['_period']->start === null;

        $scope = [
            'from' => $all ? null : ($filters['from'] ?? now()->startOfMonth()->toDateString()),
            'to' => $all ? null : ($filters['to'] ?? now()->toDateString()),
            'branch_id' => $filters['branch_id'] ?? null,
            'category_id' => $filters['category_id'] ?? null,
            'product_id' => $filters['product_id'] ?? null,
            'reason' => $filters['reason'] ?? null,
        ];

        $totals = Waste::totals($bid, $scope);

        return [
            'sections' => [
                'بالصنف' => Waste::groupedBy($bid, 'product', $scope),
                'بالقسم' => Waste::groupedBy($bid, 'category', $scope),
                'بالفرع' => Waste::groupedBy($bid, 'branch', $scope),
                'بالسبب' => Waste::groupedBy($bid, 'reason', $scope),
                'عبر الزمن' => Waste::overTime($bid, $scope),
                'مقابل الاستهلاك' => Waste::versusConsumption($bid, $scope),
            ],
            'summary' => [
                'count' => $totals['count'],
                'quantity' => $totals['quantity'],
                'value' => $totals['value'],
            ],
            // مدّةٌ بحدّين تُكتب في الترويسة: ورقةٌ لا تقول مدّتها تُقرأ على أنها العمر كلّه
            'periodLabel' => self::datesLabel($filters, $scope['from'], $scope['to']),
            'rows' => [],
            'truncated' => null,
            'options' => [],
        ];
    }

    /* ========================== الحركة المالية ========================== */

    public static function finance(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $method = self::pick($filters, 'method');
        $type = self::pick($filters, 'type');

        /*
         * ورمزُ السند مُرشِّحٌ كغيره.
         *
         * الجدول يعرض عمود «السند» ولا سبيل إلى طلب سندٍ بعينه: من معه
         * «TRX-000412» كان يقلّب صفحات الدفتر بعينه. وهو الوجهة التي يقود
         * إليها بحثُ الشريط العلوي حين يُكتب رمزُ معاملة — فبلا هذا يقع
         * الرابط في أوّل الدفتر ويترك صاحبه يفتّش.
         *
         * والبيان معه: من يتذكّر «إيجار المحل» ولا يتذكّر رمزه يجدها بها.
         */
        $search = self::pick($filters, 'q');

        $base = $period->bound(Transaction::where('business_id', $bid), 'occurred_at')
            ->when($method, fn ($q) => $q->where('method', $method))
            ->when($type, fn ($q) => $q->where('type', $type))
            ->when($search, fn ($q) => $q->where(fn ($w) => $w
                ->where('reference', Search::like(), '%'.$search.'%')
                ->orWhere('description', Search::like(), '%'.$search.'%')));

        /*
         * والفاتورة الملغاة تخرج من المجموع وتبقى في الجدول موسومة.
         *
         * هكذا تقرؤها شاشةُ «الحركة المالية» ومعها ملخّصُ المالية — وكان
         * التقريرُ يقرأ الجدول نفسه بلا هذا الشرط. فيقرأ التاجر عن الفترة
         * الواحدة «الدخل ١٠٠٠» في التقرير و«١٠٠» في الشاشة، ولا شيء يقول
         * أيّهما الصحيح. ومالٌ لم يُقبض لا يُجمع، وسجلٌّ وقع لا يُمحى —
         * انظر Transaction::scopeNotCancelled.
         */
        $live = (clone $base)->notCancelled();

        /*
         * والتحويلُ بين الصندوق والبنك لا دخلٌ ولا صرف.
         *
         * مالٌ انتقل من جيبٍ إلى جيبٍ للتاجر نفسه، وصفُّه نوعُه «تحويل». وكان
         * كلُّ ما ليس «دخلًا» يُجمع في المدفوعات، فإيداعُ ٥٠ من الدرج في البنك
         * يُقرأ ٥٠ دفعها التاجر وصافيًا ناقصًا بها. يبقى في الجدول ولا يُجمع —
         * كما تفعل شاشةُ «الحركة المالية».
         */
        $income = (float) (clone $live)->where('type', 'دخل')->sum('amount');
        $outgo = (float) (clone $live)->whereNotIn('type', ['دخل', 'تحويل'])->sum('amount');
        $total = (clone $base)->count();

        $rows = (clone $base)->with('order:id,status')
            ->orderByDesc('occurred_at')->orderByDesc('id')->limit(self::cap())->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'reference' => $t->reference,
                'description' => $t->description,
                'method' => $t->method,
                'type' => $t->type,
                'amount' => round((float) $t->amount, 3),
                'at' => optional($t->occurred_at)->format('Y-m-d'),
                // تُوسم في الجدول كما تُوسم في الشاشة: خرجت من المجموع وبقيت
                'cancelled' => $t->isCancelled(),
            ]);

        return array_merge(self::capped($rows, $total), [
            'summary' => [
                'income' => round($income, 3),
                'outgo' => round($outgo, 3),
                // الصافي يُقال ولا يُترك للطرح في رأس القارئ
                'net' => round($income - $outgo, 3),
                'count' => $total,
            ],
            'options' => [
                'methods' => collect(Transaction::where('business_id', $bid)->distinct()->pluck('method'))
                    ->filter()->values()->map(fn ($m) => ['value' => $m, 'label' => $m])->all(),
                'types' => collect(Transaction::where('business_id', $bid)->distinct()->pluck('type'))
                    ->filter()->values()->map(fn ($t) => ['value' => $t, 'label' => $t])->all(),
            ],
        ]);
    }

    /* ============================ المصروفات ============================ */

    public static function expenses(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $type = self::pick($filters, 'type');
        $status = self::pick($filters, 'status');

        // `spent_at` تاريخٌ بلا ساعة
        $base = $period->bound(Expense::where('business_id', $bid)->notPayroll(), 'spent_at', date: true)
            ->when($type, fn ($q) => $q->where('type', $type))
            ->when($status, fn ($q) => $q->where('status', $status));

        $total = (float) (clone $base)->sum('amount');
        $count = (clone $base)->count();

        /*
         * والمسجَّلُ غيرُ المدفوع — وكلاهما غيرُ المصروف التشغيليّ.
         *
         * كانت بطاقةٌ واحدة «إجمالي المصروفات» تجمع كلَّ سجلٍّ بأيّ حالة،
         * فتُقرأ على أنّها ما خرج من المال، وعلى أنّها ما يُطرح من صافي
         * الربح — وليست هذه ولا تلك. فيُفصل المدفوعُ عمّا لم يُدفع بقاعدة
         * النظام نفسها: المدفوعُ `Expense::PAID`، وما سواه التزامٌ لم يخرج
         * (انظر `CostsAndLosses` — `status != PAID`). والصافي في دفتر الأستاذ.
         */
        $paid = (float) (clone $base)->where('status', Expense::PAID)->sum('amount');

        $byType = (clone $base)->selectRaw('type, SUM(amount) as s, COUNT(*) as c')
            ->groupBy('type')->orderByDesc('s')->get();

        $rows = (clone $base)->orderByDesc('spent_at')->orderByDesc('id')->limit(self::cap())->get()
            ->map(fn ($e) => [
                'id' => $e->id,
                'type' => $e->type,
                'description' => $e->description,
                'method' => $e->method,
                'status' => $e->status,
                'amount' => round((float) $e->amount, 3),
                'at' => optional($e->spent_at)->format('Y-m-d'),
            ]);

        return array_merge(self::capped($rows, $count), [
            'summary' => [
                'total' => round($total, 3),
                'paid' => round($paid, 3),
                'unpaid' => round($total - $paid, 3),
                'count' => $count,
            ],
            'byType' => $byType->map(fn ($r) => [
                'label' => $r->type,
                'value' => round((float) $r->s, 3),
                'count' => (int) $r->c,
            ])->all(),
            // ما اختير يُكتب في رأس الملفّ — ورقةٌ مرشَّحةٌ بلا ما يقول ذلك تُقرأ على أنّها الكلّ
            'activeFilters' => array_filter([__('النوع') => $type, __('الحالة') => $status]),
            'note' => __('هذا التقرير يعرض سجلات المصروفات، أما المصروف التشغيلي المستخدم في صافي الربح فيُقرأ من دفتر الأستاذ.'),
            'options' => [
                'types' => collect(Expense::where('business_id', $bid)->distinct()->pluck('type'))
                    ->filter()->values()->map(fn ($t) => ['value' => $t, 'label' => $t])->all(),
                // الحالاتُ المكتوبةُ فعلًا في سجلّات النشاط — لا قائمةٌ مخترَعة
                'statuses' => collect(Expense::where('business_id', $bid)->distinct()->pluck('status'))
                    ->filter()->sort()->values()->map(fn ($v) => ['value' => $v, 'label' => __($v)])->all(),
            ],
        ]);
    }

    /* ======================== التكاليف والخسائر ======================== */

    /**
     * التكاليفُ والخسائر — من دفتر الأستاذ وحده (`CostsAndLosses`).
     *
     * ومصدرٌ واحد للشاشة والملفّات الثلاثة: الملخّصُ والفئاتُ وصفوفُ الحسابات
     * تُبنى هنا، والملفُّ يقرأ `rows` و`summary` كما تقرؤهما الشاشة. والنطاقُ
     * يُقرأ بمن طلب — فمن قُيِّد بفرعٍ لا يُنزِّل غيرَه.
     */
    public static function costs(int $bid, array $filters): array
    {
        $scope = CostsAndLosses::scope($bid, $filters, auth()->user());
        $report = CostsAndLosses::report($bid, $scope);

        $branch = $scope['branch_id'] !== null
            ? Branch::withTrashed()->whereKey($scope['branch_id'])->value('name')
            : null;

        $allowed = CostsAndLosses::allowedBranches($bid, auth()->user());

        /*
         * واسمُ النطاق ما قُرئ فعلًا — لا «النشاط بالكامل» لمن حُصر في فروعه.
         *
         * المقيَّدُ بلا فرعٍ مختار يقرأ فروعَه وحدها (`CostsAndLosses::scope`)،
         * بلا قيود النشاط العامّة. فكانت أرقامُه أرقامَ فروعه والترويسةُ —
         * على الشاشة وفي الملفّ — تقول «النشاط بالكامل». الاسمُ وحده يتغيّر
         * هنا؛ ما يُقرأ هو هو.
         */
        $scopeName = match (true) {
            $branch !== null => __('فرع :name', ['name' => $branch]),
            $allowed !== null => __('فروعي'),
            default => __('النشاط بالكامل'),
        };

        // صفوفُ الملفّ: حسابٌ في فئته، بترتيب الجدول على الشاشة
        $rows = [];
        foreach ($report['categories'] as $category) {
            foreach ($category['rows'] as $row) {
                $rows[] = ['category_label' => $category['label']] + $row;
            }
        }

        return $report + [
            'rows' => $rows,
            'truncated' => null,
            'scope' => [
                'from' => $scope['from'],
                'to' => $scope['to'],
                'branch_id' => $scope['branch_id'],
                'category' => $scope['category'],
                'name' => $scopeName,
                'restricted' => $allowed !== null,
                'previous' => CostsAndLosses::previous($scope),
            ],
            'reconciliation' => CostsAndLosses::reconciliation($bid, $scope),
            // المدّةُ والنطاقُ في ترويسة كلّ ملفّ — ورقةُ فرعٍ لا تُقرأ ورقةَ متجر
            'periodLabel' => self::datesLabel($filters, $scope['from'], $scope['to']).' — '.$scopeName,
            'options' => [
                'branches' => Branch::where('business_id', $bid)
                    ->when($allowed !== null, fn ($q) => $q->whereIn('id', $allowed))
                    ->orderBy('id')->get(['id', 'name'])
                    ->map(fn ($b) => ['value' => (string) $b->id, 'label' => $b->name])->all(),
                'categories' => array_map(
                    fn ($key, $label) => ['value' => $key, 'label' => __($label)],
                    array_keys(CostsAndLosses::CATEGORIES),
                    CostsAndLosses::CATEGORIES,
                ),
            ],
        ];
    }

    /* =========================== صافي الربح =========================== */

    /**
     * صافي الربح — للنشاط كلِّه أو لفرعٍ بعينه، والحسابُ في `Profitability`.
     *
     * ═══ ومصدرٌ واحد للشاشة والملفّات الثلاثة ═══
     *
     * الملخّصُ والمقارنةُ والمنحنى والجدولُ تُبنى هنا كلُّها، والشاشةُ تعرضها
     * ولا تحسب شيئًا (لا جمعَ ولا طرحَ ولا نسبة): رقمٌ يُحسب مرّتين يفترق يومًا.
     *
     * ═══ والفرعُ من فروع المتجر — وإلّا فلا تقرير ═══
     *
     * رقمُ فرعٍ لمتجرٍ آخر يُردّ بـ٤٠٤ لا بتقريرٍ فارغ ولا بالنشاط كلِّه: الأوّلُ
     * يقول «لا مبيعات» وهو لم يُسأل، والثاني يُعرض تحت اسمٍ لم يُختر. والمحذوفُ
     * حذفًا ناعمًا يبقى مقروءًا — تاريخُه تاريخُه.
     */
    /*
     * ═══ تقاريرُ المؤسسات عن الفروع — حسابُها في `BranchReports` ═══
     *
     * وهنا بابُها الذي يقرؤه متحكّما الشاشة والتنزيل باسم التقرير.
     */
    public static function branches(int $bid, array $filters): array
    {
        return BranchReports::branches($bid, self::period($filters));
    }

    public static function branchesWeekly(int $bid, array $filters): array
    {
        return BranchReports::weekly($bid, self::pick($filters, 'week'));
    }

    public static function transfers(int $bid, array $filters): array
    {
        return BranchReports::transfers($bid, self::period($filters), self::pick($filters, 'branch_id'), self::pick($filters, 'status'), self::cap());
    }

    public static function profit(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $raw = self::pick($filters, 'branch_id');
        $branch = null;

        if ($raw !== null) {
            $id = filter_var($raw, FILTER_VALIDATE_INT);
            $branch = $id === false ? null
                : Branch::withTrashed()->where('business_id', $bid)->whereKey($id)->first(['id', 'name']);
            abort_if($branch === null, 404);
        }

        $branchId = $branch?->id;

        // الحسابُ نفسُه بحدَّي الفترة — والزرُّ السريع بلا نهايةٍ كما كان
        $summary = Profitability::summary($bid, $period->start, $period->end, $branchId);
        $rows = Profitability::rows($bid, $period, $branchId);

        // والمقارنةُ بما قبلها بالشكل نفسه: سبتمبر بأغسطس، و٢٠٢٤ بـ٢٠٢٣
        $prev = $period->previous();
        $before = $prev ? Profitability::summary($bid, $prev[0], $prev[1], $branchId) : null;

        $scopeName = $branch ? __('فرع :name', ['name' => $branch->name]) : __('النشاط بالكامل');

        /*
         * و«غير الموزّعة» مفتاحٌ في الملخّص دائمًا — وقيمتُه حين تُقال وحدها.
         *
         * للنشاط كلِّه هي من مصروفاته أصلًا، ولفرعٍ بلا عامٍّ غيرِ موزّع لا
         * شيء يُقال: فارغةٌ، والملفُّ لا يطبع بطاقتها (`ReportColumns::WHEN_SET`).
         */
        $card = $summary;
        unset($card['unallocated_count']);
        $card['unallocated'] = $branchId !== null && $summary['unallocated'] > 0 ? $summary['unallocated'] : null;
        $card['scope_name'] = $scopeName;

        return [
            'summary' => $card + ['unallocated_count' => $summary['unallocated_count']],
            'unallocated' => $branchId === null ? null : [
                'amount' => $summary['unallocated'],
                'count' => $summary['unallocated_count'],
            ],
            'scope' => [
                'kind' => $branchId === null ? 'business' : 'branch',
                'branch_id' => $branchId,
                'name' => $scopeName,
            ],
            'comparison' => $before === null ? null : array_map(fn (string $key) => [
                'key' => $key,
                'current' => $summary[$key],
                'previous' => $before[$key],
                // والهامشُ يُقارَن بنقاطٍ مئويّة لا بنسبةٍ من نسبة
                'diff' => $summary[$key] === null || $before[$key] === null
                    ? null
                    : round($summary[$key] - $before[$key], $key === 'margin' ? 1 : 3),
            ], ['net_revenue', 'cogs', 'gross_profit', 'expenses', 'net_profit', 'margin']),
            'series' => [
                'labels' => array_column($rows, 'period'),
                'net_revenue' => array_column($rows, 'net_revenue'),
                'gross_profit' => array_column($rows, 'gross_profit'),
                'net_profit' => array_column($rows, 'net_profit'),
            ],
            'rows' => $rows,
            'truncated' => null,
            // والفترةُ والنطاقُ معًا في ترويسة كلّ ملفّ — ورقةُ فرعٍ لا تُقرأ ورقةَ متجر
            'periodLabel' => $period->label().' — '.$scopeName,
            'options' => [
                'branches' => self::branchOptions($bid),
            ],
        ];
    }

    /* ======================== كشف الحساب البنكي ======================== */

    public static function bank(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $status = self::pick($filters, 'match_status');

        // `date` تاريخُ السطر في الكشف — بلا ساعة
        $base = $period->bound(BankStatementLine::where('business_id', $bid), 'date', date: true)
            ->when($status, fn ($q) => $q->where('match_status', $status));

        $count = (clone $base)->count();

        /*
         * المطابَقُ وغيرُه يُعدّان على الفترة كلّها لا على المنتقى: مؤشّرٌ
         * يتبع المرشّح يصير «غير المطابَق: ٠» كلّما رُشّح على المطابَق —
         * رقمٌ صحيحٌ يقول كذبًا.
         */
        $scope = $period->bound(BankStatementLine::where('business_id', $bid), 'date', date: true);

        $matched = (clone $scope)->where('match_status', BankStatementLine::MATCHED)->count();

        $rows = (clone $base)->orderByDesc('date')->orderByDesc('id')->limit(self::cap())->get()
            ->map(fn ($l) => [
                'id' => $l->id,
                'description' => $l->description,
                'reference' => $l->reference,
                'status' => $l->match_status,
                'amount' => round((float) $l->amount, 3),
                'at' => optional($l->date)->format('Y-m-d'),
            ]);

        return array_merge(self::capped($rows, $count), [
            'summary' => [
                'lines' => (clone $scope)->count(),
                'matched' => $matched,
                'unmatched' => (clone $scope)->count() - $matched,
                'total' => round((float) (clone $scope)->sum('amount'), 3),
            ],
            'options' => [
                'statuses' => collect(BankStatementLine::where('business_id', $bid)->distinct()->pluck('match_status'))
                    ->filter()->values()->map(fn ($s) => ['value' => $s, 'label' => $s])->all(),
            ],
        ]);
    }

    /* ============================= الطلبات ============================= */

    public static function orders(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $status = self::pick($filters, 'status');
        $branch = self::pick($filters, 'branch_id');
        $method = self::pick($filters, 'payment_method');
        $fulfillment = self::fulfillment($filters);

        $base = $period->bound(Order::where('business_id', $bid)->where('is_held', false), 'ordered_at')
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($branch, fn ($q) => $q->where('branch_id', $branch))
            ->when($method, fn ($q) => $q->where('payment_method', $method))
            /*
             * ونوعُ التنفيذ من عموده لا من رسومه.
             *
             * طلبُ توصيلٍ قد يُعفى من رسومه — داخل الحيّ، أو لزبونٍ عزيز —
             * فرسومٌ صفرٌ لا تجعله استلامًا. والعمودُ هو ما كُتب ساعةَ البيع.
             */
            ->when($fulfillment, fn ($q) => $q->where('fulfillment_type', $fulfillment));

        $count = (clone $base)->count();
        // الملغى لا يُحسب في الإيراد — انظر Order::scopeSold
        $sold = (clone $base)->where('status', '!=', Order::CANCELLED);
        $soldSum = (float) (clone $sold)->sum('total');
        $soldCount = (clone $sold)->count();
        $cancelled = (clone $base)->where('status', Order::CANCELLED)->count();

        $rows = (clone $base)->orderByDesc('ordered_at')->orderByDesc('id')->limit(self::cap())->get()
            ->map(fn ($o) => [
                'id' => $o->id,
                'number' => $o->number,
                'customer' => $o->customer_name,
                'branch' => $o->branch,
                'status' => $o->status,
                'method' => $o->payment_method,
                // بيعةُ المنضدة لا نوعَ تنفيذٍ لها — تُكتب شرطةً لا «استلام»
                'fulfillment' => FlowerOrder::fulfillmentLabel($o->fulfillment_type),
                'total' => round((float) $o->total, 3),
                'at' => optional($o->ordered_at)->format('Y-m-d'),
            ]);

        /*
         * ═══ وما في الإجمالي من توصيلٍ وإضافات ═══
         *
         * يُقاس على المُباع وحده — كالإجمالي نفسه — والجدولُ يبقى كما كان:
         * الملغى يظهر فيه موسومًا، ولا يُعدّ توصيلًا تمّ.
         *
         * والرقمان **منه لا فوقه**: `orders.total` يحمل رسومَ التوصيل وثمنَ
         * الإضافات منذ البيع. فتقولهما الشاشةُ «ضمن الإجمالي» — ومن جمعهما
         * عليه عدّهما مرّتين.
         */
        $addons = AddonSales::totals($sold);

        return array_merge(self::capped($rows, $count), [
            'summary' => [
                'count' => $count,
                'total' => round($soldSum, 3),
                // المتوسّط على المُباع لا على الكلّ: الملغى يُنقص المتوسّط بلا أن يُنقص الإيراد
                'average' => $soldCount > 0 ? round($soldSum / $soldCount, 3) : 0.0,
                'cancelled' => $cancelled,
                'delivery' => (clone $sold)->where('fulfillment_type', FlowerOrder::DELIVERY)->count(),
                'pickup' => (clone $sold)->where('fulfillment_type', FlowerOrder::PICKUP)->count(),
                'delivery_fees' => round((float) (clone $sold)->sum('delivery_fee'), 3),
                'addons' => $addons['revenue'],
            ],
            'options' => [
                'statuses' => collect(Order::where('business_id', $bid)->distinct()->pluck('status'))
                    ->filter()->values()->map(fn ($s) => ['value' => $s, 'label' => $s])->all(),
                'branches' => self::branchOptions($bid),
                'methods' => collect(Order::where('business_id', $bid)->distinct()->pluck('payment_method'))
                    ->filter()->values()->map(fn ($m) => ['value' => $m, 'label' => $m])->all(),
                'fulfillments' => FlowerOrder::fulfillmentOptions(),
            ],
        ]);
    }

    /** نوعُ التنفيذ المطلوب — أحدُ الاثنين أو لا شيء؛ وما سواهما لا يُرشَّح به */
    private static function fulfillment(array $filters): ?string
    {
        $value = self::pick($filters, 'fulfillment');

        return in_array($value, FlowerOrder::FULFILLMENT, true) ? $value : null;
    }

    /* ============================ الإضافات ============================ */

    /**
     * ما بيع من الإضافات — على البنود وبنودًا مستقلّة، من لقطة البيع.
     *
     * والطلباتُ تُحصر هنا قبل أن يُلمس بند: المتجرُ والمبيعُ (`sold` — لا
     * معلَّقًا ولا ملغى) والمدّةُ والفرعُ والقناة. ثمّ تُجمع الإضافاتُ من
     * `AddonSales` — الموضعِ الذي يقرأ منه ملخّصُ الطلبات والمبيعات أيضًا.
     */
    public static function addons(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $branch = self::pick($filters, 'branch_id');
        // قناةٌ لا تُعرف تُقرأ «الكل» لا خطأً — كما في ملخّص المبيعات
        $channel = collect(SalesChannel::options())->pluck('value')->contains($filters['channel'] ?? null)
            ? $filters['channel'] : null;

        $orders = SalesChannel::scope(
            $period->bound(Order::where('business_id', $bid)->sold(), 'ordered_at')
                ->when($branch, fn ($q) => $q->where('branch_id', $branch)),
            $channel,
        );

        $totals = AddonSales::totals($orders);
        $rows = collect(AddonSales::rows($orders, self::cap()));

        return array_merge(self::capped($rows, AddonSales::count($orders)), [
            'summary' => $totals + [
                // إجمالي مبيعات الطلبات نفسِها — لتُقرأ الإضافاتُ جزءًا منه لا فوقه
                'sales' => round((float) (clone $orders)->sum('total'), 3),
            ],
            'options' => [
                'branches' => self::branchOptions($bid),
                'channels' => SalesChannel::options(),
            ],
        ]);
    }

    /* ============================ المنتجات ============================ */

    public static function products(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $category = self::pick($filters, 'category_id');

        $products = Product::where('business_id', $bid)
            ->when($category, fn ($q) => $q->where('category_id', $category))
            ->with('category')->get();

        /*
         * المبيعات تُجمع بمعرّف المنتج لا باسمه: صنفان باسمٍ متشابه يندمجان
         * بالاسم، ومنتجٌ أُعيدت تسميته يفقد تاريخه كلّه.
         */
        $sold = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.business_id', $bid)->where('orders.is_held', false)
            ->where('orders.status', '!=', Order::CANCELLED)
            ->tap(fn ($q) => $period->bound($q, 'orders.ordered_at'))
            ->whereNotNull('order_items.product_id')
            ->selectRaw('order_items.product_id as pid, SUM(order_items.quantity) as q, SUM(order_items.total) as s')
            ->groupBy('order_items.product_id')->get()->keyBy('pid');

        $rows = $products->map(function ($p) use ($sold) {
            $hit = $sold->get($p->id);
            $revenue = round((float) ($hit->s ?? 0), 3);
            $units = (int) ($hit->q ?? 0);

            return [
                'id' => $p->id,
                // الصنفُ وقسمُه من الكتالوج الحيّ — بلغة الشاشة، ولا تُخترع ترجمةٌ لما لم يُكتب
                'name' => Demo::ln($p->name, $p->name_en),
                'category' => $p->category ? CategoryName::display($p->category->name, $p->category->name_en, app()->getLocale()) : null,
                'price' => round((float) $p->price, 3),
                'quantity' => (int) $p->quantity,
                'units' => $units,
                'revenue' => $revenue,
                // الربحُ بتكلفة المنتج وقت القراءة — تقديرٌ لا قيدٌ محاسبيّ
                'profit' => round($revenue - $units * (float) $p->cost, 3),
            ];
        })->sortByDesc('revenue');

        $total = $products->count();

        return array_merge(self::capped($rows->take(self::cap()), $total), [
            'summary' => [
                'products' => $total,
                'revenue' => round((float) $rows->sum('revenue'), 3),
                'profit' => round((float) $rows->sum('profit'), 3),
                'sold' => $rows->where('units', '>', 0)->count(),
            ],
            // «الربح التقديري» لا «الربح»: تكلفةُ اليوم لا تكلفةُ يوم البيع — انظر `profit` أعلاه
            'note' => __('يُحسب باستخدام تكلفة المنتج الحالية، لذلك هو تقدير وليس ربحًا محاسبيًا.'),
            'options' => ['categories' => self::categoryOptions($bid)],
        ]);
    }

    /* ======================== المخزون والكميات ======================== */

    public static function inventory(int $bid, array $filters): array
    {
        $category = self::pick($filters, 'category_id');
        $only = self::pick($filters, 'below');

        $products = Product::where('business_id', $bid)
            ->when($category, fn ($q) => $q->where('category_id', $category))
            ->with('category')->orderBy('name')->get();

        /*
         * وما لا رفَّ له (`tracks_stock = false`) يبقى صفًّا بكميّته القديمة —
         * ولا قيمةَ له ولا «تحت الحدّ»: ليس بضاعة. و«تحت الحدّ» قاعدةُ اللوحة
         * نفسُها (`needsStockAlert`): أقلُّ من الحدّ لا يساويه — كان `<=` هنا،
         * فصنفٌ على حدّه «متوفر» على اللوحة و«تحت الحدّ» في التقرير.
         */
        $rows = $products->map(fn ($p) => [
            'id' => $p->id,
            'name' => Demo::ln($p->name, $p->name_en),
            'sku' => $p->sku,
            'category' => $p->category ? CategoryName::display($p->category->name, $p->category->name_en, app()->getLocale()) : null,
            'quantity' => (int) $p->quantity,
            'alert' => (int) $p->alert_qty,
            'cost' => round((float) $p->cost, 3),
            // وأمانةُ البوتيك على الرفّ ولا قيمةَ لها في مال المحلّ (`Boutiques::CONSIGNED_COST`)
            'value' => $p->tracksStock() && ! $p->boutique_id ? round((float) $p->cost * (int) $p->quantity, 3) : 0.0,
            'below' => $p->tracksStock() && (int) $p->quantity < (int) $p->alert_qty,
            'tracked' => $p->tracksStock(),
        ]);

        /*
         * المؤشّرات على المخزون كلّه لا على المرشَّح وحده: من رشّح «تحت
         * الحدّ» يريد أن يعرف كم هي من الكلّ — لا أن يقرأ «١٠٠٪ تحت الحدّ».
         */
        $below = $rows->where('below', true)->count();
        $summary = [
            'items' => $rows->count(),
            'quantity' => (int) $rows->where('tracked', true)->sum('quantity'),
            'value' => round((float) $rows->sum('value'), 3),
            'below' => $below,
            /*
             * والنطاقُ يُقال: النشاطُ كلُّه، مهما كان الفرعُ المختار في الشريط.
             *
             * الكميةُ والتكلفةُ من `products` — رصيدُ النشاط لا رصيدُ فرع —
             * والاستعلامُ لا يرشّح بفرعٍ أصلًا. فمن اختار فرعًا في الشريط ثمّ
             * فتح التقرير كان يقرأ أرقامَ المتجر كلِّه تحت اسم فرعه.
             */
            'scope_name' => __('النشاط بالكامل — كل الفروع'),
        ];

        $shown = $only === '1' ? $rows->where('below', true) : $rows;

        return array_merge(self::capped($shown->take(self::cap()), $shown->count()), [
            'summary' => $summary,
            // رصيدُ اللحظة لا مدّةٌ: «هذا الشهر» في رأس ورقة جردٍ تقول ما ليس فيها
            'periodLabel' => __('الرصيد الحالي'),
            'note' => __('الكميات والقيمة على مستوى النشاط كلّه، ولا تتغيّر باختيار الفرع.'),
            'options' => ['categories' => self::categoryOptions($bid)],
        ]);
    }

    /* =========================== أوامر الشراء =========================== */

    public static function purchases(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $status = self::pick($filters, 'status');
        $supplier = self::pick($filters, 'supplier_id');

        $base = $period->bound(PurchaseOrder::where('business_id', $bid), 'ordered_at')
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($supplier, fn ($q) => $q->where('supplier_id', $supplier));

        $count = (clone $base)->count();
        $total = (float) (clone $base)->sum('total');

        $rows = (clone $base)->orderByDesc('ordered_at')->orderByDesc('id')->limit(self::cap())->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'number' => $p->number,
                'supplier' => $p->supplier_name,
                'status' => $p->status,
                'total' => round((float) $p->total, 3),
                'at' => optional($p->ordered_at)->format('Y-m-d'),
                'received' => optional($p->received_at)->format('Y-m-d'),
            ]);

        return array_merge(self::capped($rows, $count), [
            'summary' => [
                'count' => $count,
                'total' => round($total, 3),
                'received' => (clone $base)->whereNotNull('received_at')->count(),
                'pending' => (clone $base)->whereNull('received_at')->count(),
            ],
            'options' => [
                'statuses' => collect(PurchaseOrder::where('business_id', $bid)->distinct()->pluck('status'))
                    ->filter()->values()->map(fn ($s) => ['value' => $s, 'label' => $s])->all(),
                'suppliers' => Supplier::where('business_id', $bid)->orderBy('name')
                    ->get(['id', 'name'])->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name])->all(),
            ],
        ]);
    }

    /* ============================ المورّدون ============================ */

    public static function suppliers(int $bid, array $filters): array
    {
        $orders = self::period($filters, 'all')->bound(PurchaseOrder::where('business_id', $bid), 'ordered_at')
            ->selectRaw('supplier_id, COUNT(*) as c, SUM(total) as s')
            ->groupBy('supplier_id')->get()->keyBy('supplier_id');

        $rows = Supplier::where('business_id', $bid)->orderBy('name')->get()
            ->map(function ($s) use ($orders) {
                $hit = $orders->get($s->id);

                return [
                    'id' => $s->id,
                    'name' => $s->name,
                    'phone' => $s->phone,
                    'contact' => $s->contact_person,
                    'orders' => (int) ($hit->c ?? 0),
                    'total' => round((float) ($hit->s ?? 0), 3),
                ];
            })->sortByDesc('total');

        return array_merge(self::capped($rows->take(self::cap()), $rows->count()), [
            'summary' => [
                'suppliers' => $rows->count(),
                'active' => $rows->where('orders', '>', 0)->count(),
                'orders' => (int) $rows->sum('orders'),
                'total' => round((float) $rows->sum('total'), 3),
            ],
            'options' => [],
        ]);
    }

    /* =========================== سجل النشاط =========================== */

    public static function activity(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $user = self::pick($filters, 'user_id');
        $action = self::pick($filters, 'action');

        $base = $period->bound(ActivityLog::where('business_id', $bid), 'created_at')
            ->when($user, fn ($q) => $q->where('user_id', $user))
            ->when($action, fn ($q) => $q->where('action', $action));

        $count = (clone $base)->count();

        $byAction = (clone $base)->selectRaw('action, COUNT(*) as c')
            ->groupBy('action')->orderByDesc('c')->get();

        $rows = (clone $base)->orderByDesc('created_at')->orderByDesc('id')->limit(self::cap())->get()
            ->map(fn ($a) => [
                'id' => $a->id,
                'user' => $a->user_name,
                'action' => $a->action,
                'description' => BoutiqueAccess::activity($a->subject_type, $a->description, auth()->user()),
                'at' => optional($a->created_at)->format('Y-m-d H:i'),
            ]);

        return array_merge(self::capped($rows, $count), [
            'summary' => [
                'count' => $count,
                'users' => (int) (clone $base)->distinct()->count('user_id'),
                'topAction' => $byAction->first()->action ?? null,
                'topCount' => (int) ($byAction->first()->c ?? 0),
            ],
            'byAction' => $byAction->map(fn ($r) => ['label' => $r->action, 'value' => (int) $r->c])->all(),
            'options' => [
                'users' => User::where('business_id', $bid)->orderBy('name')
                    ->get(['id', 'name'])->map(fn ($u) => ['value' => (string) $u->id, 'label' => $u->name])->all(),
                'actions' => $byAction->pluck('action')->filter()->values()
                    ->map(fn ($a) => ['value' => $a, 'label' => $a])->all(),
            ],
        ]);
    }

    /* ======================== عمليات جرد المخزون ======================== */

    /**
     * الجرد — ما عُدّ، وأين فارق الدفترُ الواقع.
     *
     * والجردُ لا يُخزَّن عمليةً بذاتها: كلُّ تطبيقٍ يكتب صفَّ تعديلٍ لكلّ
     * صنفٍ اختلف فيه المعدود عن الدفتري، وتحمل الصفوف كلُّها لحظةً واحدة
     * وفرعًا واحدًا. فالعمليةُ تُستخرج منهما معًا — ولا تُخترع بمعرّفٍ لا
     * وجود له في القاعدة.
     *
     * وأسبابُ الجرد ثلاثة يفرّقها النظام عمدًا (انظر StockAdjustment):
     * «جرد» زيادةٌ كشفها العدّ، و«فاقد جرد» نقصٌ كشفه، و«تلف» إقرارٌ من
     * التاجر بأنّ بضاعةً عُدمت. وطمسُها في واحدٍ يُفقد التقرير التمييز
     * بين خطأ دفترٍ وخسارةٍ حقيقية.
     */
    public static function stocktake(int $bid, array $filters): array
    {
        $period = self::period($filters);
        $branch = self::pick($filters, 'branch_id');
        $reason = self::pick($filters, 'reason');

        $reasons = [
            StockAdjustment::STOCKTAKE_GAIN,
            StockAdjustment::STOCKTAKE_LOSS,
        ];

        $base = StockAdjustment::where('business_id', $bid)
            ->whereIn('reason', $reasons)
            ->tap(fn ($q) => $period->bound($q, 'adjusted_at'))
            ->when($branch, fn ($q) => $q->where('branch_id', $branch))
            ->when($reason, fn ($q) => $q->where('reason', $reason));

        $count = (clone $base)->count();

        /*
         * القيمة تُحسب بالتكلفة المنسوخة لحظة الجرد لا بتكلفة اليوم: تكلفة
         * الورد متوسّطٌ يتحرّك مع كل شحنة، وقراءتها بعد شهرٍ تُعطي رقمًا لم يقع.
         */
        $shortage = (float) (clone $base)->where('quantity_delta', '<', 0)
            ->selectRaw('COALESCE(SUM(-quantity_delta * cost_at_time), 0) as v')->value('v');
        $surplus = (float) (clone $base)->where('quantity_delta', '>', 0)
            ->selectRaw('COALESCE(SUM(quantity_delta * cost_at_time), 0) as v')->value('v');

        /*
         * العملية = فرعٌ ولحظة: صفوفُ التطبيق الواحد تحملهما معًا.
         *
         * والدمجُ في PHP لا في SQL: ربطُ عمودين بـ`||` يختلف بين SQLite
         * وPostgreSQL في التحويل الضمنيّ، فيمرّ في الاختبار ويسقط على
         * الإنتاج — وهو العطبُ نفسه الذي أوقعه `LIKE` من قبل.
         */
        $operations = (clone $base)->get(['branch_id', 'adjusted_at'])
            ->map(fn ($a) => $a->branch_id.'|'.$a->adjusted_at)
            ->unique()->count();

        $rows = (clone $base)->with(['product:id,name,name_en', 'branch:id,name'])
            ->orderByDesc('adjusted_at')->orderByDesc('id')->limit(self::cap())->get()
            ->map(fn ($a) => [
                'id' => $a->id,
                'number' => $a->number,
                'product' => $a->product ? Demo::ln($a->product->name, $a->product->name_en) : null,
                'branch' => $a->branch?->name,
                'reason' => $a->reason,
                'delta' => (int) $a->quantity_delta,
                'cost' => round((float) $a->cost_at_time, 3),
                'value' => round(abs((int) $a->quantity_delta) * (float) $a->cost_at_time, 3),
                'notes' => $a->notes,
                'at' => optional($a->adjusted_at)->format('Y-m-d H:i'),
            ]);

        return array_merge(self::capped($rows, $count), [
            'summary' => [
                'operations' => $operations,
                'items' => $count,
                'shortage' => round($shortage, 3),
                'surplus' => round($surplus, 3),
                // الصافي يُقال: جردٌ نقصُه يوازي زيادتَه دفترٌ مضطرب لا خسارة
                'net' => round($surplus - $shortage, 3),
            ],
            'options' => [
                'branches' => self::branchOptions($bid),
                'reasons' => collect($reasons)->map(fn ($r) => ['value' => $r, 'label' => $r])->all(),
            ],
        ]);
    }

    /* ======================= الكوبونات والتسويق ======================= */

    /* ============================ المواسم ============================ */

    /**
     * أداءُ كلّ موسم — ممّا نُسب إليه، بقاعدة صفحته نفسِها (`SeasonSales`).
     *
     * لا فترةَ هنا: لكلّ موسمٍ مدّتُه، والتقريرُ يقرأ ما نُسب إليه لا ما وقع
     * في شهرٍ بعينه. والحالةُ مُرشِّحُه الوحيد.
     */
    public static function seasons(int $bid, array $filters): array
    {
        $status = self::pick($filters, 'status');
        $today = today();
        $sums = SeasonSales::summaries($bid);
        $empty = ['sales' => 0.0, 'cogs' => 0.0, 'gross_profit' => 0.0, 'margin' => 0.0, 'orders' => 0, 'units' => 0];

        $rows = Season::where('business_id', $bid)
            ->orderByDesc('starts_at')->orderByDesc('id')->get()
            ->map(fn (Season $s) => [
                'id' => $s->id,
                'name' => Demo::ln($s->name, $s->name_en),
                'starts_at' => $s->starts_at->toDateString(),
                'ends_at' => $s->ends_at->toDateString(),
                'dates' => $s->starts_at->format('Y-m-d').' — '.$s->ends_at->format('Y-m-d'),
                'status' => $s->status($today),
                'statusLabel' => Seasons::statusLabel($s->status($today)),
            ] + ($sums[$s->id] ?? $empty))
            ->filter(fn ($r) => $status === null || $r['status'] === $status);

        $total = $rows->count();

        return array_merge(self::capped($rows->take(self::cap()), $total), [
            'summary' => [
                'seasons' => $total,
                'sold' => $rows->where('orders', '>', 0)->count(),
                'sales' => round((float) $rows->sum('sales'), 3),
                'gross_profit' => round((float) $rows->sum('gross_profit'), 3),
            ],
            'options' => [
                'statuses' => collect([Season::ACTIVE, Season::UPCOMING, Season::ENDED, Season::INACTIVE])
                    ->map(fn ($st) => ['value' => $st, 'label' => Seasons::statusLabel($st)])->all(),
            ],
            'periodLabel' => __('كل المواسم'),
        ]);
    }

    public static function marketing(int $bid, array $filters): array
    {
        $period = self::period($filters);

        /*
         * الخصمُ يُقرأ من الطلبات لا من الكوبون: `used_count` عدّادٌ يزيد ولا
         * ينقص، ولا يعرف كم خُصم فعلًا ولا في أيّ فترة. والطلبُ يحمل الرمز
         * والقيمة معًا.
         */
        $used = $period->bound(Order::where('business_id', $bid)->sold()->whereNotNull('coupon_code'), 'ordered_at')
            ->selectRaw('coupon_code, COUNT(*) as c, SUM(coupon_discount) as d, SUM(total) as t')
            ->groupBy('coupon_code')->get()->keyBy('coupon_code');

        $rows = Coupon::where('business_id', $bid)->orderBy('code')->get()
            ->map(function ($c) use ($used) {
                $hit = $used->get($c->code);

                return [
                    'id' => $c->id,
                    'code' => $c->code,
                    'type' => $c->type,
                    'value' => round((float) $c->value, 3),
                    'active' => (bool) $c->active,
                    'uses' => (int) ($hit->c ?? 0),
                    'discount' => round((float) ($hit->d ?? 0), 3),
                    'revenue' => round((float) ($hit->t ?? 0), 3),
                ];
            })->sortByDesc('uses');

        return array_merge(self::capped($rows->take(self::cap()), $rows->count()), [
            'summary' => [
                'coupons' => $rows->count(),
                'used' => $rows->where('uses', '>', 0)->count(),
                'uses' => (int) $rows->sum('uses'),
                'discount' => round((float) $rows->sum('discount'), 3),
            ],
            'options' => [],
        ]);
    }
}
