<?php

namespace App\Http\Controllers\Admin\Purchasing;

use App\Exceptions\OverlapRefused;
use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\Document\PaperSize;
use App\Support\DocumentPaper;
use App\Support\DocumentRenderer;
use App\Support\Ledger;
use App\Support\OverlapAck;
use App\Support\Pagination;
use App\Support\Permissions;
use App\Support\Refusal;
use App\Support\SaudPurchases;
use App\Support\Search;
use App\Support\Sort;
use App\Support\SupplierBillMode;
use App\Support\StockPurchases;
use App\Support\SupplierBillNature;
use App\Support\SupplierBillOverlap;
use App\Support\SupplierBillState;
use App\Support\SupplierBillView;
use App\Support\SupplierInvoices;
use App\Support\SupplierPayments;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * سندات المورّدين — ما لهم علينا، ومتى يُستحقّ.
 *
 * السند هو الباب الذي تدخل منه الذمّة إلى الدفتر: أمر الشراء يُحرّك المخزون
 * ولا يُنشئ التزامًا (قد يُلغى قبل أن يُفوتر)، والسند يُنشئه. ولهذا يُرحَّل
 * السند لا الأمر، وإلا ظهر على المتجر دَينٌ لمجرّد أنه طلب بضاعة.
 *
 * والسداد قيدٌ ثانٍ لا تعديلٌ للأول: الأوّل يقول «عليّ»، والثاني يقول «دفعتُ».
 * ودمجُهما يُخفي متى نشأ الدَّين ومتى انتهى.
 */
class SupplierInvoiceController extends Controller
{
    /**
     * ما يُرتَّب في سندات الموردين.
     *
     * و«المتبقّي» عمودٌ محسوب (الإجمالي ناقص المدفوع) لا عمودَ قاعدة، فيُرتَّب
     * بالفرق نفسه لا باسمٍ لا وجود له.
     */
    private const SORTS = [
        'reference' => 'supplier_ref',
        'issued_at' => 'issued_at',
        'due_at' => 'due_at',
        'total' => 'total',
        'status' => 'status',
    ];

    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    public function index(Request $request): Response
    {
        /*
         * والقراءةُ فعلٌ يُمنح: هذه الشاشة تقول ما على المتجر لمورّديه وبكم
         * اشترى منهم — وقسمُ «المشتريات» يُمنح لمن يطلب البضاعة.
         */
        if (! auth()->user()?->may(Permissions::INVOICE_VIEW)) {
            abort(403);
        }

        $bid = $this->bid();
        Ledger::ensureSystemAccounts($bid);

        $q = SupplierInvoice::where('business_id', $bid)->with(['supplier', 'purchaseOrder']);

        if ($s = Search::term($request)) {
            $like = Search::like();
            $q->where(fn ($w) => $w->where('supplier_ref', $like, "%{$s}%")
                ->orWhere('notes', $like, "%{$s}%")
                ->orWhereHas('supplier', fn ($sp) => $sp->where('name', $like, "%{$s}%")));
        }
        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }
        if ($approval = $request->query('approval')) {
            $q->where('approval_status', $approval);
        }
        if ($supplier = $request->query('supplier')) {
            $q->where('supplier_id', $supplier);
        }

        // ومرشِّحاتُ الحالة والطبيعة والفرع لمتجرٍ اختار طريقتَه وحده — وغيرُه لا يقرأ منها شيئًا
        $chosen = SupplierBillMode::chosen($bid) !== null;
        $billFilters = ['state', 'nature', 'branch'];
        if ($chosen) {
            if (in_array($state = $request->query('state'), SupplierBillState::ALL, true)) {
                SupplierBillState::scope($q, $state);
            }
            if (in_array($nature = $request->query('nature'), SupplierBillNature::ALL, true)) {
                $q->where('purchase_nature', $nature);
            }
            if (($branch = $request->query('branch')) !== null && ctype_digit((string) $branch)) {
                $q->where('branch_id', (int) $branch);
            }
        }

        Sort::apply($q, $request, self::SORTS, fn ($w) => $w->orderByDesc('issued_at')->orderByDesc('id'));

        $invoices = $q->paginate(Pagination::perPage($request, 20))->withQueryString();

        $all = SupplierInvoice::where('business_id', $bid)->get();

        /*
         * ومن بلغ الدفترَ منها يُعرف باستعلامٍ واحد لا باستعلامٍ لكلّ صفّ.
         *
         * ويُقرأ لتُرسم المقابض على ما يقبله الخادم: زرُّ حذفٍ على سندٍ أُلغي
         * — وقيدُه وعكسُه في الدفتر — يفتح حوارَ تأكيدٍ ثمّ يردّه الخادم.
         */
        $posted = JournalEntry::where('business_id', $bid)
            ->where('sourceable_type', SupplierInvoice::class)
            ->whereIn('sourceable_id', collect($invoices->items())->pluck('id'))
            ->pluck('sourceable_id')->unique()->flip();

        // وحقولُ الطريقة المختارة لكلّ صفّ — لمتجرٍ اختارها وحده (`SupplierBillView`)
        $bill = $chosen ? SupplierBillView::rows($bid, collect($invoices->items())) : [];

        // وحالةُ المطابقة لكلّ صفٍّ مرّةً واحدة (الحالةُ والملاحظاتُ من جوابٍ واحد)
        $matching = collect($invoices->items())->mapWithKeys(fn ($i) => [$i->id => self::matching($i)]);

