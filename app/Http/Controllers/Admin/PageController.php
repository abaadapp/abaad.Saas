<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\ActivityController;
use App\Http\Controllers\Admin\Finance\ChartController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\Controller;
use App\Http\Controllers\PdfController;
use App\Http\Controllers\Pos\DeviceController;
use App\Models\Branch;
use App\Models\Business;
use App\Models\CustomAlert;
use App\Models\CustomerAddress;
use App\Models\JobTitle;
use App\Models\Order;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\User;
use App\Support\BoutiqueAccess;
use App\Support\Boutiques;
use App\Support\BranchGoogle;
use App\Support\DeliveryPaper;
use App\Support\Demo;
use App\Support\DocumentTemplates;
use App\Support\FinancialCorrections;
use App\Support\Emojis;
use App\Support\InvoiceBranding;
use App\Support\Lists\InMemory;
use App\Support\Lists\InventoryList;
use App\Support\Lists\SuppliersList;
use App\Support\Mailer;
use App\Support\MarketingSettings;
use App\Support\NotesAndEdits;
use App\Support\OrderNotice;
use App\Support\OrderStatus;
use App\Support\Pagination;
use App\Support\PasswordPolicy;
use App\Support\Permissions;
use App\Support\PosAddonsLayout;
use App\Support\ProductImages;
use App\Support\PurchaseOrders;
use App\Support\PurchaseOrderTotals;
use App\Support\PurchaseUnits;
use App\Support\ReportingPeriod;
use App\Support\Reports;
use App\Support\ReviewInvite;
use App\Support\Roles;
use App\Support\Search;
use App\Support\ShopIdentity;
use App\Support\Store\CheckoutFields;
use App\Support\Store\StoreBranches;
use App\Support\Store\StorePage;
use App\Support\Storefront;
use App\Support\Vat;
use App\Support\Website\Commerce;
use App\Support\Store\WebsiteSoldOut;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * صفحات العرض في لوحة صاحب المتجر.
 *
 * كانت كلها Route::view تجلب بياناتها من داخل قوالب Blade. Inertia يمرّر
 * البيانات من الخادم، فنُقل الجلب إلى هنا كما هو — نفس الدوال ونفس النتائج.
 */
class PageController extends Controller
{
    /* ------------------------------ المنتجات ------------------------------ */

    /**
     * طريقةُ عرض الإضافات في نقطة البيع — ومن يملك تغييرها.
     *
     * إعدادٌ للنشاط كلِّه يُعرض في شاشة المنتج لأنّه يجاور «إضافات مع كلّ
     * المنتجات». ويُقرأ صفًّا واحدًا، والغيابُ «شريط» — انظر `PosAddonsLayout`.
     *
     * @return array{layout: string, can_change: bool}
     */
    private function addonsDisplay(): array
    {
        return [
            'layout' => PosAddonsLayout::for(auth()->user()->business_id ?? Demo::bid()),
            'can_change' => Permissions::isOwner(auth()->user()),
        ];
    }

    public function productsCreate(): Response
    {
        // التركيب يُملأ مع المنتج: القوائم (المكوّنات والإضافات) تُرسل فارغةَ
        // الصفوف لا فارغةَ الخيارات — فمن يكتب باقةً يختار مكوّناتها الآن
        return Inertia::render('Admin/Products/Create', [
            'categories' => Demo::categories(),
            'composition' => ProductCompositionController::blank(
                auth()->user()->business_id ?? Demo::bid(),
            ),
            // وحالُه في الموقع بثلاثٍ — لمن يرسم موقعُه «نفدت الكمية» وحده (`WebsiteSoldOut`)
            'websiteStatus' => WebsiteSoldOut::allowed(auth()->user()->business_id ?? Demo::bid()) ? WebsiteSoldOut::AVAILABLE : null,
            // حقلُ «البوتيك» لمن خلف بابه شيء — انظر `Boutiques::options`
            'boutiques' => Boutiques::options(Business::find(auth()->user()->business_id ?? Demo::bid())),
            'addonsDisplay' => $this->addonsDisplay(),
            // أيُربط صنفُ بوتيكٍ بإضافةٍ من نافذتها — انظر `AddonController::boutiqueLinks`
            'addonBoutiqueLinks' => AddonController::boutiqueLinks(Business::find(auth()->user()->business_id ?? Demo::bid())),
            /*
             * والصورُ تُختار مع المنتج — بالسقف والحدود نفسها التي يقرؤها المعرض
             * في التعديل. فالشاشةُ تردّ السادسةَ والثقيلةَ قبل الإرسال، لا بعد
             * أن يُرفع كلُّ شيءٍ على شبكة هاتف ثمّ يُردّ.
             */
            'galleryMax' => ProductImages::MAX,
            'galleryLimits' => ProductImages::uploadLimits(),
        ]);
    }

    public function productsShow(string $id): Response
    {
        $product = Demo::product($id);
        abort_if(empty($product), 404);

        // الصفّ نفسه لا نسخته المسطّحة: المعرض علاقةٌ لا عمود
        $model = Product::where('business_id', auth()->user()->business_id ?? Demo::bid())
            ->with('images')->find($id);

        $margin = $product['price'] - $product['cost'];
        $marginPct = $product['price'] > 0 ? round(($margin / $product['price']) * 100) : 0;

        /*
         * كم بيع وهامشُه وحركاتُه — لا تُرسل لمن يفتح المنتجاتِ وحدها في متجرٍ يؤوي
         * بوتيكات: موظّفُ المتجر الذي مُنح المنتجاتِ لأصناف البوتيكات لا يقرأ مبيعاتٍ ولا ربحًا
         * (`BoutiqueAccess::hidesSales`). ومتجرٌ بلا بوتيكٍ لا يتغيّر عليه شيء.
         */
        $hidden = BoutiqueAccess::hidesSales(auth()->user(), Business::find(auth()->user()->business_id ?? Demo::bid()));

        return Inertia::render('Admin/Products/Show', [
            'product' => $product,
            'stats' => array_values(array_filter([
                ['label' => __('الكمية المتوفرة'), 'value' => __(':n قطعة', ['n' => $product['qty']]), 'icon' => 'package', 'color' => 'primary'],
                $hidden ? null : ['label' => __('إجمالي المبيعات'), 'value' => __(':n قطعة', ['n' => Demo::productSold($id)]), 'icon' => 'shopping-cart', 'color' => 'success', 'hint' => 'منذ البداية'],
                ['label' => __('سعر التكلفة'), 'value' => Demo::money($product['cost']), 'icon' => 'wallet', 'color' => 'info'],
                $hidden ? null : ['label' => __('هامش الربح'), 'value' => $marginPct.'%', 'icon' => 'trending-up', 'color' => 'primary',
                    'trend' => Demo::money($margin), 'up' => true],
            ])),
            // حركات هذا المنتج وحده، لا كل حركات المتجر — و`null` لمن لا يقرؤها
            'movements' => $hidden ? null : ($model ? Demo::movements($model, 6) : []),
            /*
             * المعرض من بابه الواحد — الرئيسية أوّلًا ثمّ ما بعدها.
             *
             * كان سطرًا يبني قائمةً من صورةٍ واحدة، فالمصفوفة موجودةٌ
             * والمعرض لا. والشاشة تعرض المصغّرات حين تزيد على واحدة —
             * فبقيت لا تعرضها أبدًا.
             */
            'thumbs' => $model
                ? array_column(ProductImages::gallery($model), 'url')
                : array_values(array_filter([$product['image']])),
            /*
             * الوصفُ المحفوظ من الصفّ — لا نصٌّ ثابت.
             *
             * كان يُقرأ من `Demo::products` ولا وصفَ فيها، فتعرض الشاشةُ لكلّ صنفٍ
             * «باقة أنيقة من الورود الطبيعية…» — وصفًا لم يكتبه أحد.
             */
            'description' => (string) ($model?->description ?? ''),
            'descriptionEn' => (string) ($model?->description_en ?? ''),
        ]);
    }

