<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\CollectionLooksRepeated;
use App\Http\Controllers\Controller;
use App\Models\Addon;
use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerCreditNoteOrder;
use App\Models\CustomerDebitNote;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\Project;
use App\Models\CustomerInvoiceAttachment;
use App\Models\CustomerInvoiceRevision;
use App\Models\CustomerPayment;
use App\Models\CustomerPaymentLink;
use App\Models\FinancialCorrection;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Support\AccountingPolicies;
use App\Support\Activity;
use App\Support\CreditNoteOrderRefused;
use App\Support\CreditNoteOrders;
use App\Support\BoutiqueAccess;
use App\Support\BoutiqueAmountCap;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueInvoicePieces;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoicePreparations;
use App\Support\Contention;
use App\Support\CustomerInvoices;
use App\Support\InvoiceDeliveries;
use App\Support\Quotations;
use App\Support\CustomerPayments;
use App\Support\Lists\PaidLinksList;
use App\Support\PaymentLinks;
use App\Support\Customers;
use App\Support\Demo;
use App\Support\Document\Branding;
use App\Support\Document\PaperSize;
use App\Support\Document\Snapshot;
use App\Support\Document\Version;
use App\Support\FinancialCorrections;
use App\Support\DocumentPaper;
use App\Support\DocumentRenderer;
use App\Support\DocumentTemplates;
use App\Support\InvoiceAttachments;
use App\Support\InvoiceLoyalty;
use App\Support\InvoiceBranding;
use App\Support\InvoiceLineDetails;
use App\Support\Loyalty;
use App\Support\NeedsApproval;
use App\Support\Money;
use App\Support\Pagination;
use App\Support\Paper;
use App\Support\Permissions;
use App\Support\PrintJobs;
use App\Support\Lists\CustomerInvoiceList;
use App\Support\Vat;
use App\Support\InvoiceWhatsAppSend;
use App\Support\PublicDocument;
use App\Support\Refusal;
use App\Support\WhatsAppAutomation;
use App\Support\WhatsAppPhone;
use App\Support\WhatsAppStatus;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Contracts\View\View;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Database\QueryException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * فواتيرُ العملاء — الشاشةُ وبابُ الكتابة.
 *
 * ولا يُقرأ إجماليٌّ من الواجهة بحال: الخادمُ يحسب من البنود. من يستطيع فتح
 * أدوات المتصفّح يستطيع إرسال إجماليٍّ صفرٍ لفاتورةٍ بمئة.
 */
class CustomerInvoiceController extends Controller
{
    /** ما يُرسل من الكتالوج إلى شاشة الإنشاء — والزائدُ يُعلَن لا يُكتم */
    private const CATALOG_LIMIT = 500;

    /** اسمُ ورقتها في «قوالب الأوراق» — يُكتب مرّةً لا في كلّ نداء */
    public const PAPER_TYPE = 'customer_invoice';

    private function bid(): int
    {
        return (int) (auth()->user()->business_id ?? Demo::bid());
    }

    /**
     * الحساباتُ البنكيّة التي يجوز أن يُسمّى أحدُها مستقبِلًا للمال.
     *
     * والمعطَّلُ لا يُعرض: حسابٌ أُغلق لا يُوجَّه إليه تحصيلٌ جديد — ويبقى
     * مقبولًا في الخادم لأنّ تحصيلًا قديمًا قد يشير إليه.
     *
     * @return array<int, array<string, mixed>>
     */
    private function bankAccounts(): array
    {
        return BankAccount::where('business_id', $this->bid())
            ->where('active', true)
            // والرئيسيُّ أوّلًا: هو ما تختاره الشاشةُ وحدَها، فليكن أوّلَ ما يُقرأ
            ->orderByDesc('is_primary')->orderBy('id')
            ->get(['id', 'label', 'bank_name', 'account_name', 'iban', 'is_primary'])
            ->map(fn (BankAccount $a) => [
                'id' => $a->id,
                'name' => $a->displayName(),
                'is_primary' => (bool) $a->is_primary,
            ])->all();
    }

    /** الفاتورةُ من متجر الطالب لا من رقمٍ في الرابط */
    private function find(int|string $id): CustomerInvoice
    {
        return CustomerInvoice::where('business_id', $this->bid())
            ->whereKey($id)->with('items', 'customer')->firstOrFail();
    }

    /** كم صفًّا في الصفحة — والتاجر يختار، وما سواها يسقط إلى العشرين */
    private const PER_PAGE = [20, 50, 100];

    /**
     * قائمةُ الفواتير — صفحةً صفحة.
     *
     * ═══ ولماذا لم تعد تُحمَّل كاملة ═══
     *
     * كانت `limit(300)`. ومتجرٌ يكتب عشرين فاتورةً في الشهر يبلغها في سنة،
     * وبعدها **تختفي أقدمُ فواتيره من الشاشة بلا كلمة**: لا رسالة، ولا صفحة
     * ثانية، ولا رقمٌ يقول «من ٣٠٠ من ٤٢٠». والبحثُ يجدها لأنّه يمرّ على
     * القاعدة — فيظنّ التاجر أنّ القائمة كلُّ ما لديه وهي ثلاثةُ أرباعه.
     *
     * ═══ والترشيحُ نزل إلى القاعدة معها ═══
     *
     * «المتأخّرة» كانت تُرشَّح في الذاكرة بعد الجلب. ومع الصفحات يعني ذلك
     * ترشيحَ عشرين صفًّا من أربعمئة — فتقول الشاشة «لا متأخّرات» ولها عشرون
     * في الصفحة الثالثة. انظر `CustomerInvoice::scopePaymentState`.
     */
    public function index(Request $request): Response
    {
        $bid = $this->bid();

        $per = (int) $request->integer('per_page');
        $per = in_array($per, self::PER_PAGE, true) ? $per : self::PER_PAGE[0];

        /*
         * والاستعلامُ من `CustomerInvoiceList` — يقرؤه الجدولُ وبطاقاتُه معًا
         * فلا يُكتب شرطٌ مرّتين فيفترق الصفُّ عن المجموع. والفترةُ فترةُ الإصدار.
         */
        $period = CustomerInvoiceList::period($request);
        $page = CustomerInvoiceList::filtered($request, $bid)->with('customer')
            ->orderByDesc('id')
            ->paginate($per)
            ->withQueryString();

        return Inertia::render('Admin/CustomerInvoices/Index', [
            'invoices' => collect($page->items())->map(fn ($i) => $this->row($i))->all(),
            /*
             * وشكلُ الترقيم من `Pagination::meta` لا مكتوبًا هنا بيده.
             *
             * `DataTable` في وضعه الخادميّ يقرأ هذا الشكل بعينه في المنتجات
             * والعملاء والمصروفات والنشاط. وشكلٌ سادسٌ يُكتب هنا يعني شريطَ
             * صفحاتٍ يختلف عن أخواته في شاشةٍ واحدة.
             */
            'pagination' => Pagination::meta($page),
            'filters' => $request->only(
                'q', 'customer_id', 'status', 'state', 'due_from', 'due_to', 'overdue', 'per_page',
            ) + $period->params(),
            'period' => $period->screen($bid),
            'stats' => CustomerInvoiceList::stats($request, $bid),
            'states' => ['غير مدفوعة', 'مدفوعة جزئيًا', 'مدفوعة', 'متأخرة'],
            'statuses' => [CustomerInvoice::DRAFT, CustomerInvoice::ISSUED, CustomerInvoice::CANCELLED],
            'customers' => Customer::where('business_id', $bid)->orderBy('name')->get(['id', 'name'])->all(),
            /*
             * و«الذمم الحالية للمتجر كلّه» (إجمالي الذمم، المتأخر، يستحق خلال ٧ أيام، رصيد دائن)
             * رُفعت من هذه الشاشة بقرار المالك (2026-12-08): لا تتبع الفترة ولا المرشِّحات فتُقرأ
             * خطأً بجوار بطاقات الفترة. وتبقى في «الذمم المدينة» والملخّص الماليّ (`Receivables::totals`).
             */
            /*
             * وعددُ طلبات التصحيح المعلّقة — لمن يعتمدها وحده، فيرى أنّ عليه ما يبتّ فيه.
             * وغيرُه لا يُرسَل إليه العددُ أصلًا (`null`)، لا يُخفى في الشاشة وحدها.
             */
            'pendingCorrections' => auth()->user()?->may(Permissions::FINANCIAL_CORRECTION_APPROVE)
                ? FinancialCorrection::where('business_id', $bid)->where('status', FinancialCorrection::PENDING)
                    ->where('requested_by', '!=', auth()->id())->count()
                : null,
        ]);
    }

    /**
     * لوحةُ التسليم والمشروع في صفحة الفاتورة.
     *
     * @return array<string, mixed>
     */
    private function deliveryPanel(CustomerInvoice $invoice): array
    {
        $invoice->loadMissing('items', 'project', 'deliveryNotes.items');
        $left = InvoiceDeliveries::remaining($invoice);

        return [
            'project' => $invoice->project ? [
                'id' => $invoice->project->id, 'name' => $invoice->project->name, 'number' => $invoice->project->number,
            ] : null,
            'projects' => Project::where('business_id', $invoice->business_id)
                ->whereNotIn('status', [Project::DONE, Project::CANCELLED])
                ->where(fn ($w) => $w->whereNull('customer_id')->orWhere('customer_id', $invoice->customer_id))
                ->orderByDesc('id')->limit(100)->get(['id', 'name', 'number'])
                ->map(fn (Project $p) => ['id' => $p->id, 'label' => $p->number.' — '.$p->name])->all(),
            'can_deliver' => $invoice->status === CustomerInvoice::ISSUED,
            'lines' => $invoice->items->map(fn ($i) => [
                'id' => $i->id,
                'description' => $i->description,
                'quantity' => (float) $i->quantity,
                'remaining' => $left[$i->id] ?? 0.0,
            ])->values()->all(),
            'notes' => $invoice->deliveryNotes->map(fn (DeliveryNote $n) => [
                'id' => $n->id,
                'number' => $n->number,
                'status' => $n->status,
                'delivered_at' => optional($n->delivered_at)->format('Y-m-d'),
                'driver' => $n->driver,
                'recipient' => $n->recipient,
                'items_count' => $n->items->count(),
                'cancelled' => $n->status === InvoiceDeliveries::CANCELLED,
            ])->values()->all(),
            'recipient' => $invoice->attention_to,
            'address' => $invoice->customer_address,
        ];
    }

    /** @return array<string, mixed> */
    private function row(CustomerInvoice $i): array
    {
        return [
            'id' => $i->id,
            'number' => $i->number,
            'customer' => $i->customer?->name ?? $i->customer_name ?? '—',
            // ورقمُه تحت اسمه — يفرّق بين عميلين باسمٍ واحد
            'customer_phone' => $i->customer?->phone ?: ($i->customer?->contact_phone ?: null),
            'customer_id' => $i->customer_id,
            'status' => $i->status,
            'state' => $i->paymentState(),
            'issued_at' => optional($i->issued_at)->format('Y-m-d'),
            'due_at' => optional($i->due_at)->format('Y-m-d'),
            'total' => (float) $i->total,
            'paid' => $i->paidTotal(),
            'outstanding' => $i->outstanding(),
            'days_overdue' => $i->daysOverdue(),
            'po_number' => $i->po_number,
        ];
    }

    /**
     * ما يملكه من يقرأ — تُرسَل مع الشاشة فلا تُرسم مقابضُ يردّها الخادم.
     *
     * «بابٌ معروضٌ لا يُفتح أسوأ من بابٍ لا يُعرض»: من يضغط «إلغاء» فيُردّ
     * بـ٤٠٣ لا يعرف أنّه لم يُمنح — يظنّ النظامَ معطوبًا.
     *
     * @return array<string, bool>
     */
    private function may(): array
    {
        $user = auth()->user();

        return [
            'issue' => (bool) $user?->may(Permissions::CUSTOMER_INVOICE_ISSUE),
            'cancel' => (bool) $user?->may(Permissions::CUSTOMER_INVOICE_CANCEL),
            'credit_note' => (bool) $user?->may(Permissions::CUSTOMER_CREDIT_NOTE),
            // وتسميةُ طلبِ إشعارٍ سابق — فعلٌ آخرُ غيرُ الإصدار
            'credit_note_link' => (bool) $user?->may(Permissions::CUSTOMER_CREDIT_NOTE_LINK),
            /*
             * وهويّةُ الورقة إعدادُ متجرٍ لا فعلُ فاتورة — فتُقاس بقسم
             * الإعدادات. ومن لا يملكها لا يُرسَم له زرُّ «تخصيص التصميم»:
             * بابٌ معروضٌ يردّ بـ٤٠٣ يُقرأ عطبًا في النظام لا منعًا.
             */
            'brand' => (bool) $user?->allows('settings'),
            'pay' => (bool) $user?->may(Permissions::CUSTOMER_PAYMENT_CREATE),
            // وطلبُ الدفع برابطٍ فعلٌ غيرُ التحصيل — لا يحتاج «المالية» (`PaymentRequestController`)
            'payment_link' => (bool) $user?->may(Permissions::PAYMENT_LINK_CREATE),
        ];
    }

    /** نقاطُ الولاء على سداد الفاتورة برابط — انظر `InvoiceLoyalty` */
    private function loyaltyProps(CustomerInvoice $invoice): ?array
    {
        $rows = InvoiceLoyalty::rows($invoice);
        $on = InvoiceLoyalty::on($this->bid());
        $waiting = CustomerPaymentLink::where('business_id', $this->bid())
            ->where('customer_invoice_id', $invoice->id)
            ->where('meta->loyalty', InvoiceLoyalty::PENDING)->exists();

        /*
         * لا حركات ولا رابطَ ينتظر: يُقال القسمُ لفاتورةٍ صادرةٍ عليها باقٍ تُكسب
         * عليه نقاطٌ فعلًا — وإلّا فلا شيء. فاتورةٌ سُدّدت والبرنامجُ خارجَ باقتها
         * لا يُقال لها «يكسب حين يسدّد»: سدّد ولم يكسب.
         */
        if ($rows === [] && ! $waiting && (! $on || $invoice->status !== CustomerInvoice::ISSUED
            || $invoice->outstanding() <= 0 || InvoiceLoyalty::eligibleShare($invoice) <= 0)) {
            return null;
        }

        return ['on' => $on, 'rows' => $rows, 'waiting' => $waiting];
    }

    /** تحصيلُ `?link=` على هذه الفاتورة — أو `null` */
    private function collectionOf(CustomerInvoice $invoice): ?array
    {
        $link = request()->query('link');
        if (! is_string($link) || ! ctype_digit($link)) {
            return null;
        }
        $collection = PaidLinksList::detail((int) $link);

        return ($collection['invoice']['id'] ?? null) === $invoice->id ? $collection : null;
    }

