<?php

namespace App\Support;

use App\Models\CustomerInvoice;
use App\Models\CustomerInvoicePreparation;
use App\Models\CustomerPaymentLink;
use App\Models\Order;
use App\Models\User;
use App\Models\WhatsAppOrderSession;
use Closure;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * «الطلبات والفواتير غير المحصّلة» — ما بقي على العملاء، صفًّا صفًّا، للقراءة وحدها.
 *
 * ═══ لا حسابَ ثانٍ ═══
 *
 * الصفوفُ من مصدر الذمم نفسِه (`Receivables`) ولا من غيره:
 *
 *   - الفواتيرُ الصادرةُ بباقيها (`openInvoices`، والباقي `CustomerInvoice::outstanding`)؛
 *   - والبيعُ الآجلُ الذي لم يُفوتَر (`uninvoicedOrders`) — والطلبُ المفوتَرُ يظهر في
 *     فاتورته وحدها، فلا يُعدّ مرّتين، ولو جمعت الفاتورةُ طلباتِ شهرٍ كامل؛
 *   - وما بقي على فاتورةٍ دُفعت ثمّ زادت (`orderBalanceRows`، صفوفُ `orderBalances`).
 *
 * فمجموعُ «المتبقّي» هنا هو `Receivables::outstanding` للنطاق نفسِه حرفًا — ويحرسه
 * اختبار. والفرعُ فرعُ الفاتورة أو الطلب، والفاتورةُ بلا فرعٍ في «كل الفروع» وحده.
 *
 * ═══ والشيكُ تحت التحصيل ═══
 *
 * الفاتورةُ تقرؤه مسدَّدًا (`CustomerInvoice::paidSql`): قيدُ القبض نقل الذمّةَ من
 * العميل إلى «شيكات تحت التحصيل»، والدفترُ يقول الشيءَ نفسَه. فلا يُطرح من الباقي
 * ثانيةً ولا يُضاف إليه — يُقال بجواره (`cheque_pending`) لأنّه وعدٌ لم يصل البنك.
 * وفاتورةٌ سدّدها شيكٌ معلَّقٌ كلَّها صفٌّ باقيه صفر: لم يُحصَّل مالُها بعد.
 *
 * ═══ ولا يكتب شيئًا ═══
 *
 * لا قيدَ ولا صفَّ ولا تحديثَ حال: لا `PaymentLinks::expireDue` ولا `panel` (يكتبان).
 * الروابطُ المعلّقةُ تُقرأ بشرط `PaymentLinks::awaiting` نفسِه.
 */
final class UncollectedList
{
    /* ═══════════ حالُ التحصيل ═══════════ */

    public const UNPAID = 'unpaid';

    public const PARTIAL = 'partial';

    public const CHEQUE = 'cheque_pending';

    public const COD = 'cod_awaiting';

    public const STATUSES = [
        self::UNPAID => 'غير مدفوع',
        self::PARTIAL => 'مدفوع جزئيًا',
        self::CHEQUE => 'شيك تحت التحصيل',
        self::COD => 'الدفع عند الاستلام — بانتظار التحصيل',
    ];

    /* ═══════════ مصدرُ العمليّة — من أعمدةٍ قائمة ═══════════ */

    public const POS_CREDIT = 'pos_credit';

    public const WEBSITE_COD = 'website_cod';

    public const WEBSITE = 'website';

    public const ORDER_BALANCE = 'order_balance';

    public const ORDER = 'order';

    public const MANUAL = 'manual_invoice';

    public const WHATSAPP = 'whatsapp_order';

    public const FROM_ORDERS = 'invoice_from_orders';

    public const SOURCES = [
        self::POS_CREDIT => 'بيع آجل من نقطة البيع',
        self::WEBSITE_COD => 'طلب الموقع — الدفع عند الاستلام',
        self::WEBSITE => 'طلب من الموقع',
        self::ORDER_BALANCE => 'متبقٍّ على فاتورة مدفوعة بعد تعديلها',
        self::ORDER => 'طلب مبيعات',
        self::MANUAL => 'فاتورة عميل يدوية',
        self::WHATSAPP => 'طلب واتساب',
        self::FROM_ORDERS => 'فاتورة من طلبات',
    ];