    public function productsEdit(string $id): Response
    {
        $product = Demo::product($id);
        abort_if(empty($product), 404);

        $model = Product::where('business_id', auth()->user()->business_id ?? Demo::bid())
            ->with('images')->find($id);

        return Inertia::render('Admin/Products/Edit', [
            'product' => $product,
            // وكميّةُ صنفٍ قائمٍ تسويةُ مخزون — تُقرأ ولا تُحرَّر لمن لا يملكها (`ProductController::update`)
            'mayAdjustStock' => (bool) auth()->user()?->may(Permissions::STOCK_ADJUST),
            'categories' => Demo::categories(),
            /*
             * والوصفان من الصفّ نفسه — لا من `Demo::products` ولا وصفَ فيها.
             *
             * كانت الشاشةُ تُفتح بوصفٍ فارغٍ دائمًا، والنموذجُ يُرسل ما فيه: فكلُّ
             * حفظةٍ لسعرٍ أو قسمٍ كانت تمحو وصفَ الصنف وهو لم يُلمس.
             */
            'description' => (string) ($model?->description ?? ''),
            'descriptionEn' => (string) ($model?->description_en ?? ''),
            /*
             * وحالُه في الموقع — متوفّر أو نفدت الكمية أو مخفيّ — من الصفّ نفسه،
             * ولمن يرسم موقعُه الشارةَ وحده (`WebsiteSoldOut`). وغيرُه يبقى على
             * مفتاح «متاح للبيع في المتجر الإلكتروني» كما كان.
             */
            'websiteStatus' => $model && WebsiteSoldOut::allowed((int) $model->business_id) ? WebsiteSoldOut::status($model) : null,
            'composition' => $model
                ? ProductCompositionController::payload($model)
                : null,
            /*
             * المعرض يصل إلى شاشة التعديل لتُدار منه الصور.
             *
             * والسقف معه: الشاشة تُخفي زرّ الرفع عند بلوغه بدل أن تقبل الملفّ
             * ثمّ تردّه — ورفضٌ بعد انتظار رفعِ أربعة ميغابايت أسوأ من زرٍّ
             * مطفأ يقول لماذا.
             */
            'gallery' => $model ? ProductImages::gallery($model) : [],
            'galleryMax' => ProductImages::MAX,
            'galleryLimits' => ProductImages::uploadLimits(),
            /*
             * والبوتيكُ الحاليّ من الصفّ نفسه — لا من حمولة `Demo::products`
             * التي تقرؤها نقطةُ البيع كذلك، فلا يُثقلها حقلٌ لا تحتاجه.
             */
            'boutiques' => Boutiques::options(Business::find(auth()->user()->business_id ?? Demo::bid())),
            'boutiqueId' => $model?->boutique_id ? (int) $model->boutique_id : null,
            // منتجاتُ البوتيك في هذه الباقة — `null` لمن لم يُفتح له السجلّ، فلا يُرسم القسم
            'boutiqueParts' => $model ? BoutiquePartsController::payload($model) : null,
            'addonsDisplay' => $this->addonsDisplay(),
            'addonBoutiqueLinks' => AddonController::boutiqueLinks(Business::find(auth()->user()->business_id ?? Demo::bid())),
        ]);
    }

    /* ----------------------------- التصنيفات ----------------------------- */

    /** ألوان الأقسام — نفس اللوحة التي كانت مضمّنة في القالب */
    private const PALETTE = [
        '#7c3aed', '#8b5cf6', '#6366f1', '#3b82f6', '#0ea5e9',
        '#06b6d4', '#14b8a6', '#10b981', '#22c55e', '#84cc16',
        '#eab308', '#f59e0b', '#f97316', '#ef4444', '#e11d48',
        '#db2777', '#d946ef', '#a855f7', '#64748b', '#78716c',
    ];

    /* ------------------------------ الإضافات ------------------------------ */

    /** مجموعات الإيموجي بصيغة منتقي الواجهة — مصدرها App\Support\Emojis وحدها */
    private static function emojiGroups(): array
    {
        $out = [];
        foreach (Emojis::groups() as $label => $items) {
            $out[__($label)] = array_map(fn ($it) => ['e' => $it[0], 'k' => mb_strtolower($it[1])], $items);
        }

        return $out;
    }

    /* ------------------------------- الفروع ------------------------------- */

    public function branchesIndex(): Response
    {
        return Inertia::render('Admin/Branches/Index', [
            'branches' => Demo::branches(),
        ]);
    }

    /* ------------------------------ الطلبات ------------------------------ */

    /** قطعُ البوتيك الحيّة في طلب — فارغةٌ لمن لم يُفتح له سجلُّ المكوّنات */
    private function boutiquePieces(string $number): array
    {
        $bid = (int) (auth()->user()->business_id ?? Demo::bid());
        $order = \App\Models\Order::where('business_id', $bid)->where('number', $number)->first();

        // ولو أُطفئ الحسابُ بعد أن سُجّل: قطعُ الطلب المعلّقة تُحسم
        return $order && \App\Support\BoutiqueDues::reachableFor($order) ? \App\Support\BoutiqueDues::piecesOf($order) : [];
    }

    /**
     * بنودُ البوتيك المنفردة التي يُسأل عن حالها عند الإلغاء (`BoutiqueReturns::cancelQuestion`)،
     * وإشعاراتُ مرتجعٍ تنتظر استلامَ قطعها، وقطعٌ أُلغي طلبُها بعد خروجها لم يُتحقَّق منها — تُستلم بعدُ.
     *
     * @return array{lines: list<array<string, mixed>>, unsettled: list<array<string, mixed>>, maybe_left: list<array<string, mixed>>, awaiting: list<array<string, mixed>>, unchecked: list<array<string, mixed>>}
     */
    private function boutiqueReturns(string $number): array
    {
        $order = \App\Models\Order::where('business_id', Demo::bid())->where('number', $number)->first();
        if (! $order) {
            return ['lines' => [], 'unsettled' => [], 'maybe_left' => [], 'awaiting' => [], 'unchecked' => []];
        }

        $sheets = \App\Models\BoutiqueSettlement::where('business_id', $order->business_id)
            ->whereIn('id', \App\Models\OrderItem::where('order_id', $order->id)->whereNotNull('boutique_settlement_id')->select('boutique_settlement_id'))
            ->pluck('number', 'id');
        $ask = \App\Support\BoutiqueReturns::cancelQuestion($order, auth()->user());

        return [
            'lines' => $ask['lines'],
            // والمنفردةُ التي لم تحملها ورقةٌ بعد — يُسأل عنها بعد خروج الطلب من المحلّ وحده
            'unsettled' => $ask['unsettled'],
            // وقبل الخروج: يقول الموظّفُ إن خرجت سابقًا — طلبٌ قديمٌ لم يُكتب خروجُه (#386)
            'maybe_left' => $ask['maybe_left'],
            'awaiting' => \App\Models\BoutiqueReturn::where('business_id', $order->business_id)->where('order_id', $order->id)
                ->where('status', \App\Models\BoutiqueReturn::AWAITING)->orderBy('id')->get()
                ->map(fn ($n) => ['id' => $n->id, 'name' => $n->name, 'quantity' => (int) $n->quantity, 'sheet' => $sheets[$n->boutique_settlement_id] ?? null])
                ->values()->all(),
            // وما لم يُتحقَّق منه بعد الإلغاء — يُستلم مرّةً سليمًا أو تالفًا أو لم يعد (`BoutiqueReturns::receiveChecked`)
            'unchecked' => \App\Support\BoutiqueReturns::uncheckedOf($order)
                ->map(fn ($c) => ['id' => $c->id, 'name' => $c->name, 'quantity' => (int) $c->quantity])
                ->values()->all(),
        ];
    }