    public function show(int|string $id): Response
    {
        $invoice = $this->find($id);
        $shown = CustomerInvoiceEdits::correctionsShown($invoice);

        return Inertia::render('Admin/CustomerInvoices/Show', [
            'may' => $this->may(),
            // قرارُ المخزون قبل الإصدار (#392): فاتورةٌ سبقت جردَ فرعها، أو إصدارٌ مجمَّدٌ أو فرعٌ لم يُجرد — السياسةُ المشغّلةُ وحدها
            ...(($stockQuestion = \App\Support\InvoiceStock::question($invoice)) !== null ? ['stockQuestion' => $stockQuestion] : []),
            /*
             * مشروعُها ومذكّراتُ تسليمها وما بقي دون تسليم — `InvoiceDeliveries`.
             *
             * لمن يبيع للجهات وحده (`Quotations::hosted`): فاتورةُ محلّ الورود
             * تبقى كما هي، بلا بطاقةٍ لا يحتاجها ولا مفتاحٍ زائدٍ في صفحتها.
             */
            ...(Quotations::hosted(Business::find($invoice->business_id))
                ? ['deliveryPanel' => $this->deliveryPanel($invoice)]
                : []),
            /*
             * روابطُ دفع هذه الفاتورة — وحالُ Paymob ومن يملك الطلب.
             *
             * الرابطُ تحصيلٌ لا بيع (`PaymentLinks`): يُدفع فيُكتب تحصيلٌ
             * مخصَّصٌ لهذه الفاتورة، ولا يمسّ إيرادَها ولا ضريبتَها.
             */
            'paymentLinks' => PaymentLinks::panel($this->bid(), fn ($q) => $q->where('customer_invoice_id', $invoice->id)),
            /*
             * وآخرُ محاولةٍ لم تُعطِ رابطًا — تبقى بعد التحديث: «أُصدرت ولم يُنشأ
             * الرابط، ولماذا»، ومعها إعادةُ المحاولة على الفاتورة نفسِها. ومحاولةٌ
             * لا تُعرف نتيجتُها تُقال كذلك، ولا يُعاد الطلبُ بعدها إلّا بقرار.
             */
            'paymentLinkFailure' => PaymentLinks::failureRow(PaymentLinks::lastFailure($invoice)),
            /*
             * والتحصيلُ الذي فُتحت منه الفاتورة في «المبيعات» (`?link=`) — مبلغُه
             * عند Paymob ويومُه ومرجعُ عمليّته وسندُه. ومن هذه الفاتورة ومن هذا
             * المتجر ومدفوعًا حقًّا وحده (`PaidLinksList::detail`)، وإلّا لا شيء.
             */
            'collection' => $this->collectionOf($invoice),
            'mayOpenReceipts' => (bool) auth()->user()?->allows('finance'),
            /*
             * والتجهيزُ بعد السداد — ما طُلب، وأين وصل، ولمَ لم يظهر بعد.
             * و`null` لمن لم يُفتح له: الصفحةُ كما كانت.
             */
            'preparation' => $this->preparationProps($invoice),
            /*
             * ونقاطُ الولاء على سدادها برابط — و`null` حين لا تُكسب عليها نقاط:
             * لا يُقال «نقاط» لمتجرٍ أطفأ برنامجَه ولا لفاتورةٍ كسب الزبونُ نقاطَ طلباتها.
             */
            'loyalty' => $this->loyaltyProps($invoice),
            /*
             * وبنودُ البوتيكات في هذه الفاتورة: قطعُها لمن يكتب إشعارَ الدائن (بلا مال)،
             * وأنصبتُها لمن يقرأ مالَ البوتيكات وحده (`BoutiqueAccess`).
             */
            // ومالُ البوتيك في الفاتورة: سياستُه مشغّلة، أو على الفاتورة أثرٌ كُتب وهي مشغّلة — وإلّا فصفحةُ main حرفًا
            ...(BoutiqueInvoiceDues::readsOn($invoice) ? [
                'boutiquePieces' => BoutiqueInvoiceDues::pieces($invoice),
                'boutiqueShares' => BoutiqueAccess::read(auth()->user()) ? BoutiqueInvoiceDues::of($invoice) : [],
            ] : []),
            // وقطعُ باقاتٍ لم يُتحقَّق منها — لمن يكتب الإشعار (`BoutiqueInvoicePieces::waiting`)؛ ولا مفتاحَ لفاتورةٍ بلا قطع والسياسةُ مطفأة
            ...(BoutiqueInvoicePieces::readsOn($invoice) ? ['boutiqueWaiting' => auth()->user()?->may(Permissions::CUSTOMER_CREDIT_NOTE) && auth()->user()?->may(Permissions::BOUTIQUE_INVOICE_MONEY)
                ? BoutiqueInvoicePieces::waiting($invoice) : []] : []),
            // ومسوّدةٌ لم تُصدَر: ما ستكتبه لقطعها وما سيرفضه إصدارُها — قبل أن يضغط
            ...($invoice->status === CustomerInvoice::DRAFT && ($pieces = BoutiqueInvoicePieces::preview($invoice, BoutiqueAccess::read(auth()->user()))) !== null ? ['boutiquePiecesPreview' => $pieces] : []),
            // ومن لا يملك البابَ كلَّه: أيُّ صلاحيةٍ تنقصه — بلا مال ولا أسماء
            ...(($missing = $this->missingForWaiting($invoice)) !== null ? ['boutiqueWaitingNeeds' => $missing] : []),
            // ونافذةُ التحصيل هنا تسأل السؤال نفسه — انظر `create`
            'bank_accounts' => $this->bankAccounts(),
            /*
             * ووسائلُ التحصيل من مالكها — كانت مكتوبةً بيدها في هذه الشاشة.
             *
             * وهي غيرُ قائمة الإنشاء بحرفٍ واحد: لا «آجل» هنا. التحصيلُ مالٌ
             * وقع، و«آجل» تعني أنّه لم يقع — فوسيلةٌ اسمُها «لم يُدفع» في
             * نافذةِ دفعٍ بابٌ يردّه الخادم.
             */
            'methods' => CustomerPayments::METHODS,
            'bank_methods' => CustomerInvoices::bankMethods(),
            /*
             * وتعديلُ الورقة بحالها — ومن لا يملكه لا يُرسَم له زرّ. وسجلُّ
             * تعديلاتها لمن يقرأ السجلّ وحده، و`null` لغيره.
             */
            // والزرُّ يُرسم حين تكون السياسةُ مشغّلةً لهذا المتجر وحدها — ومطفأةً تقول صفحتُه لماذا (`standing`)
            // وما يخصّ التصحيحَ كلُّه يُرسل حين يُعرض وحده (`CustomerInvoiceEdits::correctionsShown`) — ومطفأةً بلا أثرٍ: صفحةُ main
            ...($shown ? [
                'mayEdit' => CustomerInvoiceEdits::mayOpen(auth()->user(), $invoice) && CustomerInvoiceEdits::on((int) $invoice->business_id),
                'revisions' => $this->revisionsOf($invoice),
            ] : []),
            /*
             * وطلباتُ التصحيح الماليّ على الورقة — حين يُشعل صاحبُ النشاط الاعتمادَ الثنائيّ، أو بقي
             * عليها طلبٌ منه بعد إطفائه. ومطفأً ولا طلب: لا يُرسل المفتاحُ — صفحةُ main حرفًا.
             */
            ...(($corrections = $this->correctionsOf($invoice)) !== [] || FinancialCorrections::required((int) $invoice->business_id)
                ? ['corrections' => $corrections] : []),
            // وإرسالُها على واتساب المتجر: جاهزٌ أم لا ولماذا، وآخرُ ما كُتب في السجلّ — لفاتورةٍ صادرة وحدها
            ...($invoice->status === CustomerInvoice::ISSUED ? ['whatsappSend' => InvoiceWhatsAppSend::panel($invoice)] : []),
            'invoice' => $this->row($invoice) + [
                ...($shown ? [
                    'revision' => (int) $invoice->revision,
                    /*
                     * وما على الورقة بعد مستندات تصحيحها — والإجماليُّ أعلاه إجماليُّها
                     * كما صدرت، لا يتغيّر (`CustomerInvoice::effectiveTotal`).
                     */
                    'debited' => $invoice->status === CustomerInvoice::ISSUED ? $invoice->debitedTotal() : 0.0,
                    'effective_total' => $invoice->status === CustomerInvoice::ISSUED ? $invoice->effectiveTotal() : (float) $invoice->total,
                    'replaces' => $invoice->replaces_invoice_id ? [
                        'id' => (int) $invoice->replaces_invoice_id,
                        'number' => CustomerInvoice::where('business_id', $this->bid())->whereKey($invoice->replaces_invoice_id)->value('number'),
                    ] : null,
                    'replaced_by' => CustomerInvoice::where('business_id', $this->bid())->where('replaces_invoice_id', $invoice->id)
                        ->get(['id', 'number', 'status'])->map(fn ($r) => ['id' => $r->id, 'number' => $r->number, 'status' => $r->status])->all(),
                ] : []),
                'subtotal' => (float) $invoice->subtotal,
                'discount_total' => (float) $invoice->discount_total,
                // ومنه خصمُ نقاط الولاء — لقطةٌ كُتبت مع الورقة لا تُعاد
                'loyalty_points' => (int) $invoice->loyalty_points,
                'loyalty_discount' => (float) $invoice->loyalty_discount,
                // مسودّةٌ تحمل الخصمَ ولم تُصرف نقاطُها بعد — تُصرف عند الإصدار
                'loyalty_pending' => (int) $invoice->loyalty_points > 0
                    && $invoice->status === CustomerInvoice::DRAFT
                    && CustomerInvoices::pointsSpent($invoice) === 0,
                'loyalty_returned' => (int) $invoice->loyalty_points > 0 ? CustomerInvoices::pointsReturned($invoice) : 0,
                'tax_total' => (float) $invoice->tax_total,
                // ملاحظةُ العميل تُطبع، والداخليّةُ لا تخرج من هذه الشاشة
                'notes' => $invoice->notes,
                'internal_notes' => $invoice->internal_notes,
                'contract_number' => $invoice->contract_number,
                'external_reference' => $invoice->external_reference,
                'department' => $invoice->department,
                'cost_center' => $invoice->cost_center,
                'attention_to' => $invoice->attention_to,
                'orders' => $invoice->orders->pluck('number')->all(),
                'cancellation_reason' => $invoice->cancellation_reason,
                /*
                 * والبنودُ مرتّبةً كما تُطبع — الصنفُ ثمّ ما يميّزه ثمّ إضافاتُه
                 * المدفوعةُ تحته (`InvoiceLineDetails::rows`): مصدرٌ واحدٌ للشاشة
                 * والورقة، فلا تقول إحداهما غيرَ ما تقول الأخرى. والاسمُ بلغة الشاشة.
                 */
                'items' => array_map(fn (array $row) => [
                    'description' => $row['label'],
                    'child' => $row['child'],
                    'details' => array_map(fn (array $d) => ['label' => $d['label'], 'text' => $d['text'], 'internal' => $d['internal']], $row['subs']),
                    'included' => $row['included'],
                    'quantity' => (float) $row['item']->quantity,
                    'unit_price' => (float) $row['item']->unit_price,
                    'discount' => (float) $row['item']->discount,
                    'tax_rate' => (float) $row['item']->tax_rate,
                    'line_total' => (float) $row['item']->line_total,
                ], InvoiceLineDetails::rows($invoice->items, InvoiceLineDetails::STAFF)),
                'payments' => $invoice->allocations()->with('payment')->get()
                    ->filter(fn ($a) => $a->payment && $a->payment->cancelled_at === null)
                    ->map(fn ($a) => [
                        /* والمعرّفُ معه: سطرٌ يُقرأ ولا يُفتح سطرٌ ناقص */
                        'id' => $a->payment->id,
                        'number' => $a->payment->number,
                        'amount' => (float) $a->amount,
                        'method' => $a->payment->method,
                        'at' => optional($a->payment->occurred_at)->format('Y-m-d'),
                    ])->values()->all(),
                /*
                 * والمرفقُ يُقال موجودًا ولو لم يُفتح.
                 *
                 * من لا يملك فتحَ المرفقات لا يُبنى له رابط — ولا يُكتم عنه
                 * وجودُ المستند، فيظنّ الورقةَ بلا سندٍ وهي مسنودة. وهي
                 * الحفرةُ التي وقع فيها إيصالُ أمر الشراء.
                 */
                'may_read_attachments' => (bool) auth()->user()?->may(Permissions::ATTACHMENT_VIEW),
                'attachments' => $invoice->attachments()->orderBy('id')->get()->map(fn ($a) => [
                    'id' => $a->id,
                    'name' => $a->name,
                    'size' => (int) $a->size,
                    'url' => auth()->user()?->may(Permissions::ATTACHMENT_VIEW)
                        ? route('admin.customerInvoices.attachment', [$invoice->id, $a->id])
                        : null,
                ])->all(),
                'credit_notes' => $invoice->creditNotes->load('orderLink.order')->map(fn ($n) => [
                    'id' => $n->id,
                    'number' => $n->number,
                    'amount' => (float) $n->amount,
                    'reason' => $n->reason,
                    'at' => optional($n->issued_at)->format('Y-m-d'),
                ] + ($shown ? ['revision' => $n->revision_id ? (int) CustomerInvoiceRevision::whereKey($n->revision_id)->value('revision') : null] : []) + [
                    /* يدويٌّ يُسمّى طلبُه إن لم يُسمَّ — وإشعارُ إلغاء الطلب طلبُه معروف */
                    'manual' => $n->source === CustomerInvoices::NOTE_MANUAL,
                    'order' => $n->orderLink ? [
                        'number' => $n->orderLink->order?->number,
                        'by' => $n->orderLink->linked_by_name,
                        'at' => optional($n->orderLink->created_at)->format('Y-m-d'),
                        'reason' => $n->orderLink->mode === CustomerCreditNoteOrder::LATER ? $n->orderLink->reason : null,
                    ] : null,
                ])->all(),
                // والإشعاراتُ المدينة — كلٌّ يُفتح ويُطبع وحده
                ...($shown ? ['debit_notes' => $invoice->debitNotes()->orderBy('id')->get()->map(fn ($n) => [
                    'id' => $n->id,
                    'number' => $n->number,
                    'amount' => (float) $n->amount,
                    'reason' => $n->reason,
                    'at' => optional($n->issued_at)->format('Y-m-d'),
                    'revision' => $n->revision_id ? (int) CustomerInvoiceRevision::whereKey($n->revision_id)->value('revision') : null,
                ])->all()] : []),
                /*
                 * والطلباتُ التي يُسمّى بها إشعارٌ — وما بقي من كلٍّ منها
                 * (`CreditNoteOrders::choices`). فارغةٌ لورقةٍ لا تجمع طلبات.
                 */
                'link_orders' => CreditNoteOrders::choices($invoice),
                /*
                 * وبنودُ الإرجاع: لورقةٍ صادرةٍ لها أثرٌ في الولاء — إرجاعُها يسمّي بنودَه
                 * وكميّاتِها (`CustomerInvoices::returnLines`). وما رُدّ من كلّ بندٍ قبلُ لا
                 * يُرَدّ ثانيةً. والمبلغُ هنا للعرض، والخادمُ يحسبه ثانيةً عند الإصدار.
                 *
                 * ومطفأةً سياستُه (`loyalty_return_rules`) لا يُرسل المفتاحُ أصلًا — صفحةُ main حرفًا.
                 */
                ...(InvoiceLoyalty::returnRulesOn((int) $invoice->business_id) ? [
                // وأسببُ الإرجاع بالبنود نقاطُ الولاء؟ — أم قطعُ البوتيك وحدها، فلا تقول الشاشةُ «لهذه الفاتورة نقاط ولاء»
                'return_lines_for_loyalty' => $invoice->status === CustomerInvoice::ISSUED && InvoiceLoyalty::touches($invoice),
                // ويُعرض لنقاط الولاء (#292)، ولقطع البوتيك حين يُشغَّل إرجاعُها (#304) — وهو يمرّ بقواعد نقاط الإرجاع (`BoutiquePartialReturns::offered`)
                'return_lines' => $invoice->status === CustomerInvoice::ISSUED && (InvoiceLoyalty::touches($invoice) || \App\Support\BoutiquePartialReturns::offered($invoice))
                    ? (function () use ($invoice) {
                        $returned = CustomerInvoices::returnedQuantities($invoice);

                        return collect(CustomerInvoiceEdits::state($invoice)['lines'])->map(fn (array $l) => [
                            'key' => $l['key'],
                            'description' => (string) $l['description'],
                            'quantity' => round((float) $l['quantity'], 3),
                            'left' => round((float) $l['quantity'] - (float) ($returned[$l['key']] ?? 0), 3),
                            'line_total' => round((float) $l['line_total'], 3),
                            'tax_amount' => round((float) ($l['tax_amount'] ?? 0), 3),
                            // وبندٌ لا يُرجَع بإشعار يقول سببه قبل أن يُطلب، وقطعُ البوتيك فيه تُسأل حالُها
                            ...(function () use ($invoice, $l) {
                                $found = \App\Support\BoutiquePartialReturns::piecesOf($invoice, $l);

                                return [
                                    'refused' => $found['refused'],
                                    'pieces' => $found['refused'] === null ? array_map(fn ($p) => [
                                        'due' => $p['due'], 'name' => $p['name'], 'boutique' => $p['boutique'], 'per_unit' => $p['per_unit'],
                                    ], $found['pieces']) : [],
                                ];
                            })(),
                        ])->values()->all();
                    })()
                    : null] : []),
            ],
            /*
             * والورقةُ إلى جانب تفاصيلها — كأختيها: الطلبُ وأمرُ الشراء.
             *
             * الشاشةُ كانت تنتهي عند رابطٍ يفتح PDF في لسانٍ آخر، ومكتوبًا
             * بيده (`/admin/customer-invoices/${id}/pdf`) لا بـ`route()`.
             * ومن يراجع فاتورةً قبل إرسالها إلى وزارةٍ يحتاج أن يرى ما
             * ستراه الجهة، لا أن يخرج من اللوحة ليراه.
             *
             * وببانيها هو — `self::paper` نفسُها التي يطبع منها
             * `PdfController::customerInvoice` — فلا تفترق المعروضةُ عن
             * المطبوعة. وبلغةِ ورقتها لا بلغة من يقرأ: `InvoiceBranding::render`.
             *
             * ولا رمزَ تحقّقٍ هنا: الرمزُ يُبنى عند الطباعة وحدها — ورقةٌ
             * تُرسَل تحمل طريقَها إلى السجلّ، ومعاينةٌ لا تُرسَل لا تحتاجه.
             */
            'paper' => [
                'html' => InvoiceBranding::render($this->bid(), null, fn () => self::paper(
                    $this->bid(),
                    $invoice,
                    $invoice->paidTotal(),
                    $invoice->outstanding(),
                    BankAccount::where('business_id', $this->bid())->orderBy('id')->first(),
                )->render()),
                'size' => PaperSize::A4,
            ],
        ]);
    }

    /**
     * شاشةُ الإنشاء — صفحةٌ قائمةٌ بذاتها لا لوحةٌ تنطوي فوق الجدول.
     *
     * وفاتورةُ شركةٍ ليست سطرًا يُملأ في ثانية: بياناتُ الجهة، وأمرُ الشراء،
     * وبنودٌ لكلٍّ ضريبتُه، وشروطُ سدادٍ تُحسب منها مدّةُ الاستحقاق. وحشرُ
     * ذلك في لوحةٍ فوق الجدول كان يجعل نصفَه مخفيًّا خلف زرّ.
     */
    /**
     * صفحةُ إشعارٍ دائن واحد — وورقتُه إلى جانبها.
     *
     * ═══ ولمَ صفحةٌ مستقلّة ═══
     *
     * الإشعارُ كان سطرًا في قائمةٍ داخل الفاتورة: رقمٌ ومبلغٌ وسبب، لا
     * يُفتح ولا يُطبع. وهو مستندٌ ماليٌّ يُنقص ذمّةً — يُراجَع في تدقيقٍ،
     * ويُطلب من التاجر أن يُخرج نسخةً منه، وتُرفَق صورتُه بمطالبةٍ تُخصَم
     * منها. فسطرٌ لا يخرج منه شيءٌ يجعل الجوابَ لقطةَ شاشة.
     */
    public function creditNoteShow(int|string $note): Response
    {
        $bid = $this->bid();

        $note = CustomerCreditNote::where('business_id', $bid)->whereKey($note)
            ->with('invoice')->firstOrFail();

        return Inertia::render('Admin/CustomerInvoices/CreditNoteShow', [
            'note' => [
                'id' => $note->id,
                'number' => $note->number,
                'amount' => (float) $note->amount,
                'tax_amount' => (float) $note->tax_amount,
                'net' => round((float) $note->amount - (float) $note->tax_amount, 3),
                'reason' => $note->reason,
                'issued_at' => optional($note->issued_at)->format('Y-m-d'),
            ],
            /* والفاتورةُ التي نشأ عنها: طريقٌ يعود إليها لا رقمٌ يُقرأ ولا يُفتح */
            'invoice' => $note->invoice ? [
                'id' => $note->invoice->id,
                'number' => $note->invoice->number,
                'customer' => $note->invoice->customer_name,
                'total' => (float) $note->invoice->total,
            ] : null,
            'currency' => Money::of($bid),
            'paper' => [
                'html' => DocumentRenderer::generic($bid, 'credit_note', DocumentPaper::forCreditNote($note)),
                'size' => PaperSize::A4,
                'url' => route('admin.customerInvoices.creditNotes.pdf', $note->id),
            ],
        ]);
    }

    /**
     * صفحةُ إشعارٍ مدين واحد — وورقتُه إلى جانبها، كأخيه الدائن.
     *
     * مستندٌ ضريبيٌّ مستقلٌّ برقمه، يزيد ما على العميل من فاتورةٍ صدرت ولا
     * يُعيد كتابتها (م٥٠ من اللائحة). فيُفتح ويُطبع وحده، ويعود إلى فاتورته.
     */
    public function debitNoteShow(int|string $note): Response
    {
        $bid = $this->bid();

        $note = CustomerDebitNote::where('business_id', $bid)->whereKey($note)
            ->with('invoice')->firstOrFail();

        return Inertia::render('Admin/CustomerInvoices/CreditNoteShow', [
            'kind' => 'debit',
            'note' => [
                'id' => $note->id,
                'number' => $note->number,
                'amount' => (float) $note->amount,
                'tax_amount' => (float) $note->tax_amount,
                'net' => round((float) $note->amount - (float) $note->tax_amount, 3),
                'reason' => $note->reason,
                'issued_at' => optional($note->issued_at)->format('Y-m-d'),
            ],
            'invoice' => $note->invoice ? [
                'id' => $note->invoice->id,
                'number' => $note->invoice->number,
                'customer' => $note->invoice->customer_name,
                'total' => (float) $note->invoice->total,
            ] : null,
            'currency' => Money::of($bid),
            'paper' => [
                'html' => DocumentRenderer::generic($bid, 'credit_note', DocumentPaper::forDebitNote($note)),
                'size' => PaperSize::A4,
                'url' => route('admin.customerInvoices.debitNotes.pdf', $note->id),
            ],
        ]);
    }

    /**
     * صفحةُ سند قبضٍ واحد — وما سُدِّد به من فواتير.
     *
     * والسندُ كان سطرًا في كلّ فاتورةٍ سُدِّدت منه: يُقرأ ثلاثَ مرّاتٍ في
     * ثلاث شاشاتٍ ولا يُقرأ مرّةً كاملًا. ومن دفع بمئةٍ وُزّعت على ثلاثٍ
     * يريد ورقةً واحدةً تقول ما دفع وأين ذهب.
     */
    public function paymentShow(int|string $id): Response
    {
        $bid = $this->bid();

        $payment = CustomerPayment::where('business_id', $bid)->whereKey($id)
            ->with('customer', 'bankAccount', 'allocations.invoice')->firstOrFail();

        return Inertia::render('Admin/CustomerInvoices/ReceiptShow', [
            'receipt' => [
                'id' => $payment->id,
                'number' => $payment->number,
                'amount' => (float) $payment->amount,
                'allocated' => $payment->allocatedTotal(),
                'unallocated' => $payment->unallocated(),
                'method' => $payment->method,
                'bank' => optional($payment->bankAccount)->name,
                'reference' => $payment->external_reference,
                'occurred_at' => optional($payment->occurred_at)->format('Y-m-d'),
                'notes' => $payment->notes,
                'customer' => optional($payment->customer)->name,
                'customer_id' => $payment->customer_id,
                'cheque_status' => $payment->cheque_status,
                'cheque_due_at' => $payment->cheque_due_at ? (string) $payment->cheque_due_at : null,
                /* والملغى يُقال ملغى: سندٌ أُلغي ويُقرأ ساريًا سندٌ يُصدَّق */
                'cancelled_at' => optional($payment->cancelled_at)->format('Y-m-d'),
                'cancellation_reason' => $payment->cancellation_reason,
                'allocations' => $payment->allocations->map(fn ($a) => [
                    'id' => $a->id,
                    'amount' => (float) $a->amount,
                    'invoice_id' => $a->customer_invoice_id,
                    'invoice' => optional($a->invoice)->number,
                ])->all(),
            ],
            'currency' => Money::of($bid),
            // وزرُّ الإلغاء لمن يقبله الخادم وحده — بابٌ معروضٌ يردّ بـ٤٠٣ يُقرأ عطبًا
            'can' => ['cancel' => (bool) auth()->user()?->may(Permissions::CUSTOMER_PAYMENT_CANCEL)],
            'paper' => [
                'html' => DocumentRenderer::generic($bid, 'customer_receipt', DocumentPaper::forCustomerReceipt($payment)),
                'size' => PaperSize::A4,
                'url' => route('admin.customerPayments.pdf', $payment->id),
            ],
        ]);
    }