    /**
     * القائمةُ ومجاميعُها وتنبيهاتُها — لمتجرٍ، في فرعٍ أو كلِّها.
     *
     * @return array{rows: list<array<string, mixed>>, totals: array<string, mixed>, flags: array<string, list<array<string, mixed>>>}
     */
    public static function build(int $businessId, ?int $branchId = null): array
    {
        $cheques = Cheques::pendingOnInvoices($businessId);

        $open = Receivables::openInvoices($businessId)
            ->filter(fn (CustomerInvoice $i) => $branchId === null || (int) $i->branch_id === $branchId)
            ->values();

        /*
         * وما سدّده شيكٌ معلَّقٌ كلَّه — باقيه صفرٌ فليس في `openInvoices`، ومالُه لم يصل.
         * والقائمةُ فيها مرّةً واحدة: ما كان في `openInvoices` لا يُضاف ثانيةً.
         */
        $openIds = $open->pluck('id')->all();
        $chequeOnly = CustomerInvoice::where('business_id', $businessId)->live()
            ->whereIn('id', array_keys($cheques))
            ->when($branchId !== null, fn ($q) => $q->where('branch_id', $branchId))
            ->with('customer')->orderBy('id')->get()
            ->reject(fn (CustomerInvoice $i) => in_array($i->id, $openIds, true))
            ->values();

        $invoices = $open->concat($chequeOnly);
        $facts = self::invoiceFacts($businessId, $invoices->pluck('id')->all());

        $rows = [];

        foreach ($invoices as $invoice) {
            $rows[] = self::invoiceRow($invoice, $facts, $cheques[$invoice->id] ?? 0.0);
        }

        $uninvoiced = Receivables::uninvoicedOrders($businessId, null, $branchId)->load('customer');

        foreach ($uninvoiced as $order) {
            $rows[] = self::orderRow($order, (float) $order->total, 0.0);
        }

        foreach (Receivables::orderBalanceRows($businessId, null, $branchId)->load('customer') as $order) {
            $due = round((float) $order->balance_due, 3);
            $rows[] = self::orderRow($order, $due, round((float) $order->total - $due, 3), self::ORDER_BALANCE);
        }

        usort($rows, fn ($a, $b) => [$b['days_overdue'], $b['age_days'], $a['key']] <=> [$a['days_overdue'], $a['age_days'], $b['key']]);

        return [
            'rows' => $rows,
            'totals' => self::totals($businessId, $branchId, $rows),
            'flags' => self::flags($businessId, $branchId),
        ];
    }