    public function ordersShow(string $number): Response
    {
        $order = Demo::orderDetails($number);
        abort_if(empty($order), 404);

        $invoiceEdit = $this->invoiceEditState($number);

        return Inertia::render('Admin/Orders/Show', [
            'order' => $order,
            /*
             * وإضافةُ صنفٍ واستبدالُه وتعديلُ ملاحظته — لنشاطٍ فُتحت له الميزة
             * (`NotesAndEdits::screen`). والحكمُ في الخادم (`OrderEditController`).
             */
            'lineEdit' => NotesAndEdits::screen(
                Demo::bid(),
                (bool) auth()->user()?->may('order.edit'),
                $invoiceEdit['can'],
                ($order['status'] ?? null) === Order::CANCELLED,
                $order['channel'] ?? null,
            ),
            /*
             * هل تُعرض «فاتورة ضريبية» على هذا الطلب — وإن لم تُعرض فلمَ.
             *
             * والحالتان تُفترقان لأنّ علاجَهما مختلف. متجرٌ غير مسجَّلٍ في
             * الضريبة لا فاتورةَ ضريبيّةً له أصلًا: القالبُ يُسقط الرمزَ ولا
             * يدّعي أنّها ضريبيّة، فزرٌّ بهذا الاسم يَعِد بورقةٍ لا تُنتَج.
             * ومتجرٌ مسجَّلٌ لم يُسمَّ بعد سيُردّ عند الباب — فيُقال له ذلك
             * على الزرّ لا بعد الضغط عليه.
             */
            'taxInvoice' => [
                'registered' => Demo::vatSettings()['number'] !== '',
                'ready' => ShopIdentity::confirmed(Business::find(Demo::bid())),
            ],
            /*
             * طلبُ تقييم Google — ويُعرض حين يعمل وحدَه.
             *
             * الشرطان يُقاسان في الخادم لا في الشاشة: الحالةُ بعد التسليم،
             * وفرعُ الطلب مربوطٌ بملفّه. وزرٌّ يُعرض ثمّ يردّ «اربط فرعك
             * أوّلًا» بابٌ معروضٌ لا يُفتح.
             */
            // قطعُ البوتيك في الطلب — ليُسأل عن كلٍّ منها عند الإلغاء وبعده. انظر `BoutiqueDues::piecesOf`
            'boutiquePieces' => BoutiqueAccess::pieces($this->boutiquePieces($number), auth()->user()),
            // وبنودُ البوتيك التي حملتها ورقة — مرتجعُها إشعارٌ مرتبطٌ بها. انظر `BoutiqueReturns`
            'boutiqueReturns' => $this->boutiqueReturns($number),
            'googleReview' => $this->googleReviewState($number),
            /*
             * ورأيُ الزبون لموقع المتجر — بابٌ آخر غير Google.
             *
             * ذاك يُخرج الزبونَ إلى ملفٍّ عامٍّ لا يملك التاجر ما يُكتب فيه،
             * وهذا يُدخل الرأيَ إلى شاشته معلَّقًا ليقرأه ويأذن. فيُعرضان
             * معًا وباسمين مختلفين — انظر `OrderDetailController::reviewInvite`.
             */
            'storeReview' => $this->reviewInviteState($number),
            /*
             * إبلاغُ الزبون بحالة طلبه يدويًّا — طريقٌ لا يمرّ بميتا.
             *
             * ويبقى معروضًا ولو عمل المُرسِلُ الآليّ: الآليُّ يُوقَف بحظرٍ
             * أو بقالبٍ لم يُعتمَد أو بحصّةٍ نفدت، وفي كلٍّ منها يبقى الزبون
             * بلا خبر. واليدُ آخرُ ما يبقى حين تسقط الأتمتة.
             */
            /*
             * أيُّ سندِ تسليمٍ يُعرض: الشريطُ لطلب موقعٍ في متجرٍ فُتح له، وA4
             * لكلّ ما سواه — والجوابُ نفسُه الذي يسأله بابُ الشريط
             * (`DeliveryPaper::paperFor`)، فلا يُعرض زرٌّ يُردّ صاحبُه.
             */
            /*
             * و«قبض عند التسليم» — لطلبٍ آجلٍ بقي عليه شيء (`CollectOnDelivery`).
             * ويُعرض معه سببُ ردّه إن لم يكن لهذا الموظّف أن يقبضه، فلا يُضغط زرٌّ يُردّ.
             */
            'collectOnDelivery' => ($cod = \App\Support\CollectOnDelivery::offer(
                $model = Order::where('business_id', Demo::bid())->where('is_held', false)->where('number', $number)->first(),
                $order['pay_state'] ?? null,
                auth()->user(),
            )) === null ? null : $cod + \App\Support\CollectOnDelivery::options((int) $model->business_id),
            'deliveryNote' => DeliveryPaper::paperFor(
                Order::where('business_id', Demo::bid())->where('number', $number)->first()
            ),
            'statusNotice' => OrderNotice::state(
                Order::where('business_id', Demo::bid())
                    ->where('is_held', false)->where('number', $number)->first()
            ),
            /*
             * والورقةُ إلى جانب التفاصيل — HTML لا PDF.
             *
             * الشاشةُ قسمان: ما يقوله النظام عن الطلب، وما ستراه الجهةُ التي
             * تستلم ورقتَه. ومن يراجع فاتورةً أمام زبونٍ يحتاج الاثنين في
             * نظرةٍ واحدة لا في تبديلٍ بين نافذتين.
             *
             * ورسمُها HTML لا PDF عن قصد: لا شريطَ قارئٍ من المتصفّح فوقها،
             * ولا محرّكَ طباعةٍ يُشغَّل لمن جاء يقرأ حالةَ طلب — والرسمُ
             * نصًّا جزءٌ يسير من ثمن توليد ملفّ.
             *
             * ووصفتُها من `PdfController::saleHtml` نفسِها التي تُطبع، فلا
             * تفترق المعروضةُ عن المطبوعة.
             */
            'paper' => $this->orderPaper($number),
            /*
             * أيُصحَّح **متنُ** الفاتورة من هنا — وإن لم يُصحَّح فلمَ.
             *
             * وشرطاه اللذان يقيسهما الخادم عند الكتابة نفسِهما: صلاحيةٌ باسمها
             * (`order.edit`)، ويومُ البيع لم ينتهِ (`OrderCorrection::assertSameDay`).
             * فما تقوله الشاشة قبل الضغط هو ما سيقوله الردُّ بعده.
             *
             * ويفترق جوابُ المانعين: من لا يملك الصلاحية لا يُعرض له الزرّ —
             * بابٌ لا يُعرض خيرٌ من بابٍ يُعرض ثمّ يُقال لصاحبه «ليست لك». ومن
             * يملكها وانتهى يومُ فاتورته يراه معطَّلًا بسببه مكتوبًا عليه: هذا
             * حدٌّ زمنيّ يعرفه غدًا ويُقدّر له، لا رفضٌ لشخصه.
             */
            'invoiceEdit' => $invoiceEdit,
            /*
             * أهذا الطلب من الفرع الذي تقف عليه — وإن لم يكن، فمن أيّ فرع.
             *
             * الصفحةُ تُفتح لطلبات المتجر كلِّها عمدًا: يصلها التاجرُ من
             * البحث العامّ، ومن التنبيهات، ومن صفحة العميل — وكلُّها لا
             * تُرشِّح بالفرع. فإغلاقُها كان سيقطع تلك الطرق الأربعة.
             *
             * لكنّ **الأفعال** تتبع الفرع (`OrderDetailController::find`):
             * فكانت الصفحة تُفتح كاملةً بأزرارها، ويضغط التاجرُ «جاهز» أو
             * «إرسال» فتُردّ صفحةُ ٤٠٤ بلا كلمة. وهذا ما تقيسه الشاشةُ الآن
             * لتقوله قبل الضغط بدل أن تُظهره بعده.
             */
            'otherBranch' => $this->orderOtherBranch($number),
        ]);
    }

    /**
     * فرعُ الطلب حين لا يكون فرعَك — و`null` حين يكون.
     *
     * @return array{id: int, name: string}|null
     */
    private function orderOtherBranch(string $number): ?array
    {
        $here = Demo::currentBranchId();

        if (! $here) {
            // «كل الفروع» يرى المتجر كلَّه ويتصرّف فيه — لا قفل
            return null;
        }

        $order = Order::where('business_id', Demo::bid())
            ->where('is_held', false)->where('number', $number)->first();

        if (! $order || (int) $order->branch_id === (int) $here || ! $order->branch_id) {
            return null;
        }

        $branch = Branch::where('business_id', Demo::bid())->find($order->branch_id);

        return $branch ? ['id' => (int) $branch->id, 'name' => (string) $branch->name] : null;
    }

    /**
     * حالُ تصحيح الفاتورة لهذا الطلب.
     *
     * @return array{can: bool, reason: ?string}
     */
    private function invoiceEditState(string $number): array
    {
        if (! auth()->user()?->may('order.edit')) {
            return ['can' => false, 'reason' => null];
        }

        /*
         * وبالفرع كما يقرؤه `OrderEditController::find`: طلبُ فرعٍ آخر لا
         * يُصحَّح، فلا يُعرض له قلم. وسببُ المنع هنا ليس «انتهى اليوم» —
         * هو الفرع، وتقوله لافتةُ الصفحة كلِّها لا هذا الزرّ وحده.
         */
        $order = Order::where('business_id', Demo::bid())
            ->where('is_held', false)
            ->when(Demo::currentBranchId(), fn ($w) => $w->where('branch_id', Demo::currentBranchId()))
            ->where('number', $number)->first();

        $soldOn = $order?->ordered_at ?? $order?->created_at;

        // فاتورةٌ بلا تاريخٍ أصلًا لا يُقاس عليها يوم — ولا يُعرض لها زرّ
        if (! $soldOn) {
            return ['can' => false, 'reason' => null];
        }

        // والملغاةُ لا تُصحَّح — والخادمُ يردّها (`OrderCorrection::lockOrder`)
        if ($order->status === Order::CANCELLED) {
            return ['can' => false, 'reason' => __('الفاتورة ملغاة — لا تُعدَّل.')];
        }

        return Carbon::parse($soldOn)->isSameDay(now())
            ? ['can' => true, 'reason' => null]
            : ['can' => false, 'reason' => __('تعديل الفاتورة — انتهى يومها')];
    }