    /**
     * أصنافُ نافذة الاختيار — بأسمائها ومقاساتها وإضافاتها المسموحة.
     *
     * @return list<array<string, mixed>>
     */
    private function catalogProducts(int $bid): array
    {
        $products = Product::where('business_id', $bid)->orderBy('name')
            ->limit(self::CATALOG_LIMIT)->get(['id', 'business_id', 'boutique_id', 'name', 'name_en', 'sku', 'barcode', 'price']);

        $variants = ProductVariant::where('business_id', $bid)->where('active', true)
            ->whereIn('product_id', $products->pluck('id'))
            ->orderBy('sort_order')->orderBy('id')->get(['id', 'product_id', 'name', 'name_en', 'price'])
            ->groupBy('product_id');

        $all = Addon::where('business_id', $bid)->orderBy('id')->get();
        $map = \App\Support\ProductAddons::map($bid);
        // اسمُ بوتيكه حين يكون له — فيُقال لكاتب الورقة متى يدخل حسابَه. والنسبةُ لمن يقرأ مالَه وحده
        $boutiques = \App\Models\Boutique::where('business_id', $bid)
            ->whereIn('id', $products->pluck('boutique_id')->filter()->unique())->get(['id', 'name', 'name_en', 'commission_rate'])->keyBy('id');
        $seesRate = BoutiqueAccess::read(auth()->user());
        // وملاحظةُ صنف البوتيك على بند الفاتورة لمتجرٍ أشعل مستحقَّها وحده — فما سواه كما في main
        $owes = \App\Support\BoutiqueSwitches::on((int) $bid, \App\Support\BoutiqueSwitches::INVOICE_DUES);

        return $products->map(fn (Product $p) => [
            'id' => $p->id,
            'name' => $p->name,
            'name_en' => $p->name_en,
            ...($owes ? [
                'boutique' => $p->boutique_id ? $boutiques->get($p->boutique_id)?->label() : null,
                'boutique_rate' => $seesRate && $boutiques->has($p->boutique_id) ? round((float) $boutiques[$p->boutique_id]->commission_rate, 2) : null,
            ] : []),
            'sku' => $p->sku,
            'barcode' => $p->barcode,
            'price' => (float) $p->price,
            'variants' => ($variants[$p->id] ?? collect())->map(fn ($v) => [
                'id' => $v->id, 'name' => $v->name, 'name_en' => $v->name_en, 'price' => (float) $v->price,
            ])->values()->all(),
            'addon_ids' => \App\Support\ProductAddons::for($p, $all, $map)->pluck('id')->map(fn ($i) => (int) $i)->values()->all(),
        ])->all();
    }

    public function create(Request $request): Response
    {
        $bid = $this->bid();

        return Inertia::render('Admin/CustomerInvoices/Create', [
            /*
             * ومع كلّ عميلٍ مفاتيحُ رقمه (`Customers::phoneKeys`) — يُبحث بها في
             * الشاشة برقمٍ كُتب بأيّ شكل، والتطبيعُ هنا لا مكتوبًا ثانيةً هناك.
             */
            'customers' => Customer::where('business_id', $bid)->orderBy('name')->get([
                'id', 'name', 'name_en', 'customer_type', 'legal_name', 'tax_number',
                'commercial_registration', 'phone', 'contact_phone', 'email', 'contact_email',
                'address', 'billing_address', 'department', 'customer_reference',
                'contact_person', 'payment_terms_days', 'allow_credit_sales',
            ])->map(fn (Customer $c) => $c->toArray() + [
                'phone_keys' => Customers::phoneKeys($c->phone, $c->contact_phone),
            ])->all(),
            /*
             * والكتالوج للاختيار لا للإلزام: بندٌ مخصَّصٌ يُكتب بيده كذلك.
             * أكثرُ فواتير الجهات خدماتٌ لا أصنافَ رفٍّ — «تنسيق قاعة» ليس
             * منتجًا في المخزون، وإلزامُ التاجر باختيار صنفٍ يجعله يخترع صنفًا.
             */
            /*
             * ورمزُ الصنف وباركودُه مع اسمه.
             *
             * البحثُ بالاسم وحده يفترض أنّ من يكتب الفاتورة يحفظ الأسماء —
             * وهو يقرأ الرمزَ من أمر شراء العميل، أو يمسح الباركود بقارئٍ
             * يكتب أرقامًا ثمّ Enter. فبحثٌ لا يقرأ الاثنين يردّ «لا صنف»
             * على صنفٍ في يده.
             */
            /*
             * ومع كلّ صنفٍ ما يُختار معه — كما في الصندوق والموقع.
             *
             * اسمُه الإنجليزيّ (يُبحث به ويُعرض في الواجهة الإنجليزيّة)،
             * ومقاساتُه الفعّالة بأثمانها، ومعرّفاتُ الإضافات التي تُباع معه
             * (`ProductAddons::for`). والخادمُ يسأل السؤالَ نفسَه عند الحفظ
             * (`InvoiceLineDetails::expand`): لا تُقبل إضافةٌ لا تُباع معه.
             */
            'products' => $this->catalogProducts($bid),
            /*
             * وهل قُصّ الكتالوج؟ — تقولها الشاشة ولا تكتمها.
             *
             * القائمةُ تُرشَّح في المتصفّح، فما لم يُرسَل لا يُبحث فيه. وقصٌّ
             * صامتٌ يعني صنفًا موجودًا في المخزون يقول عنه البحثُ «لا صنف
             * بهذا الاسم» — وهو أسوأ من قائمةٍ تعتذر.
             */
            'catalog_truncated' => Product::where('business_id', $bid)->count() > self::CATALOG_LIMIT,
            /*
             * ═══ وكتالوجُ الإضافات — كلُّها، لا ما يأذن به منتج ═══
             *
             * الورقةُ مستندٌ ماليٌّ يدويّ: صاحبُ المحلّ قد يفوتر شوكولاتةً أو
             * تغليفًا وحدَه بلا بوكيه. فلا `product_addons` ولا مدى الإضافة
             * (`scope`) هنا — تلك قيودُ ما يُعرض مع منتجٍ في الصندوق والموقع
             * والطلبات، وتبقى هناك كما هي. والنشطةُ وحدها، ومن هذا المتجر.
             *
             * وما يُعرض للاختيار لا غير: الاسمان والثمن. لا تكلفةَ ولا صنفَ
             * مخزونٍ ولا كميّتَه — الفاتورةُ لا تُنقص رفًّا، وما لا يُقرأ هنا
             * لا يُرسَل.
             *
             * والثمنُ هنا للعرض: الخادمُ يعيد قراءته عند الحفظ
             * (`CustomerInvoices::addonsFromCatalog`).
             */
            'addons' => Addon::where('business_id', $bid)->where('active', true)->orderBy('name')
                ->limit(self::CATALOG_LIMIT)->get(['id', 'name', 'name_en', 'price'])
                ->map(fn (Addon $a) => [
                    'id' => $a->id,
                    'name' => $a->name,
                    'name_en' => $a->name_en,
                    'price' => (float) $a->price,
                ])->all(),
            'addons_truncated' => Addon::where('business_id', $bid)->where('active', true)->count() > self::CATALOG_LIMIT,
            /*
             * ونسبةُ الضريبة من `Vat::rate` لا بقراءةٍ تُكتب هنا.
             *
             * كانت مكتوبةً بيدها فتسقط إلى خمسة، و`Vat::rate` تهبط إلى
             * **افتراضيّ المنصّة** قبلها — وهي التي تقرؤها نقطةُ البيع وتحتسب
             * بها `CustomerInvoices::compute`. وثلاثُ قراءاتٍ لنسبةٍ واحدة
             * تفترق: الشاشةُ تُظهر ٥٪ والخادمُ يحتسب ١٠٪.
             *
             * والإطفاءُ داخلها: تردّ صفرًا للمتجر المطفأ.
             */
            'tax_rate' => Vat::rate($bid),
            /*
             * وطريقةُ الاحتساب تصل الشاشةَ كذلك.
             *
             * ملخّصُ الفاتورة يُحسب في المتصفّح ليتحرّك مع الكتابة، وبلا هذا
             * المفتاح يحسبه بقاعدةٍ واحدة بينما يحسب الخادمُ بقاعدتين —
             * فيقرأ تاجرٌ يسعّر شاملًا رقمًا ويُحفظ غيرُه.
             */
            'tax_inclusive' => Vat::inclusive($bid),
            'today' => now()->toDateString(),
            'may' => $this->may(),
            /*
             * «إصدار الفاتورة وإنشاء رابط دفع» لمن تُفتح له الروابط — ورمزُ
             * النموذج: ضغطتان أو إعادةُ إرسالٍ تُصدر ورقةً واحدة (`form_token`).
             */
            'payment_links_ready' => PaymentLinks::ready($bid),
            'form_token' => (string) Str::uuid(),
            /*
             * ووسائلُ السداد من مالكها لا مكتوبةً هنا.
             *
             * كانت هذه القائمةُ إحدى ثلاث: هذه، وقاعدةُ المصادقة في `store`
             * أسفلُ، وثالثةٌ مكتوبةٌ بيدها في شاشة الفاتورة المفتوحة. وقائمةُ
             * التحصيل الحقيقيّة فيها «شيك» ولم تكن هنا — انظر
             * `CustomerInvoices::methods`.
             */
            'methods' => CustomerInvoices::methods(),
            /*
             * وأيُّها يدخل مالُه بنكًا — فتُسأل الشاشةُ عن الحساب.
             *
             * كان الشرطُ مكتوبًا في الشاشة `بطاقة || تحويل`، و«شيك» تدخل
             * البنكَ مثلَهما. والجوابُ من `CustomerPayments::sideFor` وحدَها.
             */
            'bank_methods' => CustomerInvoices::bankMethods(),
            /*
             * وأيُّ حسابٍ بنكيٍّ استقبل المال — من المالية لا مكتوبًا هنا.
             *
             * كانت الشاشةُ تعرض «بطاقة» و«تحويل» ولا تسأل عن الحساب، والخادمُ
             * يقبل `bank_account_id` ولا ترسله شاشة. فالمالُ يدخل «البنك» في
             * الدفتر بلا أن يُقال أيَّ بنك — ومطابقةُ كشف الحساب تسأل هذا
             * بالضبط.
             */
            'bank_accounts' => $this->bankAccounts(),
            // عميلٌ أُضيف من هذه الشاشة نفسها — يُختار فور العودة إليها
            'new_customer_id' => $request->session()->get('new_customer_id'),
            /*
             * ═══ العميلُ الافتراضيّ ═══
             *
             * أكثرُ المحلّات تفوتر جهةً واحدة أكثرَ ممّا تفوتر غيرَها —
             * عقدٌ شهريّ مع فندق، أو حسابٌ مفتوح لشركة. واختيارُه في كلّ
             * مرّةٍ من قائمةٍ فيها مئتا اسم عملٌ يُعاد بلا سبب.
             *
             * ويبقى قابلًا للتبديل: هو اختيارٌ مبدئيّ لا قفل. وصفُّه يُتحقّق
             * منه عند كلّ قراءة — انظر `InvoiceBranding::defaultCustomerId`.
             */
            'default_customer_id' => InvoiceBranding::defaultCustomerId($bid),
            /*
             * وهويّةُ الورقة: الشعارُ والاسمُ واللغةُ والذيل.
             *
             * تُرسَل لتُعرض في «تخصيص التصميم» — والمعاينةُ لا تقرأ منها
             * حرفًا: هي تُرسَم في الخادم بالقالب نفسه. فلا نسختان للاسم.
             */
            'branding' => InvoiceBranding::settings($bid)
                + DocumentTemplates::settings($bid, self::PAPER_TYPE),
            /*
             * وقسمُ «التجهيز والتسليم» — لمن فُتح له وحده (`CustomerInvoicePreparations::on`).
             * و`null` لغيره: لا قسمَ يُرسم، ولا حقلٌ يُرسل.
             */
            'preparation' => CustomerInvoicePreparations::options($bid),
        ]);
    }

    /**
     * تجهيزُ الفاتورة كما يُقرأ في صفحتها — وما يجوز فعلُه به.
     *
     * `null` لنشاطٍ لم يُفتح له ولا تجهيزَ على فاتورته: الصفحةُ كما كانت.
     */
    private function preparationProps(CustomerInvoice $invoice): ?array
    {
        $bid = (int) $invoice->business_id;
        $on = CustomerInvoicePreparations::on($bid);
        $prep = $invoice->preparation;

        if (! $on && ! $prep) {
            return null;
        }

        $paid = CustomerInvoicePreparations::paid($invoice);
        $job = $prep ? PrintJobs::forPreparation($prep) : null;
        // ويديره من يُصدر — والأزرارُ لا تُعرض لمن يُردّ عنها
        $manages = (bool) auth()->user()?->may(Permissions::CUSTOMER_INVOICE_ISSUE);
        $closed = $prep && in_array($prep->status, CustomerInvoicePreparations::CLOSED, true);

        return [
            'enabled' => $on,
            /*
             * يُطلب لفاتورةٍ صادرةٍ لم تُسدَّد بعد (أو مسودّة)، لا تغطّي طلبات —
             * والقائمُ يُعدَّل ما لم يُسلَّم.
             */
            'attachable' => $on && $manages && ! $prep
                && in_array($invoice->status, [CustomerInvoice::DRAFT, CustomerInvoice::ISSUED], true)
                && ! $paid && ! $invoice->coversOrders(),
            'editable' => $on && $manages && $prep && ! $closed && $invoice->status !== CustomerInvoice::CANCELLED,
            'removable' => $on && $manages && $prep && ! $prep->isActive(),
            'activatable' => $on && $prep && ! $prep->isActive() && $paid
                && (bool) auth()->user()?->may(Permissions::CUSTOMER_PAYMENT_CREATE),
            'paid' => $paid,
            // والشكلُ نفسُه الذي يملأ نموذجَ اللوحة — يُبنى في موضعٍ واحد
            'data' => $prep ? CustomerInvoicePreparations::formData($prep) : null,
            'active' => (bool) $prep?->isActive(),
            'status' => $prep?->status,
            'activated_at' => optional($prep?->activated_at)->format('Y-m-d H:i'),
            'activation_source' => $prep?->activation_source,
            'activation_error' => $prep?->activation_error,
            // لمَ لم تظهر بعد — جملةٌ لا رمز
            'waiting_for' => $prep && ! $prep->isActive() ? CustomerInvoicePreparations::blocker($prep, $invoice) : null,
            'print' => PrintJobs::card($job),
            'options' => $on ? CustomerInvoicePreparations::options($bid) : null,
        ];
    }

