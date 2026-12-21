<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Admin\CustomerInvoiceController;
use App\Models\BankAccount;
use App\Models\Business as BusinessModel;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Order;
use App\Models\PosPeripheral;
use App\Models\Setting;
use App\Models\SignupRequestDocument;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\Document\PaperSize;
use App\Support\DocumentRenderer;
use App\Support\DocumentTemplates;
use App\Support\EInvoice;
use App\Support\ExpenseTotals;
use App\Support\Exports\PdfRows;
use App\Support\GoogleReviews;
use App\Support\InvoiceBranding;
use App\Support\ListFilters;
use App\Support\Lists\AllSalesList;
use App\Support\Lists\BusinessesList;
use App\Support\Lists\ExpensesList;
use App\Support\Lists\InventoryList;
use App\Support\Lists\OrdersList;
use App\Support\Lists\PaidLinksList;
use App\Support\Lists\PlatformInvoicesList;
use App\Support\Lists\ProductsList;
use App\Support\Lists\SalesRegister;
use App\Support\Lists\TransactionsList;
use App\Support\OrderStatus;
use App\Support\Paper;
use App\Support\Pdf;
use App\Support\Platform\PlatformPaper;
use App\Support\PosTerminal;
use App\Support\PublicDocument;
use App\Support\Receivables;
use App\Support\Reports;
use App\Support\SalesChannel;
use App\Support\ShopIdentity;
use App\Support\TenantExportGuard;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PdfController extends Controller
{
    /** فاتورة طلب (نقطة البيع / لوحة النشاط) */
    public function salesReport()
    {
        // الفترة تُورَث من الشاشة وتُطبع في الترويسة: ورقةٌ مطبوعة لا مبدّل
        // فوقها، فإن لم تقل فترتها قُرئت على أنها فترة قارئها
        // الورقة من حمولة الشاشة نفسها — انظر Support\Reports::salesReport
        $range = Reports::period('sales', request()->query());
        $report = Reports::salesReport($range, request()->query('channel'), request()->query('boutique'));

        $html = view('pdf.sales-report', [
            'business' => TenantExportGuard::business(),
            // وصار تقريرُ المبيعات يرشّح بالفرع فعلًا، فجاز أن يُسمّيه —
            // وقبلها كانت أرقامُه للمتجر كلِّه فكانت الترويسة «كل الفروع»
            'branch' => $report['branchName'],
            /*
             * والقناةُ تُسمّى كما تُسمّى على الشاشة فوقها.
             *
             * و`null` هنا **غيابُ المُرشِّح** — أي القنواتُ كلُّها. وهو غيرُ
             * `SalesChannel::label(null)` التي تقول «غير محدّدة»: تلك صفةُ
             * طلبٍ لا يُعرف من أيّ بابٍ دخل (طلباتُ ما قبل العمود). فلو
             * قيلت هنا لَقرأ التاجر «غير محدّدة» فوق بيعه كلِّه.
             *
             * أمّا قناةُ «غير محدّدة» المختارةُ مُرشِّحًا فتبقى على اسمها،
             * لأنّها تصل قيمةً (`unknown`) لا `null`.
             */
            'channel' => $report['channel'] === null
                ? __('كل القنوات')
                : SalesChannel::label($report['channel']),
            'stats' => Reports::rowsFor($report),
            // ونطاقُ البوتيك لمن عنده بوتيكات — `null` لا يُطبع سطرُه
            'scope' => $report['boutiques'] !== [] ? $report['boutiqueLabel'] : null,
            'salesSeries' => $report['salesSeries'],
            // ووسائلُ الدفع بنطاق التقرير نفسِه — فرعًا وقناةً معًا: ورقةٌ
            // نصفُها فرعٌ ونصفُها شركةٌ أسوأ من ورقتين. والقيمتان تُقرآن
            // مطبَّعتين من الحمولة، فلا يُطبَّع الاستعلامُ الخام مرّتين
            // وبنطاق بوتيكٍ لا وسائلَ دفع: الدفعُ على الطلب كاملًا لا على بنده
            'payments' => $report['boutique'] === null
                ? Demo::paymentBreakdown($range, $report['channel'], $report['branchId'])
                : null,
            'topProducts' => $report['topSellingProducts'],
            'rangeLabel' => $range->label(),
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر تقرير المبيعات (PDF)');

        return $this->pdf($html, implode('-', ['sales-report', ...$range->fileParts(), ...($range->preset ? [now()->format('Y-m-d')] : [])]));
    }

    /**
     * فاتورةُ البيع — ورقةٌ مقصوصة، وهي المستندُ الأساسيّ للبيعة.
     *
     * ═══ وكانت تخرج شريطًا حراريًّا، فلم تكن فاتورة ═══
     *
     * بابٌ واحدٌ كان يقرأ `paper` ويُخرج ما يقوله: من ضبط صندوقَه على ٨٠مم
     * — وهو الافتراضيّ — لم يكن يملك فاتورةَ A4 إطلاقًا. لا في المعاينة ولا
     * في الطباعة ولا في ملفٍّ يُرسله إلى شركةٍ تطلب فاتورةً بمشترياتها.
     * والوجهُ الوحيدُ على A4 كان الفاتورةَ الضريبية — وتلك تشترط تسجيلًا
     * ضريبيًّا، فغيرُ المسجَّل لا ورقةَ له أصلًا.
     *
     * فصار البابان اثنين: هذا يُخرج الفاتورة، و`orderThermal` يُخرج إيصالَ
     * الصندوق. ولا شرطَ على أيّهما.
     */
    public function orderReceipt($number)
    {
        $bid = TenantExportGuard::businessId();
        $order = Order::where('business_id', $bid)->where('number', $number)->with('items')->firstOrFail();

        return self::salePdf($bid, $order);
    }

    /** فاتورةُ البيع ملفًّا — يطبعها الموظّفُ هنا ويفتحها عميلُها في بوّابته (`RibbonPortal\Paper`) */
    public static function salePdf(int $bid, Order $order): Response
    {
        ['html' => $html, 'paper' => $paper] = self::saleHtml($bid, $order);

        return Pdf::sheet(
            $html,
            'invoice-'.$order->number,
            $paper,
            /*
             * وسياقُ الورقة يتكرّر في تذييل كلّ صفحة.
             *
             * فاتورةٌ بخمسين صنفًا تمتدّ ثلاثَ صفحات، وصفحةٌ ثانيةٌ لا تحمل
             * إلّا رقمَها ورقةٌ لا يُعرف إلى أيّ حزمةٍ تعود إن سقطت. انظر
             * `MpdfDriver::pageNumbers`.
             */
            context: self::context($order->number, $bid),
        );
    }

    /**
     * إيصالُ الصندوق — شريطٌ حراريّ، ومخرجٌ ثانٍ لا مستندٌ أوّل.
     *
     * وعرضُه من `strip` في القالب، وتغلبه طابعةُ الصندوق الموصولة إن قالت
     * عرضَها — انظر `stripWidth`.
     */
    public function orderThermal($number)
    {
        $bid = TenantExportGuard::businessId();
        // وإضافاتُ الأصناف معها — تُطبع تحتها (`ItemAddons`)، بلا استعلامٍ لكلّ صنف
        $order = Order::where('business_id', $bid)->where('number', $number)->with('items.addons')->firstOrFail();

        return self::thermal($bid, $order);
    }

    /**
     * الإيصالُ الحراريّ لطلبٍ عُرف متجرُه — بلا سؤالٍ عن الجالس.
     *
     * بابان يطبعانه: الصندوقُ واللوحةُ من هنا (`orderThermal`)، والزبونُ من
     * صفحة الشكر على موقع المتجر (`Store\RibbonController::receipt`). والورقةُ
     * واحدة — `saleHtml` بقالب البيع وإعداداته — فلا يستلم الزبونُ على هاتفه
     * غيرَ ما يطبعه المحلّ.
     *
     * والحصرُ على من يناديها: هي ترسم الطلبَ الذي تُعطاه.
     */
    public static function thermal(int $bid, Order $order): Response
    {
        ['html' => $html, 'paper' => $paper] = self::saleHtml($bid, $order, thermal: true);

        return Pdf::strip($html, 'receipt-'.$order->number, self::stripWidth($paper));
    }

    /**
     * ورقةُ البيع مرسومةً — HTML لا PDF.
     *
     * ═══ ولمَ خرجت من `orderReceipt` ═══
     *
     * شاشةُ الطلب تعرض الورقةَ إلى جانب تفاصيله. ولو بنت متغيّراتِها بيدها
     * لصارت نسخةً ثانية: يُضاف رمزُ تقييمٍ إلى المطبوع فلا يبلغ المعروض،
     * أو يُقرأ رقمُ المشتري الضريبيّ في أحدهما دون الآخر. فيرى التاجر ورقةً
     * ويستلم زبونُه غيرَها — وهو خلافٌ لا يُكتشف إلّا بعد أن تُسلَّم الورقة.
     *
     * فالوصفةُ واحدة، والفرقُ بين البابين آخرُ سطرٍ وحده: هذا يردّ نصًّا،
     * وذاك يمرّره إلى المحرّك.
     *
     * @param  bool  $thermal  إيصالُ الصندوق بدل الفاتورة المقصوصة
     * @return array{html: string, paper: string}
     */
    public static function saleHtml(int $bid, Order $order, bool $thermal = false): array
    {
        /*
         * والوجهُ يختاره البابُ لا الإعداد.
         *
         * A4 ورقةٌ أخرى لا شريطٌ مُمدَّد: قالبٌ واحدٌ يحكمهما فلا تفترق
         * ورقتان لطلبٍ واحد، لكنّ التخطيط يختلف — الشريطُ عمودٌ ضيّق
         * والصفحةُ جدولٌ بأعمدة.
         *
         * وكان `paper` يختار أيَّهما يخرج، فيُلغي أحدُهما الآخر. والطلبُ
         * الواحد له الاثنان معًا: فاتورةٌ تُرسَل وإيصالٌ يُسلَّم.
         */
        $values = DocumentTemplates::settings($bid, 'sale');

        $paper = $thermal
            ? (string) ($values['strip'] ?? PaperSize::T80)
            : (string) ($values['paper'] ?? PaperSize::A4);

        $width = $thermal ? self::stripWidth($paper) : 0;

        /*
         * والرسمُ من `DocumentRenderer` لا من قائمةٍ تُكتب هنا.
         *
         * كان هذا البابُ يبني متغيّراتِ القالب بيده، ومعاينةُ محرّر القوالب
         * تبنيها عندها — فما يُضاف لأحدهما لا يبلغ الآخر: يُضبط شيءٌ فيُرى
         * في المعاينة ويغيب عن الطابعة. وهو خلافٌ لا يُكتشف إلّا بعد أن
         * يأخذ الزبون ورقته.
         *
         * وقيمُ القالب من السجلّ (`DocumentTemplates`) لا من `ReceiptTemplate`:
         * تلك تردّ المفاتيح القديمة المسطَّحة (`tpl_show_logo`)، وقالبُ A4
         * الجديد يقرأ أسماءَ السجلّ. و`legacy()` تحوّلها للشريط وحده.
         */
        $extra = [
            /*
             * والرقمُ الضريبيُّ لمتجر الطلب لا لمتجر الجلسة: إيصالُ الزبون على
             * موقع المتجر يُرسم بلا جلسة، و`vatSettings()` بلا متجرٍ تقرأ لا شيء.
             */
            'qr' => EInvoice::forOrder($order, Demo::vatSettings($bid), Demo::business($bid)),
            /*
             * ورمزُ الورقة أونلاين.
             *
             * الإيصال الحراريّ يبهت في جيبٍ خلال أشهر، ويُبلَّل، ويضيع. وزبونٌ
             * يعود بضمانٍ بعد سنةٍ يحمل قصاصةً لا تُقرأ. فيحمل أسفلُه رمزًا
             * يفتح نسختَه الحيّة — رابطٌ دائم لا يُخمَّن (انظر PublicDocument).
             */
            'paperUrl' => PublicDocument::url($order) ?? '',
            // رقم المشتري الضريبي: تحتاجه منشأةٌ مسجَّلة لتخصم ضريبة شرائها
            'customerTax' => $order->customer_id
                ? optional(Customer::find($order->customer_id))->tax_number
                : null,
            /*
             * رمزُ تقييم Google — أو null فلا يُطبع شيء.
             *
             * والشرطان في `onReceipt` معًا: مقبضٌ مُشغَّل ومعرّفٌ مقروء.
             * فمقبضٌ يعمل بلا معرّف يطبع مربّعًا أسود يمسحه الزبون فلا يجد.
             */
            'googleReview' => GoogleReviews::onReceipt($bid, $order->branch_id),
        ];

        return [
            'paper' => $thermal ? ($width <= 60 ? PaperSize::T58 : PaperSize::T80) : $paper,
            'html' => $thermal
                ? DocumentRenderer::saleStrip($bid, $order, $values, $width, $extra)
                : DocumentRenderer::saleSheet($bid, $order, $values, $extra + ['paper' => $paper]),
        ];
    }

    /**
     * عرضُ الشريط لمتجرٍ من هذا الصندوق — طابعتُه أوّلًا، ثمّ قالبُ البيع.
     *
     * والإيصالُ وسندُ التسليم الحراريّ يخرجان من الطابعة نفسِها، فعرضُهما
     * واحدٌ من هنا: سندٌ بعرضٍ غيرِ عرض الإيصال يخرج مقصوصًا من الحافّة
     * على ورقٍ لم يُضبط له. انظر `DeliveryPaper::strip`.
     */
    public static function receiptWidth(int $bid): int
    {
        return self::stripWidth((string) (DocumentTemplates::settings($bid, 'sale')['strip'] ?? PaperSize::T80));
    }

    /**
     * عرضُ ورق هذه الطابعة بالمليمتر.
     *
     * وطابعةُ هذا الصندوق تغلب قالب المتجر: القالب إعدادٌ واحد للمتجر كلّه،
     * والصناديق تختلف — صندوق المدخل بورق ٨٠ وصندوق التغليف بورق ٥٨. فمن
     * يطبع من صندوقٍ يطبع بمقاس ورقه هو، وورقٌ لا يطابق الطابعة يخرج
     * مقصوصًا من الحافة، ويُكتشف بعد أن يأخذه الزبون.
     *
     * ولا تُسأل إلّا عن شريط: الفاتورةُ المقصوصة بابٌ آخر.
     */
    private static function stripWidth(string $paper): int
    {
        // طابعةُ الإيصال بقاعدتها الواحدة — لا أوّلُ صفٍّ يقرؤه PostgreSQL بلا ترتيب
        $terminal = PosPeripheral::receiptAmong(
            PosTerminal::current()?->peripherals()->where('active', true)->get() ?? [],
        )?->paper_width;

        return (int) ($terminal ?: ($paper === '58mm' ? 58 : 80));
    }

    /** تقرير أداء المنصة (سوبر أدمن) */
    public function financeReport()
    {
        /*
         * الحركةُ كما في الشاشة — `TransactionsList` بمرشِّحاتها وترتيبها — والمؤشّراتُ
         * عليها كلِّها (الدخلُ والمصروفُ والتحويلات). ووسائلُ الدفع تُقرأ بفترة
         * `range` حين تُرسل (شاشة الحسابات)، وتُترك حين تُرشَّح الحركةُ بتاريخين.
         */
        $request = request();
        if ($refused = PdfRows::refuse(TransactionsList::filtered($request)->count())) {
            return $refused;
        }
        $summary = TransactionsList::summary(TransactionsList::filtered($request));
        // الفترةُ كما قرأتها الشاشة — `TransactionsList::period`
        $period = TransactionsList::period($request);

        $html = view('pdf.finance-report', [
            'business' => TenantExportGuard::business(),
            'branch' => Demo::scopeName(false),
            'stats' => [
                ['label' => 'الدخل', 'value' => Demo::moneyBase($summary['in'])],
                ['label' => 'المصروف', 'value' => Demo::moneyBase($summary['out'])],
                ['label' => 'التحويلات', 'value' => Demo::moneyBase($summary['transfers'])],
            ],
            // ووسائلُ الدفع لفترةٍ مسمّاة — زرٌّ سريع أو شهرٌ أو سنة — كما كانت لـ`range` وحدها
            'payments' => ! in_array($period->kind, ['all', 'custom'], true) ? Demo::paymentMethods($period) : [],
            'transactions' => array_map(fn ($t) => ['id' => $t['reference']] + $t, TransactionsList::rows($request)),
            'rangeLabel' => $period->label(),
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر التقرير المالي (PDF)');

        return $this->pdf($html, implode('-', ['finance-report', ...$period->fileParts(), now()->format('Y-m-d')]));
    }

    public function platformReport()
    {
        $businesses = Demo::businessPerformance();
        usort($businesses, fn ($a, $b) => $b['sales'] <=> $a['sales']);

        $html = view('pdf.platform-report', [
            'stats' => Demo::superStats(),
            'revenueSeries' => Demo::revenueSeries(),
            'growthSeries' => Demo::businessesGrowthSeries(),
            'planDistribution' => Demo::planDistribution(),
            'topBusinesses' => array_slice($businesses, 0, 8),
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر تقرير أداء المنصة (PDF)', ['business_id' => null]);

        return $this->pdf($html, 'platform-report-'.now()->format('Y-m-d'));
    }

    /** كشف حساب عميل (PDF) */
    public function customerStatement($id)
    {
        $bid = TenantExportGuard::businessId();
        $customer = Customer::where('business_id', $bid)->findOrFail($id);

        /*
         * مشترياتُه كما يقولها سجلُّه في صفحته — الطلبُ والفاتورةُ المستقلّة،
         * من الأقدم — ومجموعُها رقمُه في قائمة العملاء (`CustomerPurchases`).
         * وكانت الورقةُ تعدّ الطلبات وحدها، فتقول لوزارةٍ اشترت بفاتورة «٠».
         */
        $rows = array_reverse(SalesRegister::customerRows($bid, (int) $customer->id));
        $totals = SalesRegister::customerTotals($bid, (int) $customer->id);

        $html = view('pdf.customer-statement', [
            'customer' => $customer,
            'rows' => $rows,
            'totalSpent' => $totals['sales'],
            'collected' => $totals['collected'],
            'outstanding' => $totals['outstanding'],
            'business' => Demo::business($bid),
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر كشف حساب العميل: '.$customer->name, ['subject_id' => $customer->id]);

        return $this->pdf($html, 'statement-'.$customer->id.'-'.now()->format('Y-m-d'));
    }

    /** تقرير قائمة الطلبات (PDF) */
    public function ordersReport()
    {
        // و«رابط دفع» في مُرشِّح المصدر تحصيلاتٌ لا طلبات — ورقتُها ما في شاشتها
        if (PaidLinksList::chosen(request())) {
            return $this->paidLinksReport();
        }

        // و«كل المصادر» بتحصيلاتها حين تعرضها الشاشة — انظر `AllSalesList`
        $merged = AllSalesList::merges(request());

        if ($refused = PdfRows::refuse($merged ? AllSalesList::count(request()) : OrdersList::filtered(request())->count())) {
            return $refused;
        }
        // صفوفُ الشاشة كلُّها بترتيبها — `OrdersList` الذي ترقّمه الشاشة، أو اتّحادُها بالتحصيلات
        $rows = $merged ? AllSalesList::rows(request()) : OrdersList::rows(request());
        $orders = array_values(array_filter($rows, fn ($r) => ($r['kind'] ?? AllSalesList::ORDER) === AllSalesList::ORDER));
        $html = view('pdf.orders-report', [
            'business' => TenantExportGuard::business(),
            'branch' => Demo::scopeName(true),
            'rows' => $rows,
            'ordersCount' => count($orders),
            // الملغى خارج المجموع كما في الشاشة — انظر ReportExportController::ordersXlsx
            'total' => array_sum(array_map(
                fn ($o) => $o['status'] === OrderStatus::CANCELLED ? 0.0 : (float) $o['total'],
                $orders,
            )),
            // والتحصيلُ مجموعُه وحده — ليس من المبيعات
            'links' => $merged ? PaidLinksList::totals(request()) : null,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر قائمة الطلبات (PDF)');

        return $this->pdf($html, 'orders-report-'.now()->format('Y-m-d'));
    }

    /** تحصيلاتُ روابط الدفع (PDF) — صفوفُ مُرشِّح «رابط دفع» في «المبيعات» */
    private function paidLinksReport()
    {
        if ($refused = PdfRows::refuse(PaidLinksList::filtered(request())->count())) {
            return $refused;
        }

        $html = view('pdf.payment-link-collections', [
            'business' => TenantExportGuard::business(),
            'branch' => Demo::scopeName(true),
            'rows' => PaidLinksList::rows(request()),
            'totals' => PaidLinksList::totals(request()),
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر تحصيلات روابط الدفع (PDF)');

        return $this->pdf($html, 'payment-link-collections-'.now()->format('Y-m-d'));
    }

    /** تقرير المنتجات (PDF) */
    public function productsReport()
    {
        if ($refused = PdfRows::refuse(ProductsList::query(request())->reorder()->count())) {
            return $refused;
        }
        // صفوفُ الشاشة كلُّها بترتيبها — `ProductsList`
        $products = ProductsList::rows(request());
        $html = view('pdf.products-report', [
            'business' => TenantExportGuard::business(),
            'branch' => Demo::scopeName(false),
            'products' => $products,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر قائمة المنتجات (PDF)');

        return $this->pdf($html, 'products-report-'.now()->format('Y-m-d'));
    }

    /** تقرير جرد المخزون (PDF) */
    public function inventoryReport()
    {
        // صفوفُ الشاشة كلُّها — بحثُها وحالتُها وترتيبُها (`InventoryList`)
        $inventory = InventoryList::rows(request());
        if ($refused = PdfRows::refuse(count($inventory))) {
            return $refused;
        }
        $html = view('pdf.inventory-report', [
            'business' => TenantExportGuard::business(),
            'branch' => Demo::scopeName(true),
            'inventory' => $inventory,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر جرد المخزون (PDF)');

        return $this->pdf($html, 'inventory-report-'.now()->format('Y-m-d'));
    }

    /** تقرير المصروفات (PDF) */
    public function expensesReport()
    {
        if ($refused = PdfRows::refuse(ExpensesList::filtered(request())->count())) {
            return $refused;
        }
        // صفوفُ الشاشة كلُّها بترتيبها، والمدفوعُ والمستحقُّ منفصلان — `ExpensesList`
        $expenses = ExpensesList::rows(request());
        $plain = array_filter($expenses, fn ($e) => empty($e['payroll']));
        $paid = array_sum(array_map(fn ($e) => $e['status'] === Expense::PAID ? (float) $e['amount'] : 0.0, $plain));
        $html = view('pdf.expenses-report', [
            'business' => TenantExportGuard::business(),
            'branch' => Demo::scopeName(false),
            'expenses' => $expenses,
            'total' => $paid,
            'unpaid' => array_sum(array_column($plain, 'amount')) - $paid,
            // ومجاميعُ الفترة كما في بطاقات الشاشة — المصدرُ نفسُه (`ExpenseTotals`)
            'periodTotals' => ExpenseTotals::exportLines(ExpenseTotals::of(
                TenantExportGuard::businessId(), ListFilters::expensePeriod(request()), auth()->user())),
            // وسنداتُ الموردين المشتقّة لمتجرٍ اختار طريقتَه — الصفوفُ نفسُها التي في الشاشة والملف (`SupplierBillRows`)
            'supplierRows' => \App\Support\SupplierBillRows::active(TenantExportGuard::businessId()) && ExpensesList::billsInFile(request())
                ? \App\Support\SupplierBillRows::exportRows(TenantExportGuard::businessId(), ListFilters::expensePeriod(request()))->all() : null,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر المصروفات (PDF)');

        return $this->pdf($html, 'expenses-report-'.now()->format('Y-m-d'));
    }

    /** تقرير الشركات (PDF) — لوحة المنصة */
    public function businessesReport()
    {
        if ($refused = PdfRows::refuse(BusinessesList::query(request())->reorder()->count())) {
            return $refused;
        }
        // شركاتُ الشاشة بمرشِّحاتها وترتيبها — `BusinessesList`
        $businesses = BusinessesList::rows(request());
        $html = view('pdf.businesses-report', [
            'businesses' => $businesses,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر الشركات (PDF)');

        return $this->pdf($html, 'businesses-report-'.now()->format('Y-m-d'));
    }

    /** تقرير فواتير الاشتراكات (PDF) — لوحة المنصة */
    public function invoicesReport()
    {
        // فواتيرُ الشاشة ببحثها وحالتها وترتيبها — `PlatformInvoicesList`
        $invoices = PlatformInvoicesList::rows(request());
        if ($refused = PdfRows::refuse(count($invoices))) {
            return $refused;
        }
        $html = view('pdf.invoices-report', [
            'invoices' => $invoices,
            'total' => array_sum(array_map(fn ($i) => (float) $i['amount'], $invoices)),
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر فواتير الاشتراكات (PDF)');

        return $this->pdf($html, 'invoices-report-'.now()->format('Y-m-d'));
    }

    /**
     * الفاتورةُ الضريبيّة — ولا تخرج باسمٍ يكتبه النظام.
     *
     * `Paper::brand()` تطبع اسمَ المتجر في رأسها، و`EInvoice` تضعه في رمز
     * الاستجابة. ومتجرٌ لم يُسمَّ بعدُ يخرج ورقُه باسمٍ لم يختره صاحبُه —
     * «متجري» أو «نظام Abad POS» — والزبونُ الذي يطلبها لمحاسبه يعيدها،
     * والرقمُ الضريبيّ عليها منسوبٌ إلى اسمٍ لا وجود له.
     *
     * والمنعُ هنا لا في الشاشة: هذا البابُ يُفتح برابطٍ مباشر، ولا زرَّ
     * يقوده اليوم أصلًا.
     */
    public function taxInvoice($number)
    {
        $bid = TenantExportGuard::businessId();
        $order = Order::where('business_id', $bid)->where('number', $number)->with('items')->firstOrFail();

        if (! ShopIdentity::confirmed(BusinessModel::find($bid))) {
            abort(409, __('لم يُسمَّ متجرك بعد — والفاتورة الضريبية تحمل اسمه. أتمّ تهيئة المتجر من «الإعدادات ‹ تهيئة المتجر» ثمّ أصدِرها.'));
        }

        $vat = Demo::vatSettings();
        $business = Demo::business($bid);

        /*
         * والفاتورةُ الضريبية وجهٌ ثالثٌ للقالب نفسه لا قالبٌ رابع.
         *
         * ثلاثتُها — الإيصالُ الحراريّ وفاتورةُ A4 والضريبيةُ — يحكمها
         * `sale` في السجلّ. وقالبان لهما ترويسةٌ وتذييلٌ وجدولٌ واحد
         * يفترقان عند أوّل تعديل: لطلبٍ واحد تخرج ورقتان لا يجمعهما شكل.
         *
         * وما يخصّها وحدها — أنّ رقمَ البائع الضريبيّ **بلا مقبض** — علمٌ
         * يُمرَّر لا قالبٌ يُنسَخ. انظر رأس `documents/v1/sale.blade.php`.
         */
        $values = DocumentTemplates::settings($bid, 'sale');
        /* والضريبيةُ ورقةٌ لا شريط: من اختار ٨٠ مم يأخذها على A4 */
        $sheet = PaperSize::isStrip((string) ($values['paper'] ?? ''))
            ? PaperSize::A4
            : (string) $values['paper'];

        $html = DocumentRenderer::saleSheet($bid, $order, $values, [
            'taxInvoice' => true,
            'paper' => $sheet,
            'customerTax' => $order->customer_id ? optional(Customer::find($order->customer_id))->tax_number : null,
            'qr' => EInvoice::forOrder($order, $vat, $business),
            // ورمزُ الورقة أونلاين — كما في فاتورة البيع وإيصالها
            'paperUrl' => PublicDocument::url($order) ?? '',
            'generatedAt' => now()->format('Y-m-d H:i'),
        ]);

        Activity::log('report', 'أصدر فاتورة ضريبية للطلب: '.$order->number, ['subject_id' => $order->id]);

        return Pdf::sheet($html, 'tax-invoice-'.$order->number, $sheet, context: self::context($order->number, $bid));
    }

    /**
     * ما يُعرِّف الورقةَ في تذييل كلّ صفحة — رقمُها واسمُ متجرها.
     *
     * ويُقرأ اسمُ المتجر من `Paper::brand` كبقيّة الورق: هي التي تعرف الاسمَ
     * المعروض الذي اختاره صاحبُ المحلّ، لا صفَّ المتجر في لوحة المنصّة.
     */
    private static function context(?string $number, int $businessId): string
    {
        $shop = Paper::brand(Demo::business($businessId))['name'];

        return trim(trim((string) $number).' · '.$shop, ' ·');
    }

    /**
     * فاتورةُ عميل (PDF) — بالبنية القائمة لا بمحرّكٍ ثانٍ.
     *
     * ولا معرّفاتٍ محاسبيّةً على الورق: الزبونُ يقرأ رقمَ الفاتورة لا رقمَ
     * القيد ولا معرّفَ الصفّ.
     */
    public function customerInvoice($id)
    {
        $bid = TenantExportGuard::businessId();
        $invoice = CustomerInvoice::where('business_id', $bid)->whereKey($id)
            ->with('items')->firstOrFail();

        $pdf = self::customerInvoicePdf($bid, $invoice);

        Activity::log('report', 'صدّر فاتورة عميل: '.$invoice->number, ['subject_id' => $invoice->id]);

        return $pdf;
    }

    /** وورقةُ فاتورة العميل ملفًّا — للبابين كذلك */
    public static function customerInvoicePdf(int $bid, CustomerInvoice $invoice): Response
    {
        return Pdf::a4(self::customerInvoiceHtml($bid, $invoice), 'customer-invoice-'.$invoice->number);
    }

    /**
     * فاتورةُ العميل مرسومةً — بلا جلسة: يقرؤها زرُّ التصدير ورسالةُ «وصلت دفعتُك».
     *
     * والرسالةُ تُبنى في الطابور ولا مستخدمَ فيه، فالمتجرُ يُعطى لا يُقرأ من
     * الجلسة. والورقةُ واحدة: ما يُصدِّره التاجر هو ما يستلمه عميلُه على واتساب.
     */
    public static function customerInvoiceHtml(int $bid, CustomerInvoice $invoice): string
    {
        $invoice->loadMissing('items');

        /*
         * والورقةُ تُبنى حيث تُبنى المعاينة — لا نسخةٌ ثانية هنا.
         *
         * كانت قائمةُ المتغيّرات مكتوبةً في الموضعين، فما يُضاف لأحدهما لا
         * يبلغ الآخر: يُضبط الشعارُ فيُرى في الشاشة ويغيب عن الطابعة.
         * وباللغةِ التي اختارها صاحبُ المحلّ لورقته، لا بلغة من ضغط الزرّ.
         */
        return InvoiceBranding::render($bid, null, fn () => CustomerInvoiceController::paper(
            $bid,
            $invoice,
            $invoice->paidTotal(),
            $invoice->outstanding(),
            BankAccount::where('business_id', $bid)->orderBy('id')->first(),
            /*
             * ورمزُ التحقّق يُبنى عند الطباعة لا عند المعاينة.
             *
             * الورقةُ تُرسَل إلى جهةٍ تراجعها، فتحمل طريقَها إلى سجلّ
             * المتجر. والمعاينةُ قد تُرسم لمسودّةٍ لا صفَّ لها — ورمزٌ لها
             * يقود إلى ٤٠٤ في يد التاجر.
             */
            null,
            ['paperUrl' => PublicDocument::url($invoice) ?? ''],
        )->render());
    }

    /** كشفُ حساب عميل (PDF) — رصيدٌ افتتاحيٌّ ثمّ حركةٌ برصيدٍ جارٍ */
    public function customerAccountStatement(Request $request, $customer)
    {
        $bid = TenantExportGuard::businessId();
        $customer = Customer::where('business_id', $bid)->whereKey($customer)->firstOrFail();

        $from = $request->date('from') ?? now()->startOfYear();
        $to = $request->date('to') ?? now()->endOfDay();

        $html = view('pdf.customer-account-statement', [
            'customer' => $customer,
            'business' => Demo::business($bid),
            'statement' => Receivables::statement($bid, (int) $customer->id, $from, $to),
            'from' => $from->format('Y-m-d'),
            'to' => $to->format('Y-m-d'),
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر كشف حساب العميل: '.$customer->name, ['subject_id' => $customer->id]);

        return $this->pdf($html, 'customer-account-'.$customer->id);
    }

    /** ورقةُ A4 — بالمحرّك الواحد لا بإعدادٍ يخصّ هذا الملفّ */
    private function pdf(string $html, string $name)
    {
        return Pdf::a4($html, $name);
    }

    /** فاتورة اشتراك المنصة (سوبر أدمن) */
    public function platformInvoice($number)
    {
        $invoice = Invoice::where('number', $number)->with('business', 'plan')->firstOrFail();

        // فاتورةُ طلبٍ بتصميمٍ مجمَّد تُرسم بمحرّك الورق نفسِه؛ وما سواها يبقى على الطريق القديم حرفًا
        if ($paper = PlatformPaper::forInvoice($invoice)) {
            return PlatformPaper::pdf($paper[0], $paper[1], [], 'invoice-'.$invoice->number);
        }

        /*
         * ورقةُ المنصّة لها قالبها — لا قالب فاتورة المبيعات.
         *
         * كان القالب يُقرأ بـ`$order` (أصناف، فرع، زبون، طريقة دفع) ويُمرَّر
         * له `$invoice`، فكانت كل ضغطةٍ على «عرض» أو «تحميل» في شاشة الفواتير
         * ٥٠٠ صامتة.
         */
        $settings = Setting::whereNull('business_id')
            ->whereIn('key', ['app_name', 'company', 'official_email', 'phone', 'website'])
            ->pluck('value', 'key');

        // فاتورةُ طلب تسجيل: بنودُها من لقطة وثيقتها المعتمدة — لا من الكتالوج اليوم
        $document = $invoice->signup_document_id ? SignupRequestDocument::find($invoice->signup_document_id) : null;
        $quote = $document?->snapshot['quote'] ?? null;

        $html = view('pdf.platform-invoice', [
            'invoice' => $invoice,
            'quote' => $quote,
            'lines' => $quote ? array_values(array_filter((array) $quote['lines'], fn ($l) => ($l['type'] ?? '') !== 'discount')) : [],
            'documentNumber' => $document?->number,
            'platform' => [
                'app_name' => trim((string) $settings->get('app_name')) ?: __('أبعاد'),
                'company' => trim((string) $settings->get('company')),
                'email' => trim((string) $settings->get('official_email')),
                'phone' => trim((string) $settings->get('phone')),
                'website' => trim((string) $settings->get('website')),
            ],
        ])->render();

        return Pdf::a4($html, 'invoice-'.$invoice->number);
    }
}