    /**
     * ورقةُ الطلب للعرض — أو `null` لطلبٍ لا صفَّ له.
     *
     * @return array{html: string, size: string}|null
     */
    private function orderPaper(string $number): ?array
    {
        $order = Order::where('business_id', Demo::bid())
            ->where('number', $number)->with('items')->first();

        if (! $order) {
            return null;
        }

        $paper = PdfController::saleHtml((int) Demo::bid(), $order);

        return ['html' => $paper['html'], 'size' => $paper['paper']];
    }

    /**
     * حالُ طلب التقييم لهذا الطلب — ولمَ لا يُعرض إن لم يُعرض.
     *
     * @return array{show:bool, reason:?string, requestedAt:?string}
     */
    private function googleReviewState(string $number): array
    {
        $order = Order::where('business_id', Demo::bid())
            ->where('is_held', false)->where('number', $number)->first();

        if (! $order) {
            return ['show' => false, 'reason' => null, 'requestedAt' => null];
        }

        $delivered = OrderStatus::fulfilled($order->status);

        $branch = $order->branch_id
            ? Branch::where('business_id', Demo::bid())->find($order->branch_id)
            : null;

        $linked = $branch !== null && BranchGoogle::for($branch) !== null;

        return [
            'show' => $delivered && $linked,
            /* ولا يُقال «غير مربوط» قبل التسليم: سببٌ واحدٌ يكفي، وهو الأقرب */
            'reason' => $delivered && ! $linked ? __('اربط فرع هذا الطلب بخرائط Google أوّلًا.') : null,
            'requestedAt' => optional($order->review_request_sent_at)->toIso8601String(),
        ];
    }

    /**
     * حالُ دعوةِ الرأي لهذا الطلب — و«كُتب» تُقرأ من التقييم لا من ختمٍ.
     *
     * ولا ختمَ «طُلب» هنا خلافًا لطلب Google: ذاك يخرج إلى ملفٍّ لا نراه،
     * فلا نعرف عنه إلا أنّ التاجر أعدّ رسالته. وهذا يعود إلينا — فالخبرُ
     * الصادق أنّ الرأي **وصل**، لا أنّ الدعوة جُهِّزت.
     *
     * @return array{show:bool, reason:?string, written:bool}
     */
    private function reviewInviteState(string $number): array
    {
        $order = Order::where('business_id', Demo::bid())
            ->where('is_held', false)->where('number', $number)->first();

        $written = ReviewInvite::written($order);

        return [
            'show' => ReviewInvite::eligible($order) && ! $written,
            /* وقبل التسليم لا يُقال شيء: لا زرَّ ولا سبب — السؤالُ لم يحِن */
            'reason' => $written ? __('وصل رأيه — في تقييمات العملاء') : null,
            'written' => $written,
        ];
    }

    /* ------------------------------ العملاء ------------------------------ */

    public function customersShow(string $id): Response
    {
        $customer = Demo::customer($id);
        abort_if(empty($customer), 404);

        $flags = \App\Support\CustomerFlags::settings(Demo::bid());

        return Inertia::render('Admin/Customers/Show', [
            'customer' => $customer,
            // ما تُظهره الشاشةُ من «معلومات داخلية» — المُطفأ يُخفى ولا يُمحى
            'customerFlags' => [
                'alerts' => \App\Support\CustomerFlags::on($flags, \App\Support\CustomerFlags::ALERTS),
                'blocking' => \App\Support\CustomerFlags::on($flags, \App\Support\CustomerFlags::BLOCKING),
                'birthdays' => \App\Support\CustomerFlags::on($flags, \App\Support\CustomerFlags::BIRTHDAYS),
            ],
            /*
             * سجلُّ مشترياته — من سجلّ عمليات البيع نفسه (`SalesRegister`): طلبُ
             * الموقع وبيعةُ الصندوق والفاتورةُ المستقلّة، بحال سدادها، والطلبُ
             * الذي غطّته فاتورةٌ صفٌّ واحد برقمها. ومجموعُه رقمُه في القائمة.
             */
            'history' => \App\Support\Lists\SalesRegister::customerRows((int) Demo::bid(), (int) $id),
            'historyTotals' => \App\Support\Lists\SalesRegister::customerTotals((int) Demo::bid(), (int) $id),
            // وسجلُّ تحصيلاته — كلُّ دفعةٍ ببابها ومستندها، والرابطُ المستقلّ رصيدٌ لا شراء
            'collections' => $collections = \App\Support\CustomerCollections::rows((int) Demo::bid(), (int) $id),
            // المقبوضُ فعلًا، والشيكاتُ تحت التحصيل بجواره لا فيه
            'collectionTotals' => [
                'received' => \App\Support\CustomerCollections::received($collections),
                'pending' => \App\Support\CustomerCollections::pending($collections),
            ],
            // الافتراضي أولًا ثم الأقدم — ترتيب ثابت لا يقفز بين التحميلات
            'addresses' => CustomerAddress::where('customer_id', $id)
                ->orderByDesc('is_default')->orderBy('id')->get()
                ->map(fn ($a) => [
                    'id' => $a->id,
                    'label' => $a->label,
                    'city' => $a->city,
                    'area' => $a->area,
                    'street' => $a->street,
                    'is_default' => $a->is_default,
                ])->all(),
            // للتعديل: الفرع يُختار من فروع هذا النشاط لا من قائمةٍ مفتوحة
            'branches' => Demo::branches(),
            // «طلب دفعة» — رابطُ دفعٍ بمبلغٍ حرٍّ لهذا العميل، وروابطُه السابقة
            'paymentLinks' => \App\Support\PaymentLinks::panel((int) Demo::bid(), fn ($q) => $q->where('customer_id', (int) $id)),
            /*
             * سجلُّ نقاط الولاء — آخرُ خمسين حركةً بمصدرها: فاتورةٌ سُدّدت برابط
             * (`InvoiceLoyalty`)، أو طلبُ صندوق، أو يدٌ في ملفّ العميل. والرصيدُ بعد
             * كلٍّ منها كما كُتب لحظتَها، لا محسوبًا هنا.
             */
            'pointHistory' => \App\Models\PointTransaction::where('business_id', Demo::bid())->where('customer_id', (int) $id)
                ->with(['invoice:id,number', 'order:id,number'])->latest('id')->limit(50)->get()
                ->map(fn ($p) => [
                    'id' => $p->id,
                    'type' => $p->type,
                    'points' => (int) $p->points,
                    'balance_after' => (int) $p->balance_after,
                    'note' => $p->note,
                    'at' => $p->created_at?->format('Y-m-d H:i'),
                    'invoice' => $p->invoice ? ['id' => $p->invoice->id, 'number' => $p->invoice->number] : null,
                    'order' => $p->order?->number,
                ])->all(),
        ] + array_filter([
            // قسمُ «بوابة العميل» — لمتجر سعود ومن يعمل على البوابة وحدهم
            'portalCustomer' => RibbonPortalController::panelFor(auth()->user(), (int) $id),
        ]));
    }

    /* ----------------------------- الموظفون ----------------------------- */

    public function employeesIndex(): Response
    {
        return Inertia::render('Admin/Employees/Index', $this->employeesData() + [
            // ومحادثاتُ واتساب لعدّة موظّفين — لمن يمنحها وحده، وإلّا لا شيء
            'inboxAccess' => EmployeeController::inboxRoster(),
        ]);
    }

    /**
     * بيانات قسم الموظفين — تُقرأ من موضعين: صفحتها المستقلّة، ولوحة
     * الإعدادات حيث يُفتح القسم مكانها. وهي هنا مرّةً واحدة فلا تفترق النسختان.
     *
     * @return array<string, mixed>
     */
    private function employeesData(): array
    {
        $bid = Demo::bid();
        // كم موظفًا يشغل كل مسمّى — عمود «الاستخدام» في تبويب الوظائف
        $usage = User::where('business_id', $bid)
            ->selectRaw('job_title, COUNT(*) as c')->groupBy('job_title')->pluck('c', 'job_title');

        return [
            'employees' => Demo::employees(),
            'jobTitles' => JobTitle::where('business_id', $bid)->orderBy('name')->get()
                ->map(fn ($t) => [
                    'id' => $t->id,
                    'name' => $t->name,
                    'role' => $t->role,
                    'roleLabel' => Roles::label($t->role),
                    'description' => $t->description,
                    'usage' => (int) ($usage[$t->name] ?? 0),
                ])->all(),
        ];
    }

