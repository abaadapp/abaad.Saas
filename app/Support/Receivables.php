<?php

namespace App\Support;

use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\Order;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * الذممُ المدينة — «ما لك» — من موضعٍ واحد.
 *
 * الملخّصُ الماليّ، وشاشةُ الذمم، وصفحةُ العميل، وتقريرُ الأعمار: أربعةٌ
 * تقرأ من هنا. ولو حسب كلٌّ منها بطريقته لقالت شاشةٌ إنّ لك ألفًا وقالت
 * التي بجوارها تسعمئة — ومن رأى رقمين لم يصدّق أيًّا منهما.
 *
 * ولا `customers.balance`: عمودٌ يُجمَّع فيه الرصيد يفترق عن الفواتير أوّلَ
 * دفعةٍ تُلغى أو فاتورةٍ تُعدَّل. والباقي يُشتقّ دائمًا:
 *
 *     إجمالي الفاتورة − ما خُصّص لها من دفعاتٍ حيّة − ما رُدّ منها
 *
 * وهذا هو نفسُه ما يرحّله دفتر الأستاذ إلى حساب `receivable` — انظر
 * `reconcile()`.
 */
final class Receivables
{
    /** حدودُ أعمار الدَّين — أيّامًا بعد الاستحقاق */
    public const BUCKETS = [
        ['key' => 'not_due', 'label' => 'لم يستحقّ بعد', 'from' => null, 'to' => 0],
        ['key' => '1_30', 'label' => 'متأخّر ١–٣٠ يومًا', 'from' => 1, 'to' => 30],
        ['key' => '31_60', 'label' => 'متأخّر ٣١–٦٠', 'from' => 31, 'to' => 60],
        ['key' => '61_90', 'label' => 'متأخّر ٦١–٩٠', 'from' => 61, 'to' => 90],
        ['key' => '90_plus', 'label' => 'متأخّر أكثر من ٩٠', 'from' => 91, 'to' => null],
    ];

    /** فواتيرُ المتجر القائمة — الصادرةُ وحدها، وما بقي منها أكبرُ من صفر */
    public static function openInvoices(int $businessId, ?int $customerId = null): Collection
    {
        $q = CustomerInvoice::where('business_id', $businessId)->live()
            ->with('customer')
            ->orderBy('due_at')->orderBy('id');

        if ($customerId !== null) {
            $q->where('customer_id', $customerId);
        }

        return $q->get()->filter(fn (CustomerInvoice $i) => $i->outstanding() > 0)->values();
    }

    /**
     * الفواتيرُ القائمةُ نفسُها لشاشةٍ تعرضها ولا تكتب — بمبالغها مقروءةً دفعةً واحدة.
     *
     * `openInvoices` تسأل القاعدةَ عن باقي كلّ فاتورةٍ كلّما سُئل، ومن يذكّر أو يخصّص يحتاج
     * الجوابَ في لحظته. أمّا الشاشةُ فتقرأ مرّةً وتعرض (`CustomerInvoice::withAmounts`).
     */
    public static function openForReading(int $businessId): Collection
    {
        $all = CustomerInvoice::where('business_id', $businessId)->live()
            ->with('customer')
            ->orderBy('due_at')->orderBy('id')->get();

        CustomerInvoice::withAmounts($all);

        return $all->filter(fn (CustomerInvoice $i) => $i->outstanding() > 0)->values();
    }

    /**
     * بيعاتٌ آجلةٌ لم تُفوتَر بعد.
     *
     * عميلُ الفوترة الشهريّة لا تُطبع لبيعته ورقةٌ لحظتَها: تتراكم حتّى
     * تُجمع آخرَ الشهر. **ورصيدُها ذمّةٌ قائمةٌ من لحظة البيع** — قُيّدت في
     * `receivable` لحظتَها، فلو لم تُعدّ هنا لقالت الشاشة أقلَّ ممّا يقوله
     * الدفتر، ولانكسرت المطابقة.
     */
    public static function uninvoicedOrders(int $businessId, ?int $customerId = null, ?int $branchId = null): Collection
    {
        return Order::where('business_id', $businessId)
            ->where('payment_status', 'غير مدفوع')
            ->whereNotNull('customer_id')
            ->where('status', '!=', Order::CANCELLED)
            ->when($customerId !== null, fn ($q) => $q->where('customer_id', $customerId))
            ->when($branchId !== null, fn ($q) => $q->where('branch_id', $branchId))
            ->whereDoesntHave('customerInvoices', fn ($q) => $q->where('status', '!=', CustomerInvoice::CANCELLED))
            ->orderBy('ordered_at')->orderBy('id')->get();
    }