    /**
     * الورقةُ كما ستُطبع بما على الشاشة الآن — قبل أن تُحفظ.
     *
     * ═══ ولماذا لا تُرسم في الشاشة ═══
     *
     * القاعدةُ مكتوبةٌ في `DocumentRenderer`: «المعاينةُ تُرسم بالقالب الذي
     * يُطبع لا بنسخةٍ ثانية منه في الشاشة». وصندوقٌ يشبه الفاتورةَ مرسومٌ
     * في JSX يفترق عنها عند أوّل تعديل: يُرفع سطرٌ من الورقة ويبقى في
     * المعاينة، فيعتمد التاجرُ شكلًا لا يخرج من الطابعة — ويرسل إلى عميله
     * ورقةً غيرَ التي رآها.
     *
     * فهنا `pdf.customer-invoice` نفسُه يُرسم بمسودّةٍ **غيرِ محفوظة**.
     *
     * ═══ ولا شيءَ يُكتب ═══
     *
     * لا صفَّ فاتورةٍ، ولا رقمَ يُقطع من التسلسل، ولا قيدَ يقع، ولا سطرَ في
     * سجلّ النشاط. من فتح الشاشةَ وكتب بندًا ثمّ تركها لا يترك خلفه شيئًا.
     *
     * ═══ ولا حقلَ مطلوبًا ═══
     *
     * `store` تشترط عميلًا وبندًا، وهذه لا تشترط: المعاينةُ تُرافق الكتابةَ
     * من أوّل حرف. ومعاينةٌ لا تظهر حتى يكتمل النموذج لا يراها أحدٌ إلّا
     * بعد أن يفرغ من حاجته إليها.
     */
    /**
     * ما يُعرض في تنبيه النقاط — أقصى ما يجوز لهذا العميل على هذه البنود.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    private static function loyaltyOffer(int $bid, Customer $customer, array $items): array
    {
        $quote = CustomerInvoices::loyaltyQuote($bid, $customer, $items);

        return [
            'eligible' => $quote['eligible'],
            'reason' => $quote['reason'],
            'balance' => $quote['balance'],
            'points' => $quote['max_points'],
            'discount' => $quote['max_discount'],
            // وفي طريقة النسبة يُقال كم بالمئة من الفاتورة هذا الخصم — و`null` في المبلغ الثابت
            'percent' => Loyalty::percentOf(Loyalty::rules($bid), $quote['max_points']),
        ];
    }

    public function preview(Request $request)
    {
        $bid = $this->bid();

        $data = $request->validate([
            'customer_id' => ['nullable', 'integer'],
            'issued_at' => ['nullable', 'date'],
            'due_at' => ['nullable', 'date'],
            'payment_terms_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'po_number' => ['nullable', 'string', 'max:60'],
            'contract_number' => ['nullable', 'string', 'max:60'],
            'external_reference' => ['nullable', 'string', 'max:60'],
            'department' => ['nullable', 'string', 'max:120'],
            'cost_center' => ['nullable', 'string', 'max:60'],
            'attention_to' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'items' => ['nullable', 'array'],
            'items.*.product_id' => ['nullable', 'integer'],
            'items.*.addon_id' => ['nullable', 'integer'],
            'items.*.description' => ['nullable', 'string', 'max:255'],
            'items.*.quantity' => ['nullable', 'numeric'],
            'items.*.unit_price' => ['nullable', 'numeric'],
            /*
             * والقيودُ الماليّة هي قيودُ الحفظ نفسُها — لا أرخى منها.
             *
             * قواعدُ المعاينة أرخى عمدًا: الورقةُ تُرسم وهي تُكتب، فحقولٌ لم
             * تُملأ بعد لا تُردّ. لكنّ **السالب ليس نقصًا**: `store` ترفضه
             * بـ`min:0` وكانت هذه تقبله، فتُعاين ورقةٌ لا تُحفظ — ويُعاد
             * الحفظُ بخطأٍ على حقلٍ رآه التاجر مرسومًا في المعاينة.
             */
            'items.*.discount' => ['nullable', 'numeric', 'min:0'],
            'items.*.tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'bank_account_id' => ['nullable', 'integer'],
            // نقاطٌ اختار التاجرُ استبدالَها — تُعاين ولا تُخصم (`CustomerInvoices::draft`)
            'redeem_points' => ['nullable', 'integer', 'min:0'],
        ] + InvoiceLineDetails::rules() + [
            /*
             * ولغةُ الورقة تُرسَل لتُعاين — ولا تُحفظ من هنا.
             *
             * صاحبُ المحلّ يقلّب بين العربية والإنجليزية قبل أن يقرّر، وكلُّ
             * تقليبةٍ ليست حفظًا: من نظر إلى الشكل الإنجليزيّ ثمّ عاد لا يجب
             * أن يجد ورقتَه القادمة إنجليزيّة. والحفظُ من «تخصيص التصميم».
             */
            'lang' => ['nullable', 'string', Rule::in(InvoiceBranding::LANGUAGES)],
        ]);

        /*
         * والعميلُ من متجر الطالب أو لا عميل.
         *
         * `first()` لا `firstOrFail()`: رقمٌ من متجرٍ آخر يُهمَل فتُرسم ورقةٌ
         * بلا اسم — ولا يُردّ الطلبُ بـ٤٠٤ في شاشةٍ تكتب. ولا يُقرأ صفُّ
         * عميلٍ ليس من المتجر بحال.
         */
        $customer = ! empty($data['customer_id'])
            ? Customer::where('business_id', $bid)->whereKey($data['customer_id'])->first()
            : null;

        /*
         * ونسبةٌ فارغةٌ تُحذف لا تُقرأ صفرًا — كما في `store` تمامًا.
         *
         * `compute` تقرأ **وجودَ** المفتاح لا قيمتَه، لأنّ الصفر إعفاءٌ
         * مقصود. وبندٌ يصل بـ`tax_rate: null` كان يُعفى في صمت — فتُعاين
         * ورقةً بلا ضريبةٍ وتُحفظ ورقةٌ بها.
         */
        $items = array_map(function (array $line) {
            if (($line['tax_rate'] ?? null) === null) {
                unset($line['tax_rate']);
            }

            return $line;
        }, $data['items'] ?? []);

        /*
         * وبندُ الإضافة يُرسم بثمنها واسمها من القاعدة — كما يُحفظ.
         *
         * فالمعاينةُ والمحفوظةُ يمرّان على القارئ نفسه. وإضافةٌ من متجرٍ آخر
         * أو موقوفةٌ يسقط بندُها هنا ولا يُردّ الطلب — انظر `addonsFromCatalog`.
         */
        $items = InvoiceLineDetails::expand($bid, $items, strict: false);

        $invoice = CustomerInvoices::draft($bid, $customer, $data, $items);

        return response()->json([
            /*
             * ═══ وعرضُ النقاط من الخادم لا من الشاشة ═══
             *
             * التنبيهُ يقول «رصيده كذا ويستطيع خصمَ كذا»، والرقمُ من الحساب
             * نفسِه الذي تُكتب به الورقة (`CustomerInvoices::loyaltyQuote`) —
             * فلا يقرأ التاجرُ مبلغًا ويُكتب غيرُه. والمجاميعُ بعد الخصم من
             * `compute` نفسِها، بضريبتها على ما بقي.
             */
            'loyalty' => $customer !== null ? self::loyaltyOffer($bid, $customer, $items) : null,
            'totals' => [
                'subtotal' => (float) $invoice->subtotal,
                'discount' => (float) $invoice->discount_total,
                'tax' => (float) $invoice->tax_total,
                'total' => (float) $invoice->total,
                'loyalty_points' => (int) $invoice->loyalty_points,
                'loyalty_discount' => (float) $invoice->loyalty_discount,
            ],
            // وقطعُ البوتيك داخل الباقات وما سيرفضه الإصدارُ — معاينةٌ بالحاسبة نفسِها؛ ولا مفتاحَ والسياسةُ مطفأة
            ...(($pieces = BoutiqueInvoicePieces::preview($invoice, BoutiqueAccess::read(auth()->user()), unsaved: true)) !== null ? ['boutique_pieces' => $pieces] : []),
            'html' => InvoiceBranding::render(
                $bid,
                $data['lang'] ?? null,
                fn () => self::paper($bid, $invoice, 0.0, (float) $invoice->total,
                    $this->previewBank($bid, $data['bank_account_id'] ?? null))->render(),
            ),
        ]);
    }

    /**
     * الورقةُ مبنيّةً — موضعٌ واحد تقرؤه المعاينةُ والطباعة.
     *
     * ═══ ولمَ خرجت من الاثنين ═══
     *
     * `preview` ترسم في الشاشة، و`PdfController::customerInvoice` ترسم على
     * الورق. وكانتا تبنيان قائمةَ المتغيّرات كلٌّ على حدة — فمتغيّرٌ يُضاف
     * لإحداهما لا يبلغ الأخرى: يُضبط الشعارُ فيظهر في المعاينة ويغيب عن
     * الطبع، أو تُكتب لغةٌ فتُقرأ في موضعٍ دون موضع. وهو الخلافُ الذي لا
     * يُكتشف إلّا بعد أن تصل الورقةُ إلى العميل.
     *
     * وهي `static` كي يناديَها متحكّمُ الطباعة وهو ليس من هذا الصنف.
     */
    /**
     * ═══ ووسيطان لا واحد، ولكلٍّ معناه ═══
     *
     * `$override` قيمُ **قالبٍ** لم تُحفظ بعد — يرسلها محرّرُ القوالب ليرى
     * صاحبُه أثرَ مقبضٍ قبل حفظه، وتمرّ إلى `DocumentTemplates::settings`.
     *
     * و`$options` ما يخصّ **هذه الرسمة** لا القالب: رابطُ التحقّق ونسخةُ
     * القالب. وحشوُها في الأوّل يجعل `settings` تتلقّى مفاتيحَ ليست منها
     * — تتجاهلها اليوم بلا ضرر، وتلتقطها غدًا حين يُضاف حقلٌ باسم أحدها.
     *
     * @param  array<string,mixed>|null  $override  قيمُ قالبٍ لم تُحفظ بعد — لمعاينة المحرّر
     * @param  array<string,mixed>  $options  خيارُ الرسمة: `paperUrl` و`version`
     */
    public static function paper(
        int $bid,
        CustomerInvoice $invoice,
        float $paid,
        float $outstanding,
        ?BankAccount $bank,
        ?array $override = null,
        array $options = [],
    ): View {
        /*
         * وقالبُ الورقة من «قوالب الأوراق» كأخواتها الأربع.
         *
         * ═══ ولمَ لم يبقَ لها مفاتيحُ خاصّة ═══
         *
         * كان لها تذييلٌ في مفتاحٍ من عندها، ولأخواتها تذييلٌ في السجلّ.
         * وهما شيءٌ واحد في حسّ من يضبطه: يكتب تذييلَ فاتورة البيع فيتوقّع
         * أن تتبعه فاتورةُ العميل — ولا تتبعه، ولا موضعَ يقول لماذا. فدخلت
         * السجلَّ نوعًا خامسًا، وصار مفتاحُ التذييل واحدًا لكلّ نوعٍ باسمه.
         *
         * وما بقي في `InvoiceBranding` هو ما لا نظيرَ له في السجلّ: الاسمُ
         * المعروض على الورقة، ولغةُ طبعها، وملفُّ الشعار نفسِه.
         */
        $tpl = DocumentTemplates::settings($bid, self::PAPER_TYPE, $override);

        $brand = InvoiceBranding::paper($bid);

        /*
         * و«إظهار الشعار» يُطفئ الرسمَ لا يمحو الملفّ.
         *
         * من أطفأه يريد ورقةً بلا شعارٍ اليوم، ويبقى شعارُه محفوظًا لغدٍ
         * وللإيصال الحراريّ. وإسقاطُ المفتاح لا تفريغُه: `Paper::brand`
         * تقرأ الوجودَ لا القيمة.
         */
        if (! $tpl['show_logo']) {
            unset($brand['logo']);
        }

        /* ولقطةُ الورقة تسبق حالَ المتجر اليوم — انظر `Document\Snapshot` */
        $snapshot = Snapshot::of($invoice, $bid);

        /*
         * وبياناتُ البائع من اللقطة — **بمفاتيح هذه الورقة وحدها**.
         *
         * ═══ ولمَ `array_intersect_key` لا دمجٌ مطلق ═══
         *
         * لهذه الورقة سياسةٌ صريحةٌ يحرسها اختبار: **لا مفتاحَ عنوانٍ يبلغ
         * قالبَها أصلًا** — لا فارغًا ولا مطفأً. عنوانُ المبنى محفوظٌ في
         * صفّ المتجر ولا يُطبع على فاتورةٍ تمضي إلى جهة.
         *
         * ودمجٌ مطلق للّقطة يُدخل `address` من الباب الخلفيّ، فتخرج
         * الفواتيرُ القديمة بعنوانِ المبنى والجديدةُ بدونه.
         *
         * و`name` يبقى من `InvoiceBranding`: هو **الاسمُ المعروض** الذي
         * اختاره صاحبُ المحلّ لورقته، لا الاسمُ المسجَّل في صفّ المتجر.
         */
        if (($stamped = Snapshot::seller($snapshot)) !== []) {
            $brand = array_intersect_key(
                array_filter(Arr::except($stamped, ['name', 'address'])),
                $brand,
            ) + $brand;
        }

        return view(Version::views($options['version'] ?? null).'.customer-invoice', [
            'invoice' => $invoice,
            /*
             * وعملةُ الورقة من متجرها — لا ثلاثُ منازلَ و«ر.ع» مثبَّتتان.
             *
             * وكان القالبُ يكتبهما بيده، فورقةُ تاجرٍ في دبي تخرج بريالٍ
             * عمانيٍّ ومنزلةٍ زائدة. انظر `Support\Money`.
             */
            'currency' => Snapshot::currency($snapshot) ?: Money::of($bid),
            /*
             * ورموزُ التصميم وغلافُ الورقة — من `Document\Branding`.
             *
             * وبمعامل الخطّ نفسِه الذي يقرؤه `scale` أدناه: قيمتان لمعاملٍ
             * واحد تجعلان الجدولَ يكبر والترويسةَ تبقى.
             */
            'tokens' => Branding::tokens($bid, DocumentRenderer::scale((string) $tpl['font'])),
            'coverImage' => Branding::cover($bid),
            /* وفاتورةُ العميل ورقةُ A4 دائمًا — لا تُطبع على شريطٍ حراريّ */
            'paper' => PaperSize::A4,
            'paperUrl' => $options['paperUrl'] ?? '',
            /*
             * والترويسةُ من `InvoiceBranding` لا من `Demo::business`.
             *
             * الأولى تقرأ الاسمَ المعروض الذي اختاره صاحبُ المحلّ وتضمّن
             * شعارَه في الورقة نفسها، **ولا مفتاحَ عنوانٍ فيها أصلًا**.
             * والثانيةُ صفُّ المتجر كما هو في لوحة المنصّة — وأوّلُ من يضيف
             * إليها `address` يجعل عنوانَ المبنى يُطبع على كلّ فاتورة.
             */
            'business' => $brand,
            'headerNote' => $tpl['header'],
            'footerNote' => $tpl['footer'],
            'showNotes' => (bool) $tpl['show_notes'],
            'scale' => DocumentRenderer::scale((string) $tpl['font']),
            /*
             * والرقمُ الضريبيُّ شرطان: أن يكون المتجر مسجَّلًا، وأن يريده
             * صاحبُه على هذه الورقة. وإطفاؤه لا يُطفئ الضريبةَ نفسَها —
             * المبلغُ يبقى في الجدول، وإنّما يُرفع رقمُ التسجيل من الترويسة.
             */
            /* والرقمُ الضريبيُّ من اللقطة: ورقةُ يناير تحمل رقمَ يناير */
            'vatNumber' => Vat::enabled($bid) && $tpl['show_vat_no']
                ? (Snapshot::stamped($invoice)
                    ? Snapshot::vat($snapshot)
                    : Paper::vatNumber($bid))
                : '',
            /*
             * والسجلُّ التجاريُّ بلا شرطِ تسجيلٍ ولا مقبضِ إظهار.
             *
             * الضريبةُ حالان صحيحان: مسجَّلٌ وغيرُ مسجَّل. والسجلُّ واحد —
             * كلُّ نشاطٍ مرخَّصٍ يحمله. فشرطُه أنّه أُدخل لا أنّه أُذن له.
             */
            'crNumber' => Snapshot::stamped($invoice)
                ? Snapshot::cr($snapshot)
                : Paper::crNumber($bid),
            'paid' => $paid,
            'outstanding' => $outstanding,
            'bank' => $bank,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ]);
    }

    /**
     * حسابُ السداد المطبوع في ذيل المعاينة.
     *
     * وهو الحسابُ الذي اختارته الشاشةُ إن اختارت — فمن بدّل الحسابَ يرى
     * الآيبانَ يتبدّل في ورقته. وإلّا فالأوّلُ كما تفعل الطباعة نفسُها،
     * حتى لا تَعِد المعاينةُ بذيلٍ لا يُطبع أو تكتم ذيلًا يُطبع.
     */
    private function previewBank(int $bid, int|string|null $accountId): ?BankAccount
    {
        $q = BankAccount::where('business_id', $bid);

        return $accountId
            ? ($q->clone()->whereKey($accountId)->first() ?? $q->orderBy('id')->first())
            : $q->orderBy('id')->first();
    }

    /**
     * «تخصيص التصميم» — شعارُ الورقة واسمُها ولغتُها وذيلُها.
     *
     * ═══ ولمَ من هذه الشاشة ═══
     *
     * صاحبُ المحلّ يرى ورقتَه أمامه فيقرّر أنّ الشعار ناقصٌ أو أنّ الاسم
     * ليس ما يريد. وإرسالُه إلى شاشة الإعدادات ليعود بعدها يعني أن يترك
     * فاتورةً نصفَ مكتوبة — فالمقبضُ حيث يُرى أثرُه.
     *
     * ═══ ولا مالكَ ثانيًا للشعار ═══
     *
     * العمودُ يُكتب من `InvoiceBranding::storeLogo` وحدها، تناديها هذه
     * و«شعار المتجر» في الإعدادات معًا. وبابان يكتبان عمودًا واحدًا بقاعدتين
     * يفترقان يومًا: يقبل أحدُهما ملفًّا يردّه الآخر.
     *
     * ═══ وهي إعدادُ متجرٍ لا فعلَ فاتورة ═══
     *
     * تُغيّر ما يُطبع على **كلّ** ورقةٍ قادمة — فلا تُمنح لمن مُنح كتابة
     * الفواتير وحدها. وحارسُها `allows('settings')` كحارس شعار المتجر
     * نفسِه، والشاشةُ تقرأ `may.brand` فلا تعرض بابًا يُردّ.
     */
    public function branding(Request $request)
    {
        abort_unless((bool) auth()->user()?->allows('settings'), 403);

        /*
         * وقواعدُ القالب مشتقّةٌ من السجلّ لا مكتوبةٌ هنا.
         *
         * `DocumentTemplates::rules` هي نفسُها التي يصادق بها محرّرُ القوالب.
         * وقاعدةٌ تُكتب في البابين تفترق — فيقبل أحدُهما تذييلًا يردّه الآخر
         * عن الحقل نفسِه.
         */
        $data = $request->validate(DocumentTemplates::rules(self::PAPER_TYPE) + [
            'display_name' => ['nullable', 'string', 'max:120'],
            'language' => ['nullable', 'string', Rule::in(InvoiceBranding::LANGUAGES)],
            /*
             * و`image` لا امتدادٌ يُقرأ من الاسم: ملفٌّ اسمُه `.png` وفيه
             * سكربتٌ يُخزَّن ثمّ يُقدَّم من القرص العامّ. والقاعدةُ تفتح
             * الصورةَ وتقرأ أبعادها فعلًا.
             */
            'logo' => ['nullable', 'image', 'max:2048'],
            'remove_logo' => ['nullable', 'boolean'],
        ], [
            'logo.image' => __('الشعار صورة — PNG أو JPG أو WEBP'),
            'logo.max' => __('أقصى حجمٍ للشعار ٢ ميغابايت'),
        ], [
            'display_name' => __('اسم المتجر في الفاتورة'),
            'header' => __('سطر تحت اسم المتجر'),
            'footer' => __('سطر أسفل الفاتورة'),
        ]);

        $bid = $this->bid();

        /*
         * والأعلامُ تُقرأ من الطلب لا من المصادَق — كما في `TemplateController`.
         *
         * `false` يصل الحفظَ سلسلةً فارغة فتُقرأ غيابًا لا إطفاءً، فيعود
         * العلمُ إلى افتراضيّه ويُطبع ما أخفاه صاحبُه.
         */
        foreach (array_keys($data) as $field) {
            if (str_starts_with($field, 'show_')) {
                $data[$field] = $request->boolean($field);
            }
        }

        InvoiceBranding::save($bid, $data);
        DocumentTemplates::save($bid, self::PAPER_TYPE, $data);
        InvoiceBranding::storeLogo(
            Business::findOrFail($bid),
            $request->file('logo'),
            $request->boolean('remove_logo'),
        );

        Activity::log('settings', 'عدّل هويّة فاتورة العميل');

        return back()->with('toast', ['msg' => __('حُفظ تصميم الفاتورة'), 'type' => 'success']);
    }

    /**
     * العميلُ الذي تُفتح عليه الشاشة — يُضبط أو يُرفع.
     *
     * ولا يُحفظ رقمٌ لا صفَّ له: معرّفٌ من متجرٍ آخر يُردّ برسالةٍ على حقله،
     * لا يُكتب صامتًا ثمّ يُهمَل عند القراءة فيقول التنبيهُ «حُفظ» ولا يتغيّر
     * شيءٌ في الشاشة القادمة.
     */
    public function defaultCustomer(Request $request)
    {
        abort_unless((bool) auth()->user()?->allows('settings'), 403);

        $bid = $this->bid();

        $data = $request->validate([
            'customer_id' => ['nullable', 'integer', Rule::exists('customers', 'id')->where('business_id', $bid)],
        ], [
            'customer_id.exists' => __('هذا العميل ليس من عملاء متجرك.'),
        ], ['customer_id' => __('العميل الافتراضي')]);

        Setting::updateOrCreate(
            ['business_id' => $bid, 'key' => InvoiceBranding::DEFAULT_CUSTOMER],
            ['value' => (string) ($data['customer_id'] ?? '')],
        );

        Activity::log('settings', blank($data['customer_id'] ?? null)
            ? 'رفع العميل الافتراضي لفواتير العملاء'
            : 'ضبط العميل الافتراضي لفواتير العملاء');

        return back()->with('toast', [
            'msg' => blank($data['customer_id'] ?? null)
                ? __('رُفع العميل الافتراضي')
                : __('حُفظ العميل الافتراضي'),
            'type' => 'success',
        ]);
    }

    /**
     * عميلٌ جديد من داخل شاشة الفاتورة.
     *
     * ولا يُحال إلى شاشة العملاء: من كتب خمسةَ بنودٍ ثمّ اكتشف أنّ الجهة ليست
     * مسجَّلة كان يفقد ما كتب. فالبابُ هنا، والعودةُ إلى الصفحة نفسها،
     * والعميلُ الجديد يُختار وحده.
     */
    public function storeCustomer(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => Customers::phoneRule($this->bid()),
            'email' => ['nullable', 'email', 'max:255'],
            'tax_number' => ['nullable', 'string', 'max:50'],
            'commercial_registration' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'customer_type' => ['nullable', 'string', 'in:فرد,شركة,جهة حكومية'],
            'language' => Customers::languageRule(),
        ], [], ['name' => __('اسم العميل')]);

        $data['business_id'] = $this->bid();
        $data['customer_type'] = $data['customer_type'] ?? 'شركة';

        $customer = Customer::create(Customers::asEntered($data));
        Activity::log('created', 'أضاف عميلًا: '.$customer->name);

        return back()
            ->with('new_customer_id', $customer->id)
            ->with('toast', ['msg' => __('أُضيف العميل'), 'type' => 'success']);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'customer_id' => ['required', 'integer'],
            'issued_at' => ['nullable', 'date'],
            'due_at' => ['nullable', 'date'],
            'payment_terms_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'po_number' => ['nullable', 'string', 'max:60'],
            'contract_number' => ['nullable', 'string', 'max:60'],
            'external_reference' => ['nullable', 'string', 'max:60'],
            'department' => ['nullable', 'string', 'max:120'],
            'cost_center' => ['nullable', 'string', 'max:60'],
            'attention_to' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:2000'],
            // وما لا يُطبع: يُحفظ في عمودٍ آخر ولا يبلغ ورقةَ العميل
            'internal_notes' => ['nullable', 'string', 'max:2000'],
            'issue' => ['nullable', 'boolean'],
            /*
             * «إصدار الفاتورة وإنشاء رابط دفع» — يُصدرها آجلةً ثمّ يطلب باقيها
             * من Paymob بعد أن تُكتب. ورمزُ النموذج يجعل الإرسالَ مرّةً واحدة.
             */
            'payment_link' => ['nullable', 'boolean'],
            'form_token' => ['nullable', 'string', 'max:64'],
            /*
             * نقاطُ الولاء التي اختار التاجرُ استبدالَها — تُحسب وتُخصم في
             * الخادم مع الورقة (`CustomerInvoices::create`)، ولا تُطبَّق إلّا
             * بطلبه: صفرٌ أو غيابٌ يعني «بدون خصم».
             *
             * ومعها قيمتُها كما عرضتها الشاشة — فإن حسب الخادمُ غيرَها رُدّت
             * الورقةُ ومعها العرضُ الصحيح، ولا تُكتب بخصمٍ لم يُرَ.
             */
            'redeem_points' => ['nullable', 'integer', 'min:0'],
            'redeem_discount' => ['nullable', 'numeric', 'min:0'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['nullable', 'integer'],
            // منتجٌ أو إضافة — لا الاثنان: إضافةٌ لا تلبس منتجًا وهميًّا
            'items.*.addon_id' => ['nullable', 'integer', 'prohibits:items.*.product_id'],
            'items.*.description' => ['required', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0'],
            'items.*.discount' => ['nullable', 'numeric', 'min:0'],
            // نسبةُ البند لقطةٌ تُحفظ في السطر — والإعفاءُ يُكتب صفرًا
            'items.*.tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            // وما اختير مع البند — مقاسُه وإضافاتُه وخياراتُه وملاحظتُه (`InvoiceLineDetails`)
            ...InvoiceLineDetails::rules(),
            /*
             * ووسيلةُ السداد **مطلوبة** — لا تسقط إلى «آجل» في صمت.
             *
             * كانت `nullable`، فطلبٌ بلا وسيلةٍ يُكتب ذمّةً على العميل ويُقال
             * «أُنشئت الفاتورة». ومن قبض المال نقدًا ثمّ نسي أن يختار خرج من
             * الشاشة بفاتورةٍ آجلة ومالٍ في الدرج لا يعرف به الدفتر — ولا
             * رسالةَ تُنبّهه. و«آجل» اختيارٌ يُقال لا صمتٌ يُفسَّر.
             */
            'payment_method' => ['required', 'string', Rule::in(CustomerInvoices::methods())],
            /*
             * والمقبوضُ قد يكون بعضَ الورقة لا كلَّها.
             *
             * شركةٌ تدفع أربعين من مئة عند التسليم والباقي بعد شهر — وهي
             * أكثرُ ما يقع في فواتير الجهات. وكان الخادمُ يسجّل الإجماليّ
             * دائمًا: فتُقفل ورقةٌ لم يُقبض ثمنُها كلُّه، ويُدين الدفترُ
             * الصندوقَ بستّين لم تدخله.
             *
             * والفراغُ يعني الكلّ — فلا ينكسر بابٌ لا يرسله.
             */
            'paid_amount' => ['nullable', 'numeric', 'gt:0'],
            /* وتاريخُ القبض قد يسبق كتابةَ الورقة — والفراغُ يعني تاريخَها */
            'payment_date' => ['nullable', 'date'],
            /* رقمُ الحوالة أو الشيك — يُطابَق به كشفُ الحساب */
            'payment_reference' => ['nullable', 'string', 'max:60'],
            /* وتاريخُ استحقاق الشيك — يُقبل ولا يُشترط، انظر `pay` */
            'cheque_due_at' => ['nullable', 'date'],
            /*
             * وملكيّةُ الحساب تُسأل هنا كي يقع الخطأ على حقله.
             *
             * `CustomerPayments::accountFor` ترمي على حسابٍ من متجرٍ آخر —
             * و`catch (RuntimeException)` أسفلُ كانت تكتب رسالتَها تحت
             * `items`، فيقرأ التاجرُ عطبًا في البنود وعطبُه في حقلٍ آخر.
             */
            'bank_account_id' => ['nullable', 'integer', Rule::exists('bank_accounts', 'id')
                ->where('business_id', $this->bid())],
        ] + InvoiceAttachments::rules('attachments'), [
            'attachments.*.extensions' => __('الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.'),
            'attachments.*.max' => __('أقصى حجم 10 ميجابايت.'),
            'attachments.max' => __('أقصى عدد المرفقات ستة.'),
        ], [
            'customer_id' => __('العميل'),
            'items' => __('بنود الفاتورة'),
            'bank_account_id' => __('الحساب البنكي'),
            'payment_method' => __('طريقة الدفع'),
            'paid_amount' => __('المبلغ المدفوع'),
            'payment_date' => __('تاريخ الدفع'),
            'payment_link' => __('رابط الدفع'),
            'form_token' => __('رمز النموذج'),
        ]);

        /*
         * ═══ ونموذجٌ أُرسل من قبل لا يكتب ورقةً ثانية ═══
         *
         * ضغطتان، أو انقطاعٌ يعيد المتصفّحُ بعده الطلب، أو رجوعٌ وإعادةُ إرسال:
         * الرمزُ نفسُه في المتجر نفسِه ⇒ الورقةُ التي كُتبت به. والقاعدةُ تحرسه
         * أيضًا (`customer_invoices_form_token_unique`) لطلبين في اللحظة نفسِها.
         */
        $token = filled($data['form_token'] ?? null) ? (string) $data['form_token'] : null;

        if ($token !== null && ($twin = $this->formTwin($token))) {
            return $this->alreadyWritten($twin);
        }

        $customer = Customer::where('business_id', $this->bid())
            ->whereKey($data['customer_id'])->first();

        if (! $customer) {
            throw ValidationException::withMessages([
                'customer_id' => __('هذا العميل ليس من عملاء متجرك.'),
            ]);
        }

        // والفاتورةُ بيعٌ كالصندوق: الموقوفُ لا تُكتب له — ولا تجاوزَ من هنا، بابُه الصندوق
        \App\Support\CustomerFlags::assertSellable($customer, \App\Support\CustomerFlags::settings($this->bid()), null, null, 'customer_id');

        /*
         * واستحقاقٌ قبل تاريخ الورقة يجعلها متأخّرةً لحظةَ إصدارها.
         *
         * والشاشةُ تحسبه، فلا يقع إلّا بكتابةٍ يدويّة أو بطلبٍ مصنوع. ومن
         * كتبه يستحقّ أن يُقال له، لا أن يجد ورقتَه حمراءَ في القائمة ويصلها
         * تذكيرُ السداد المجدول في صباح يومها.
         */
        if (! empty($data['due_at']) && ! empty($data['issued_at'])
            && strtotime($data['due_at']) < strtotime($data['issued_at'])) {
            throw ValidationException::withMessages([
                'due_at' => __('تاريخ الاستحقاق قبل تاريخ الفاتورة.'),
            ]);
        }

        /*
         * ونسبةٌ فارغةٌ تُحذف لا تُقرأ صفرًا.
         *
         * `compute` تقرأ وجودَ المفتاح لا قيمتَه — لأنّ الصفر إعفاءٌ مقصود.
         * فبندٌ يصل بـ`tax_rate: null` كان يُعفى من الضريبة في صمت.
         */
        $data['items'] = array_map(function (array $line) {
            if (($line['tax_rate'] ?? null) === null) {
                unset($line['tax_rate']);
            }

            return $line;
        }, $data['items']);

        $method = $data['payment_method'];

        /*
         * ═══ والتجهيزُ بعد السداد — لمن فُتح له وحده ═══
         *
         * يُتحقَّق منه قبل أن يُكتب شيء: فاتورةٌ تُصدَر ثمّ يُردّ تجهيزُها
         * تبقى ورقةً بلا ما طُلب لها. ولمن لم يُفتح له يُهمل الحقلُ كلُّه —
         * لا يُكتب ولا يُسأل عنه (`CustomerInvoicePreparations::on`).
         */
        $preparation = null;
        if (CustomerInvoicePreparations::on($this->bid()) && $request->boolean('preparation.enabled')) {
            $preparation = $request->validate(
                CustomerInvoicePreparations::rules($this->bid()),
                [],
                CustomerInvoicePreparations::attributes(),
            )['preparation'];
        }

        /*
         * والمقبوضُ لا يُسجَّل على مسودّة.
         *
         * التحصيلُ يُخصَّص على فاتورةٍ **صادرة** — والمسودّةُ ورقةٌ لم تُسلَّم
         * بعد ولا ذمّةَ لها. فلو قُبل هنا لبقي المبلغ معلّقًا بلا ما يقابله،
         * أو ذهب إلى فاتورةٍ أخرى في التوزيع التلقائيّ.
         */
        /*
         * ═══ وهذا بابُ إصدارٍ ثالث — أضيقُ من أن يُرى ═══
         *
         * «احفظ وأصدر» في شاشة الإنشاء تكتب الورقة وتُصدرها في طلبٍ واحد،
         * فلا تمرّ على `issue()` ولا على حارسه. فمن رُدَّ عن زرّ «إصدار» كان
         * يبلغ الفعلَ نفسَه بمربّع اختيارٍ في النموذج — وحارسٌ يُلتفّ حوله
         * ليس حارسًا.
         *
         * ═══ وقبل `try` لا داخله ═══
         *
         * `HttpException` تَرِث `RuntimeException` — و`catch (RuntimeException)`
         * أسفلُ كانت تبتلع الردَّ ٤٠٣ وتحوّله إلى خطأ تحقّقٍ برسالةٍ فارغة.
         * فيُردّ الطلبُ بشيءٍ لا يشبه المنع ولا يقول شيئًا. والإذنُ يُسأل قبل
         * العمل لا في وسطه.
         */
        abort_if(
            $request->boolean('issue') && ! auth()->user()?->may(Permissions::CUSTOMER_INVOICE_ISSUE),
            403,
        );

        /*
         * و«مدفوع نقدًا» أو غيرُه عند الإصدار يسجّل تحصيلًا (`collect`) — مالًا
         * يدخل الصندوق. فيُسأل عن فعل التحصيل كما يسأله بابُه (`pay`): من يُصدر
         * ولا يسجّل التحصيلَ يُصدرها «آجل»، ويسجّلها من يملكه.
         */
        abort_if(
            $request->boolean('issue') && $method !== CustomerInvoices::CREDIT
                && ! auth()->user()?->may(Permissions::CUSTOMER_PAYMENT_CREATE),
            403,
        );

        if ($method !== CustomerInvoices::CREDIT && ! $request->boolean('issue')) {
            throw ValidationException::withMessages([
                'payment_method' => __('التحصيل يُسجَّل على فاتورةٍ صادرة — أصدر الفاتورة، أو احفظها مسودّةً آجلة.'),
            ]);
        }

        /*
         * ═══ «إصدار الفاتورة وإنشاء رابط دفع» ═══
         *
         * فعلان يُملكان معًا: الإصدارُ (حارسُه أعلاه) وطلبُ الدفع برابط. ومن لا
         * يملك الثاني يُصدر بالزرّ الآخر كما كان.
         *
         * والفاتورةُ تُصدَر **آجلة**: الرابطُ يطلب ما بقي عليها، ولا يُكتب
         * تحصيلٌ حتّى تؤكّد Paymob الدفع. و«نقدي» أو غيرُه يُسجَّل تحصيلًا
         * الآن فلا يبقى ما يُطلب — فيُقال لصاحبه لماذا، ويبقى له الإصدارُ
         * العاديّ. ولا يُكتب شيءٌ قبل أن تصحّ الشروط.
         */
        $wantsLink = $request->boolean('payment_link');

        if ($wantsLink) {
            abort_if(! auth()->user()?->may(Permissions::PAYMENT_LINK_CREATE), 403);

            if (! $request->boolean('issue')) {
                throw ValidationException::withMessages([
                    'payment_link' => __('رابطُ الدفع لفاتورةٍ صادرة — اضغط «إصدار الفاتورة وإنشاء رابط دفع».'),
                ]);
            }

            if ($method !== CustomerInvoices::CREDIT) {
                throw ValidationException::withMessages([
                    'payment_method' => __('رابطُ الدفع يطلب ما بقي على الفاتورة، و«:m» تُسجَّل تحصيلًا الآن فلا يبقى ما يُطلب. اختر «آجل» لإنشاء الرابط، أو أصدر الفاتورة بلا رابط.', ['m' => $method]),
                ]);
            }

            if (! PaymentLinks::ready($this->bid())) {
                throw ValidationException::withMessages([
                    'payment_link' => __('أكمل إعداد Paymob أولًا — أو أصدر الفاتورة بلا رابط.'),
                ]);
            }
        }

        /*
         * ═══ الورقةُ وإيصالُها يقعان معًا أو لا يقع أحدُهما ═══
         *
         * كانت ثلاثَ معاملاتٍ متتابعة: تُكتب الفاتورة، ثمّ تُصدَر، ثمّ
         * يُسجَّل التحصيل. فسقوطُ الثالثة — حسابٌ بنكيٌّ من متجرٍ آخر، أو
         * قفلٌ لم يُظفر به — كان يترك **فاتورةً صادرةً بذمّةٍ في الدفتر
         * ومالًا في يد التاجر لا إيصالَ له**. ويقرأ التاجرُ رسالةَ خطأ
         * فيعيد الضغط، فتُكتب ورقةٌ ثانية.
         *
         * والمرفقاتُ خارج المعاملة لأنّ القرصَ لا يُلغى بالتراجع: تُرفَع
         * أوّلًا، وتُمحى بيدنا إن سقطت المعاملة — انظر `discard`.
         */
        $uploaded = [];

        try {
            $invoice = DB::transaction(function () use ($request, $customer, $data, $method, $preparation, $token, &$uploaded) {
                /*
                 * وبندُ الإضافة يُكتب بثمنها واسمها من القاعدة لا ممّا أُرسل —
                 * وإضافةُ متجرٍ آخر أو موقوفةٌ تُردّ هنا على «البنود».
                 */
                $items = InvoiceLineDetails::expand($this->bid(), $data['items']);

                $invoice = CustomerInvoices::create($this->bid(), $customer, $data, $items, auth()->id());

                // ورمزُ النموذج على الورقة — والثانيةُ به تُردّ في القاعدة
                if ($token !== null) {
                    $invoice->forceFill(['form_token' => $token])->save();
                }

                // والتجهيزُ مع الورقة في المعاملة نفسِها — لا يمسّ بندًا ولا مبلغًا
                if ($preparation !== null) {
                    CustomerInvoicePreparations::save($invoice, $preparation, auth()->id());
                }

                /*
                 * والمرفقاتُ بعد الورقة لا قبلها: مرفقٌ بلا فاتورةٍ يشير إليه
                 * ملفٌّ على القرص لا يقرؤه شيء.
                 */
                foreach ($request->file('attachments') ?? [] as $file) {
                    $uploaded[] = InvoiceAttachments::store($invoice, $file, auth()->id())->path;
                }

                /*
                 * والمُصدَرةُ تُلتقط: `issue` تقرأ الصفَّ تحت قفلٍ وتردّ نسختَه،
                 * فالرقمُ يُكتب هناك. وإهمالُ ما تردّه يترك في اليد نسخةً بلا
                 * رقم — فيقول التنبيهُ «أُنشئت الفاتورة » وينتهي عند الفراغ.
                 */
                if ($request->boolean('issue')) {
                    $invoice = CustomerInvoices::issue($invoice, auth()->id(), $request->input('stock_decision'));
                }

                /*
                 * وفاتورةٌ تُسدَّد لحظةَ إصدارها تُسجَّل تحصيلًا كأيّ تحصيل — لا
                 * تُوسَم «مدفوعة» في عمود. مسارٌ ثانٍ للسداد يعني رصيدَ صندوقٍ لا
                 * يعرف به الدفتر، وفاتورةً تقول مدفوعةً بلا إيصالٍ يقابلها.
                 */
                if ($method !== CustomerInvoices::CREDIT) {
                    $this->collect($invoice, $customer, $method, $data);
                }

                return $invoice;
            });
        } catch (QueryException $e) {
            InvoiceAttachments::discard($uploaded);

            // طلبٌ توأمٌ كتب الورقةَ في اللحظة نفسِها — فهي هي، لا خطأ
            if ($token !== null && ($twin = $this->formTwin($token))) {
                return $this->alreadyWritten($twin);
            }

            throw $e;
        } catch (RuntimeException $e) {
            InvoiceAttachments::discard($uploaded);

            throw ValidationException::withMessages(['items' => Refusal::message($e)]);
        } catch (\Throwable $e) {
            InvoiceAttachments::discard($uploaded);

            throw $e;
        }

        /*
         * ═══ ثمّ الرابط — بعد أن كُتبت الورقةُ وثبتت ═══
         *
         * طلبُ Paymob لا يقع داخل معاملة الفاتورة: يدوم ثوانيَ وقد ينقطع، وقفلُ
         * الترقيم في تلك المعاملة يحبس كلَّ فاتورةٍ بعده. فالورقةُ تُكتب
         * وتُصدَر أوّلًا، ثمّ يُطلب الرابط. وسقوطُه لا يمسّ الورقة: تبقى صادرةً
         * آجلةً كما يجب، بلا تحصيلٍ مزعوم، وتُعاد المحاولةُ من صفحتها على
         * الفاتورة نفسِها — لا فاتورةٌ ثانية.
         */
        /*
         * ولا يُطلب رابطُ دفعٍ لورقةٍ لا باقيَ لها — غطّتها النقاطُ كلُّها. لا
         * يُفتح طلبٌ عند Paymob بصفر، ويُقال للتاجر لمَ لم يُنشأ رابط.
         */
        if ($wantsLink && $invoice->status === CustomerInvoice::ISSUED && $invoice->outstanding() <= 0) {
            return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
                'msg' => __('أُصدرت الفاتورة :n مسدَّدةً بالكامل بنقاط الولاء — لا يُطلب لها رابط دفع.', ['n' => $invoice->number]),
                'type' => 'success',
            ]);
        }

        if ($wantsLink) {
            try {
                [$link] = PaymentLinks::forInvoice($invoice, auth()->id());
            } catch (RuntimeException $e) {
                return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
                    'msg' => __('أُصدرت الفاتورة :n — وتعذّر إنشاء رابط الدفع: :why', ['n' => $invoice->number, 'why' => Refusal::message($e)]),
                    'type' => 'warning',
                ]);
            }

            return redirect()->route('admin.customerInvoices.show', $invoice->id)
                ->with('toast', ['msg' => __('تم إصدار الفاتورة وإنشاء رابط الدفع'), 'type' => 'success'])
                ->with('paymentLink', PaymentLinks::row($link->load(['customer', 'invoice'])))
                ->with('paymentLinkIssued', true);
        }

        return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
            // ومسودّةٌ لا رقمَ لها: لا يُقال «أُنشئت الفاتورة » وينتهي عند فراغ
            'msg' => $invoice->number
                ? __('أُنشئت الفاتورة :n', ['n' => $invoice->number])
                : __('حُفظت مسودّة الفاتورة'),
            'type' => 'success',
        ]);
    }

    /** الورقةُ التي كُتبت بهذا الرمز في هذا المتجر — إن كانت */
    private function formTwin(string $token): ?CustomerInvoice
    {
        return CustomerInvoice::where('business_id', $this->bid())->where('form_token', $token)->first();
    }

    /**
     * نموذجٌ أُرسل من قبل: إلى ورقته — ولا يُكتب شيءٌ ولا يُطلب رابطٌ ثانٍ.
     *
     * والرابطُ إن طُلب معه فطلبُه الأوّلُ يقوم به، أو تُعاد محاولتُه من صفحة
     * الفاتورة نفسِها.
     */
    private function alreadyWritten(CustomerInvoice $invoice)
    {
        return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
            'msg' => $invoice->number
                ? __('هذا النموذج أُرسل من قبل — الفاتورة :n كُتبت مرّةً واحدة', ['n' => $invoice->number])
                : __('هذا النموذج أُرسل من قبل — المسودّة كُتبت مرّةً واحدة'),
            'type' => 'info',
        ]);
    }

    /**
     * إيصالُ التحصيل المرافقُ للإصدار.
     *
     * والمبلغُ يُقاس على **إجماليّ الخادم** لا على ما أرسلته الشاشة: من
     * يفتح أدوات المتصفّح يستطيع أن يرسل «دفعتُ ألفًا» على ورقةٍ بعشرة،
     * فيُقيَّد في الصندوق ألفٌ لم يدخله ويبقى للعميل رصيدٌ دائنٌ مخترَع.
     *
     * وما زاد يُردّ برسالةٍ على حقله لا يُقصّ في صمت: من كتب ٤٠٠ وهو يقصد
     * ٤٠ يستحقّ أن يُقال له، لا أن تُقفل ورقتُه بأربعين ويظنّ الباقيَ محصَّلًا.
     *
     * @param  array<string, mixed>  $data
     */
    private function collect(CustomerInvoice $invoice, Customer $customer, string $method, array $data): void
    {
        $total = round((float) $invoice->total, 3);
        $amount = isset($data['paid_amount']) ? round((float) $data['paid_amount'], 3) : $total;

        /*
         * وورقةٌ غطّتها النقاطُ كلُّها لا يُقبض عليها شيء: لا إيصالَ بصفر (يردّه
         * `CustomerPayments::record`)، وهي مسدَّدةٌ بباقيها الصفريّ. ومبلغٌ كُتب
         * فوق الصفر يُردّ بسطره أدناه كما يُردّ على أيّ ورقة.
         */
        if ($total <= 0 && ! isset($data['paid_amount'])) {
            return;
        }

        if ($amount > $total) {
            throw ValidationException::withMessages([
                'paid_amount' => __('المبلغ المدفوع أكبر من إجمالي الفاتورة :n.', ['n' => number_format($total, 3)]),
            ]);
        }

        CustomerPayments::record(
            $this->bid(),
            $customer,
            $amount,
            [
                'method' => $method,
                'bank_account_id' => $data['bank_account_id'] ?? null,
                /* وتاريخُ القبض إن كُتب — وإلّا تاريخُ الورقة كما كان */
                'occurred_at' => $data['payment_date'] ?? $invoice->issued_at,
                'external_reference' => $data['payment_reference'] ?? null,
                /* ويُمرَّر ولو كانت الوسيلةُ غيرَ شيك: `record` تُهمله حينئذٍ */
                'cheque_due_at' => $data['cheque_due_at'] ?? null,
            ],
            /* والتخصيصُ صريحٌ على هذه الورقة: التلقائيُّ قد يذهب إلى أقدمَ منها */
            [$invoice->id => $amount],
            auth()->id(),
            exact: true,
        );
    }

    /**
     * إرفاقُ مستندٍ بفاتورةٍ قائمة — أمرُ شراءٍ أو عقدٌ أو طلبٌ موقَّع.
     *
     * ويُقبل على الصادرة كما على المسودّة: أمرُ شراء الوزارة قد يصل بعد
     * إصدار الفاتورة، ومنعُ إرفاقه يجعل المستند يعيش في بريدِ أحدهم.
     */
    public function attach(Request $request, int|string $id)
    {
        $invoice = $this->find($id);

        $request->validate(InvoiceAttachments::rules('attachments') + [
            'attachments' => ['required', 'array', 'min:1', 'max:'.InvoiceAttachments::MAX_FILES],
        ], [
            'attachments.*.extensions' => __('الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.'),
            'attachments.*.max' => __('أقصى حجم 10 ميجابايت.'),
        ], ['attachments' => __('المرفقات')]);

        foreach ($request->file('attachments') as $file) {
            InvoiceAttachments::store($invoice, $file, auth()->id());
        }

        return back()->with('toast', ['msg' => __('أُرفقت المستندات'), 'type' => 'success']);
    }

    /**
     * حذفُ مرفق — الصفُّ وملفُّه معًا.
     *
     * والمرفقُ يُسأل عن ورقته: رقمُ مرفقٍ من فاتورةٍ أخرى لا يُحذف من
     * عنوان هذه.
     */
    public function detach(int|string $id, int|string $attachment)
    {
        $invoice = $this->find($id);

        $row = CustomerInvoiceAttachment::where('business_id', $this->bid())
            ->where('customer_invoice_id', $invoice->id)
            ->findOrFail($attachment);

        InvoiceAttachments::remove($row);

        return back()->with('toast', ['msg' => __('حُذف المرفق'), 'type' => 'warning']);
    }

    public function issue(int|string $id)
    {
        // الإصدارُ يولد الذمّة ويكتب القيد — فعلٌ يُمنح باسمه لا بفتح القسم
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_INVOICE_ISSUE), 403);

        try {
            $invoice = CustomerInvoices::issue($this->find($id), auth()->id(), request()->input('stock_decision'));
        } catch (RuntimeException $e) {
            return back()->withErrors(['invoice' => Refusal::message($e)]);
        }

        return back()->with('toast', [
            'msg' => __('صدرت الفاتورة :n', ['n' => $invoice->number]), 'type' => 'success',
        ]);
    }

    public function cancel(Request $request, int|string $id)
    {
        // وعكسُ قيدٍ وُقّع ليس تصحيحَ خطأٍ مطبعيّ
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_INVOICE_CANCEL), 403);

        $data = $request->validate(['reason' => ['required', 'string', 'max:200']], [], [
            'reason' => __('سبب الإلغاء'),
        ]);

        // وفاتورةُ متجرٍ آخر ٤٠٤ — لا خطأَ «لم يُعثر» يُلتقط في الـ`catch` ويُعرض للتاجر
        $invoice = $this->find($id);

        // وضغطةٌ ثانية على إلغاءٍ أُرسل للاعتماد: طلبُه المعلّق هو الجواب
        if (FinancialCorrection::where('business_id', $this->bid())->where('customer_invoice_id', $invoice->id)
            ->where('kind', FinancialCorrection::INVOICE_CANCEL)->where('status', FinancialCorrection::PENDING)
            ->where('requested_by', auth()->id())->exists()) {
            return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
                'msg' => __('أُرسل إلغاء الفاتورة :n للاعتماد — لا تُلغى حتى يعتمده موظف آخر.', ['n' => $invoice->number]), 'type' => 'info',
            ]);
        }

        try {
            CustomerInvoices::cancel($invoice, $data['reason'], auth()->id());
        } catch (NeedsApproval) {
            // والاعتمادُ الثنائيّ مُشعَل: يُكتب طلبُ الإلغاء ولا يُلغى شيء (`FinancialCorrections::requestCancel`)
            return $this->requestCorrection(fn () => FinancialCorrections::requestCancel($invoice, $data['reason'], auth()->user()), $invoice, 'invoice',
                __('أُرسل إلغاء الفاتورة :n للاعتماد — لا تُلغى حتى يعتمده موظف آخر.', ['n' => $invoice->number]));
        } catch (RuntimeException $e) {
            /*
             * والرفضُ يُعرض: شاشةُ الفاتورة تعرض خطأَ «السبب» وحده، فكان رفضُ
             * الإلغاء (سُدِّد منها، أو عليها إشعار، أو إقرارٌ قُدِّم) يعود
             * إلى الشاشة بلا كلمة. التنبيهُ المشترك نفسُه الذي تعرضه سائرُ الشاشات.
             */
            return back()
                ->withErrors(['invoice' => Refusal::message($e)])
                ->with('toast', ['msg' => Refusal::message($e), 'type' => 'danger']);
        }

        return back()->with('toast', ['msg' => __('أُلغيت الفاتورة'), 'type' => 'success']);
    }

    public function creditNote(Request $request, int|string $id)
    {
        // والإشعارُ الدائن يُنقص دَينًا قائمًا — فعلٌ يُمنح باسمه
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_CREDIT_NOTE), 403);

        $data = $request->validate([
            // والإرجاعُ بالبنود يُحسب مبلغُه وضريبتُه من بنوده — فلا يُطلب المبلغُ معه (`CustomerInvoices::returnLines`)
            'amount' => ['required_without_all:lines,pieces', 'nullable', 'numeric', 'gt:0'],
            // والضريبةُ جزءٌ من المبلغ لا فوقه — وإلّا سقط على ميزان الدفتر برسالةٍ لا تسمّي الحقل
            'tax_amount' => ['nullable', 'numeric', 'min:0', 'lte:amount'],
            // البنودُ المُرجَعة وكميّاتُها — لإشعار الإرجاع وحده
            'lines' => ['nullable', 'array', 'max:200', 'prohibited_unless:basis,'.CustomerCreditNote::RETURN],
            'lines.*.key' => ['required', 'string', 'max:40'],
            'lines.*.quantity' => ['required', 'numeric', 'min:0', 'max:999999'],
            // وحالُ كلّ قطعة بوتيكٍ في البند — عادت أو تلفت أو لم تعد (`BoutiquePartialReturns::plan`)
            'lines.*.pieces' => ['nullable', 'array', 'max:50'],
            'lines.*.pieces.*.due' => ['nullable', 'integer'],
            'lines.*.pieces.*.back' => ['nullable', 'integer', 'min:0', 'max:999999'],
            'lines.*.pieces.*.damaged' => ['nullable', 'integer', 'min:0', 'max:999999'],
            'lines.*.pieces.*.lost' => ['nullable', 'integer', 'min:0', 'max:999999'],
            'reason' => ['required', 'string', 'max:200'],
            // سببُ الإشعار — وما يمنعه سببُه تسأله الخدمةُ نفسُها (`ManualInvoiceAdjustments::assertCreditNote`)
            'basis' => ['required', Rule::in(CustomerCreditNote::BASES)],
            // ومن بنود البوتيكات كم رُدّ من كلٍّ — للإرجاع وحده (`BoutiqueInvoiceDues::noteItems`)
            'pieces' => ['nullable', 'array', 'max:200'],
            'pieces.*.quantity' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'pieces.*.sellable' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'pieces.*.damaged' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            // رمزُ النموذج: يُرسَل مرّتين فيصدر إشعارٌ واحد
            'token' => ['required', 'string', 'max:64'],
            // والطلبُ الذي كان عنه إشعارُ الإرجاع — اختياريّ، وما يمنعه تسأله الخدمة (`CreditNoteOrders`)
            // مطفأةً المعالجةُ (ب): تسميةُ الطلب للإرجاع وحده كما في main حرفًا؛ ومشغّلةً تسأل الخدمةُ (`assertManualCreditNote`)
            'order_id' => ['nullable', 'integer', ...(AccountingPolicies::on($this->bid(), BoutiqueAmountCap::POLICY) ? [] : ['prohibited_unless:basis,'.CustomerCreditNote::RETURN])],
        ], [
            'tax_amount.lte' => __('الضريبة جزءٌ من مبلغ الإشعار — لا تفوقه.'),
            'order_id.prohibited_unless' => __('يُسمّى الطلبُ في إشعار الإرجاع وحده.'),
            'lines.prohibited_unless' => __('البنود المُرجَعة لإشعار إرجاع يدوي وحده.'),
        ], [
            'basis' => __('سبب الإشعار'), 'pieces' => __('قطع البوتيك المرتجعة'),
            'pieces.*.quantity' => __('الكمية المرتجعة'), 'pieces.*.sellable' => __('عاد سليمًا'), 'pieces.*.damaged' => __('تالف أو لن يعود'),
            'lines' => __('البنود المُرجَعة'),
            'lines.*.key' => __('البند'),
            'lines.*.quantity' => __('الكمية المُرجَعة'),
            'lines.*.pieces' => __('قطع البوتيك'),
            'lines.*.pieces.*.due' => __('قطعة البوتيك'),
            'lines.*.pieces.*.back' => __('ما عاد إلى المخزون'),
            'lines.*.pieces.*.damaged' => __('ما تلف'),
            'lines.*.pieces.*.lost' => __('ما لم يعد'),
        ]);
        // وبندٌ بكمّيّةٍ صفرٍ لم يُرجَع — والبنودُ بلا كمّيّةٍ ليست إرجاعًا بالبنود
        $returnLines = array_values(array_filter($data['lines'] ?? [], fn ($l) => (float) $l['quantity'] > 0)) ?: null;
        $data['lines'] = $returnLines;

        $invoice = $this->find($id);

        /*
         * ═══ والنموذجُ نفسُه يُجاب بما كُتب — قبل أيّ فحص ═══
         *
         * رمزُ النموذج يُكتب على الإشعار مع بصمة ما طُلب به (`CustomerInvoices::creditNote`). فإعادةُ
         * إرسالٍ بعد ردٍّ ضاع تجد إشعارَها فتُجاب به — ولو جعل الإشعارُ الأوّل الباقيَ صفرًا أو سمّى
         * القطعَ كلَّها. والرمزُ نفسُه بطلبٍ آخر يُردّ. ويُسأل ثانيةً تحت قفل المتجر لمن وصلا معًا.
         */
        $requestKey = trim((string) $data['token']);
        $fingerprint = CustomerInvoices::creditNoteFingerprint($this->bid(), (int) $invoice->id, $data);
        if (($written = CustomerInvoices::writtenByKey($this->bid(), $requestKey, $fingerprint)) !== null) {
            return $this->creditNoteWritten($requestKey, $written);
        }

        /*
         * ═══ والإرجاعُ إشعارٌ يسمّي القطعة ═══
         *
         * فاتورةٌ فيها بنودُ بوتيكٍ بقي منها شيء: إشعارُ «إرجاع» يقول عن كلٍّ منها كم عاد —
         * والصفرُ جوابٌ مقبول. فإرجاعٌ لا يسمّي القطع كان يردّ ثمنَها للعميل كلَّه ويُبقي
         * مستحقَّها للبوتيك (التدقيق، F-04). وفاتورةٌ كلُّ بنودها للبوتيكات لا يُردّ منها
         * بالإرجاع أكثرُ ممّا سُمّي: لا شيءَ غيرُ القطع يُرجَع منها.
         */
        if ($data['basis'] === CustomerCreditNote::RETURN) {
            if ($why = BoutiqueInvoiceDues::returnRefusal($invoice, (array) ($data['pieces'] ?? []), isset($data['amount']) ? (float) $data['amount'] : null)) {
                return back()->withErrors(['pieces' => $why])->withInput();
            }
        }

        /*
         * ونموذجٌ أُرسل مرّتين — ضغطتان أو إعادةُ الطلب — يُصدر إشعارًا واحدًا.
         *
         * القفلُ على رمز النموذج يجعل الثاني ينتظر الأوّل، ثمّ يجد إشعارَه
         * مكتوبًا فيقوله ولا يكتب غيرَه. والرمزُ يُحفظ بعد الإصدار وحده: نموذجٌ
         * رُدّ لخطأٍ فيه يُصحَّح ويُرسل بالرمز نفسه.
         *
         * والسببُ مطلوبٌ لكلّ إشعارٍ يدويّ، وفي فاتورةٍ لها بندُ بوتيك هو الجواب:
         * الإرجاعُ وحده يحمل القطعَ التي عادت فتُنقص ما لصاحبها، والخصمُ وتصحيحُ
         * الخطأ على المتجر — مستحقُّ البوتيك لا يُنقص بالظنّ.
         */
        $key = 'credit-note:'.$this->bid().':'.$data['token'];
        $lock = Cache::lock($key.':lock', 30);

        try {
            $lock->block(10);

            if ($number = Cache::get($key)) {
                return back()->with('toast', ['msg' => __('أُصدر إشعار الدائن :n', ['n' => $number]), 'type' => 'success']);
            }

            // والنموذجُ نفسُه أُرسل للاعتماد من قبل: طلبُه هو الجواب، لا رفضٌ بأنّ على الورقة طلبًا
            if (FinancialCorrection::where('business_id', $this->bid())->where('customer_invoice_id', $invoice->id)
                ->where('edit_token', FinancialCorrections::creditNoteToken((string) $data['token']))->exists()) {
                return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
                    'msg' => __('أُرسل إشعار الدائن على الفاتورة :n للاعتماد — لا يصدر حتى يعتمده موظف آخر.', ['n' => $invoice->number]), 'type' => 'info',
                ]);
            }

            $items = $data['basis'] === CustomerCreditNote::RETURN ? BoutiqueInvoiceDues::noteItems($invoice, $data['pieces'] ?? []) : [];
            // والفهرسُ الفريد (متجر، رمز) قد يسبق القفلَ إلى الجواب: الكتابةُ في نقطة حفظها (`Contention`) فلا يُجهض الاصطدامُ ما حولها على PostgreSQL
            $collision = null;
            $note = Contention::attemptOr(fn () => CustomerInvoices::creditNote(
                $invoice,
                (float) ($data['amount'] ?? 0),
                (float) ($data['tax_amount'] ?? 0),
                $data['reason'],
                auth()->id(),
                items: $items === [] ? null : $items,
                basis: $data['basis'],
                forOrderId: isset($data['order_id']) ? (int) $data['order_id'] : null,
                returnLines: $returnLines,
                // وجوابُ قطع البوتيك نفسُه يُسأل ثانيةً تحت القفل (`CustomerInvoices::bareReturnRefusal`)
                boutiquePieces: $data['basis'] === CustomerCreditNote::RETURN ? (array) ($data['pieces'] ?? []) : null,
                requestKey: $requestKey,
                requestFingerprint: $fingerprint,
            ), function (UniqueConstraintViolationException $e) use (&$collision) {
                $collision = $e;

                return null;
            });
            if ($note !== null) {
                Cache::put($key, $note->number, now()->addDay());
            }
        } catch (NeedsApproval) {
            // والاعتمادُ الثنائيّ مُشعَل: يُكتب طلبُ الإشعار ولا يصدر شيء (`FinancialCorrections::requestCreditNote`)
            return $this->requestCorrection(fn () => FinancialCorrections::requestCreditNote($invoice, $data, auth()->user()), $invoice, 'amount',
                __('أُرسل إشعار الدائن على الفاتورة :n للاعتماد — لا يصدر حتى يعتمده موظف آخر.', ['n' => $invoice->number]));
        } catch (LockTimeoutException) {
            return back()->withErrors(['amount' => __('يُصدر هذا الإشعار الآن — انتظر لحظة ثم أعد فتح الفاتورة.')]);
        } catch (CreditNoteOrderRefused $e) {
            return back()->withErrors(['order_id' => $e->getMessage()]);
        } catch (RuntimeException $e) {
            return back()->withErrors(['amount' => Refusal::message($e)]);
        } finally {
            $lock->release();
        }

        // الإشعارُ الذي كتبه الآخرُ برمزه هو الجواب — وإن لم يُوجد فالاصطدامُ بغيره يُرمى كما هو
        if ($collision !== null) {
            if (($written = CustomerInvoices::writtenByKey($this->bid(), $requestKey, $fingerprint)) === null) {
                throw $collision;
            }

            return $this->creditNoteWritten($requestKey, $written);
        }

        return back()->with('toast', [
            'msg' => __('أُصدر إشعار الدائن :n', ['n' => $note->number]), 'type' => 'success',
        ]);
    }

    /** نموذجٌ كُتب إشعارُه برمزه: بالبصمة نفسِها يُقال رقمُه، وبغيرها يُردّ */
    private function creditNoteWritten(string $requestKey, bool $same): RedirectResponse
    {
        if (! $same) {
            return back()->withErrors(['amount' => __('هذا النموذج أصدر إشعارًا بطلبٍ آخر — حدّث الصفحة ثم أعد إصدار الإشعار.')]);
        }

        $number = CustomerCreditNote::where('business_id', $this->bid())->where('request_key', $requestKey)->value('number');

        return back()->with('toast', ['msg' => __('أُصدر إشعار الدائن :n', ['n' => $number]), 'type' => 'success']);
    }

    /**
     * شاشةُ تعديل الفاتورة — المسودّةُ تُعدَّل، والصادرةُ تُصحَّح بمستند.
     *
     * والفعلُ يُسأل بحال الورقة (`CustomerInvoiceEdits::actionFor`): من يعدّل
     * المسودّات لا يُفتح له تصحيحُ ورقةٍ صدرت، ومن يصحّح الصادرةَ لا يُفتح له
     * تصحيحُ ما قُبض منه مال. والورقةُ من متجر الطالب قبل كلّ سؤال.
     *
     * وبنودُ الصادرة من حالها بعد آخر تصحيح (`CustomerInvoiceEdits::state`) لا من
     * صفوفها: الفاتورةُ كما صدرت، وحالُها في سجلّ تصحيحاتها.
     */
    public function edit(int|string $id): Response
    {
        $bid = $this->bid();
        $invoice = $this->find($id);
        $user = auth()->user();

        abort_unless(CustomerInvoiceEdits::mayOpen($user, $invoice), 403);

        $invoice->loadMissing('orders', 'items');
        $kind = CustomerInvoiceEdits::kind($invoice);
        $draft = $kind === CustomerInvoiceRevision::DRAFT;
        $inclusive = $draft ? Vat::inclusive($bid) : CustomerInvoiceEdits::inclusiveOf($invoice);
        $state = $draft ? null : CustomerInvoiceEdits::state($invoice);
        $staff = $invoice->items->keyBy('id');

        $lines = $draft
            ? $invoice->items->map(fn ($i) => [
                'key' => 'i'.$i->id,
                'item_id' => $i->id,
                'parent_key' => $i->parent_item_id !== null ? 'i'.$i->parent_item_id : null,
                'product_id' => $i->product_id,
                'addon_id' => $i->addon_id,
                'description' => $i->description,
                'quantity' => (float) $i->quantity,
                'unit_price' => (float) $i->unit_price,
                // خصمُه اليدويّ وحده — وحصّتُه من خصم النقاط يعيدها الخادمُ عند الحفظ (`CustomerInvoiceEdits::loyaltyOnDraft`)
                'discount' => round((float) $i->discount - (float) $i->loyalty_discount, 3),
                'tax_rate' => (float) $i->tax_rate,
                'line_total' => (float) $i->line_total,
                'details' => $this->lineDetails($i),
            ])->values()->all()
            : collect($state['lines'])->map(fn (array $l) => [
                'key' => $l['key'],
                'item_id' => $l['item_id'] ?? null,
                'parent_key' => $l['parent_key'] ?? null,
                'product_id' => $l['product_id'] ?? null,
                'addon_id' => $l['addon_id'] ?? null,
                'description' => $l['description'],
                'quantity' => (float) $l['quantity'],
                'unit_price' => (float) $l['unit_price'],
                // وهنا أيضًا خصمُه اليدويّ وحده — وحصّةُ النقاط تتبع البندَ بنسبته (`CustomerInvoiceEdits::pointsShareFollows`)
                'discount' => round((float) $l['discount'] - (float) ($l['loyalty_discount'] ?? 0), 3),
                'tax_rate' => (float) $l['tax_rate'],
                'line_total' => (float) $l['line_total'],
                'details' => isset($l['item_id']) && $staff->has($l['item_id']) ? $this->lineDetails($staff->get($l['item_id'])) : [],
            ])->values()->all();

        return Inertia::render('Admin/CustomerInvoices/Edit', [
            'invoice' => [
                'id' => $invoice->id,
                'number' => $invoice->number,
                'status' => $invoice->status,
                'state' => $invoice->paymentState(),
                'kind' => $kind,
                'revision' => (int) $invoice->revision,
                'from_order' => $invoice->orders->isNotEmpty(),
                'orders' => $invoice->orders->pluck('number')->all(),
                'customer_id' => $invoice->customer_id,
                'customer' => $invoice->customer_name,
                'issued_at' => optional($invoice->issued_at)->format('Y-m-d'),
                'due_at' => optional($invoice->due_at)->format('Y-m-d'),
                'payment_terms_days' => $invoice->payment_terms_days,
                'branch_id' => $invoice->branch_id,
                'po_number' => $invoice->po_number,
                'contract_number' => $invoice->contract_number,
                'external_reference' => $invoice->external_reference,
                'department' => $invoice->department,
                'cost_center' => $invoice->cost_center,
                'attention_to' => $invoice->attention_to,
                'notes' => $invoice->notes,
                'internal_notes' => $invoice->internal_notes,
                // ما على الورقة الآن — بعد مستندات تصحيحها، والفاتورةُ نفسُها كما صدرت
                'subtotal' => (float) ($state['subtotal'] ?? $invoice->subtotal),
                'discount_total' => (float) ($state['discount_total'] ?? $invoice->discount_total),
                'tax_total' => (float) ($state['tax_total'] ?? $invoice->tax_total),
                'total' => (float) ($state['total'] ?? $invoice->total),
                'issued_total' => (float) $invoice->total,
                'effective_total' => $draft ? (float) $invoice->total : $invoice->effectiveTotal(),
                'paid' => $draft ? 0.0 : $invoice->paidTotal(),
                'credited' => $draft ? 0.0 : $invoice->creditedTotal(),
                'debited' => $draft ? 0.0 : $invoice->debitedTotal(),
                'outstanding' => $invoice->outstanding(),
                'items' => $lines,
                // ونقاطُ الولاء المختارة على المسودّة — تُعاد على البنود الجديدة عند الحفظ، ولا تُصرف قبل الإصدار
                'loyalty' => (int) $invoice->loyalty_points > 0
                    ? ['points' => (int) $invoice->loyalty_points, 'discount' => round((float) $invoice->loyalty_discount, 3)]
                    : null,
            ],
            'customers' => Customer::where('business_id', $bid)->orderBy('name')
                ->get(['id', 'name', 'name_en', 'phone', 'payment_terms_days'])
                ->map(fn (Customer $c) => $c->only(['id', 'name', 'name_en', 'phone', 'payment_terms_days']))->all(),
            // والفروعُ التي يعمل فيها — لا يُنقل إلى فرعٍ لم يُسنَد إليه (`User::worksAt`)
            'branches' => Branch::where('business_id', $bid)->orderBy('name')->get(['id', 'name'])
                ->map(fn (Branch $b) => ['id' => $b->id, 'name' => $b->name, 'allowed' => (bool) $user?->worksAt($b->id)])->all(),
            'products' => $this->catalogProducts($bid),
            'addons' => Addon::where('business_id', $bid)->where('active', true)->orderBy('name')
                ->limit(self::CATALOG_LIMIT)->get(['id', 'name', 'name_en', 'price'])
                ->map(fn (Addon $a) => ['id' => $a->id, 'name' => $a->name, 'name_en' => $a->name_en, 'price' => (float) $a->price])->all(),
            // نسبةُ البند الجديد افتراضًا — وللصادرة من نسب بنودها وحدها
            'tax_rate' => $draft ? Vat::rate($bid) : (float) (collect($lines)->pluck('tax_rate')->countBy()->sortDesc()->keys()->first() ?? 0),
            'tax_rates' => $draft ? null : collect($lines)->pluck('tax_rate')->map(fn ($r) => (float) $r)->unique()->values()->all(),
            // قاعدةُ الورقة نفسِها: شاملةٌ أم مضافة — و`null` حين لا تُعرف من بنودها
            'tax_inclusive' => $inclusive,
            'today' => now()->toDateString(),
            'edit_token' => (string) Str::uuid(),
            // والإرجاعُ يُعرض مقفلًا بسببه — مسارٌ مستقلّ لم يُفتح بعد (`CustomerInvoiceEdits::OPEN_BASES`)
            'bases' => collect(CustomerInvoiceEdits::BASIS_LABELS)->map(fn ($label, $value) => [
                'value' => $value,
                'label' => in_array($value, CustomerInvoiceEdits::OPEN_BASES, true) ? __($label) : __($label).' — '.__('مسار مستقل لم يُفتح بعد'),
                'disabled' => ! in_array($value, CustomerInvoiceEdits::OPEN_BASES, true),
            ])->values()->all(),
            'standing' => (object) CustomerInvoiceEdits::standing($invoice),
            'may' => [
                'correct_period' => (bool) $user?->may(Permissions::CUSTOMER_INVOICE_CORRECT_PERIOD),
                'owner' => Permissions::isOwner($user),
                'replace' => ! $draft && (bool) $user?->may(Permissions::CUSTOMER_INVOICE_CANCEL) && (bool) $user?->may(Permissions::CUSTOMER_INVOICE_EDIT_ISSUED),
            ],
        ]);
    }

    /** تفاصيلُ البند كما يقرؤها الموظّف — المقاسُ والإضافاتُ والبطاقة */
    private function lineDetails($item): array
    {
        return array_values(array_map(
            fn (array $d) => trim(($d['label'] ? $d['label'].': ' : '').$d['text']),
            InvoiceLineDetails::rows(collect([$item]), InvoiceLineDetails::STAFF)[0]['subs'] ?? [],
        ));
    }

    /**
     * ما سيقع لو حُفظ التعديل — بلا أن يُكتب شيء.
     *
     * المستنداتُ التي ستصدر (دائنٌ لما نقص، ومدينٌ لما زاد) بمبالغها وضريبتها
     * وبنودها، وما يبقى على العميل أو يصير له، وما يمنع. وهي الخطّةُ نفسُها
     * التي يقرؤها الحفظ (`CustomerInvoiceEdits::plan`) — فما يُرى هو ما يقع.
     */
    public function editPreview(Request $request, int|string $id)
    {
        $invoice = $this->find($id);
        $user = auth()->user();

        abort_unless(CustomerInvoiceEdits::mayOpen($user, $invoice), 403);

        $rules = CustomerInvoiceEdits::rules();
        $rules['expected_revision'] = ['nullable', 'integer', 'min:0'];
        $rules['edit_token'] = ['nullable', 'string', 'max:64'];
        $data = $request->validate($rules, [], CustomerInvoiceEdits::attributes());

        try {
            $plan = CustomerInvoiceEdits::plan($invoice, $data, $user);
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['items' => Refusal::message($e)]);
        }

        $labels = Permissions::actionLabels();

        return response()->json([
            'changed' => $plan['changed'],
            'kind' => $plan['kind'],
            'changes' => $plan['changes'],
            'lines' => $plan['lines'],
            'money' => $plan['money'],
            'documents' => $plan['documents'],
            'stock' => $plan['stock'],
            'period' => $plan['period'],
            'needs_reason' => $plan['needs_reason'],
            'needs_basis' => $plan['needs_basis'],
            'missing' => array_map(fn ($a) => $labels[$a] ?? $a, $plan['missing_actions']),
            'blockers' => $plan['blockers'],
            // وينتظر شخصًا ثانيًا؟ — الشاشةُ تقول «إرسال للاعتماد» بدل «اعتماد التصحيح»
            'approval' => $plan['approval'],
        ]);
    }

    /** حفظُ التعديل — والخادمُ يعيد الحسابَ والفحصَ كلَّه تحت قفل الورقة */
    public function update(Request $request, int|string $id)
    {
        $invoice = $this->find($id);
        $user = auth()->user();

        abort_unless(CustomerInvoiceEdits::mayOpen($user, $invoice), 403);

        $data = $request->validate(CustomerInvoiceEdits::rules(), [], CustomerInvoiceEdits::attributes());

        try {
            $revision = CustomerInvoiceEdits::apply($invoice, $data, $user);
        } catch (NeedsApproval) {
            // الاعتمادُ الثنائيّ مُشعل: يُكتب طلبٌ ينتظر غيرَ صاحبه، ولا يتغيّر شيء
            return $this->requestCorrection(fn () => FinancialCorrections::request($invoice, $data, $user), $invoice);
        } catch (AuthorizationException $e) {
            abort(403, $e->getMessage());
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['edit' => Refusal::message($e)]);
        }

        $documents = collect([$revision->debitNote()->value('number'), $revision->creditNote()->value('number')])->filter()->implode('، ');

        return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
            'msg' => match (true) {
                $invoice->status === CustomerInvoice::DRAFT => __('حُفظ تعديل المسودة'),
                $documents !== '' => __('صُحّحت الفاتورة :n — صدر :d', ['n' => $invoice->number, 'd' => $documents]),
                default => __('حُفظت ملاحظات الفاتورة :n', ['n' => $invoice->number]),
            },
            'type' => 'success',
        ]);
    }

    /**
     * قطعٌ تنتظر أن يُقال حالُها، ومن يراها يفتقد صلاحيةً من اثنتين — فتُسمّى له: `null` لمن لا يفتقد شيئًا أو لا قطعَ تنتظر.
     *
     * عددٌ لا غير: لا اسمَ ولا بوتيكَ ولا مبلغ لمن لا يملك البابَ كلَّه.
     *
     * @return array{count: int, missing: list<string>}|null
     */
    private function missingForWaiting(CustomerInvoice $invoice): ?array
    {
        if (! BoutiqueInvoicePieces::readsOn($invoice)) {
            return null;
        }

        $user = auth()->user();
        $missing = array_values(array_map(fn (string $p) => __(Permissions::ACTIONS[$p]),
            array_filter([Permissions::CUSTOMER_CREDIT_NOTE, Permissions::BOUTIQUE_INVOICE_MONEY], fn (string $p) => ! $user?->may($p))));
        if ($missing === [] || ! ($count = count(BoutiqueInvoicePieces::waiting($invoice)))) {
            return null;
        }

        return ['count' => $count, 'missing' => $missing];
    }

    /**
     * قطعُ بوتيكٍ في باقةٍ شملها إشعارٌ ولم يُعرف حالُها: عادت (يُنقص مستحقُّها) أم لن تعود (تبقى).
     *
     * بإذن الإشعار الدائن نفسِه: هو من سأل عنها أوّلَ مرّة.
     */
    public function boutiquePieces(Request $request, int|string $id)
    {
        // وفعلُه سُئل على مساره (`may:`، ٤٠٣ كسائر أبواب القسم). ثمّ سياستُه (`boutique_invoice_pieces`): لا وجودَ له لمتجرٍ لم يُشغّلها (٤٠٤)
        abort_unless(BoutiqueInvoicePieces::reachable((int) (auth()->user()->business_id ?? 0)), 404);
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_CREDIT_NOTE), 403, __('تسجيل حال قطع البوتيك يحتاج صلاحيتين معًا: «:a» و«:b». ينقصك «:a».', [
            'a' => __(Permissions::ACTIONS[Permissions::CUSTOMER_CREDIT_NOTE]), 'b' => __(Permissions::ACTIONS[Permissions::BOUTIQUE_INVOICE_MONEY]),
        ]));

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:200'],
            'pieces' => ['required', 'array', 'max:200'],
            'pieces.*.returned' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'pieces.*.lost' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ], [], [
            'reason' => __('السبب'), 'pieces' => __('قطع البوتيك'),
            'pieces.*.returned' => __('عادت إلى الرف'), 'pieces.*.lost' => __('لن تعود'),
        ]);

        $n = BoutiqueInvoicePieces::cameBack($this->find($id), $data['pieces'], $data['reason']);
        if ($n === 0) {
            return back()->withErrors(['pieces' => __('اكتب كم عاد أو كم لن يعود من قطعةٍ واحدةٍ على الأقلّ.')]);
        }

        return back()->with('toast', ['msg' => __('سُجّل حال القطع'), 'type' => 'success']);
    }

    /**
     * «إلغاء وإصدار بديلة» — عميلٌ آخر لفاتورةٍ صدرت ولم يُقبض منها شيء.
     *
     * تُلغى هذه برقمها، وتُكتب بديلتُها مسودّةً للعميل الصحيح تُراجَع ثمّ تُصدَر
     * (`CustomerInvoiceEdits::replace`). والفعلان يُسألان هناك: الإلغاءُ والتصحيح.
     */
    public function replace(Request $request, int|string $id)
    {
        $invoice = $this->find($id);
        $user = auth()->user();

        // والصلاحيةُ قبل النموذج: من لا يملك الاستبدالَ يُردّ بـ٤٠٣ لا بخطأ حقل
        abort_unless($user?->may(Permissions::CUSTOMER_INVOICE_CANCEL) && $user->may(Permissions::CUSTOMER_INVOICE_EDIT_ISSUED), 403);

        $data = $request->validate([
            'customer_id' => ['required', 'integer'],
            'reason' => ['required', 'string', 'max:'.CustomerInvoiceEdits::REASON_MAX],
        ], [], ['customer_id' => __('العميل'), 'reason' => __('سبب الاستبدال')]);

        $customer = Customer::where('business_id', $this->bid())->whereKey($data['customer_id'])->first();
        if (! $customer) {
            throw ValidationException::withMessages(['customer_id' => __('هذا العميل ليس من عملاء متجرك.')]);
        }

        try {
            $draft = CustomerInvoiceEdits::replace($invoice, $customer, $data['reason'], $user);
        } catch (NeedsApproval) {
            /*
             * والاستبدالُ ينتظر غيرَ صاحبه. ورمزُه من الورقة وعددِ ما بُتّ فيه من
             * طلباتها: النموذجُ يُرسل مرّتين والطلبُ معلّق فيجد طلبَه الأوّل، وطلبٌ
             * بعد رفضٍ أو سحبٍ رمزُه جديد.
             */
            $token = 'replace:'.$invoice->id.':'.FinancialCorrection::where('business_id', $this->bid())
                ->where('customer_invoice_id', $invoice->id)->where('status', '!=', FinancialCorrection::PENDING)->count();

            return $this->requestCorrection(fn () => FinancialCorrections::requestReplace($invoice, $customer, $data['reason'], $token, $user), $invoice, 'replace');
        } catch (AuthorizationException $e) {
            abort(403, $e->getMessage());
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['replace' => Refusal::message($e)]);
        }

        return redirect()->route('admin.customerInvoices.show', $draft->id)->with('toast', [
            'msg' => __('أُلغيت الفاتورة :n وكُتبت بديلتها مسودة للعميل :c — راجعها ثم أصدرها.', ['n' => $invoice->number, 'c' => $customer->name]),
            'type' => 'success',
        ]);
    }

    /**
     * يسمّي طلبَ إشعارٍ دائنٍ صدر بلا طلب — بعد التحقّق، ولماذا (`CreditNoteOrders::link`).
     *
     * لصاحب النشاط، أو لمحاسبٍ مُنح الفعلَ باسمه — لا لمن يملك الإصدارَ وحده. ولا
     * يمسّ مبلغًا ولا قيدًا — يُكتب سطرًا في سجلّ التدقيق، ويُبقي إلغاءَ طلبات
     * الفاتورة الأخرى ممكنًا.
     */
    public function creditNoteOrder(Request $request, int|string $note)
    {
        // فعلٌ باسمه — لا يورثه إصدارُ الإشعار (`Permissions::CUSTOMER_CREDIT_NOTE_LINK`)
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_CREDIT_NOTE_LINK), 403);

        $data = $request->validate([
            'order_id' => ['required', 'integer'],
            'reason' => ['required', 'string', 'max:200'],
        ]);

        $note = CustomerCreditNote::where('business_id', $this->bid())->whereKey($note)->firstOrFail();

        try {
            $link = CreditNoteOrders::link($note, (int) $data['order_id'], $data['reason'], auth()->id());
        } catch (CreditNoteOrderRefused $e) {
            return back()->withErrors(['order_id' => $e->getMessage()]);
        }

        return back()->with('toast', [
            'msg' => __('سُمّي الإشعار :note عن الطلب :order', ['note' => $note->number, 'order' => $link->order->number]),
            'type' => 'success',
        ]);
    }

    /** طلبُ تصحيحٍ ينتظر الاعتماد — لا يتغيّر شيءٌ حتى يعتمده غيرُ صاحبه */
    private function requestCorrection(callable $request, CustomerInvoice $invoice, string $field = 'edit', ?string $sent = null)
    {
        try {
            $request();
        } catch (AuthorizationException $e) {
            abort(403, $e->getMessage());
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages([$field => Refusal::message($e)]);
        }

        return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
            'msg' => $sent ?? __('أُرسل تصحيح الفاتورة :n للاعتماد — لا يتغيّر شيء حتى يعتمده موظف آخر.', ['n' => $invoice->number]),
            'type' => 'info',
        ]);
    }

    /**
     * طلباتُ التصحيح على هذه الورقة — لمقدّمها ولمن يعتمد ولمن يقرأ السجلّ.
     *
     * @return list<array<string, mixed>>
     */
    private function correctionsOf(CustomerInvoice $invoice): array
    {
        $user = auth()->user();
        $readsAll = $user?->may(Permissions::FINANCIAL_CORRECTION_APPROVE) || $user?->may(Permissions::CUSTOMER_INVOICE_HISTORY);

        return FinancialCorrection::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)
            ->when(! $readsAll, fn ($q) => $q->where('requested_by', $user?->id))
            ->with(['requester:id,name', 'decider:id,name', 'revision:id,revision'])
            ->latest('id')->limit(20)->get()
            ->map(fn (FinancialCorrection $c) => FinancialCorrections::present($c, $user))
            ->values()->all();
    }

    /**
     * سجلُّ تعديلات الورقة — لمن يقرأ السجلّ وحده، ومستنداتُ كلّ تصحيحٍ معه.
     *
     * @return list<array<string, mixed>>|null
     */
    private function revisionsOf(CustomerInvoice $invoice): ?array
    {
        if (! auth()->user()?->may(Permissions::CUSTOMER_INVOICE_HISTORY)) {
            return null;
        }

        // ومن اعتمد التصحيحَ حين انتظر شخصًا ثانيًا (`FinancialCorrections`)
        $approvers = FinancialCorrection::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)->whereNotNull('customer_invoice_revision_id')
            ->with('decider:id,name')->get()
            ->mapWithKeys(fn (FinancialCorrection $c) => [$c->customer_invoice_revision_id => $c->decider?->name]);

        return $invoice->revisions()->with('author:id,name', 'creditNote', 'debitNote')->get()->map(fn (CustomerInvoiceRevision $r) => [
            'approved_by' => $approvers[$r->id] ?? null,
            'revision' => $r->revision,
            'kind' => $r->kind,
            'basis' => $r->basis ? __(CustomerInvoiceEdits::BASIS_LABELS[$r->basis] ?? $r->basis) : null,
            'reason' => $r->reason,
            'at' => optional($r->created_at)->format('Y-m-d H:i'),
            'by' => $r->author?->name,
            'total_before' => (float) $r->total_before,
            'total_after' => (float) $r->total_after,
            'tax_before' => (float) $r->tax_before,
            'tax_after' => (float) $r->tax_after,
            'paid_at_edit' => (float) $r->paid_at_edit,
            'fields' => $r->changes['fields'] ?? [],
            'lines' => $r->changes['lines'] ?? [],
            'customer_credit' => (float) ($r->changes['money']['customer_credit'] ?? 0),
            'documents' => array_values(array_filter([
                $r->debitNote ? ['kind' => 'debit', 'number' => $r->debitNote->number, 'amount' => (float) $r->debitNote->amount, 'url' => route('admin.customerInvoices.debitNotes.show', $r->debitNote->id)] : null,
                $r->creditNote ? ['kind' => 'credit', 'number' => $r->creditNote->number, 'amount' => (float) $r->creditNote->amount, 'url' => route('admin.customerInvoices.creditNotes.show', $r->creditNote->id)] : null,
            ])),
        ])->all();
    }

    /** تسجيلُ تحصيل — من الفاتورة أو على حساب العميل */
    public function pay(Request $request)
    {
        // والتحصيلُ مالٌ يدخل الصندوق — غيرُ الإصدار وغيرُ فتح الشاشة
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_PAYMENT_CREATE), 403);

        $data = $request->validate([
            'customer_id' => ['required', 'integer'],
            'amount' => ['required', 'numeric', 'gt:0'],
            /*
             * ووسيلةٌ لا يعرفها النظام تُردّ — ولا تُقرأ نقدًا.
             *
             * كانت القاعدة `['required','string']` بلا قائمة، و`record` تسقط
             * إلى «نقدي» عند ما لا تعرفه. فطلبٌ يحمل وسيلةً مكتوبةً بحرفٍ
             * زائد — أو باسمٍ من شاشةٍ قديمة — كان **يدخل المالَ الصندوقَ**
             * ويكتب قيدَه على `cash`، والمالُ في البنك. ولا خطأَ يُقال: يقول
             * التنبيهُ «سُجّل التحصيل» ويقول الإيصالُ «نقدي».
             */
            'method' => ['required', 'string', Rule::in(CustomerPayments::METHODS)],
            'bank_account_id' => ['nullable', 'integer', Rule::exists('bank_accounts', 'id')
                ->where('business_id', $this->bid())],
            'occurred_at' => ['nullable', 'date'],
            /*
             * وتاريخُ استحقاق الشيك — يُقبل ولا يُشترط.
             *
             * شيكٌ بلا تاريخٍ مكتوبٍ يبقى «تحت التحصيل» بلا موعدٍ يُرتَّب به،
             * وهو أصدقُ من موعدٍ مخترَع. ومن كتبه رأى ورقتَه.
             */
            'cheque_due_at' => ['nullable', 'date'],
            'external_reference' => ['nullable', 'string', 'max:80'],
            'notes' => ['nullable', 'string', 'max:500'],
            'customer_invoice_id' => ['nullable', 'integer'],
            /*
             * ومفتاحُ المحاولة — تولّده النافذةُ عند فتحها، ويبقى معها حتّى تُغلق.
             *
             * ضغطةٌ ثانية، أو إعادةُ إرسالٍ بعد ردٍّ ضاع، تحمله نفسَه: فيُردّ
             * التحصيلُ الأوّل ولا يُكتب غيرُه (`CustomerPayments::record`).
             */
            'request_key' => ['required', 'string', 'max:64'],
            /*
             * وتركُ الزائد رصيدًا للعميل — خيارٌ صريحٌ لا يُختار وحدَه (الجولة 16).
             *
             * بدونه يُردّ المبلغُ الأكبرُ من باقي الفاتورة كما كان. ومعه يُخصَّص الباقي،
             * ويبقى الزائدُ رصيدًا بالمعالجة القائمة (`CustomerPayments::record`).
             */
            'leave_excess' => ['nullable', 'boolean'],
            /*
             * و«هذا تحصيل جديد» — جوابُ سؤالِ التحصيل المطابق (شروط النشر).
             *
             * مفتاحٌ آخر بالمبلغ والوسيلة والفاتورة نفسِها قبل عشر دقائق يُسأل عنه ولا يُكتب؛
             * ومن رأى السابقَ واختار هذا يُكتب له. وهو في بصمة المفتاح، ويحتاج صلاحيةَ التحصيل
             * نفسَها (أعلاه) والفرعَ نفسَه (أدناه).
             */
            'confirm_new' => ['nullable', 'boolean'],
        ], [
            'request_key.required' => __('حدّث الصفحة ثم أعد تسجيل التحصيل.'),
        ], [
            'amount' => __('المبلغ'), 'method' => __('وسيلة الدفع'),
            'bank_account_id' => __('الحساب البنكي'),
        ]);

        $customer = Customer::where('business_id', $this->bid())
            ->whereKey($data['customer_id'])->first();

        if (! $customer) {
            throw ValidationException::withMessages([
                'customer_id' => __('هذا العميل ليس من عملاء متجرك.'),
            ]);
        }

        $allocations = [];
        if (! empty($data['customer_invoice_id'])) {
            $allocations = [(int) $data['customer_invoice_id'] => (float) $data['amount']];

            /*
             * والفاتورةُ على فرعٍ: يحصّلها من يعمل فيه — ومنه إعادةُ محاولةٍ سابقة.
             *
             * ردُّ تحصيلٍ كُتب من قبل يمرّ من هنا كما يمرّ التحصيلُ نفسُه: صلاحيةُ
             * التحصيل (أعلاه)، والمتجرُ (المفتاحُ فريدٌ فيه)، ومَن سجّل (البصمة)، والفرع.
             * ومن لم يُقيَّد بفرعٍ يعمل في كلّ فروع متجره (`User::worksAt`).
             */
            $branchId = CustomerInvoice::where('business_id', $this->bid())
                ->whereKey((int) $data['customer_invoice_id'])->value('branch_id');
            // والقيدُ لمن قُيِّد بفروعٍ وحده — فلا يُردّ المالكُ عن فاتورة فرعٍ حُذف
            $user = auth()->user();
            if ($branchId !== null && $user->branches()->withTrashed()->exists() && ! $user->worksAt((int) $branchId)) {
                throw ValidationException::withMessages([
                    'amount' => __('هذه الفاتورة على فرعٍ لست مُسنَدًا إليه — لا تُحصَّل منك.'),
                ]);
            }
        }

        /*
         * وتحصيلٌ على فاتورةٍ بعينها لا يزيد على باقيها.
         *
         * كان الزائدُ يُقصّ في صمتٍ فيصير رصيدًا للعميل: فاتورةٌ بخمسةٍ وعشرين
         * مدفوعةٌ كلُّها تُحصَّل ثانيةً فيدخل الصندوقَ خمسون. فصار يُردّ بسببه،
         * والرصيدُ المقصود يُسجَّل تحصيلًا على حساب العميل — بابٌ صريحٌ قائم.
         */
        try {
            $payment = CustomerPayments::record(
                $this->bid(), $customer, (float) $data['amount'], $data, $allocations, auth()->id(),
                requestKey: $data['request_key'],
                exact: $allocations !== [],
                leaveExcess: $allocations !== [] && (bool) ($data['leave_excess'] ?? false),
                askBeforeRepeat: true,
                confirmedNew: (bool) ($data['confirm_new'] ?? false),
            );
        } catch (CollectionLooksRepeated $e) {
            // وطلبٌ بـJSON يقرأ 409، وInertia يقرأ الرسالةَ على حقلها ويعرض «هذا تحصيل جديد»
            throw ValidationException::withMessages(['duplicate' => $e->getMessage()])->status(409);
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['amount' => Refusal::message($e)]);
        }

        if ($payment->replayed) {
            return back()->with('toast', [
                'msg' => __('هذا التحصيل سُجّل من قبل (:n) — ولم يُكتب ثانيةً.', ['n' => $payment->number]),
                'type' => 'info',
            ]);
        }

        /*
         * ونتيجةُ التوزيع تُقال، لا تُطبَّق في صمت.
         *
         * دفعةٌ على الحساب تُوزَّع على الأقدم فالأقدم — ومن لا يرى أين ذهبت
         * يكتشف بعد شهرٍ أنّها سدّت غيرَ ما قصد.
         */
        /*
         * وترتيبُ الرسالة ترتيبُ التوزيع نفسِه: الأقدمُ استحقاقًا فالأقدم رقمًا كما
         * وُزِّعت الدفعة. والتوزيعُ يُكتب بهذا الترتيب فمعرّفُ صفّ التوزيع تصاعديًّا
         * يحفظه. وقراءةٌ بلا ORDER BY تتبع خطّةَ قاعدة البيانات: الفهرسُ الفريد
         * (الدفعة، الفاتورة) يُرجعها بترتيب معرّف الفاتورة لا بترتيب التوزيع.
         */
        $spread = $payment->allocations()->with('invoice')->orderBy('id')->get()->map(fn ($a) => $a->invoice?->number.': '.$a->amount)->join('، ');
        $left = $payment->unallocated();

        return back()->with('toast', [
            'msg' => __('سُجّل التحصيل :n', ['n' => $payment->number])
                .($spread !== '' ? ' — '.$spread : '')
                .($left > 0 ? ' — '.__('وبقي :n رصيدًا للعميل', ['n' => $left]) : ''),
            'type' => 'success',
        ]);
    }

    /**
     * تذكيرٌ بالسداد عبر واتساب.
     *
     * ولا يُبنى موصلٌ ثانٍ للمزوّد: بنيةُ الإرسال التلقائيّ القائمة مبنيّةٌ
     * على الطلبات وأحداثِ حالتها، وحشرُ الفاتورة فيها يعني تعديلَ مسارٍ حيٍّ
     * يرسل إلى زبائن اليوم.
     *
     * فالتذكيرُ يدويٌّ صريح: النصُّ يُكتب في الخادم — الاسمُ والرقمُ والباقي
     * وتاريخُ الاستحقاق — ويُفتح على واتساب التاجر ليرسله بنفسه. وهذا يعمل
     * اليوم بلا وعدٍ بأتمتةٍ غير مبنيّة.
     */
    public function remind(int|string $id)
    {
        $invoice = $this->find($id);

        /*
         * ورسالتا الردّ تُرسمان: `withErrors` تكتب في `errors`، والشاشةُ لا
         * ترسم حقلًا اسمه `remind` — فكان الزرُّ يُضغط ولا يقع شيءٌ ولا يُقال
         * لماذا. بابٌ يُفتح على صمتٍ أسوأ من بابٍ لا يُفتح.
         */
        if ($invoice->outstanding() <= 0) {
            return back()->with('toast', [
                'msg' => __('لا مبلغ مستحقًّا على هذه الفاتورة.'), 'type' => 'danger',
            ]);
        }

        $phone = WhatsAppPhone::normalize(
            $invoice->customer?->contact_phone ?: $invoice->customer?->phone
        );

        if (! $phone) {
            return back()->with('toast', [
                'msg' => __('لا رقم واتساب لهذا العميل — أضِفه في صفحته.'), 'type' => 'danger',
            ]);
        }

        $text = __(':shop — تذكير بفاتورة :number. المبلغ المستحق :amount:due', [
            'shop' => Demo::businessName(),
            'number' => $invoice->number,
            'amount' => number_format($invoice->outstanding(), 3),
            'due' => $invoice->due_at ? '، '.__('تاريخ الاستحقاق ').$invoice->due_at->format('Y-m-d') : '',
        ]);

        Activity::log('updated', 'أعدّ تذكير سداد للفاتورة '.$invoice->number, [
            'subject_id' => $invoice->id, 'subject_type' => 'customer_invoice',
        ]);

        return back()->with('toast', [
            'msg' => __('جُهِّز التذكير — افتح واتساب واضغط «إرسال» فيه.'),
            'type' => 'info',
            'link' => ['url' => 'https://wa.me/'.$phone.'?text='.rawurlencode($text), 'label' => __('فتح واتساب')],
        ]);
    }

    /**
     * «إرسال الفاتورة عبر واتساب» — يُدرج رسالةً بقالبٍ معتمَد، ولا يقول «أُرسلت» أبدًا.
     *
     * الجوابُ على ما وقع فعلًا: أُدرجت (وحالُها تُقرأ من السجلّ)، أو سبقتها رسالةٌ في
     * النافذة، أو لا يجوز الآن ولماذا — ومعه رابطُ المشاركة اليدويّة. والفاتورةُ تُقرأ
     * من متجر الجلسة (`find`) فلا تصل يدَه فاتورةُ غيره.
     */
    public function sendWhatsApp(int|string $id)
    {
        $invoice = $this->find($id);
        $result = WhatsAppAutomation::sendInvoiceNow($invoice);

        if ($result['state'] === 'queued') {
            Activity::log('updated', 'أدرج إرسال الفاتورة '.$invoice->number.' عبر واتساب', [
                'subject_id' => $invoice->id, 'subject_type' => 'customer_invoice',
            ]);

            return back()->with('toast', [
                'msg' => __('أُدرجت الفاتورة في طابور واتساب — الحالة تظهر أسفل الصفحة ولا تُعدّ مُرسَلةً حتى تخرج.'),
                'type' => 'success',
            ]);
        }

        if ($result['state'] === 'duplicate') {
            return back()->with('toast', [
                'msg' => __('أُرسلت هذه الفاتورة قبل قليل (:status) — لا تُرسَل مرّتين متتاليتين.', [
                    'status' => WhatsAppStatus::label((string) $result['message']?->status),
                ]),
                'type' => 'info',
            ]);
        }

        if ($result['state'] === 'busy') {
            return back()->with('toast', ['msg' => __('طلبُ إرسالٍ لهذه الفاتورة قيد المعالجة — انتظر لحظة.'), 'type' => 'info']);
        }

        $reason = $result['state'] === 'unavailable'
            ? InvoiceWhatsAppSend::reason($result['code'])
            : (InvoiceWhatsAppSend::reason($result['code']) ?: __('تعذّر إدراج الرسالة — لم يُرسَل شيء.'));

        $toast = [
            'msg' => $reason.' '.__('لم يُرسَل شيء — يمكنك المشاركة يدويًّا.'),
            'type' => 'danger',
        ];

        // والمشاركةُ اليدويّةُ برابط الفاتورة الآمن، من واتساب التاجر — بلا مسٍّ بمسار «ذكّره»
        $phone = WhatsAppPhone::normalize($invoice->customer?->contact_phone ?: $invoice->customer?->phone);
        $url = PublicDocument::url($invoice);

        if ($phone && $url) {
            $toast['link'] = [
                'url' => 'https://wa.me/'.$phone.'?text='.rawurlencode(Demo::businessName().' — '.__('فاتورة').' '.$invoice->number.' '.$url),
                'label' => __('مشاركة يدويّة عبر واتساب'),
            ];
        }

        return back()->with('toast', $toast);
    }

    public function cancelPayment(Request $request, int|string $id)
    {
        /*
         * والإلغاءُ فعلٌ باسمه لا القسمُ الذي يفتح الشاشة — انظر
         * `Permissions::CUSTOMER_PAYMENT_CANCEL`. والإذنُ قبل السبب وقبل الصفّ:
         * من لا يملكه يُردّ بـ٤٠٣ ولا يُقال له «اكتب السبب».
         */
        abort_unless(auth()->user()?->may(Permissions::CUSTOMER_PAYMENT_CANCEL), 403);

        $data = $request->validate(['reason' => ['required', 'string', 'max:200']]);

        $payment = CustomerPayment::where('business_id', $this->bid())->whereKey($id)->firstOrFail();

        try {
            CustomerPayments::cancel($payment, $data['reason'], auth()->id());
        } catch (RuntimeException $e) {
            // شيكٌ سُجّل صرفُه، أو فترةٌ مقفلة: السببُ يُقال في النافذة لا صفحةَ خطأ
            return back()->withErrors(['reason' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('أُلغي التحصيل'), 'type' => 'success']);
    }

    /* ═══════════════════════ التجهيز بعد السداد ═══════════════════════ */

    /**
     * يطلب تجهيزَ فاتورةٍ قائمة — أو يعدّل ما طُلب — ولا يمسّ بندًا ولا مبلغًا.
     *
     * والطلبُ الجديد لفاتورةٍ لم تُسدَّد بعد: المسدَّدةُ ورقةٌ انتهى أمرُها،
     * ومن أراد تجهيزَها طلبه حين كتبها أو أرسلها بيده بعد سدادها.
     */
    public function savePreparation(Request $request, int|string $id)
    {
        /*
         * ومن يُصدر الفاتورةَ يدير تجهيزَها — كسائر ما يمسّ ورقةً صادرة
         * (`SellingOpensTheScreenIssuingMakesTheDebtTest`). والإذنُ قبل الصفّ.
         */
        abort_unless(auth()->user()?->may(Permissions::CUSTOMER_INVOICE_ISSUE), 403);
        $invoice = $this->find($id);
        abort_unless(CustomerInvoicePreparations::on($this->bid()), 404);

        // والبابُ بابُ طلب التجهيز نفسِه: الحقولُ مطلوبةٌ أيًّا أُرسل `enabled` أو لم يُرسل
        $request->merge(['preparation' => array_merge((array) $request->input('preparation'), ['enabled' => true])]);

        $data = $request->validate(
            CustomerInvoicePreparations::rules($this->bid()),
            [],
            CustomerInvoicePreparations::attributes(),
        )['preparation'] ?? [];

        if (! $invoice->preparation && CustomerInvoicePreparations::paid($invoice)) {
            throw ValidationException::withMessages([
                'preparation' => __('الفاتورة مسدّدة — يُطلب التجهيز لفاتورة لم تُسدَّد بعد.'),
            ]);
        }

        $effect = null;
        CustomerInvoicePreparations::save($invoice, $data, auth()->id(), $effect);

        return back()->with('toast', ['msg' => $effect['reprinted']
            ? __('حُفظ طلب التجهيز — وكُتبت ورقة داخلية جديدة لطابور الصندوق، فالمطبوعة قبل التعديل لم تعد صحيحة.')
            : __('حُفظ طلب التجهيز'), 'type' => 'success']);
    }

    /** يُلغى طلبُ التجهيز ما لم يظهر في اللوحة */
    public function removePreparation(int|string $id)
    {
        abort_unless(auth()->user()?->may(Permissions::CUSTOMER_INVOICE_ISSUE), 403);
        $invoice = $this->find($id);
        abort_unless(CustomerInvoicePreparations::on($this->bid()), 404);

        CustomerInvoicePreparations::remove($invoice);

        return back()->with('toast', ['msg' => __('أُلغي طلب التجهيز'), 'type' => 'success']);
    }

    /**
     * يُرسل إلى لوحة التجهيز فاتورةً سُدّدت بغير رابط — بيدِ من يملك التحصيل.
     *
     * والسدادُ يُقرأ في الخادم الآن (`CustomerInvoicePreparations::blocker`):
     * لا يُرسل الزرُّ فاتورةً لم تُسدَّد، ولا يُرسلها مرّتين.
     */
    public function activatePreparation(int|string $id)
    {
        abort_unless(auth()->user()?->may(Permissions::CUSTOMER_PAYMENT_CREATE), 403);
        $invoice = $this->find($id);
        abort_unless(CustomerInvoicePreparations::on($this->bid()), 404);

        if ($why = CustomerInvoicePreparations::activateByHand($invoice, (int) auth()->id())) {
            return back()->with('toast', ['msg' => $why, 'type' => 'danger'])->withErrors(['preparation' => $why]);
        }

        return back()->with('toast', ['msg' => __('أُرسلت الفاتورة إلى لوحة التجهيز'), 'type' => 'success']);
    }
}