    public function employeesCreate(): Response
    {
        return Inertia::render('Admin/Employees/Create', [
            'branches' => Demo::branches(),
            'branchOptions' => Branch::where('business_id', Demo::bid())
                ->orderBy('id')->get(['id', 'name'])
                ->map(fn ($b) => ['value' => $b->id, 'label' => $b->name])->values()->all(),
            'jobTitles' => self::jobTitles(),
            'currentBranchName' => Demo::currentBranchName(),
            // والكلمةُ الأولى يُصدرها صاحبُ النشاط وحده — انظر `PasswordPolicy`
            'may_set_password' => PasswordPolicy::issuesFirst(auth()->user()),
            'sections' => Permissions::sectionLabels(),
            // وأفعالُ البوتيكات لمحلٍّ يُؤويها وحده — عرضٌ لا نزع (`Permissions::actionLabelsFor`)
            'actions' => Permissions::actionLabelsFor(auth()->user()?->business),
            'actionHints' => Permissions::actionHints(),
            /*
             * وما يملك الفاعلُ منحَه — تُعطَّل سواه ولا تُرفع من الشاشة.
             *
             * إخفاؤها كان سيجعل بطاقةَ موظّفٍ قائم تُخفي صلاحيةً يملكها
             * بالفعل؛ وعرضُها بلا تمييزٍ كان يَعِد بما يُردّ عند الحفظ
             * بصفحة ٤٠٣ تمحو النموذج. فتُعرض معطَّلةً بسببها مكتوبًا.
             */
            'grantable' => Permissions::grantable(auth()->user()),
            'blockedTitles' => self::blockedJobTitles(),
            // ما تفتحه كلُّ وظيفة — تقرؤها الشاشةُ حين يُختار «اتبع صلاحيات الوظيفة»
            'titleGrants' => Permissions::titleGrants(Demo::bid()),
            // ومن لا يقرأ الرواتب لا تُرسم له حقولُها — انظر EmployeeController
            'may_read_payroll' => (bool) auth()->user()?->may(Permissions::PAYROLL_VIEW),
            // ومحادثاتُ واتساب: لا شيءَ افتراضًا، ويمنحها صاحبُ النشاط وحده
            'inbox' => EmployeeController::inboxField(null),
            'dashboardMoney' => EmployeeController::moneyField(null),
        ]);
    }

    /**
     * وظائفُ لا يُسندها هذا الفاعل — دورُها يحمل ما لا يملكه.
     *
     * والقائمةُ كانت تعرضها كلَّها: يختار المحاسبُ «بائعًا» ويملأ النموذج
     * ويحفظ، فتُردّ صفحةُ ٤٠٣ — لأنّ دور البائع يفتح «المنتجات» و«لوحة
     * التجهيز» وهو لا يملكهما. ولا شيء في الشاشة كان يقول ذلك قبل الضغط.
     *
     * @return list<string>
     */
    private static function blockedJobTitles(): array
    {
        $actor = auth()->user();

        return JobTitle::where('business_id', Demo::bid())->orderBy('name')->get()
            ->reject(fn ($t) => Permissions::mayAssignRole($actor, $t->role))
            ->pluck('name')->values()->all();
    }

    public function employeesShow(string $id): Response
    {
        $employee = Demo::employee($id);
        abort_if(empty($employee), 404);

        // والصفُّ نفسُه لا بطاقتُه: `allows` و`may` تُسألان على النموذج
        $user = User::where('business_id', Demo::bid())->find((int) $id);

        return Inertia::render('Admin/Employees/Show', [
            'employee' => $employee,
            'orderCount' => Demo::employeeOrderCount($id),
            'salesSeries' => Demo::employeeSalesSeries($id),
            // سجل نشاط حقيقي من ActivityLog — القالب القديم كان يعرض قائمة
            // مكتوبة يدويًا («أتمّ طلب بيع بقيمة 45.000») لا تخص أحدًا.
            'activities' => Demo::userActivities((int) $id, 20),
            /*
             * ═══ صلاحياتُه هو — لا قائمةٌ مكتوبةٌ باليد ═══
             *
             * كانت هنا عشرةُ أسطرٍ ثابتة تُعرض لكلّ موظّفٍ على حدة: «فتح نقطة
             * البيع: نعم»، «إلغاء طلب: لا»… لا تُقرأ من صفّه ولا تتغيّر
             * بتغيّره. فيفتح صاحبُ النشاط بطاقةَ موظّفٍ يملك «الرواتب
             * والموظفين» فيقرأ «إدارة الموظفين: لا» ويطمئنّ.
             *
             * وتقريرُ أمانٍ كاذب أسوأ من غياب التقرير: من لا يجد شاشةً يذهب
             * ليتحقّق، ومن يجدها تكذب لا يذهب.
             *
             * ويُقرأ بـ`allows` و`may` أنفسِهما اللتين يسأل بهما الحارس —
             * فلا تفترق الشاشةُ عن الباب.
             */
            'permissions' => collect(Permissions::sectionLabels())
                ->filter(fn ($label, $key) => $user?->allows($key))
                ->merge(
                    collect(Permissions::actionLabels())
                        ->filter(fn ($label, $key) => $user?->may($key))
                )
                ->values()->all(),
            // و«يتبع وظيفته» أو «مخصَّصة بيد» — الفرقُ يُقال لا يُخمَّن
            'permissions_are_manual' => is_array($user?->permissions),
            /*
             * وأزرارُ «تعطيل» و«إعادة تعيين كلمة المرور» و«تعديل» تُرسم على
             * هذا لا على الأمنيات.
             *
             * الحارسُ يردّ من يمسّ حسابًا يفتح أكثر ممّا يفتح، والشاشةُ كانت
             * ترسمها للجميع — فيضغطها الموظّف فيُردّ بـ٤٠٣ لا يقول شيئًا.
             * وبابٌ معروضٌ لا يُفتح أسوأ من بابٍ لا يُعرض.
             */
            'may_touch' => $user !== null && Permissions::mayTouch(auth()->user(), $user),
            // وكلمةُ المرور لصاحب النشاط وحده — انظر `PasswordPolicy`
            'may_reset_password' => $user !== null && PasswordPolicy::resets(auth()->user(), $user),
        ]);
    }

    /** مسمّيات الوظائف المعرّفة للنشاط */
    private static function jobTitles(): array
    {
        return JobTitle::where('business_id', Demo::bid())->orderBy('name')->pluck('name')->all();
    }

    /* ------------------------------ المخزون ------------------------------ */

    public function inventoryIndex(): Response
    {
        $request = request();
        $all = Demo::inventory();
        // البحثُ والحالةُ والترتيبُ على الخادم — والتصديرُ يقرأ الصفوفَ نفسَها كلَّها
        $page = InMemory::page(InventoryList::rows($request, $all), $request, 25);

        return Inertia::render('Admin/Inventory/Index', [
            'inventory' => $page->items(),
            'pagination' => Pagination::meta($page),
            'filters' => [
                'q' => Search::term($request),
                'stock' => InventoryList::status($request),
                'sort' => in_array($request->query('sort'), InventoryList::SORTS, true) ? $request->query('sort') : null,
                'dir' => $request->query('dir') === 'asc' ? 'asc' : 'desc',
            ],
            'sorts' => InventoryList::SORTS,
            // عددُ الأصناف وقيمتُها في الترويسة للمخزن كلِّه لا لما رُشّح — كما كانا
            'summary' => [
                'count' => count($all),
                'value' => round(array_sum(array_column($all, 'value')), 3),
            ],
            /*
             * وما قيدَ النقل بين الفروع — خرج من رفّ المصدر ولم يدخل رفَّ المستلم.
             *
             * ليس في الصفوف ولا في القيمة أعلاه (هي ما على الرفوف)، فيُقال
             * وحده: مخزونُ النشاط = ما على الرفوف + ما قيدَ النقل (`BranchTransfers`).
             */
            'inTransit' => \App\Support\BranchTransfers::inTransit(Demo::bid()),
            'branches' => Demo::branches(),
            'currentBranchId' => Demo::currentBranchId(),
        ]);
    }

    /* ----------------------- المورّدون وأوامر الشراء ----------------------- */

    public function suppliersIndex(): Response
    {
        $request = request();
        $all = Demo::suppliers();
        // «كل الفترات» افتراضًا كما كانت البطاقات «منذ البداية»
        $period = ReportingPeriod::fromQuery($request->query(), 'all');
        $page = InMemory::page(SuppliersList::rows($request, $all), $request, 25);

        return Inertia::render('Admin/Suppliers/Index', [
            'suppliers' => $page->items(),
            'pagination' => Pagination::meta($page),
            'filters' => [
                'q' => Search::term($request),
                'sort' => in_array($request->query('sort'), SuppliersList::SORTS, true) ? $request->query('sort') : null,
                'dir' => $request->query('dir') === 'asc' ? 'asc' : 'desc',
            ] + $period->params(),
            'sorts' => SuppliersList::SORTS,
            // البطاقاتُ للمورّدين كلِّهم لا لصفحةٍ منهم
            'summary' => self::suppliersSummary($all, $period),
            'period' => $period->screen(Demo::bid()),
        ]);
    }