    /** مجموعُ ما لم يُفوتَر — بمبالغ الطلبات كما رُحّلت */
    public static function uninvoicedTotal(int $businessId, ?int $customerId = null, ?int $branchId = null): float
    {
        return round(self::uninvoicedOrders($businessId, $customerId, $branchId)
            ->sum(fn (Order $o) => (float) $o->total) + self::orderBalances($businessId, $customerId, $branchId), 3);
    }

    /**
     * ما بقي على فواتيرَ دُفعت ثمّ زادت — `orders.balance_due`.
     *
     * صنفٌ أُضيف بعد الدفع ولم يُحصَّل فرقُه: قيدُه أدان به الذممَ
     * (`Books::recordSale`)، فيُعدّ هنا وإلّا قالت الشاشةُ أقلَّ من الدفتر
     * وانكسرت المطابقة. ويُعدّ بلا عميلٍ أيضًا حين يُسأل عن المتجر كلِّه.
     */
    public static function orderBalances(int $businessId, ?int $customerId = null, ?int $branchId = null): float
    {
        return round((float) self::orderBalanceQuery($businessId, $customerId, $branchId)->sum('balance_due'), 3);
    }

    /**
     * الطلباتُ نفسُها التي يجمعها `orderBalances` — صفًّا صفًّا.
     *
     * يقرؤها «غير المحصّل» (`UncollectedList`) فيعرض ما يجمعه هذا الرقم، من
     * الاستعلام نفسِه: لو كُتب الشرطُ مرّتين لافترق الصفُّ عن المجموع يومًا.
     */
    public static function orderBalanceRows(int $businessId, ?int $customerId = null, ?int $branchId = null): Collection
    {
        return self::orderBalanceQuery($businessId, $customerId, $branchId)
            ->orderBy('ordered_at')->orderBy('id')->get();
    }

    private static function orderBalanceQuery(int $businessId, ?int $customerId, ?int $branchId)
    {
        return Order::where('business_id', $businessId)
            ->where('payment_status', '!=', 'غير مدفوع')
            ->where('status', '!=', Order::CANCELLED)
            ->where('balance_due', '>', 0)
            ->when($customerId !== null, fn ($q) => $q->where('customer_id', $customerId))
            ->when($branchId !== null, fn ($q) => $q->where('branch_id', $branchId));
    }

    /**
     * «مستحقات العملاء» في اللوحة — ما يُدين به العملاءُ للمتجر، في فرعٍ أو كلِّها.
     *
     * المجموعُ نفسُه الذي يقوله `totals()['total']` لشاشة الذمم والملخّص
     * الماليّ — بقاعدة الباقي نفسِها (`CustomerInvoice::outstandingSql`) — لكن
     * بالقاعدة لا بتحميل كلّ فاتورة: اللوحةُ تسأله كلَّ خمس عشرة ثانية.
     *
     *   - الفاتورةُ الصادرةُ بباقيها: إجماليُّها − ما خُصّص لها من دفعاتٍ حيّة
     *     (والشيكُ المرتجع ليس دفعة) − إشعاراتُها الدائنة. والمسدّدةُ والملغاةُ
     *     والمسودّةُ لا تُعدّ؛
     *   - والبيعُ الآجلُ الذي لم يُفوتَر بعد، وما بقي على طلبٍ دُفع ثمّ زاد
     *     (`uninvoicedTotal`) — والمفوتَرُ منه في فاتورته، فلا يُعدّ مرّتين.
     *
     * ورصيدُ العميل الدائن (`credit`) لا يُطرح منه: دفعةٌ مقدّمةٌ من عميلٍ لا
     * تُسقط دَينَ عميلٍ غيره، ولا فاتورةً لم تُخصَّص لها. يُقال بجواره.
     *
     * والفرعُ فرعُ الفاتورة أو الطلب؛ والفاتورةُ بلا فرع في «كل الفروع» وحده.
     */
    public static function outstanding(int $businessId, ?int $branchId = null): float
    {
        $owed = CustomerInvoice::outstandingSql();
        $invoices = (float) CustomerInvoice::where('business_id', $businessId)->live()
            ->when($branchId !== null, fn ($q) => $q->where('branch_id', $branchId))
            ->whereRaw("{$owed} > 0.0005")
            ->sum(DB::raw($owed));

        return round($invoices + self::uninvoicedTotal($businessId, null, $branchId), 3);
    }