        return Inertia::render('Admin/Purchases/Invoices', [
            'invoices' => collect($invoices->items())->map(fn ($i) => [
                'id' => $i->id,
                'supplier' => $i->supplier?->name ?? '—',
                'supplier_id' => $i->supplier_id,
                'reference' => $i->supplier_ref,
                'order' => $i->purchaseOrder?->number,
                // ومفتاحُ الأمر معه: الرقمُ يُقرأ، والمفتاحُ يفتح صفحتَه
                'order_id' => $i->purchase_order_id,
                'issued_at' => optional($i->issued_at)->format('Y-m-d'),
                'due_at' => optional($i->due_at)->format('Y-m-d'),
                'subtotal' => (float) $i->subtotal,
                'tax' => (float) $i->tax,
                'total' => (float) $i->total,
                'paid' => (float) $i->paid,
                // المستحقُّ للمعتمَد وحده: الملغى والمرفوض والمنتظِر لا ذمّةَ عليه (الحقيقةُ هنا لا في الشاشة)
                'outstanding' => $i->owed() ? $i->outstanding() : 0.0,
                'status' => $i->status,
                'approval_status' => $i->approval_status,
                'match_status' => $matching[$i->id]['status'],
                'match_notes' => $matching[$i->id]['notes'],
                'override_reason' => $i->override_reason,
                'rejection_reason' => $i->rejection_reason,
                'attachment' => $i->attachment ? ($i->attachment_name ?: __('فاتورة المورّد')) : null,
                // قيمةُ ما وصل فعلًا على أمره — الرقمُ الذي يُقابَل به السند
                'received_value' => $i->purchase_order_id
                    ? SupplierInvoices::receivedValue((int) $i->purchase_order_id)
                    : null,
                'order_total' => $i->purchaseOrder ? (float) $i->purchaseOrder->total : null,
                'overdue' => $i->isOverdue(),
                'notes' => $i->notes,
                // ما يقبله `destroy` بحروفه — لا قاعدةً ثانيةً في الشاشة تفترق عنه
                'can_delete' => $i->approval_status !== SupplierInvoices::APPROVED
                    && (float) $i->paid <= 0
                    && ! $posted->has($i->id),
            ] + ($chosen ? ['bill' => $bill[$i->id]] : []))->all(),
            'pagination' => Pagination::meta($invoices),
            'filters' => $request->only('q', 'status', 'supplier', 'approval', ...($chosen ? $billFilters : []))
                + Sort::params($request, self::SORTS),
            'sorts' => Sort::keys(self::SORTS),
            'suppliers' => Supplier::where('business_id', $bid)->orderBy('name')
                // بلغة الواجهة — القائمة تُقرأ، و`name` يبقى ما يُبحث به
                ->get(['id', 'name', 'name_en'])
                ->map(fn ($s) => ['value' => $s->id, 'label' => Demo::ln($s->name, $s->name_en)])->all(),
            // أوامرُ لم تُفوتَر بعد — ربط السند بأمره يمنع عدّ الشراء مرّتين
            'orders' => PurchaseOrder::where('business_id', $bid)
                ->whereDoesntHave('invoices')->orderByDesc('id')->limit(100)
                ->get(['id', 'number', 'supplier_id', 'total'])
                ->map(fn ($o) => [
                    'value' => $o->id,
                    'label' => $o->number.' — '.number_format((float) $o->total, 3),
                    'supplier_id' => $o->supplier_id,
                    'total' => (float) $o->total,
                ])->all(),
            /*
             * والبطاقةُ تقول ما على المتجر — من المعتمَد وحده.
             *
             * كانت تجمع كلَّ سندٍ في الجدول أيًّا كانت حالُه: المرفوضُ لا قيدَ
             * له، والملغى عُكس قيدُه، والمعلَّقُ لم يوقّعه أحدٌ ولا يُسدَّد —
             * وثلاثتُها كانت تُقرأ دَينًا. والتعريفُ في `SupplierInvoice::scopeOwed`.
             *
             * وما ينتظر التوقيع يُقال بعدده في شريطٍ فوق الجدول، لا يُخلط
             * بالدَّين في رقمٍ واحد.
             */
            'summary' => [
                'count' => $all->count(),
                'outstanding' => round($all->filter(fn ($i) => $i->owed())->sum(fn ($i) => $i->outstanding()), 3),
                'overdue' => $all->filter(fn ($i) => $i->isOverdue())->count(),
                'overdue_value' => round($all->filter(fn ($i) => $i->isOverdue())->sum(fn ($i) => $i->outstanding()), 3),
            ],
            'today' => now()->format('Y-m-d'),
            'pendingCount' => SupplierInvoice::where('business_id', $bid)
                ->where('approval_status', SupplierInvoices::PENDING)->count(),
            // ومن يرى الزرّ هو من يملك الفعل
            'canApprove' => (bool) auth()->user()?->may(Permissions::INVOICE_APPROVE),
            'canOverride' => (bool) auth()->user()?->may(Permissions::INVOICE_OVERRIDE),
            'canReject' => (bool) auth()->user()?->may(Permissions::INVOICE_REJECT),
            'canCreate' => (bool) auth()->user()?->may(Permissions::INVOICE_CREATE),
            'canPay' => (bool) auth()->user()?->may(Permissions::INVOICE_PAY),
            'canSeeAttachment' => (bool) auth()->user()?->may(Permissions::ATTACHMENT_VIEW),
        // لمتجر سعود وللمتجر الذي اختار «الصرف المباشر» وحدهما: البنوكُ التي يُخصم منها عند الاعتماد والسداد
        ] + (SupplierBillMode::paysFromChosenAccount($bid) ? ['saudPurchases' => [
            'banks' => SupplierPayments::bankOptions($bid),
        ]] : [])
        // ولمتجرٍ اختار طريقتَه وحده: الحالةُ والطبيعةُ والفرعُ وتنبيهُ التسوية والنماذج (سعودُ القائمة وغيرُ المختار كما كانا)
        + ($chosen ? ['supplierBills' => SupplierBillView::page($bid, true) + [
            'canReverse' => (bool) (auth()->user()?->may(Permissions::INVOICE_PAY) && auth()->user()?->may(Permissions::JOURNAL_REVERSE)),
        ]] : [])
        // ومن لم يختر: إعدادُ الطريقة يُجلب عند فتح نافذته وحدها — لا يدخل حمولةَ الصفحة
        + (! $chosen ? ['billSettings' => Inertia::optional(fn () => ['mode' => null, 'since' => null])] : [])
        // وأصنافُ نموذج المشتريات المخزونية تُجلب عند فتحه
        + ($chosen ? ['stockProducts' => Inertia::optional(fn () => $this->stockProducts($bid))] : []));
    }

    /** أصنافُ المتجر القابلةُ لسندٍ مخزونيّ — لا بضاعةَ البوتيك ولا المحذوف */
    private function stockProducts(int $bid): array
    {
        return \App\Models\Product::where('business_id', $bid)->whereNull('boutique_id')->orderBy('name')
            ->get(['id', 'name', 'name_en', 'cost'])
            ->map(fn ($p) => ['value' => (string) $p->id, 'label' => Demo::ln($p->name, $p->name_en), 'cost' => (float) $p->cost])->all();
    }

    /**
     * صفحةُ السند — ما فيه، وما جرى له، وورقتُه.
     *
     * ═══ ولمَ لم تكن موجودة ═══
     *
     * كان السندُ صفًّا في جدولٍ لا يُفتح: رقمُ المورّد نصٌّ رماديّ، وكلُّ
     * ما يُعرف عنه يُقرأ من الأعمدة الخمسة الظاهرة. ومن أراد أن يعرف من
     * اعتمده أو لماذا رُفض أو متى سُدّد منه شيء — لا موضعَ يقوله.
     *
     * ═══ وورقةُ هذا السند ليست من صنعنا ═══
     *
     * السندُ **ورقةُ المورّد** يسجّلها التاجر عنده: رقمُها رقمُه، وشكلُها
     * شكلُه. فلا تُولَّد لها ورقةٌ بهويّة أبعاد — ذاك إصدارُ مستندٍ باسم
     * غيرِنا. والمرفقُ هو ورقتُها، ويُفتح كما رُفع.
     *
     * والورقةُ التي **هي لنا** أمرُ الشراء المرتبط به: هو ما أصدرناه نحن
     * إلى هذا المورّد بهذه البضاعة. فتُعرض إلى جانب التفاصيل حين يوجد
     * ارتباط، ويُقال صراحةً إنّها ورقةُ الأمر لا ورقةُ السند.
     */
    public function show(int|string $id): Response
    {
        if (! auth()->user()?->may(Permissions::INVOICE_VIEW)) {
            abort(403);
        }

        $bid = $this->bid();

        $invoice = SupplierInvoice::where('business_id', $bid)
            ->with(['supplier', 'purchaseOrder.items', 'purchaseOrder.supplier'])
            ->findOrFail($id);

        $mayAttachment = (bool) auth()->user()?->may(Permissions::ATTACHMENT_VIEW);

        /* وأسماءُ من وقّعوا تُقرأ دفعةً واحدة — لا استعلامًا لكلّ اسم */
        $actors = User::whereIn('id', array_filter([
            $invoice->submitted_by, $invoice->approved_by, $invoice->rejected_by,
        ]))->pluck('name', 'id');

        /*
         * والسداداتُ تُقرأ من الدفتر لا من عمود «المدفوع».
         *
         * العمودُ يقول كم دُفع، والدفترُ يقول **متى ومن أين**. وهو ما
         * يُسأل عنه عند المراجعة: سُدّد ٣٠ من ١٠٠ — في أيّ يومٍ ومن الصندوق
         * أم من البنك؟
         */
        $payments = JournalEntry::where('business_id', $bid)
            ->where('sourceable_type', SupplierInvoice::class)
            ->where('sourceable_id', $invoice->id)
            ->where('source', 'سداد مورّد')
            ->with('lines')
            ->orderBy('entry_date')->orderBy('id')
            ->get()
            ->map(fn ($e) => [
                'number' => $e->number,
                'at' => optional($e->entry_date)->format('Y-m-d'),
                'amount' => round((float) $e->lines->sum('debit'), 3),
            ])->all();

        $po = $invoice->purchaseOrder;
        $chosen = SupplierBillMode::chosen($bid) !== null;

        return Inertia::render('Admin/Purchases/InvoiceShow', [
            'invoice' => [
                'id' => $invoice->id,
                'reference' => $invoice->supplier_ref,
                'supplier' => $invoice->supplier?->name,
                'supplier_id' => $invoice->supplier_id,
                'issued_at' => optional($invoice->issued_at)->format('Y-m-d'),
                'due_at' => optional($invoice->due_at)->format('Y-m-d'),
                'subtotal' => (float) $invoice->subtotal,
                'tax' => (float) $invoice->tax,
                'total' => (float) $invoice->total,
                'paid' => (float) $invoice->paid,
                'outstanding' => $invoice->owed() ? $invoice->outstanding() : 0.0,
                'status' => $invoice->status,
                'approval_status' => $invoice->approval_status,
                'match_status' => self::matching($invoice)['status'],
                'match_notes' => self::matching($invoice)['notes'],
                'override_reason' => $invoice->override_reason,
                'rejection_reason' => $invoice->rejection_reason,
                'overdue' => $invoice->isOverdue(),
                'notes' => $invoice->notes,
                'submitted_by' => $actors[$invoice->submitted_by] ?? null,
                'approved_at' => optional($invoice->approved_at)->format('Y-m-d'),
                'approved_by' => $actors[$invoice->approved_by] ?? null,
                'rejected_at' => optional($invoice->rejected_at)->format('Y-m-d'),
                'rejected_by' => $actors[$invoice->rejected_by] ?? null,
                /*
                 * ووجودُ المرفق سؤالٌ غيرُ «هل تقرؤه؟».
                 *
                 * من لا يملك فتحَ المرفقات لا يُبنى له رابط — وتقول له
                 * الشاشة إنّ ثمّة ورقةً لا تُفتح، لا إنّه لا ورقة.
                 */
                'has_attachment' => $invoice->attachment !== null,
                'attachment' => $invoice->attachment && $mayAttachment
                    ? route('admin.purchases.invoices.attachment', $invoice->id) : null,
                'attachment_name' => $invoice->attachment
                    ? ($invoice->attachment_name ?: __('فاتورة المورّد')) : null,
            // وحقولُ الطريقة المختارة لمتجرٍ اختارها وحده
            ] + ($chosen ? ['bill' => SupplierBillView::rows($bid, collect([$invoice]))[$invoice->id]] : []),
            'payments' => $payments,
            'order' => $po ? [
                'id' => $po->id,
                'number' => $po->number,
                'total' => (float) $po->total,
                'received_value' => SupplierInvoices::receivedValue((int) $po->id),
            ] : null,
            /*
             * وورقةُ السند نفسِه — وكانت ورقةَ أمر الشراء.
             *
             * السندُ لم يكن له مستند، فوُضعت ورقةُ الأمر مكانها: قاربت
             * الغرضَ ولم تكن هي. ومن يراجع سندًا بمئتين كان يرى أمامه
             * أصنافَ أمرٍ إجماليُّه غيرُ إجماليّه — وهو الخلافُ الذي تقيسه
             * المطابقةُ أصلًا.
             *
             * وورقةُ الأمر تبقى على بُعد نقرة: `order.id` يفتح صفحتَه.
             */
            'paper' => [
                'html' => DocumentRenderer::generic($bid, 'supplier_invoice', DocumentPaper::forSupplierInvoice($invoice)),
                'size' => PaperSize::A4,
                'url' => route('admin.purchases.invoices.pdf', $invoice->id),
            ],
            'can' => [
                'approve' => (bool) auth()->user()?->may(Permissions::INVOICE_APPROVE),
                'reject' => (bool) auth()->user()?->may(Permissions::INVOICE_REJECT),
                'pay' => (bool) auth()->user()?->may(Permissions::INVOICE_PAY),
            // عكسُ الدفعة لمتجر سعود وحده، وفعلٌ غيرُ السداد: السدادُ وعكسُ القيد معًا (`reversePayment`)
            ] + (SupplierBillMode::canReversePayments($bid) ? [
                'reverse' => (bool) (auth()->user()?->may(Permissions::INVOICE_PAY) && auth()->user()?->may(Permissions::JOURNAL_REVERSE)),
            ] : []),
            'today' => now()->format('Y-m-d'),
        // ولمتجر سعود وحده: البنوكُ والبنكُ المختار وسداداتٌ تُعكس — وغيرُه لا يُرسَل له شيءٌ منها
        ] + (SupplierBillMode::paysFromChosenAccount($bid) ? ['saudPurchases' => [
            'banks' => SupplierPayments::bankOptions($bid),
            'bank_account_id' => $invoice->bank_account_id ? (string) $invoice->bank_account_id : null,
            'payments' => SupplierPayments::payments($invoice),
            'category' => SaudPurchases::CATEGORY,
        ]] : [])
        // ولمتجرٍ اختار طريقتَه: الطريقةُ وعكسُ الدفعات، وسداداتُ التسوية الشهرية تُقرأ من الدفتر (تُعكس من صفحة التسوية)
        + ($chosen ? ['supplierBills' => [
            'mode' => SupplierBillMode::chosen($bid),
            'canReverse' => (bool) (auth()->user()?->may(Permissions::INVOICE_PAY) && auth()->user()?->may(Permissions::JOURNAL_REVERSE)),
            'payments' => SupplierPayments::payments($invoice),
            // وسندٌ معلَّقٌ بلا طبيعةٍ يُصنَّف عند اعتماده — ولا تُرسل القائمةُ لغيره
        ] + ($invoice->approval_status === SupplierInvoices::PENDING && $invoice->purchase_nature === null && $invoice->purchase_order_id === null
            ? ['expenseTypes' => SupplierBillView::expenseTypes($bid)] : [])] : []));
    }

    public function store(Request $request)
    {
        if (! auth()->user()?->may(Permissions::INVOICE_CREATE)) {
            abort(403);
        }

        $bid = $this->bid();

        $data = $request->validate([
            'supplier_id' => ['required', Rule::exists('suppliers', 'id')->where('business_id', $bid)],
            /*
             * وأمرُ الشراء يكون لهذا المورّد، ولا يكون مفوتَرًا من قبل.
             *
             * القائمة في الشاشة تعرض غير المفوتَر وحده — والتحقّق كان يقبل أيّ
             * رقم. فسندان على أمرٍ واحد يعدّان الشراء مرّتين: دَينٌ مضاعف على
             * المتجر في حساب الموردين، وتكلفةٌ مضاعفة في المخزون بالدفتر.
             * وأمرُ مورّدٍ آخر يُعلَّق على سند هذا فيختلط الحسابان.
             */
            'purchase_order_id' => [
                'nullable',
                Rule::exists('purchase_orders', 'id')->where('business_id', $bid)
                    ->where(fn ($q) => $q->where('supplier_id', $request->input('supplier_id'))),
                Rule::unique('supplier_invoices', 'purchase_order_id')->where('business_id', $bid),
            ],
            'supplier_ref' => ['required', 'string', 'max:60'],
            'issued_at' => ['required', 'date'],
            'due_at' => ['nullable', 'date', 'after_or_equal:issued_at'],
            'subtotal' => ['required', 'numeric', 'min:0'],
            'tax' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'attachment' => ['nullable', 'file', 'max:10240', 'extensions:jpg,jpeg,png,pdf,webp,heic', new \App\Rules\RealAttachment],
            'approve_now' => ['nullable', 'boolean'],
            'override_reason' => ['nullable', 'string', 'max:200'],
        ] + $this->natureRules($bid), [
            'purchase_order_id.exists' => __('أمر الشراء ليس لهذا المورّد'),
            'purchase_order_id.unique' => __('هذا الأمر مفوتَرٌ بسندٍ سابق'),
        ]);

        if (SupplierBillMode::mustChooseFirst($bid)) {
            return back()->withInput()->withErrors(['subtotal' => __('اختر طريقة سندات الموردين من «إعدادات المشتريات» قبل تسجيل أول سند.')]);
        }

        // وطبيعةُ الشراء وما يتبعها — لمتجرٍ اختار طريقتَه وحده؛ وغيرُه لا يُقرأ منها شيء
        try {
            $data = $this->natureData($bid, $data);
        } catch (RuntimeException $e) {
            return back()->withInput()->withErrors(['purchase_nature' => Refusal::message($e)]);
        }

        /*
         * السند الواحد لا يُدخَل مرّتين.
         *
         * القيد الفريد في القاعدة يمنعه، لكنّه يمنعه بخطأ ٥٠٠ لا برسالة —
         * وهو أكثر أخطاء الإدخال شيوعًا: يُدخِله المحاسب ثم يُدخِله من بعده
         * ظنًّا أنه لم يُسجَّل، فيتضاعف الدَّين على المتجر.
         */
        $exists = SupplierInvoice::where('business_id', $bid)
            ->where('supplier_id', $data['supplier_id'])
            ->where('supplier_ref', $data['supplier_ref'])->exists();

        if ($exists) {
            return back()->withInput()->withErrors([
                'supplier_ref' => __('سندٌ بهذا الرقم مسجَّل لهذا المورّد أصلًا'),
            ]);
        }

        // يُقرأ قبل رفع المرفق: طلبٌ مرفوضٌ لا يترك ملفًّا بلا صفّ — ولغير سعود لا يُقرأ شيء
        $saudPay = SupplierBillMode::paysFromChosenAccount($bid) && $request->boolean('approve_now')
            ? $this->saudPayAtApproval($request) : [];

        $ack = OverlapAck::from($request);

        $stored = null;
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $data['attachment_name'] = $file->getClientOriginalName();
            // القرصُ الخاصّ لا العامّ: ورقةُ مورّدٍ فيها أسعارُ شرائك
            $stored = $data['attachment'] = $file->store("supplier-invoices/{$bid}", 'local');
        }

        try {
            /*
             * والكتابةُ لا تُرحّل.
             *
             * كان القيدُ يقع هنا: يُدخله المحاسب فيصير على المتجر دَينٌ في
             * الدفتر قبل أن يراه أحد. والذمّةُ تنشأ بالاعتماد وحده — انظر
             * `SupplierInvoices::approve`.
             *
             * و«اعتمِد الآن» لمن يملك الفعل: متجرٌ صاحبُه محاسبُه لا يُلزَم
             * بضغطتين على ورقةٍ كتبها بيده.
             *
             * ═══ والاثنان معًا أو لا شيء ═══
             *
             * كان السندُ يلتزم ثمّ يُرفض اعتمادُه — بفترةٍ مقفلة أو بغيرها —
             * فيبقى السندُ معلّقًا ويُحذف مرفقُه من القرص تحته (السطر التالي)،
             * ويُردّ إعادةُ الإرسال بـ«رقم السند مكرّر». فصار الرفضُ يُرجع
             * الصفحةَ كما كانت: لا سندَ كُتب، والنموذجُ بقيمه.
             */
            $invoice = DB::transaction(function () use ($bid, $data, $request, $saudPay, $ack) {
                /*
                 * المتجرُ قبل أوّل كتابة: إدراجُ السند يمسك صفَّ المتجر بقفل مشاركة ثمّ يطلب الاعتمادُ قفلَه
                 * كاملًا في `Ledger::post` — سندان في اللحظة نفسها يسقط أحدهما (40P01). انظر `ExpenseController::store`.
                 */
                Business::whereKey($bid)->lockForUpdate()->first();

                $invoice = SupplierInvoices::create($bid, $data, auth()->user());

                // الاعتمادُ الفوريّ يشترط العرضَ والاعتمادَ معًا كمسار الاعتماد؛ ومن لا يملكهما يُحفظ سندُه معلَّقًا كما كان
                if ($request->boolean('approve_now') && auth()->user()?->may(Permissions::INVOICE_VIEW) && auth()->user()?->may(Permissions::INVOICE_APPROVE)) {
                    // ولمتجر سعود وللصرف المباشر: البنكُ والسدادُ عند الاعتماد — انظر `SupplierPayments::approve`
                    if (SupplierBillMode::paysFromChosenAccount($bid)) {
                        SupplierPayments::approve($invoice, auth()->user(), $request->input('override_reason'), $saudPay, ack: $ack);
                    } else {
                        SupplierInvoices::approve($invoice, auth()->user(), $request->input('override_reason'), $ack);
                    }
                }

                return $invoice;
            });
        } catch (RuntimeException $e) {
            if ($stored) {
                Storage::disk('local')->delete($stored);
            }

            return back()->withInput()->withErrors($e instanceof OverlapRefused ? ['overlap' => Refusal::message($e)] : ['subtotal' => Refusal::message($e)]);
        }

        return back()->with('toast', [
            'msg' => $invoice->fresh()->approval_status === SupplierInvoices::APPROVED
                ? __('سُجّل السند واعتُمد')
                : __('سُجّل السند — بانتظار الاعتماد'),
            'type' => 'success',
        ]);
    }

    /**
     * مشترياتٌ مخزونيّة بسند — بنودُها (منتج، كمّيّة، تكلفة، خصم) وفرعٌ ومورّد: يُنشأ أمرٌ مباشرٌ مع السند في معاملة (`StockPurchases`).
     *
     * لا قيدَ ولا رفَّ هنا: الاستلامُ المعتمَد يغيّر الرفَّ والتكلفة، واعتمادُ السند يُفرغ «مستلمة بلا فاتورة»، والسدادُ بعدهما.
     * ولمتجرٍ اختار طريقتَه وحده؛ وغيرُه يُردّ برسالة.
     */
    public function storeStock(Request $request)
    {
        if (! auth()->user()?->may(Permissions::INVOICE_CREATE)) {
            abort(403);
        }

        $bid = $this->bid();

        $data = $request->validate([
            'supplier_id' => ['required', 'integer'],
            'branch_id' => ['required', 'integer'],
            'supplier_ref' => ['required', 'string', 'max:60'],
            'issued_at' => ['required', 'date'],
            'due_at' => ['nullable', 'date', 'after_or_equal:issued_at'],
            'tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.cost' => ['required', 'numeric', 'min:0.001'],
            'items.*.discount' => ['nullable', 'numeric', 'min:0'],
        ], [
            'items.required' => __('أضف صنفًا واحدًا على الأقل'),
            'items.min' => __('أضف صنفًا واحدًا على الأقل'),
            'items.*.quantity.min' => __('الكمية يجب أن تكون أكبر من صفر'),
        ], [
            'items.*.quantity' => __('الكمية'),
            'items.*.cost' => __('تكلفة الوحدة'),
            'items.*.discount' => __('خصم البند'),
        ]);

        try {
            $invoice = StockPurchases::create($bid, $data, auth()->user());
        } catch (RuntimeException $e) {
            return back()->withInput()->withErrors(['items' => Refusal::message($e)]);
        }

        return back()->with('toast', [
            'msg' => __('سُجّل السند — بانتظار الاعتماد'),
            'type' => 'success',
            'invoice_id' => $invoice->id,
        ]);
    }

    /**
     * قواعدُ طبيعة الشراء — الفرعُ والصنفُ من هذا المتجر وحده.
     *
     * @return array<string, array<int, mixed>>
     */
    private function natureRules(int $bid): array
    {
        return [
            'purchase_nature' => ['nullable', Rule::in(SupplierBillNature::ALL)],
            'expense_type' => ['nullable', 'string', 'max:255'],
            'branch_id' => ['nullable', Rule::exists('branches', 'id')->where('business_id', $bid)],
            'product_id' => ['nullable', Rule::exists('products', 'id')->where('business_id', $bid)->whereNull('deleted_at')],
        ];
    }

    /**
     * يُبقي حقولَ الطبيعة إن سُمّيت طبيعة، ويتحقّق من لزومها — وإلّا يُسقطها فيبقى السندُ كما كان حرفًا.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     *
     * @throws RuntimeException
     */
    private function natureData(int $bid, array $data): array
    {
        if (empty($data['purchase_nature'])) {
            // ومن اختار طريقتَه يُسأل عنها هنا لا في الشاشة وحدها: سندٌ بلا طبيعةٍ يُقيَّد مخزونًا فلا تبلغ تكلفتُه الربح
            if (SupplierBillMode::chosen($bid) !== null) {
                throw new RuntimeException(__('اختر طبيعة الشراء — بلا طبيعةٍ يُقيَّد السند مخزونًا ولا تظهر تكلفته في الأرباح.'));
            }

            foreach (['purchase_nature', 'expense_type', 'branch_id', 'product_id'] as $k) {
                unset($data[$k]);
            }

            return $data;
        }

        SupplierBillNature::assertValid($bid, $data);

        return $data;
    }

    /** اعتمادُ السند — وهنا وحدَه تنشأ الذمّة */
    public function approve(Request $request, $id)
    {
        // الصلاحيّتان مستقلّتان ولا تُمنح إحداهما بالأخرى — والاعتمادُ يشترطهما معًا: لا يُعتمد ما لا يُرى
        if (! auth()->user()?->may(Permissions::INVOICE_VIEW) || ! auth()->user()?->may(Permissions::INVOICE_APPROVE)) {
            abort(403);
        }

        $data = $request->validate(['override_reason' => ['nullable', 'string', 'max:200']] + $this->natureRules($this->bid()));
        $ack = OverlapAck::from($request);
        $invoice = SupplierInvoice::where('business_id', $this->bid())->findOrFail($id);

        // سندٌ بلا طبيعةٍ يُصنَّف عند اعتماده إن سُمّيت — ومن سُمّيت له طبيعةٌ لا تتبدّل صامتةً
        if (! empty($data['purchase_nature']) && $invoice->approval_status === SupplierInvoices::PENDING && $invoice->purchase_nature === null) {
            try {
                $classified = $this->natureData($this->bid(), $data + ['purchase_order_id' => $invoice->purchase_order_id]);
            } catch (RuntimeException $e) {
                return back()->withErrors(['approve' => Refusal::message($e)]);
            }

            $invoice->update([
                'purchase_nature' => $classified['purchase_nature'],
                'expense_type' => $classified['purchase_nature'] === SupplierBillNature::OPERATING ? ($classified['expense_type'] ?? null) : null,
                'branch_id' => $classified['branch_id'] ?? null,
                'product_id' => $classified['product_id'] ?? null,
            ]);
        }

        // وسندٌ كُتب معلَّقًا قبل أن يختار المتجرُ طريقتَه: يُصنَّف الآن، وإلّا قُيّد مخزونًا فلم تبلغ تكلفتُه الربح.
        // والمرتبطُ بأمر شراءٍ مخزونٌ أصلًا فلا يُسأل عنه.
        if ($invoice->approval_status === SupplierInvoices::PENDING && $invoice->purchase_nature === null
            && $invoice->purchase_order_id === null && SupplierBillMode::chosen($this->bid()) !== null) {
            return back()->withErrors(['purchase_nature' => __('اختر طبيعة الشراء — بلا طبيعةٍ يُقيَّد السند مخزونًا ولا تظهر تكلفته في الأرباح.')]);
        }

        // متجرُ سعود والصرفُ المباشر: البنكُ والسدادُ عند الاعتماد (`SupplierPayments`) — وغيرُه كما كان حرفًا
        if (SupplierBillMode::paysFromChosenAccount($this->bid())) {
            $pay = $this->saudPayAtApproval($request);

            try {
                SupplierPayments::approve($invoice, auth()->user(), $data['override_reason'] ?? null, $pay, $replayed, $ack);
            } catch (OverlapRefused $e) {
                return back()->withErrors(['overlap' => $e->getMessage()]);
            } catch (RuntimeException $e) {
                return back()->withErrors(['approve' => Refusal::message($e)]);
            }

            if ($replayed) {
                return back()->with('toast', ['msg' => __('هذا السداد سُجّل من قبل — لم يُقيَّد ثانيةً.'), 'type' => 'info']);
            }

            return back()->with('toast', [
                'msg' => $pay['now'] ? __('اعتُمد السند :n وسُجّل سداده', ['n' => $invoice->supplier_ref])
                    : __('اعتُمد السند :n', ['n' => $invoice->supplier_ref]),
                'type' => 'success',
            ]);
        }

        try {
            SupplierInvoices::approve($invoice, auth()->user(), $data['override_reason'] ?? null, $ack);
        } catch (OverlapRefused $e) {
            return back()->withErrors(['overlap' => $e->getMessage()]);
        } catch (RuntimeException $e) {
            return back()->withErrors(['approve' => Refusal::message($e)]);
        }

        return back()->with('toast', [
            'msg' => __('اعتُمد السند :n', ['n' => $invoice->supplier_ref]), 'type' => 'success',
        ]);
    }

    /**
     * رفضُ السند — بسببٍ مكتوب، ولا قيدَ له.
     *
     * وصلاحيتُه غيرُ صلاحية الاعتماد: الرفضُ لا يُنشئ ذمّةً ولا يكتب قيدًا.
     */
    public function reject(Request $request, $id)
    {
        if (! auth()->user()?->may(Permissions::INVOICE_REJECT)) {
            abort(403);
        }

        $data = $request->validate(['reason' => ['required', 'string', 'max:200']], [], [
            'reason' => __('سبب الرفض'),
        ]);

        $invoice = SupplierInvoice::where('business_id', $this->bid())->findOrFail($id);

        try {
            SupplierInvoices::reject($invoice, $data['reason'], auth()->user());
        } catch (RuntimeException $e) {
            return back()->withErrors(['approve' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('رُفض السند'), 'type' => 'warning']);
    }

    /** إلغاءُ سندٍ معتمَد — عكسُ قيده لا محوُه */
    public function cancel(Request $request, $id)
    {
        if (! auth()->user()?->may(Permissions::INVOICE_APPROVE)) {
            abort(403);
        }

        $data = $request->validate(['reason' => ['required', 'string', 'max:200']], [], [
            'reason' => __('سبب الإلغاء'),
        ]);

        $invoice = SupplierInvoice::where('business_id', $this->bid())->findOrFail($id);

        try {
            SupplierInvoices::cancel($invoice, $data['reason'], auth()->user());
        } catch (RuntimeException $e) {
            return back()->withErrors(['approve' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('أُلغي السند وعُكس قيده'), 'type' => 'warning']);
    }

    /**
     * بصمةُ ما طُلب بالمفتاح: المتجرُ والسندُ والمبلغُ بالبيسة والتاريخُ والجهةُ التي خرج منها المال.
     *
     * المفتاحُ نفسُه بالبصمة نفسِها هو الطلبُ نفسُه أُعيد؛ وبغيرها يُردّ — فلا يصير مفتاحٌ أُعيد
     * استعمالُه (نافذةٌ عُدّلت، أو مفتاحٌ نُسخ) بابًا لسدادٍ آخر.
     */
    private static function fingerprint(int $bid, SupplierInvoice $invoice, float $amount, array $data): string
    {
        return hash('sha256', implode('|', [
            $bid, (int) $invoice->id, (int) round($amount * 1000),
            Carbon::parse($data['paid_at'])->toDateString(), (string) $data['from'],
        ]));
    }

    /**
     * سدادٌ كُتب بهذا المفتاح في هذا المتجر؟ `null` لم يُكتب، و`true` كُتب بالبصمة نفسِها،
     * و`false` كُتب لطلبٍ آخر.
     */
    private static function written(int $bid, string $requestKey, string $fingerprint): ?bool
    {
        $held = JournalEntry::where('business_id', $bid)->where('request_key', $requestKey)->first(['id', 'request_fingerprint']);

        if ($held === null) {
            return null;
        }

        return hash_equals((string) $held->request_fingerprint, $fingerprint);
    }

    /**
     * تسجيل دفعة على سند — كاملةً أو جزءًا.
     *
     * وهو فعلٌ ثالثٌ غيرُ الكتابة وغيرُ الاعتماد: مالٌ يخرج من الصندوق. وكان
     * يُفتح لكلّ من يملك «المشتريات» — أي لأمين المخزن.
     */
    public function pay(Request $request, $id)
    {
        if (! auth()->user()?->may(Permissions::INVOICE_PAY)) {
            abort(403);
        }

        $bid = $this->bid();
        $invoice = SupplierInvoice::where('business_id', $bid)->findOrFail($id);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.001'],
            'paid_at' => ['required', 'date'],
            'from' => ['required', Rule::in(['cash', 'bank'])],
            // مفتاحُ المحاولة من نافذة السداد — بلا مفتاحٍ لا سداد (`written`)
            'request_key' => ['required', 'string', 'max:64'],
        ], [
            'request_key.required' => __('حدّث الصفحة ثم أعد تسجيل السداد.'),
        ]);

        $ack = OverlapAck::from($request);
        $requestKey = trim((string) $data['request_key']);
        $amount = round((float) $data['amount'], 3);

        /*
         * ═══ والمحاولةُ نفسُها تُجاب بما كُتب — قبل أيّ فحص ═══
         *
         * إعادةُ إرسالٍ بعد ردٍّ ضاع تحمل المفتاحَ نفسَه. وسدادٌ كاملٌ كُتب أوّلَ مرّة جعل المستحقَّ
         * صفرًا: فلو سُئل المستحقُّ قبل المفتاح لقيل للتاجر «المستحقّ صفر» عن سدادٍ تمّ. فالمفتاحُ
         * يُسأل أوّلًا، ويُجاب بما أُجيب به أوّلَ مرّة. ويُسأل ثانيةً تحت القفل لمن وصلا معًا.
         */
        // ولمتجر سعود وحده: البنكُ المختار داخلَ البصمة (`SaudPurchases::fingerprint`) — وغيرُه بصمةُ main حرفًا
        $saud = SupplierBillMode::paysFromChosenAccount($bid);
        $saudBank = $saud ? $request->validate(['bank_account_id' => ['nullable', 'integer']])['bank_account_id'] ?? null : null;
        $fingerprint = $saud
            ? SupplierPayments::fingerprint($bid, (int) $invoice->id, $amount, Carbon::parse($data['paid_at']), $data['from'], $saudBank)
            : self::fingerprint($bid, $invoice, $amount, $data);

        if (($written = self::written($bid, $requestKey, $fingerprint)) !== null) {
            return $written
                ? back()->with('toast', $saud
                    ? ['msg' => __('هذا السداد سُجّل من قبل — لم يُقيَّد ثانيةً.'), 'type' => 'info']
                    : ['msg' => __('سُجّل السداد'), 'type' => 'success'])
                : back()->withErrors(['amount' => __('حدّث الصفحة ثم أعد تسجيل السداد.')]);
        }

        /*
         * ولا يُدفع على سندٍ لم يُعتمد.
         *
         * الذمّةُ تنشأ بالاعتماد؛ فسدادٌ قبله يُخرج مالًا من الصندوق مقابل
         * دَينٍ لا وجود له في الدفتر — يصير حسابُ الموردين مدينًا، وهو حسابٌ
         * طبيعتُه دائنة، فيُقرأ كأنّ المورّدين يدينون للمتجر.
         */
        if ($invoice->approval_status !== SupplierInvoices::APPROVED) {
            return back()->withErrors([
                'amount' => __('لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.'),
            ]);
        }

        /*
         * ولمتجر سعود وحده: الدفعةُ من البنك الذي يُختار لا من الرئيسيّ — بالقيد نفسِه ومصدرِه
         * (`SaudPurchases::pay`). وغيرُه يمضي أدناه كما كان حرفًا.
         */
        if ($saud) {
            // والمفتاحُ نفسُه يُسأل ثانيةً تحت قفل المتجر والسند داخل `SaudPurchases::pay` — بآليّة main نفسِها
            try {
                $entry = SupplierPayments::pay($invoice, $amount, Carbon::parse($data['paid_at']), $data['from'],
                    $saudBank, auth()->user(), $requestKey, $replayed, $ack);
            } catch (OverlapRefused $e) {
                return back()->withErrors(['overlap' => $e->getMessage()]);
            } catch (RuntimeException $e) {
                return back()->withErrors(['amount' => Refusal::message($e)]);
            }

            if ($replayed) {
                return back()->with('toast', ['msg' => __('هذا السداد سُجّل من قبل — لم يُقيَّد ثانيةً.'), 'type' => 'info']);
            }

            return back()->with('toast', ['msg' => __('سُجّل السداد'), 'type' => 'success']);
        }

        /*
         * لا يُدفع أكثر ممّا عليه.
         *
         * الزيادة تجعل «المدفوع» يتجاوز «الإجمالي» فيصير المستحقّ سالبًا،
         * ويُقرأ في مجموع الذمم كأنّ المورّد يدين لنا. وهو خطأ إدخالٍ لا
         * حالةٌ واقعية: من دفع زيادةً فله سندٌ آخر أو إشعارٌ دائن.
         */
        if ($amount - $invoice->outstanding() > 0.0005) {
            return back()->withErrors([
                'amount' => __('المستحقّ على هذا السند :v فقط', ['v' => number_format($invoice->outstanding(), 3)]),
            ]);
        }

        try {
            $repeated = DB::transaction(function () use ($bid, $invoice, $amount, $data, $requestKey, $fingerprint, $ack) {
                // والمتجرُ أوّلًا، قبل أيّ صفٍّ يُقفل أو يُكتب — ترتيبُ الأقفال متجر ثمّ مستند كما في `Ledger::post`
                Business::whereKey($bid)->lockForUpdate()->firstOrFail();

                /*
                 * والمستحقّ يُقرأ ثانيةً تحت قفل.
                 *
                 * الفحص أعلاه يقع على نسخةٍ قُرئت قبل المعاملة. فضغطتان على
                 * «سداد» بالمبلغ نفسه — وهي أشيع ما يقع حين يبطؤ الردّ —
                 * تمرّان كلتاهما: يخرج المال مرّتين من الصندوق، ويصير المدفوع
                 * أكبر من الإجمالي، فيُقرأ المستحقّ سالبًا في مجموع الذمم
                 * كأنّ المورّد يدين لنا.
                 */
                $locked = SupplierInvoice::where('business_id', $bid)
                    ->lockForUpdate()->findOrFail($invoice->id);

                // مخزونيٌّ لم تُستلم بضاعتُه لا يُسدَّد — ولا أثر لهذا على سندٍ غير مصنَّف
                SupplierPayments::assertPayable($locked);

                /*
                 * ═══ والطلبُ نفسُه مرّتين — يُكتب مرّة ═══
                 *
                 * نافذةُ السداد ترسل مفتاحًا يبقى حتّى يُرى النجاح. فطلبان بالمفتاح نفسِه في اللحظة نفسها
                 * يصطفّان على قفل المتجر، فيجد الثاني قيدَ الأوّل فيُجاب بما كُتب. والمفتاحُ على سدادٍ
                 * آخر يُردّ ولا يُكتب شيء. ومفتاحٌ جديدٌ سدادٌ جديد ولو طابق ما قبله: فسدادان حقيقيّان
                 * متطابقان لا يُدمجان صامتين. والفهرسُ الفريد (متجر، مفتاح) حارسٌ في القاعدة نفسها.
                 */
                $written = self::written($bid, $requestKey, $fingerprint);
                if ($written === false) {
                    throw new RuntimeException(__('حدّث الصفحة ثم أعد تسجيل السداد.'));
                }
                if ($written === true) {
                    return true;
                }

                /*
                 * والاعتمادُ يُسأل ثانيةً تحت القفل — كما يُسأل في `SupplierPayments::postPayment`.
                 *
                 * الفحصُ أعلاه على نسخةٍ قُرئت قبل المعاملة: فإلغاءٌ يمسك المتجرَ والسندَ ويُثبَّت بينهما
                 * يُمضي هذا السدادَ بعده — مالٌ يخرج مقابل سندٍ ملغًى عُكس قيدُه، ولا شاشةَ هنا تعكس الدفعة.
                 */
                if ($locked->approval_status !== SupplierInvoices::APPROVED) {
                    throw new RuntimeException(__('لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.'));
                }

                if ($amount - $locked->outstanding() > 0.0005) {
                    throw new RuntimeException(__('المستحقّ على هذا السند :v فقط', [
                        'v' => number_format($locked->outstanding(), 3),
                    ]));
                }

                // ومصروفٌ يدويٌّ أخرج الثمنَ من قبل — كما في `SupplierPayments::postPayment`
                SupplierBillOverlap::clearBill($locked, auth()->user(), $ack);

                $entry = Ledger::post(
                    $bid,
                    __('سداد سند مورّد: ').$invoice->supplier_ref,
                    [
                        ['account' => 'payable', 'debit' => $amount, 'memo' => $invoice->supplier?->name],
                        ['account' => $data['from'], 'credit' => $amount],
                    ],
                    Carbon::parse($data['paid_at']),
                    'سداد مورّد',
                    null,
                    auth()->id(),
                    $invoice,
                );

                // والمفتاحُ وبصمتُه على القيد نفسِه، في معاملته — يُكتبان معه أو لا يُكتب شيء
                $entry->forceFill(['request_key' => $requestKey, 'request_fingerprint' => $fingerprint])->save();

                $locked->update(['paid' => round((float) $locked->paid + $amount, 3)]);
                $locked->syncStatus();
                $invoice->setAttribute('paid', $locked->paid);

                return false;
            });
        } catch (OverlapRefused $e) {
            return back()->withErrors(['overlap' => $e->getMessage()]);
        } catch (RuntimeException $e) {
            return back()->withErrors(['amount' => Refusal::message($e)]);
        }

        if ($repeated) {
            return back()->with('toast', ['msg' => __('سُجّل السداد'), 'type' => 'success']);
        }

        Activity::log('updated', 'سدّد '.$amount.' على السند '.$invoice->supplier_ref, ['subject_id' => $invoice->id]);

        return back()->with('toast', ['msg' => __('سُجّل السداد'), 'type' => 'success']);
    }

    /**
     * عكسُ دفعةٍ على سند — لمتجر اختار طريقتَه ولمتجر سعود (`SupplierPayments::reversePayment`)، وغيرُه 404.
     *
     * يعود المالُ إلى البنك الذي خرج منه بقيدٍ يعكس قيدَ السداد، ويبقى الاثنان في الدفتر.
     */
    public function reversePayment(Request $request, $id, $entry)
    {
        /*
         * عكسُ الدفعة غيرُ سدادها: من يسدّد لا يعكس إلّا وهو يملك عكسَ القيد أيضًا
         * (`JOURNAL_REVERSE` — صلاحيّةٌ قائمة، لصاحب النشاط افتراضًا). فيدٌ واحدةٌ تسدّد
         * لا تمحو ما سدّدته بلا من يملك العكس.
         */
        if (! auth()->user()?->may(Permissions::INVOICE_PAY) || ! auth()->user()?->may(Permissions::JOURNAL_REVERSE)) {
            abort(403);
        }

        $bid = $this->bid();
        abort_unless(SupplierBillMode::canReversePayments($bid), 404);

        $data = $request->validate(['reason' => ['required', 'string', 'max:200']], [], [
            'reason' => __('سبب العكس'),
        ]);

        $invoice = SupplierInvoice::where('business_id', $bid)->findOrFail($id);

        try {
            SupplierPayments::reversePayment($invoice, (int) $entry, $data['reason'], auth()->user());
        } catch (RuntimeException $e) {
            return back()->withErrors(['amount' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('عُكست الدفعة وعاد المبلغ إلى مصدره'), 'type' => 'warning']);
    }

    /**
     * ما يُطلب عند الاعتماد في متجر سعود: أيُسدَّد الآن، ومن أين، وبكم.
     *
     * @return array{now: bool, from: string, bank_account_id: ?int, amount: ?string, request_key: ?string}
     */
    private function saudPayAtApproval(Request $request): array
    {
        $data = $request->validate([
            'pay_now' => ['nullable', 'boolean'],
            'pay_from' => ['nullable', Rule::in(['cash', 'bank'])],
            'bank_account_id' => ['nullable', 'integer'],
            'pay_amount' => ['nullable', 'numeric', 'min:0.001'],
            'request_key' => ['nullable', 'string', 'max:64'],
            'pay_at' => ['nullable', 'date'],
        ]);

        return [
            'now' => (bool) ($data['pay_now'] ?? false),
            'from' => $data['pay_from'] ?? 'bank',
            'bank_account_id' => isset($data['bank_account_id']) ? (int) $data['bank_account_id'] : null,
            'amount' => isset($data['pay_amount']) ? (string) $data['pay_amount'] : null,
            'request_key' => $data['request_key'] ?? null,
            'paid_at' => $data['pay_at'] ?? null,
        ];
    }

    public function destroy($id)
    {
        // ومن كتب الورقة يرفعها ما دامت لم تُعتمد — والمعتمَدُ محروسٌ أدناه
        if (! auth()->user()?->may(Permissions::INVOICE_CREATE)) {
            abort(403);
        }

        $bid = $this->bid();
        $invoice = SupplierInvoice::where('business_id', $bid)->findOrFail($id);

        /*
         * سندٌ سُدّد منه شيء لا يُحذف.
         *
         * حذفُه يترك قيد السداد يتيمًا: مالٌ خرج من الصندوق مقابل ذمّةٍ لا
         * وجود لها، فلا يتوازن حساب الموردين ولا يُعرف لمن دُفع.
         */
        /*
         * وسندٌ اعتُمد لا يُحذف: قيدُه في الدفتر، ومحوُه يمحو الذمّة ويترك
         * تكلفةَ المخزون مرحَّلةً بلا ما يقابلها. والملغى يُعكس لا يُمحى.
         */
        /*
         * ═══ والأسئلةُ الثلاثة تُسأل مرّتين: قبل القفل وتحته ═══
         *
         * كانت تُسأل على نسخةٍ قُرئت بلا معاملةٍ ولا قفل، ثمّ يُحذف الصفّ. فاعتمادٌ
         * يقع بين السؤال والحذف يرحّل قيدَ السند ثمّ يُمحى السندُ من تحته: ذمّةٌ
         * للمورّد في الدفتر بلا ورقةٍ تفسّرها، ولا شاشةَ تعكسها. فتُسأل أوّلًا كما
         * كانت (ردٌّ سريعٌ بلا قفل)، ثمّ تُعاد تحت قفل المتجر فالسند — وهو ترتيبُ
         * `SupplierInvoices::approve` نفسُه — فلا يمرّ بينهما اعتمادٌ ولا سداد.
         */
        $refusal = function (SupplierInvoice $bill) use ($bid): ?string {
            if ($bill->approval_status === SupplierInvoices::APPROVED) {
                return __('سندٌ معتمَد لا يُحذف — أَلغِه فيُعكس قيدُه');
            }

            if ((float) $bill->paid > 0) {
                return __('سُدّد من هذا السند — لا يُحذف بعد أن خرج مقابله مال');
            }

            $posted = JournalEntry::where('business_id', $bid)
                ->where('sourceable_type', SupplierInvoice::class)
                ->where('sourceable_id', $bill->id)->exists();

            return $posted ? __('لهذا السند قيدٌ في الدفتر — لا يُمحى، ويبقى مقروءًا بتاريخه') : null;
        };

        /*
         * ═══ وما بلغ الدفترَ مرّةً لا يُمحى منه ═══
         *
         * الحارسُ أعلاه يقرأ **الحالة**، وهي لا تكفي: سندٌ اعتُمد ثمّ أُلغي
         * حالُه «ملغاة» لا «معتمد» — فكان يمرّ من هنا، وتحذف هذه المعاملةُ
         * قيدَه الأصلَ وقيدَ عكسِه معًا. فيختفي من الدفتر أنّ ذمّةً نشأت يومًا
         * وأنّها عُكست، وهو الأثرُ الذي بُني `cancel` كلُّه ليُبقيَه: «القيدُ
         * الأصلُ يبقى مقروءًا بتاريخه، وقيدٌ ثانٍ يُلغيه». والميزانُ يبقى
         * متّزنًا بعدها — ولذلك لا يشكو أحد.
         *
         * والسؤالُ عن **الواقعة** لا عن الاسم: أثمّة قيدٌ يشير إلى هذا السند؟
         * فيحرس كذلك سنداتٍ قديمةً رُحّلت يوم كانت الكتابةُ ترحّل.
         */
        if (($why = $refusal($invoice)) !== null) {
            return back()->with('toast', ['msg' => $why, 'type' => 'warning']);
        }

        /*
         * والسندُ المحذوف يأخذ ورقةَ مورّده معه.
         *
         * كان الصفُّ يُمحى ويبقى الملفُّ على القرص الخاصّ بلا ما يشير إليه:
         * لا يُقرأ لأنّ بابَه يسأل عن سندٍ لم يعد موجودًا، ولا يُمحى لأنّ لا
         * أحد يعرف به. وهي فاتورةُ مورّدٍ فيها أسعارُ شرائك — انظر أختَها
         * في `PurchaseOrderController::destroy`.
         *
         * والملفُّ يُمحى **بعد** الصفّ: لو سقطت الكتابةُ بقيت الورقةُ مقروءةً
         * من صفِّها، والعكسُ يترك صفًّا يعِد بملفٍّ لا وجود له.
         */
        $paper = $invoice->attachment;

        $why = DB::transaction(function () use ($bid, $invoice, $refusal) {
            // المتجرُ قبل السند — ترتيبُ الأقفال الواحد
            Business::whereKey($bid)->lockForUpdate()->firstOrFail();

            $locked = SupplierInvoice::where('business_id', $bid)->lockForUpdate()->findOrFail($invoice->id);

            if (($why = $refusal($locked)) !== null) {
                return $why;
            }

            $locked->delete();

            return null;
        });

        if ($why !== null) {
            return back()->with('toast', ['msg' => $why, 'type' => 'warning']);
        }

        if ($paper) {
            Storage::disk('local')->delete($paper);
        }

        Activity::log('deleted', 'حذف السند: '.$invoice->supplier_ref, ['subject_id' => $invoice->id]);

        return back()->with('toast', ['msg' => __('حُذف السند'), 'type' => 'warning']);
    }

    /**
     * حالةُ المطابقة وملاحظاتُها كما تُعرض.
     *
     * السندُ المنتظِرُ يُقرأ من الحال الآن بلغة المستخدم الحاليّة: ما خُزّن عند كتابته بلغة كاتبه ويصير قديمًا إن وصل استلام بعده
     * («تم استلام 0 من 10» والبضاعة وصلت). أمّا ما بُتّ فيه (معتمد/مرفوض/ملغى) فيبقى ما خُزّن عند البتّ — تاريخٌ لا يُعاد حسابه.
     *
     * @return array{status: ?string, notes: list<string>}
     */
    private static function matching(SupplierInvoice $i): array
    {
        if ($i->approval_status === SupplierInvoices::PENDING) {
            return SupplierInvoices::match($i);
        }

        return ['status' => $i->match_status, 'notes' => array_values(array_filter(explode("\n", (string) $i->match_notes)))];
    }
}