    /**
     * بطاقاتُ المورّدين: عددُهم رصيدٌ حاليّ، وأوامرُ الشراء ومن لديهم أوامر نشاطُ الفترة.
     *
     * «كل الفترات» من عدّاد المورّد نفسِه كما كان (`Demo::suppliers`)؛ وغيرُها
     * أوامرُ شراءٍ تاريخُها في الفترة (`ordered_at`) — عامّةٌ لكلّ تاجر، لا من
     * مشتريات سعود الخاصّة.
     *
     * @param  array<int, array<string, mixed>>  $all
     * @return array{count: int, withOrders: int, orders: int}
     */
    private static function suppliersSummary(array $all, ReportingPeriod $period): array
    {
        if ($period->start === null && $period->end === null) {
            return [
                'count' => count($all),
                'withOrders' => count(array_filter($all, fn ($s) => $s['orders_count'] > 0)),
                'orders' => array_sum(array_column($all, 'orders_count')),
            ];
        }

        $orders = $period->bound(PurchaseOrder::where('business_id', Demo::bid())->whereNotNull('supplier_id'), 'ordered_at', date: true);

        return [
            'count' => count($all),
            'withOrders' => (int) (clone $orders)->distinct()->count('supplier_id'),
            'orders' => (int) $orders->count(),
        ];
    }

    /*
     * أوامر الشراء انتقلت إلى PurchaseOrderController::index.
     *
     * صار للقسم ثلاث شاشات — القائمة والسندات والأوامر — ولكلٍّ منها كتابة،
     * فلم تعد صفحةَ عرضٍ تُقدَّم من هنا.
     */

    /**
     * شاشةُ أمر شراء جديد.
     *
     * وما يصلها من المتجر وحده: المورّدون والفروع والأصناف. ونسبةُ الضريبة
     * من إعدادات المتجر لا رقمًا مكتوبًا في الشاشة — من أطفأها لا يرى
     * ضريبةً تُضاف إلى أوامره.
     */
    public function purchasesCreate(Request $request): Response
    {
        $bid = auth()->user()->business_id ?? Demo::bid();

        return Inertia::render('Admin/Purchases/Create', [
            'suppliers' => Demo::suppliers(),
            'products' => Demo::products(),
            'reorderSuggestions' => Demo::reorderSuggestions(),
            'branches' => Demo::branches(),
            'currentBranchId' => Demo::currentBranchId(),
            // القدوم من شاشة إعادة الطلب يملأ الأصناف المقترحة مسبقًا
            'fromReorder' => $request->query('from') === 'reorder',
            'today' => now()->toDateString(),
            /*
             * ونسبةُ الضريبة تُرسل ليحسب المتصفّح ما يحسبه الخادم — والخادمُ
             * يعيد قراءتها من الإعدادات على كلّ حفظ، فما يُرسل لا يُصدَّق.
             */
            'taxRate' => PurchaseOrderTotals::taxRateFor($bid),
            /*
             * ومفتاحُ النموذج يُولَّد عند الخادم لا عند المتصفّح: صفحةٌ تُفتح
             * مرّةً لها مفتاحٌ واحد، فضغطتان عليه أمرٌ واحد. ولو وُلّد في
             * المتصفّح لأمكن تبديلُه بضغطة تحديث.
             */
            'formToken' => (string) Str::uuid(),
            /*
             * ووحداتُ الشراء تُقرأ ممّا اشترى به المتجر — انظر `PurchaseUnits`.
             *
             * ورأسُ القائمة هو ما يُفتح به الحقل، فلا يُرسل «الافتراضيُّ»
             * حقلًا ثانيًا يقول ما تقوله القائمةُ نفسها.
             */
            'units' => PurchaseUnits::forBusiness($bid),
            // ومورّدٌ أُضيف من هذه الشاشة نفسها — يُختار فور العودة إليها
            'newSupplierId' => $request->session()->get('new_supplier_id'),
            /*
             * ═══ المورّدُ الافتراضيّ ═══
             *
             * أكثرُ المحلّات تشتري من مورّدٍ واحد أكثرَ من غيره — مزرعةٌ
             * تُورّد الورد أسبوعيًّا. ويُتحقّق من صفّه عند كلّ قراءة، ومحلٌّ
             * له مورّدٌ واحد يُختار له وحدَه: قائمةٌ ذاتُ خيارٍ واحد ليست
             * خيارًا. انظر `PurchaseOrders::defaultSupplierId`.
             */
            'defaultSupplierId' => PurchaseOrders::defaultSupplierId($bid),
            /*
             * ووسائلُ السداد المنويّة من مالكها لا مكتوبةً في الشاشة.
             *
             * وهي **نيّةٌ لا حدث**: لا واحدةٌ منها تكتب قيدًا. والسدادُ
             * الفعليّ يقبل الصندوقَ أو البنك وحدهما، وبابُه سندُ المورّد
             * المعتمد — انظر `PurchaseOrders::METHODS`.
             */
            'methods' => PurchaseOrders::METHODS,
            'terms' => PurchaseOrders::TERMS,
            /*
             * ولغةُ الورقة من قالبها لا من لغة اللوحة: موظّفٌ يقرأ اللوحة
             * إنجليزيّةً يُرسل إلى مزرعةٍ محليّةٍ ورقةً عربيّة.
             */
            'documentLanguage' => InvoiceBranding::language($bid),
            /*
             * وهل يملك من يقرأ تبديلَ قالب الورقة؟ — يُقاس بقسم الإعدادات.
             *
             * ومن لا يملكه لا يُرسَم له زرُّ «تخصيص التصميم»: بابٌ معروضٌ
             * يردّ بـ٤٠٣ يُقرأ عطبًا في النظام لا منعًا.
             */
            'mayBrand' => (bool) auth()->user()?->allows('settings'),
        ]);
    }

    /* ------------------------- المالية والتقارير ------------------------- */

    /*
     * المالية انتقلت إلى App\Http\Controllers\Admin\Finance.
     *
     * صارت خمس شاشات على دفترٍ مزدوج لا شاشتين على جدول معاملات، ولكلٍّ منها
     * كتابةٌ تمرّ بـ`Ledger::post` — فلم تعد صفحاتِ عرضٍ تُقدَّم من هنا.
     */

    /*
     * التسويق انتقل إلى App\Http\Controllers\Admin\Marketing.
     *
     * صار ستّ أدوات تُفتح كلٌّ منها بعنوانها، لا صفحةً جامعة تُفتح فيها
     * الكوبونات ويُبحث عن الباقي.
     */

    /* ----------------------------- الإعدادات ----------------------------- */

    /**
     * فهرس التقارير — بابٌ واحد لما كان مبعثرًا في اثنتي عشرة شاشة.
     *
     * ولا يعرض إلا ما يفتحه صاحبه: `Reports::forUser` يرشّح بالصلاحية، فلا
     * يرى المحاسب بطاقةً تقوده إلى ٤٠٣. والقائمة الجانبية تُخفي ما لا يُملك
     * منذ البداية، فلولا الترشيح لافترق البابان على الشيء نفسه.
     *
     * ولا أرقامَ في رأسه.
     *
     * جُرّبت: أربعُ بطاقاتٍ ومخطّطُ فترة فوق البطاقات. وعلى محلٍّ لم يبِعْ
     * بعدُ هي أربعةُ أصفارٍ وخطٌّ مسطّح يملأ الشاشة قبل أن يصل صاحبُها إلى
     * تقاريره — ضجيجٌ يُبعد الأبواب لا رأسٌ يُعين. والأرقام لها صفحتها:
     * «ملخّص المبيعات» أوّلُ بطاقةٍ في الفهرس.
     */
    public function reportsIndex(): Response
    {
        return Inertia::render('Admin/Reports/Index', [
            'reports' => Reports::forUser(auth()->user()),
            'categories' => Reports::categoryLabels(),
        ]);
    }

    /**
     * ملخّص المبيعات — كلّه على فترةٍ واحدة يختارها التاجر.
     *
     * كانت البطاقات تجمع عمر المتجر كلّه والمخطّط يرسم السنة الجارية — رقمان
     * لفترتين في شاشةٍ واحدة. والفترة في الرابط لا في الجلسة: رابطٌ يُرسَل
     * أو يُحفَظ يفتح على ما فُتح عليه، ولا تتبدّل شاشة أحدٍ لأن آخر بدّلها.
     */
    public function reportsSales(Request $request): Response
    {
        // الحمولة من Support\Reports لا تُجمع هنا: الملفّات الثلاثة تقرأ
        // المصدر نفسه، فلا يخرج ملفٌّ بغير ما على الشاشة
        return Inertia::render('Admin/Reports/Sales', Reports::salesReport(
            Reports::period('sales', $request->query()), $request->query('channel'), $request->query('boutique'),
        ));
    }