    /**
     * ما يُرسم في الصفّ من أزرار — رابطُ الشاشة التي يقع فيها الفعلُ، أو `null`.
     *
     * القائمةُ لا تفعل شيئًا: كلُّ زرٍّ يفتح الشاشةَ التي يقع فيها الفعلُ اليوم، ويُرسم
     * لمن يقبله بابُ ذلك الفعل وحده — والبابُ يبقى هو الحارس:
     *
     *   - **التحصيل** على فاتورة: `customerPayment.create` (بابُ `customerPayments.store`)،
     *     وفرعُها لمن قُيِّد بفروع (`User::worksAt`)، وصفحتُها تحت «المبيعات».
     *     وعلى شيكٍ معلَّق: شاشةُ الشيكات (صرفُه بالفعل نفسِه). وعلى طلبٍ لم يُفوتَر:
     *     يُفوتَر أوّلًا من كشف حساب عميله (`customerInvoice.issue`) ثمّ يُحصَّل — فيُطلبان
     *     معًا. وعلى متبقّي فاتورةٍ مدفوعة: «تحصيل المتبقّي» في صفحة الطلب (`order.edit`
     *     والميزةُ مفتوحة — `OrderEditController::collect`).
     *   - **التعديل**: الفاتورةُ الصادرةُ تُصحَّح بإشعارٍ دائن (`customerCreditNote.create`)،
     *     والطلبُ بـ`order.edit`.
     *   - **الإلغاء**: الفاتورةُ بـ`customerInvoice.cancel`، والطلبُ بـ`preparation.cancel`.
     *
     * @return Closure(array<string, mixed>): array{open: ?string, collect: ?string, edit: ?string, cancel: ?string}
     */
    public static function actionsFor(?User $user, int $businessId): Closure
    {
        $may = fn (string $action): bool => (bool) $user?->may($action);
        $orders = (bool) $user?->allows('orders');
        $finance = (bool) $user?->allows('finance');

        $collect = $may(Permissions::CUSTOMER_PAYMENT_CREATE);
        $issue = $may(Permissions::CUSTOMER_INVOICE_ISSUE);
        $creditNote = $may(Permissions::CUSTOMER_CREDIT_NOTE);
        $cancelInvoice = $may(Permissions::CUSTOMER_INVOICE_CANCEL);
        $editOrder = $may('order.edit');
        $cancelOrder = $may(Permissions::PREPARATION_CANCEL);
        $lineEdits = $editOrder && NotesAndEdits::on($businessId);

        // والقيدُ لمن قُيِّد بفروعٍ وحده — كما يسأل `CustomerInvoiceController::pay`
        $restricted = $user !== null && $user->branches()->withTrashed()->exists();
        $works = [];
        $worksAt = function (?int $branch) use ($user, $restricted, &$works): bool {
            if ($branch === null || ! $restricted) {
                return true;
            }

            return $works[$branch] ??= $user->worksAt($branch);
        };

        return function (array $row) use ($orders, $finance, $collect, $issue, $creditNote, $cancelInvoice, $editOrder, $cancelOrder, $lineEdits, $worksAt): array {
            if ($row['kind'] === 'invoice') {
                $page = route('admin.customerInvoices.show', $row['id']);

                return [
                    'open' => $orders ? $page : null,
                    'collect' => match (true) {
                        ! $collect => null,
                        $row['remaining'] > 0.0005 => $orders && $worksAt($row['branch_id']) ? $page : null,
                        $row['cheque_pending'] > 0.0005 => $finance ? route('admin.finance.cheques') : null,
                        default => null,
                    },
                    'edit' => $orders && $creditNote ? $page : null,
                    'cancel' => $orders && $cancelInvoice ? $page : null,
                ];
            }

            $page = route('admin.orders.show', $row['number']);

            return [
                'open' => $orders ? $page : null,
                'collect' => $row['source'] === self::ORDER_BALANCE
                    ? ($orders && $lineEdits ? $page : null)
                    : ($orders && $finance && $collect && $issue && $row['customer_id'] !== null
                        ? route('admin.finance.customerStatement', $row['customer_id']) : null),
                'edit' => $orders && $editOrder ? $page : null,
                'cancel' => $orders && $cancelOrder ? $page : null,
            ];
        };
    }

    /* ═══════════ الصفوف ═══════════ */

    /**
     * ما يُقرأ عن الفواتير دفعةً واحدة: طلباتُها، وجلساتُ واتساب، وروابطُها المعلّقة.
     *
     * @param  list<int>  $ids
     * @return array{orders: Collection, whatsapp: array<int, bool>, links: array<int, float>}
     */
    private static function invoiceFacts(int $businessId, array $ids): array
    {
        if ($ids === []) {
            return ['orders' => collect(), 'whatsapp' => [], 'links' => []];
        }

        $orders = DB::table('customer_invoice_orders as l')
            ->join('orders as o', 'o.id', '=', 'l.order_id')
            ->whereIn('l.customer_invoice_id', $ids)
            ->where('o.business_id', $businessId)
            ->orderBy('o.ordered_at')->orderBy('o.id')
            ->get(['l.customer_invoice_id', 'o.id', 'o.number', 'o.channel'])
            ->groupBy('customer_invoice_id');

        $whatsapp = WhatsAppOrderSession::where('business_id', $businessId)
            ->whereIn('customer_invoice_id', $ids)
            ->pluck('customer_invoice_id')
            ->mapWithKeys(fn ($id) => [(int) $id => true])->all();

        // والمعلَّقُ الحقيقيُّ بشرط `PaymentLinks::awaiting` نفسِه — ولو لم يمرّ عليه `expireDue`
        $links = CustomerPaymentLink::where('business_id', $businessId)
            ->where('is_live', true)
            ->where('status', CustomerPaymentLink::PENDING)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->whereIn('customer_invoice_id', $ids)
            ->get(['customer_invoice_id', 'amount'])
            ->groupBy('customer_invoice_id')
            ->mapWithKeys(fn ($g, $id) => [(int) $id => round((float) $g->sum('amount'), 3)])->all();

        return ['orders' => $orders, 'whatsapp' => $whatsapp, 'links' => $links];
    }