    /** ما على الفواتير التي لا فرعَ لها — جزءٌ من «كل الفروع» لا يراه فرع */
    public static function unattributed(int $businessId): float
    {
        $owed = CustomerInvoice::outstandingSql();

        return round((float) CustomerInvoice::where('business_id', $businessId)->live()->whereNull('branch_id')
            ->whereRaw("{$owed} > 0.0005")->sum(DB::raw($owed)), 3);
    }

    /**
     * رصيدُ العملاء الدائن — ما للعميل على المتجر — للمتجر كلِّه أو لعميلٍ واحد.
     *
     * والرقمُ ما يقوله الدفتر في `receivable` دائنًا، من بابين:
     *
     *   - **دفعةٌ لم تُخصَّص** — مقدّمةٌ، أو زادت عن فواتيره. والشيكُ المرتجع
     *     ليس دفعة: عُكس قيدُه (`Cheques::bounce`) فلا رصيدَ له. وكان يُعدّ
     *     هنا ما دام بلا تخصيص — مالٌ لم يصل يُقرأ حقًّا للعميل.
     *   - **فاتورةٌ رُدّ منها بإشعارٍ دائنٍ أكثرُ ممّا بقي عليها** — سُدّدت
     *     أربعين ثمّ صدر إشعارٌ بعشرة: باقيها سالبُ عشرة، وهي حقٌّ للعميل قيّده
     *     الإشعارُ دائنًا في الذمم (`CustomerInvoices::creditNote`). وكان لا
     *     يُقرأ هنا: الشاشةُ تقول «لا شيء له» والدفترُ يقول «له عشرة»، وتنكسر
     *     المطابقة (`reconcile`).
     *
     * ولا يُطرح من «مستحقات العملاء»: حقُّ عميلٍ لا يُسقط دَينَ غيره، ولا
     * فاتورةً لم يُخصَّص لها. ولا يُكتب شيءٌ — يُقرأ ممّا كُتب.
     */
    public static function credit(int $businessId, ?int $customerId = null): float
    {
        $live = fn ($q) => $q->where('p.business_id', $businessId)->whereNull('p.cancelled_at')
            ->where(fn ($w) => $w->whereNull('p.cheque_status')->orWhere('p.cheque_status', '<>', Cheques::BOUNCED))
            ->when($customerId !== null, fn ($w) => $w->where('p.customer_id', $customerId));

        $paid = (float) $live(DB::table('customer_payments as p'))->sum('p.amount');
        $allocated = (float) $live(DB::table('customer_payment_allocations as a')
            ->join('customer_payments as p', 'p.id', '=', 'a.customer_payment_id'))->sum('a.amount');

        $owed = CustomerInvoice::outstandingSql();
        $overCredited = (float) CustomerInvoice::where('business_id', $businessId)->live()
            ->when($customerId !== null, fn ($q) => $q->where('customer_id', $customerId))
            ->whereRaw("{$owed} < -0.0005")
            ->sum(DB::raw("0 - {$owed}"));

        return round($paid - $allocated + $overCredited, 3);
    }

    /** ما على عميلٍ واحد — مفوترًا كان أو لم يُفوتَر بعد */
    public static function customerOutstanding(int $businessId, int $customerId): float
    {
        return round(self::openInvoices($businessId, $customerId)
            ->sum(fn (CustomerInvoice $i) => $i->outstanding())
            + self::uninvoicedTotal($businessId, $customerId), 3);
    }

    /**
     * رصيدُ العميل الدائن — ما دفعه ولم يُخصَّص بعد، وما رُدّ له بإشعارٍ بعد سداده.
     *
     * دفعةٌ زادت عن فواتيره لا تُهدر ولا تجعل فاتورةً سالبة: تبقى هنا حتّى
     * تُخصَّص على فاتورةٍ قادمة. والقاعدةُ قاعدةُ المتجر كلِّه (`credit`).
     */
    public static function customerCredit(int $businessId, int $customerId): float
    {
        return self::credit($businessId, $customerId);
    }