    public function settingsIndex(Request $request): Response
    {
        $b = Business::find(Demo::bid());
        $section = $request->query('section');
        $section = is_string($section) ? $section : null;

        return Inertia::render('Admin/Settings/Index', [
            /*
             * والضريبةُ كما يحسبها النظامُ فعلًا (`Vat::enabled`) لا الصفُّ الخام:
             * متجرٌ قائمٌ بلا جوابٍ صريح يجبيها، فتُعرض مفعّلة — ولا يكتبها «مطفأة»
             * أوّلُ حفظٍ لقسم المالية وهو لا يقصد.
             */
            'settings' => ['vat_enabled' => Vat::enabled((int) Demo::bid()) ? '1' : '0'] + Demo::businessSettings(),
            /*
             * وأيُّ حقلٍ يخصّ أيَّ قسم — من مصدرها لا مكتوبةً في الشاشة.
             *
             * الشاشة ترسل حقولَ القسم المفتوح وحدها، فقائمةٌ ثانية هنا تنسى
             * المفتاحَ التالي — فيُرسَل مع كلّ حفظٍ كما كان، أو لا يُرسل أبدًا
             * فلا يُحفظ. انظر `SettingController::fieldsBySection`.
             */
            'settingsFields' => SettingController::fieldsBySection(),
            'business' => [
                'name' => $b?->name ?? '',
                'name_en' => $b?->name_en,
                'phone' => $b?->phone,
                'email' => $b?->email,
                'address' => $b?->address,
                'logo' => \App\Http\Controllers\SuperAdmin\PageController::logoUrl($b?->logo),
            ],
            /*
             * إعدادات الموقع والنطاق — انتقلت من «أدوات التسويق» إلى هنا.
             *
             * والنطاق إعدادُ متجرٍ لا أداةُ تسويق: يُكتب مرّةً عند التجهيز ثمّ
             * تقرؤه شاشة السيو ورابط «الموقع» في الترويسة. وكان يُطلب من
             * قسمٍ لا يفتحه إلا من يبحث عن الكوبونات.
             *
             * وتُرسل دائمًا لا عند طلب قسمها: ثمانية مفاتيح نصّية، وطلبُها
             * برحلةٍ إلى الخادم أغلى من إرسالها.
             */
            'site' => MarketingSettings::group(Demo::bid(), 'website'),
            /*
             * وحالُ حقول إتمام الطلب محسوبًا — لا مفاتيحَ خامًا تُفسَّر مرّتين.
             *
             * «الفراغ يعني ما كان» قاعدةٌ في `Store\CheckoutFields`؛ ولو
             * أُعيدت في الشاشة لَافترقتا يومًا، فرأى التاجرُ في الإعدادات
             * حالًا غيرَ الذي يبيع به متجرُه.
             */
            'fieldStates' => CheckoutFields::all(Demo::bid()),
            'fulfilments' => CheckoutFields::fulfilments(Demo::bid()),
            // وفروعُ المتجر الحيّة — لفرع طلبات الموقع وفرع الاستلام (`Store\StoreBranches`)
            'storeBranches' => StoreBranches::live(Demo::bid())->map(fn ($b) => ['id' => (int) $b->id, 'name' => (string) $b->name])->values(),
            // وأقسامُ الصفحة مرتَّبةً — تُحسب في الخادم كما تُقرأ في المتجر
            'pageSections' => StorePage::order(Demo::bid()),
            /*
             * أيصل البريدُ فعلًا؟ — الجوابُ فوق مفاتيحه لا بعد شهرٍ من صمتها.
             *
             * ثلاثةُ مفاتيح في «الإشعارات» تَعِد صراحةً: «يُرسل إلى بريد صاحب
             * النشاط»، «يصل آخر اليوم». وكلُّها يمرّ بـ`Mail::to(...)->send()`
             * — وهي تنجح بلا اعتراضٍ مهما كان المُرسِل. فمن كان `MAIL_MAILER`
             * عنده `log` كُتبت رسائلُه في ملفٍّ على الخادم ولم تغادره قطّ،
             * ولا خطأ، ولا سطرٌ في الشاشة: يظنّ التاجر أنّ ملخّصَه يصله كلّ
             * ليلة وهو لا يصل أحدًا.
             *
             * ومتجرٌ بلا بريدٍ مسجَّل كذلك: لا مُرسَلَ إليه أصلًا.
             *
             * ولا يُطفأ المفتاح ولا يُخفى — الإعدادُ اختيارُ صاحبه ويبقى
             * محفوظًا حتى يُضبط البريد. إنّما تُقال الحقيقةُ فوقه.
             */
            'mail' => [
                'deliverable' => Mailer::deliverable($b),
                'reason' => Mailer::reason($b),
            ],
            /*
             * ما يلزم بانيَ المتجر: عنوانُه المحجوز، والنطاق الذي يُبنى عليه،
             * والثيمات المتاحة. ولا يُخمَّن شيءٌ منها في الواجهة: النطاق
             * يتغيّر بالبيئة، والثيمات تُزاد — ونسخةٌ ثانية في الشاشة تفترق.
             */
            'store' => [
                // من `$b` نفسه لا من استعلامٍ ثانٍ: صفّان لمتجرٍ واحد يفترقان
                'slug' => $b?->site_slug,
                'domain' => Storefront::domain(),
                'themes' => Storefront::themeOptions(),
                'suggestion' => Storefront::suggest($b?->name ?? ''),
                /*
                 * العدّ يقول ما يُعرض فعلًا — لا كلَّ ما هو فعّال.
                 *
                 * كان يعدّ الفعّال وحده، وقد صار للعرض مفتاحُه. فتاجرٌ أخفى
                 * أصنافه كلَّها يقرأ «عندك ٤٠ صنفًا» ثمّ يفتح متجره فيجده
                 * خاليًا — والرقم الذي يطمئن أسوأ من رقمٍ لا يُعرض.
                 */
                'productCount' => Product::where('business_id', Demo::bid())
                    ->where('active', true)->where('published', true)->count(),
                'products' => Product::where('business_id', Demo::bid())
                    ->orderByDesc('published')->orderBy('name')
                    ->get(['id', 'name', 'image', 'active', 'published'])
                    ->map(fn ($p) => [
                        'id' => $p->id,
                        'name' => $p->name,
                        // الخام لا المقروء: الصورة البديلة من الإنترنت لا تُعرض بضاعةً
                        'image' => ProductImages::hasRealMain($p) ? $p->image : null,
                        'active' => (bool) $p->active,
                        'published' => (bool) $p->published,
                    ])->all(),
                /*
                 * الطريقُ المختار وأسعارُه — يُحسبان في الخادم لا في الشاشة.
                 *
                 * الاستنتاجُ لمن سبق الاختيار قاعدةٌ واحدة (انظر
                 * `Storefront::path`)، والسعرُ مصدرُه `config/storefront`.
                 * ونسخةٌ ثانية من أيّهما في الواجهة تفترق عند أوّل تبديل.
                 */
                'path' => $b ? Storefront::path($b) : '',
                'pricing' => Storefront::pricing(),
                /*
                 * وما يراه الزائرُ على العنوان الآن — لا ما يقوله مفتاحُ البسيطة.
                 *
                 * البطاقةُ هنا تضبط الصفحة البسيطة، والعنوانُ واحدٌ للطريقين:
                 * من بنى موقعه ونشره صار هو ما يُفتح. فكانت الشارةُ تقرأ
                 * `store_on` فتقول «غير منشور» ومتجرُه مفتوح، ويختفي زرُّ
                 * «افتح متجري» عن متجرٍ يعمل. انظر `Storefront::serves`.
                 */
                'serves' => $b ? Storefront::serves($b) : Storefront::SERVES_NONE,
                /*
                 * وجاهزيّةُ المتجر — تُحسب في الخادم لا في الشاشة.
                 *
                 * كلُّ صفٍّ يُقاس بالمصدر الذي يقرؤه المتجرُ فعلًا (انظر
                 * `Store\StoreReadiness`). ونسخةٌ ثانية من القاعدة في
                 * الواجهة تقول «تمّ» على ما لا أثرَ له — وقائمةٌ تكذب أسوأُ
                 * من لا قائمة.
                 */
                'readiness' => $b?->storefrontTheme() !== null
                    ? \App\Support\Store\StoreReadiness::steps($b)
                    : null,
                /*
                 * ومن لبس واجهةً خاصّة يُحرّر صفحتَه في محرّرها — لا هنا.
                 *
                 * و`omit` ليست قائمةَ ما يُخفى بل قائمةَ ما **لا تُرسله**
                 * هذه البطاقة: نموذجُ Inertia يلتقط قيمَه حين تُفتح الشاشة،
                 * فمقبضٌ مخفيٌّ يبقى في الحمولة يحمل ما كان قبل أن يُفتح
                 * المحرّر — ويكتب حفظُ رسمِ توصيلٍ فوق ما رتّبه في صفحته
                 * قبل دقيقة، بلا خطأٍ ولا رسالة. انظر `Store\PageEditor`.
                 */
                'themed' => $b?->storefrontTheme() !== null
                    ? ['omit' => \App\Support\Store\PageEditor::omitted()]
                    : null,
                /*
                 * وبوّابةُ الدفع — حالُها لا مفاتيحُها ولا نموذجُها.
                 *
                 * بيتُ المفاتيح «التطبيقات التكاملية ← Paymob» وحده. وهنا يُقال
                 * أمربوطةٌ هي، وأفي الموقع سلّةٌ تُستعمل فيها — انظر
                 * `Store\PaymobSettings::summary`.
                 */
                'gateway' => \App\Support\Store\PaymobSettings::summary(Demo::bid()),
                /*
                 * وهل في واجهته سلّةٌ وإتمامُ طلب؟ — تُفتح به بطاقةُ التوصيل.
                 *
                 * رسمُ التوصيل ومناطقُه وأوقاتُه يقرؤها إتمامُ الطلب وحده
                 * (`Store\WebCheckout`)، فلا تُعرض لمن موقعُه واتساب: مقبضٌ لا
                 * يُدير شيئًا أسوأ من غيابه.
                 */
                'checkout' => $b ? Commerce::checkout((int) $b->id) : false,
            ],
            /*
             * بطاقاتُ القوالب — من السجلّ لا مكتوبةً في الشاشة.
             *
             * يُضاف نوعٌ فيظهر في الإعدادات بلا لمس ملفّ الواجهة، وقائمةٌ
             * تُكتب باليد في الطرفين تنسى التاليَ دائمًا.
             */
            'templates' => DocumentTemplates::all(),
            /*
             * بريد الاستعادة — حالُه وحده، بلا رمزٍ ولا بصمة.
             *
             * ويُرسَل دائمًا لا عند طلب قسمه: أربعة حقول، وهو أوّل ما يجب أن
             * يراه صاحبُ حسابٍ لم يضبطه بعد.
             */
            'recovery' => RecoveryEmailController::view(auth()->user()),
            // القائمة الكاملة — تبويب «التنبيهات المرسلة» يعرضها بلا اختصار
            'notificationsAll' => Demo::allNotifications(),
            'customAlerts' => CustomAlert::where('business_id', Demo::bid())
                ->orderByDesc('id')->get()->map(fn ($a) => [
                    'id' => $a->id,
                    'type' => $a->type,
                    'message' => $a->message,
                    'section' => $a->section,
                    'metric' => $a->metric,
                    'operator' => $a->operator,
                    'threshold' => $a->threshold === null ? null : (float) $a->threshold,
                    'color' => $a->color,
                    'due_at' => optional($a->due_at)->format('Y-m-d\\TH:i'),
                    'active' => $a->active,
                ])->all(),
            'alertMetrics' => collect(CustomAlert::METRICS)
                ->map(fn ($m, $k) => ['key' => $k, 'label' => __($m['label']), 'unit' => $m['unit'], 'section' => $m['section']])
                ->values()->all(),
            'alertSections' => Permissions::sectionLabels(),
            /*
             * والاعتمادُ الثنائيّ: يُشعله صاحبُ النشاط وحده، ويُقال له كم موظّفًا
             * غيرَه يعتمد — مفتاحٌ يُشعل ولا أحدَ غيرُه يعتمد يُوقف تصحيحاته هو،
             * فيردّه الخادم (`SettingController::dualApprovalRefusal`) وتقوله الشاشة قبله.
             */
            'dualApproval' => [
                'owner' => Permissions::isOwner(auth()->user()),
                'others' => FinancialCorrections::approvers(Demo::bid(), auth()->id()),
            ],
            // قسم «صلاحيات الموظفين»: الموظفون الفعليون وحالة صلاحية كلٍّ منهم
            'staffPermissions' => User::where('business_id', Demo::bid())
                ->where('role', '!=', 'super_admin')->orderBy('name')->get()
                ->map(fn ($u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'job_title' => $u->job_title ?: $u->roleLabel(),
                    'manual' => $u->hasManualPermissions(),
                    'count' => count($u->permissions ?? []),
                ])->all(),

            /*
             * أقسام «النظام» تُفتح داخل هذه الصفحة كبقيّة الأقسام.
             *
             * والقسم المطلوب يأتي في الرابط (?section=branches) لا في المرساة،
             * لأن الخادم يحتاج أن يعرفه: بياناته تُحسب هنا. والمرساة لا تصل
             * إلى الخادم أصلًا.
             *
             * ولا تُحسب إلا لقسمها: فتحُ الإعدادات لا يجرّ معه جدول الفروع
             * ولا سجلّ النشاط، ولا يراهما إلا من قصدهما.
             */
            'section' => $section,
            ...$this->settingsSection($section, $request),
        ] + array_filter([
            // بطاقةُ «بوابة العملاء» — لمتجر سعود ولمن يديرها وحدهم
            'portalUrl' => \App\Support\RibbonPortal\Portal::mayManage($request->user()) ? route('admin.settings.portal.index') : null,
        ]));
    }