    /** @return array<string, mixed> */
    private static function invoiceRow(CustomerInvoice $invoice, array $facts, float $cheque): array
    {
        $remaining = $invoice->outstanding();
        $paid = $invoice->paidTotal();
        $covered = collect($facts['orders'][$invoice->id] ?? []);
        $days = $invoice->daysOverdue();
        $link = $facts['links'][$invoice->id] ?? 0.0;

        return [
            'key' => 'invoice:'.$invoice->id,
            'kind' => 'invoice',
            'id' => (int) $invoice->id,
            'number' => (string) $invoice->number,
            'customer_id' => $invoice->customer_id !== null ? (int) $invoice->customer_id : null,
            'customer' => $invoice->customer?->name ?? $invoice->customer_name ?? '—',
            'branch_id' => $invoice->branch_id !== null ? (int) $invoice->branch_id : null,
            'date' => optional($invoice->issued_at)->format('Y-m-d'),
            'due_at' => optional($invoice->due_at)->format('Y-m-d'),
            'age_days' => self::ageDays($invoice->issued_at ?? $invoice->created_at),
            'days_overdue' => $days,
            'bucket' => Receivables::bucketOf($days),
            'total' => round((float) $invoice->total, 3),
            'paid' => $paid,
            'credited' => $invoice->creditedTotal(),
            'remaining' => $remaining,
            'cheque_pending' => round($cheque, 3),
            'status' => match (true) {
                $cheque > 0.0005 => self::CHEQUE,
                $paid > 0.0005 => self::PARTIAL,
                default => self::UNPAID,
            },
            'source' => self::invoiceSource($invoice, $covered, isset($facts['whatsapp'][$invoice->id])),
            'orders' => $covered->map(fn ($o) => (string) $o->number)->values()->all(),
            // ورابطُ دفعٍ ينتظر — لا يُطلب للفاتورة أكثرُ من باقيها (`PaymentLinks::awaiting`)
            'link_pending' => $link > 0.0005 ? round(min($link, $remaining), 3) : null,
        ];
    }

    /** @return array<string, mixed> */
    private static function orderRow(Order $order, float $remaining, float $paid, ?string $source = null): array
    {
        $cod = PaymentMethods::awaitsCashOnDelivery($order);

        return [
            'key' => 'order:'.$order->id,
            'kind' => 'order',
            'id' => (int) $order->id,
            'number' => (string) $order->number,
            'customer_id' => $order->customer_id !== null ? (int) $order->customer_id : null,
            'customer' => $order->customer?->name ?? $order->customer_name ?? '—',
            'branch_id' => $order->branch_id !== null ? (int) $order->branch_id : null,
            'date' => optional($order->ordered_at ?? $order->created_at)->format('Y-m-d'),
            'due_at' => null,
            'age_days' => self::ageDays($order->ordered_at ?? $order->created_at),
            // ولا استحقاقَ لطلبٍ لم يُفوتَر: لم يُتّفق على موعد — كما يقرأ `aging` الفاتورةَ بلا تاريخ
            'days_overdue' => 0,
            'bucket' => Receivables::bucketOf(0),
            'total' => round((float) $order->total, 3),
            'paid' => $paid,
            'credited' => 0.0,
            'remaining' => round($remaining, 3),
            'cheque_pending' => 0.0,
            'status' => match (true) {
                $cod => self::COD,
                $paid > 0.0005 => self::PARTIAL,
                default => self::UNPAID,
            },
            'source' => $source ?? match (true) {
                $order->channel === SalesChannel::POS => self::POS_CREDIT,
                $cod => self::WEBSITE_COD,
                $order->channel === SalesChannel::WEBSITE => self::WEBSITE,
                default => self::ORDER,
            },
            'orders' => [],
            'link_pending' => null,
        ];
    }

    /**
     * من أين جاءت الفاتورة — من أعمدتها وحدها.
     *
     * واتساب: رمزُ نموذجها (`WhatsAppOrderCheckout::FORM_TOKEN`) أو جلسةٌ تشير إليها.
     * ثمّ ما تغطّيه من طلبات: طلبُ صندوقٍ واحد هو بيعُه الآجل (`PosController` يُصدرها
     * لحظةَ البيع)، وما سواه فاتورةٌ جُمعت من طلبات. وما لا يغطّي طلبًا كُتب بيد.
     */
    private static function invoiceSource(CustomerInvoice $invoice, Collection $covered, bool $whatsappSession): string
    {
        if ($whatsappSession || str_starts_with((string) $invoice->form_token, WhatsAppOrderCheckout::FORM_TOKEN)) {
            return self::WHATSAPP;
        }

        if ($covered->isEmpty()) {
            return self::MANUAL;
        }

        return $covered->count() === 1 && $covered->first()->channel === SalesChannel::POS
            ? self::POS_CREDIT
            : self::FROM_ORDERS;
    }