    /** ما يستطيع العميل أن يستدينه بعد — `null` حين لا حدَّ له */
    public static function creditHeadroom(Customer $customer): ?float
    {
        if ($customer->credit_limit === null) {
            return null;
        }

        return round((float) $customer->credit_limit
            - self::customerOutstanding((int) $customer->business_id, (int) $customer->id), 3);
    }

    /**
     * مجاميعُ المتجر — تقرؤها شاشةُ الذمم والملخّص المالي معًا.
     *
     * @param  Collection<int, CustomerInvoice>|null  $open  `openForReading` إن كانت قُرئت للشاشة نفسِها
     * @return array{total: float, overdue: float, due_soon: float, credit: float, invoices: int, customers: int}
     */
    public static function totals(int $businessId, ?Collection $open = null): array
    {
        $open ??= self::openForReading($businessId);
        $soon = now()->addDays(7)->endOfDay();

        $uninvoiced = self::uninvoicedTotal($businessId);

        return [
            'total' => round($open->sum(fn ($i) => $i->outstanding()) + $uninvoiced, 3),
            'uninvoiced' => $uninvoiced,
            'overdue' => round($open->filter(fn ($i) => $i->daysOverdue() > 0)
                ->sum(fn ($i) => $i->outstanding()), 3),
            'due_soon' => round($open->filter(fn ($i) => $i->due_at !== null
                && $i->daysOverdue() === 0 && $i->due_at->endOfDay()->lte($soon))
                ->sum(fn ($i) => $i->outstanding()), 3),
            'credit' => self::credit($businessId),
            'invoices' => $open->count(),
            'customers' => $open->pluck('customer_id')->unique()->count(),
        ];
    }

    /**
     * عمرُ دَينٍ واحد — مفتاحُ حدّه في `BUCKETS` بأيّام تأخّره، بالقاعدة التي يجمع بها `aging`.
     *
     * وما لا استحقاقَ له (طلبٌ لم يُفوتَر) تأخّرُه صفر: لم يُتّفق على موعد.
     */
    public static function bucketOf(int $daysOverdue): string
    {
        foreach (self::BUCKETS as $b) {
            if (($b['from'] === null || $daysOverdue >= $b['from'])
                && ($b['to'] === null || $daysOverdue <= $b['to'])) {
                return $b['key'];
            }
        }

        return self::BUCKETS[0]['key'];
    }

    /**
     * أعمارُ الدَّين — محسوبةً من تاريخ الاستحقاق لا من عمودٍ مخزَّن.
     *
     * وفاتورةٌ بلا تاريخ استحقاق تُعدّ غيرَ مستحقّة: لم يُتّفق على موعد،
     * فلا يُقال إنّه تأخّر.
     *
     * @param  Collection<int, CustomerInvoice>|null  $open
     * @return array{buckets: array<int, array<string, mixed>>, customers: array<int, array<string, mixed>>, total: float}
     */
    public static function aging(int $businessId, ?Collection $open = null): array
    {
        $open ??= self::openForReading($businessId);

        $buckets = array_map(function (array $b) use ($open) {
            $sum = $open->filter(function (CustomerInvoice $i) use ($b) {
                $d = $i->daysOverdue();

                return ($b['from'] === null || $d >= $b['from'])
                    && ($b['to'] === null || $d <= $b['to']);
            })->sum(fn ($i) => $i->outstanding());

            return $b + ['amount' => round($sum, 3)];
        }, self::BUCKETS);

        $customers = $open->groupBy('customer_id')->map(function (Collection $rows) {
            $oldest = $rows->sortByDesc(fn ($i) => $i->daysOverdue())->first();

            return [
                'customer_id' => (int) $rows->first()->customer_id,
                'customer' => $rows->first()->customer?->name ?? '—',
                'outstanding' => round($rows->sum(fn ($i) => $i->outstanding()), 3),
                'overdue' => round($rows->filter(fn ($i) => $i->daysOverdue() > 0)
                    ->sum(fn ($i) => $i->outstanding()), 3),
                'oldest_invoice' => $oldest?->daysOverdue() > 0 ? $oldest->number : null,
                'days_overdue' => (int) ($oldest?->daysOverdue() ?? 0),
            ];
        })->sortByDesc('outstanding')->values()->all();

        return [
            'buckets' => $buckets,
            'customers' => $customers,
            'total' => round($open->sum(fn ($i) => $i->outstanding()), 3),
        ];
    }