    /**
     * بيانات قسمٍ من أقسام «النظام» — أو لا شيء.
     *
     * وهي في الرابط لا في الذاكرة عمدًا: بعد إضافة فرعٍ يعود المستخدم بـback()
     * إلى العنوان نفسه بمعاملِه، فتُحسب البيانات ثانيةً ويبقى القسم مفتوحًا
     * على أحدث حال. ولو كانت في المرساة لعاد إلى لوحةٍ فارغة بعد كل حفظ.
     *
     * @return array<string, mixed>
     */
    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function renameKey(array $data, string $from, string $to): array
    {
        if (array_key_exists($from, $data)) {
            $data[$to] = $data[$from];
            unset($data[$from]);
        }

        return $data;
    }

    private function settingsSection(?string $section, Request $request): array
    {
        return match ($section) {
            'branches' => ['branches' => Demo::branches()],
            'employees' => $this->employeesData(),
            /*
             * الفروع تصل هنا بشكل خيارات (value/label) لا بشكل صفوف الجدول،
             * فتُسمّى باسمٍ آخر. ولولا ذلك لتصادمت مع `branches` في قسم الفروع
             * تصادمًا صامتًا: النوع واحد في TypeScript والحقول مختلفة، فيصير
             * الجدول صفوفًا فارغة بلا خطأٍ يُنبّه.
             */
            'devices' => $this->renameKey(
                DeviceController::panelData(),
                'branches',
                'branchOptions',
            ),
            'activity' => ActivityController::adminData($request),
            'trash' => TrashController::panelData(),
            /*
             * والأرشيفُ يُطلب بقسمه لا يُرسَل مع كلّ فتحةٍ للإعدادات.
             *
             * أربعةٌ وعشرون صفًّا واستعلامان لشاشةٍ لا يفتحها أكثرُ التجّار
             * في الشهر مرّة — والقاعدةُ هنا قاعدةُ `activity` و`trash`
             * نفسُها: ما يُقرأ من القاعدة يُطلب بقسمه.
             */
            // والسياساتُ المحاسبيّة الجديدة لمن يملك تبديلَها وحده — وإلّا قائمةٌ فارغة
            'policies' => ['accountingPolicies' => \App\Support\AccountingPolicies::panel((int) Demo::bid(), $request->user())],
            'backup' => [
                'archive' => BusinessArchiveController::panel(Demo::bid(), $request->user()),
                // وآخرُ نسخةٍ على الخادم وتكرارُها — من القرص لا من القاعدة
                'backups' => BackupController::panel(Demo::bid()),
            ],
            /*
             * الشجرة صلاحيتها «المالية» لا «الإعدادات».
             *
             * المسار هنا `admin.settings.index`، و`CheckAbility` يشتقّ القسم
             * من اسم المسار — فلولا هذا الفحص لقرأ كلُّ من يملك الإعدادات
             * أرصدةَ الدفتر وميزانَ المراجعة من بابٍ خلفيّ، وهو ما يُمنع منه
             * في `‎/finance/chart‎` نفسه. والأزرار بعدها ترفض بـ403: شاشةٌ
             * تُعرض ولا يعمل فيها شيء.
             */
            'chart' => $request->user()?->allows('finance')
                ? ChartController::panelData(Demo::bid())
                : [],
            default => [],
        };
    }
}