    private static function ageDays(?Carbon $at): int
    {
        return $at === null ? 0 : max(0, (int) floor($at->copy()->startOfDay()->diffInDays(now()->startOfDay(), false)));
    }

    /* ═══════════ المجاميع والتنبيهات ═══════════ */

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return array<string, mixed>
     */
    private static function totals(int $businessId, ?int $branchId, array $rows): array
    {
        $by = [];

        foreach (array_keys(self::STATUSES) as $status) {
            $of = array_values(array_filter($rows, fn ($r) => $r['status'] === $status));
            $by[$status] = [
                'count' => count($of),
                'remaining' => round(array_sum(array_column($of, 'remaining')), 3),
            ];
        }

        return [
            'remaining' => round(array_sum(array_column($rows, 'remaining')), 3),
            'cheques' => round(array_sum(array_column($rows, 'cheque_pending')), 3),
            'count' => count($rows),
            'by_status' => $by,
            // ورصيدُ العملاء الدائن يُقال بجواره ولا يُطرح — كما في «مستحقات العملاء» باللوحة
            'credit' => $branchId === null ? Receivables::credit($businessId) : null,
        ];
    }

    /**
     * تنبيهاتٌ تُقرأ من أعمدةٍ قائمة — ولا تُصلح شيئًا.
     *
     *   - رابطُ دفعٍ ما زال مفتوحًا على فاتورةٍ سُدّدت: يُدفع منه فوق الباقي رصيدًا للعميل.
     *   - رابطٌ دُفع بعد انتهاء مهلته ولم تُفعَّل مهمّةُ تجهيز فاتورته: الإشعارُ لا يفعّلها
     *     (`CustomerInvoicePreparations::linkCounts`)، فتنتظر يدًا.
     *
     * @return array<string, list<array<string, mixed>>>
     */
    private static function flags(int $businessId, ?int $branchId): array
    {
        $inScope = fn (?CustomerInvoice $i) => $i !== null && ($branchId === null || (int) $i->branch_id === $branchId);
        $item = fn (CustomerPaymentLink $l) => [
            'invoice_id' => (int) $l->customer_invoice_id,
            'invoice' => (string) $l->invoice->number,
            'customer' => $l->invoice->customer?->name ?? $l->invoice->customer_name ?? '—',
            'reference' => (string) $l->reference,
            'amount' => round((float) $l->amount, 3),
        ];

        $openOnPaid = CustomerPaymentLink::where('business_id', $businessId)
            ->where('is_live', true)
            ->where('status', CustomerPaymentLink::PENDING)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->whereNotNull('customer_invoice_id')
            ->with('invoice.customer')->orderBy('id')->get()
            ->filter(fn (CustomerPaymentLink $l) => $inScope($l->invoice)
                && $l->invoice->status === CustomerInvoice::ISSUED && $l->invoice->outstanding() <= 0)
            ->map($item)->values()->all();

        $waiting = CustomerInvoicePreparation::where('business_id', $businessId)
            ->whereNull('activated_at')->pluck('customer_invoice_id')->map(fn ($id) => (int) $id)->all();

        $latePaid = $waiting === [] ? [] : CustomerPaymentLink::where('business_id', $businessId)
            ->where('status', CustomerPaymentLink::PAID)
            ->whereNull('cancelled_at')
            ->whereNotNull('expires_at')->whereNotNull('paid_at')
            ->whereColumn('paid_at', '>', 'expires_at')
            ->whereIn('customer_invoice_id', $waiting)
            ->with('invoice.customer')->orderBy('id')->get()
            ->filter(fn (CustomerPaymentLink $l) => $inScope($l->invoice))
            ->map($item)->values()->all();

        return ['open_link_on_paid' => $openOnPaid, 'late_paid_link_unprepared' => $latePaid];
    }
}