    /**
     * كشفُ حساب العميل — رصيدٌ افتتاحيٌّ ثمّ حركةٌ برصيدٍ جارٍ.
     *
     * @return array{opening: float, rows: array<int, array<string, mixed>>, closing: float}
     */
    public static function statement(int $businessId, int $customerId, Carbon $from, Carbon $to): array
    {
        $rows = [];

        $invoices = CustomerInvoice::where('business_id', $businessId)
            ->where('customer_id', $customerId)
            ->where('status', CustomerInvoice::ISSUED)->get();

        foreach ($invoices as $inv) {
            $rows[] = ['at' => $inv->issued_at, 'kind' => 'فاتورة', 'ref' => $inv->number,
                'debit' => round((float) $inv->total, 3), 'credit' => 0.0];

            foreach ($inv->creditNotes as $note) {
                $rows[] = ['at' => $note->issued_at, 'kind' => 'إشعار دائن', 'ref' => $note->number,
                    'debit' => 0.0, 'credit' => round((float) $note->amount, 3)];
            }

            // والإشعارُ المدين يزيد ما عليه في يومه — والفاتورةُ بمبلغها كما صدرت
            foreach ($inv->debitNotes as $note) {
                $rows[] = ['at' => $note->issued_at, 'kind' => 'إشعار مدين', 'ref' => $note->number,
                    'debit' => round((float) $note->amount, 3), 'credit' => 0.0];
            }
        }

        $payments = CustomerPayment::where('business_id', $businessId)
            ->where('customer_id', $customerId)->live()->get();

        foreach ($payments as $p) {
            $rows[] = ['at' => $p->occurred_at, 'kind' => 'تحصيل', 'ref' => $p->number,
                'debit' => 0.0, 'credit' => round((float) $p->amount, 3)];
        }

        usort($rows, fn ($a, $b) => [$a['at']?->timestamp ?? 0, $a['ref']] <=> [$b['at']?->timestamp ?? 0, $b['ref']]);

        $opening = 0.0;
        $out = [];
        $running = 0.0;

        foreach ($rows as $r) {
            $delta = $r['debit'] - $r['credit'];

            // ما قبل المدى يُطوى في الرصيد الافتتاحيّ لا يُعرض سطرًا
            if ($r['at'] !== null && $r['at']->lt($from)) {
                $opening = round($opening + $delta, 3);

                continue;
            }
            if ($r['at'] !== null && $r['at']->gt($to)) {
                continue;
            }

            $running = round(($out === [] ? $opening : $running) + $delta, 3);
            $out[] = $r + ['at' => $r['at']?->format('Y-m-d'), 'balance' => $running];
        }

        return [
            'opening' => $opening,
            'rows' => $out,
            'closing' => $out === [] ? $opening : $running,
        ];
    }

    /**
     * مطابقةُ الذمم التشغيليّة برصيد حساب `receivable` في دفتر الأستاذ.
     *
     * وهذا الفحصُ هو الفرق بين نظامٍ يقول رقمًا ونظامٍ يستطيع إثباتَه.
     * ويُقارَن ما يُشتقّ من الفواتير بما رُحّل فعلًا — فإن افترقا فأحدُهما
     * كاذب، والفارقُ يُعرض لا يُخفى.
     *
     * @param  array{total: float, credit: float}|null  $totals  `totals` إن كانت حُسبت للشاشة نفسِها
     * @return array{operational: float, ledger: float, difference: float, balanced: bool}
     */
    public static function reconcile(int $businessId, ?array $totals = null): array
    {
        $totals ??= self::totals($businessId);
        $operational = $totals['total'] - $totals['credit'];
        $ledger = round(Ledger::balance($businessId, 'receivable'), 3);

        return [
            'operational' => round($operational, 3),
            'ledger' => $ledger,
            'difference' => round($ledger - $operational, 3),
            'balanced' => abs($ledger - $operational) < 0.005,
        ];
    }
}
