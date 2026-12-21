<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\ImportBatch;
use App\Models\Product;
use App\Support\Activity;
use App\Support\BoutiqueHistory;
use App\Support\Demo;
use App\Support\Lists\ProductsList;
use App\Support\Pagination;
use App\Support\Permissions;
use App\Support\PlanLimits;
use App\Support\ProductImages;
use App\Support\Sort;
use App\Support\StockLedger;
use App\Support\Store\GiftCardProduct;
use App\Support\Store\WebsiteSoldOut;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ProductController extends Controller
{
    /**
     * ما يُرتَّب في قائمة المنتجات — مفتاح العمود في الواجهة → عمود القاعدة.
     *
     * والقسم ليس منها: اسمه في جدولٍ آخر، وترتيبه يلزمه ضمٌّ يُثقل استعلامًا
     * يُقرأ في كل فتحة. والهامش كذلك — يُحسب في الواجهة من السعر والتكلفة،
     * وحسابُه في القاعدة يُكرّر معادلته في مكانين تفترقان.
     */
    private const SORTS = ProductsList::SORTS;

    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    /**
     * القسم من أقسام هذا المتجر — لا من قائمةٍ مفتوحة.
     *
     * كان الحارس في الإجراء الجماعي وحده: `bulk` تردّ «قسم غير معروف»،
     * وإضافةُ منتجٍ واحد وتعديلُه يقبلان أيّ رقم. فقسمُ متجرٍ آخر يُكتب في
     * `category_id` كما وصل، ثمّ يُقرأ اسمُه بالضمّ فيظهر في قائمة المنتجات
     * وفي الملفّات وفي تقرير «المبيعات حسب القسم» — اسمٌ من متجر الجار على
     * شاشة صاحبه. ولا خطأ يُرفع، لأنّ الصفّ صحيحٌ في نفسه.
     *
     * وموضعٌ واحد للقاعدة كي لا يفترق البابان ثانيةً.
     */
    /**
     * البوتيكُ من بوتيكات هذا المتجر — أو لا شيء.
     *
     * ومن لا يُؤوي بوتيكاتٍ لا يُقبل منه الحقلُ أصلًا: `Rule::in([])` تردّ
     * كلَّ قيمة، فلا يُسند صنفٌ إلى بوتيكٍ في متجرٍ أُطفئ عنده البابُ.
     */
    /** `$keep` بوتيكُ الصنف اليوم — حفظُه بلا تغييرٍ ليس ربطًا جديدًا ببوتيكٍ مؤرشَف (`BoutiqueHistory::newLinkRefusal`) */
    private function boutiqueRule(?int $keep = null): array
    {
        return ['nullable', 'integer', Rule::exists('boutiques', 'id')->where('business_id', $this->bid()),
            function (string $attribute, mixed $value, \Closure $fail) use ($keep): void {
                if ($why = BoutiqueHistory::newLinkRefusal($this->bid(), $value, $keep)) {
                    $fail($why);
                }
            }];
    }

    /**
     * من يُسند الصنفَ إلى بوتيك أو ينزعه منه — بفعله (`Permissions::BOUTIQUE_PRODUCTS`).
     *
     * يغيّر لمن يُستحقّ ثمنُ ما يُباع بعده، فلا يكفيه قسمُ «المنتجات». وحفظةٌ تُبقي
     * الصنفَ على صاحبه تمرّ لكلّ أحد: من يُصحّح سعرًا لا يُسأل عن بوتيكٍ لم يمسّه.
     */
    private function assertMayAssignBoutique(mixed $before, mixed $after): void
    {
        $from = $before === null || $before === '' ? null : (int) $before;
        $to = $after === null || $after === '' ? null : (int) $after;

        if ($from !== $to && ! \App\Support\BoutiqueAccess::products(auth()->user())) {
            throw ValidationException::withMessages([
                'boutique_id' => __('ليس لديك صلاحية ربط المنتجات بالبوتيك أو فكّها.'),
            ]);
        }
    }

    private function categoryRule(): array
    {
        return ['nullable', 'integer', Rule::exists('categories', 'id')->where('business_id', $this->bid())];
    }

    /**
     * تغذية كميات لجداول اللوحة.
     *
     * كانت بطاقة «منتجات منخفضة المخزون» تتحدّث كل 15 ثانية بينما جدول
     * المنتجات تحتها مجمَّد على لقطة لحظة الفتح — فيقرأ التاجر «6 منتجات
     * منخفضة» وجدولًا يقول إن كل شيء متوفر.
     *
     * بإجمالي الشركة لا برصيد فرع، لأن هذا ما تعرضه هذه الجداول أصلًا.
     * تغذيةٌ تقيس غير ما عُرض تجعل الرقم يقفز بلا سبب ظاهر.
     */
    public function stockFeed()
    {
        $products = Product::where('business_id', $this->bid())
            ->orderBy('id')->get(['id', 'quantity', 'alert_qty', 'tracks_stock'])
            ->map(fn ($p) => [
                'id' => $p->id,
                'qty' => (int) $p->quantity,
                'stock_status' => $p->stock_status,
            ])->values();

        return response()->json([
            'products' => $products,
            'updated_at' => now()->format('H:i:s'),
        ]);
    }

    /** مصدر واحد لتحديد الفرع — كان مكرّرًا هنا وفي PosController بصياغتين */
    private function defaultBranchId(): ?int
    {
        return Demo::activeBranchId();
    }

    /** رمز منتج تلقائي فريد داخل النشاط: <بادئة المحلّ>-##### */
    private function generateSku(): string
    {
        $prefix = $this->skuPrefix();

        do {
            $sku = $prefix.'-'.str_pad((string) random_int(1, 99999), 5, '0', STR_PAD_LEFT);
        } while (Product::where('business_id', $this->bid())->where('sku', $sku)->exists());

        return $sku;
    }

    /**
     * بادئةُ الرمز — من المحلّ لا من «الورد».
     *
     * كانت `FLW` لكلّ متجر: محلُّ الذهب يطبع على بطاقة سوارٍ رمزًا يقول
     * «زهور»، ومخزنُ القطع كذلك. والرمزُ يُقرأ في الجرد وعلى الملصق وفي
     * ملفّ الاستيراد، فبادئةٌ تكذب تُربك من يقرؤها ولا يُصلحها أحد بعدُ.
     *
     * وتُقرأ على ترتيب: ما يكتبه المحلُّ اليوم، ثمّ حروفُ اسمه، ثمّ `SKU`.
     *
     *  · **ما يكتبه اليوم أولى ممّا نخترعه له.** فمتجرٌ رموزُه `FLW-` —
     *    مطبوعةً على رفوفه ومحفوظةً في جهاز مورّده — يبقى عليها. فالإصلاحُ
     *    لا يخلط بادئتين في متجرٍ واحد، ولا يمسّ رمزًا كُتب ولا باركودًا.
     *  · ثمّ حروفُ الاسم: `RIBBON` → `RIB`، و`Abaad Gold` → `AG`.
     *  · واسمٌ بلا حرفٍ لاتينيّ يأخذ `SKU` — حياديّةٌ تُقال خيرٌ من نسبةٍ
     *    كاذبة، والرمزُ يُطبع على ملصقٍ لا يقرأ العربيّة.
     */
    private function skuPrefix(): string
    {
        /*
         * وخمسون رمزًا آخرَ ما كُتب تكفي للحكم: القراءةُ تقع في كلّ إضافة،
         * ومتجرٌ فيه آلافُ الأصناف لا يُمسح جدولُه ليُعرف حرفان.
         */
        $seen = [];

        foreach (Product::where('business_id', $this->bid())
            ->whereNotNull('sku')->orderByDesc('id')->limit(50)->pluck('sku') as $sku) {
            if (preg_match('/^([A-Za-z]{2,5})-\d+$/', (string) $sku, $m)) {
                $p = strtoupper($m[1]);
                $seen[$p] = ($seen[$p] ?? 0) + 1;
            }
        }

        if ($seen !== []) {
            arsort($seen);

            return (string) array_key_first($seen);
        }

        $business = Business::find($this->bid());

        foreach ([$business?->name_en, $business?->name] as $name) {
            $letters = self::initials((string) $name);

            if ($letters !== null) {
                return $letters;
            }
        }

        return 'SKU';
    }

    /**
     * حرفان أو ثلاثة من اسمٍ — أو `null` إن لم يكن فيه لاتينيّ.
     *
     * واسمٌ من كلمةٍ واحدة يُؤخذ من أوّله (`RIBBON` → `RIB`)، ومن كلماتٍ
     * تُؤخذ أوائلُها (`Abaad Gold` → `AG`) — كما يختصر التاجرُ اسمَه بيده.
     */
    private static function initials(string $name): ?string
    {
        $words = array_values(array_filter(preg_split('/\s+/', trim($name)) ?: []));

        if (count($words) >= 2) {
            $letters = '';

            foreach ($words as $word) {
                if (preg_match('/[A-Za-z]/', $word, $m)) {
                    $letters .= strtoupper($m[0]);
                }

                if (strlen($letters) === 3) {
                    break;
                }
            }

            return strlen($letters) >= 2 ? $letters : null;
        }

        $latin = preg_replace('/[^A-Za-z]/', '', $words[0] ?? '');

        return strlen((string) $latin) >= 2 ? strtoupper(substr((string) $latin, 0, 3)) : null;
    }

    /** باركود تلقائي فريد (يشبه EAN-13): 628 + ١٠ أرقام */
    private function generateBarcode(): string
    {
        do {
            $barcode = '628'.str_pad((string) random_int(0, 9999999999), 10, '0', STR_PAD_LEFT);
        } while (Product::where('business_id', $this->bid())->where('barcode', $barcode)->exists());

        return $barcode;
    }

    public function index(Request $request)
    {
        // وبوتيكاتُه للعمود والمُرشِّح — فارغةٌ لمن لا بوتيكَ عنده فلا يُرسمان
        $boutiques = ProductsList::boutiques();

        // الاستعلامُ نفسُه الذي يقرؤه الملفّ — الشاشةُ ترقّمه والتصديرُ يقرؤه كلَّه
        $products = ProductsList::query($request, $boutiques)->paginate(12)->withQueryString()
            ->through(fn ($p) => ProductsList::row($p, $boutiques));

        return Inertia::render('Admin/Products/Index', [
            'products' => $products->items(),
            // والكميّةُ في التعديل السريع تسويةُ مخزون — تُعرض ولا تُحرَّر لمن لا يملكها (`quickUpdate`)
            'mayAdjustStock' => (bool) auth()->user()?->may(Permissions::STOCK_ADJUST),
            // الترقيم يبقى خادميًا: DataTable في وضعه الخادمي يقرأ هذه الحقول
            'pagination' => Pagination::meta($products),
            'categories' => Demo::categories(),
            'filters' => $request->only('q', 'category', 'status', 'stock', 'boutique')
                + Sort::params($request, self::SORTS),
            'boutiques' => $boutiques,
            'sorts' => Sort::keys(self::SORTS),
            // لاستيراد ملف: الكميات المستوردة يجب أن تُودَع في فرع محدّد،
            // وإلا اختلّ التوازن «مجموع الفروع = كمية المنتج»
            'branches' => Branch::where('business_id', $this->bid())
                ->orderBy('id')->get(['id', 'name']),
            'currentBranchId' => Demo::activeBranchId(),
            // زرّ التراجع لا يظهر إلا حين يكون له ما يتراجع عنه
            'lastImport' => ($batch = ImportBatch::lastUndoable($this->bid())) ? $batch->only(['file', 'added', 'updated', 'created_at']) + [
                // والتراجعُ عن كميّاتٍ حرّكها الملفّ تسويةُ مخزون — يُعطَّل لمن لا يملكها (`ProductImportExportController::undo`)
                'moves_stock' => collect($batch->payload['updated'] ?? [])->contains(
                    fn ($u) => (int) ($u['moved'] ?? 0) !== 0 || array_filter(array_map('intval', $u['deltas'] ?? [])) !== [],
                ),
            ] : null,
        ]);
    }

    public function store(Request $request)
    {
        $limits = ProductImages::uploadLimits();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'name_en' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            // والوصفُ الإنجليزيّ ما كتبه التاجرُ بيده — لا يُملأ ولا يُترجم (انظر `ProductDescription`)
            'description_en' => ['nullable', 'string'],
            // وأين يُعرض الوصف — غيرُ أين يُباع الصنف (`pos_enabled`/`published`)
            'description_pos_enabled' => ['nullable', 'boolean'],
            'description_web_enabled' => ['nullable', 'boolean'],
            // و«نفدت الكمية» في الموقع — لمن يرسمها موقعُه (`WebsiteSoldOut`)
            'website_sold_out' => ['nullable', 'boolean'],
            'category_id' => $this->categoryRule(),
            /*
             * وصاحبُ الصنف إن كان لبوتيك — ومن لا يُؤوي بوتيكاتٍ لا يُقبل منه.
             *
             * والقاعدةُ تُبنى في موضعٍ واحد (`boutiqueRule`): حقلٌ يُحرَس في
             * الإنشاء ويُنسى في التعديل يُسند صنفًا إلى بوتيكِ متجرٍ آخر
             * بتبديل رقمٍ في الطلب.
             */
            'boutique_id' => $this->boutiqueRule(),
            /*
             * الرمز والباركود فريدان داخل المتجر.
             *
             * صنفان بباركودٍ واحد يجعلان الماسح يختار أحدهما — فيُخصم من
             * صنفٍ ويبقى الآخر على الرفّ، ويظهر الفرق في الجرد بلا سبب.
             * والقيد في التحقّق لا في القاعدة: متاجر قائمة قد تحمل تكرارًا
             * اليوم، وقيدٌ في القاعدة يُسقط الهجرة على الإنتاج بدل أن يمنع
             * الخطأ القادم.
             */
            'sku' => ['nullable', 'string', 'max:100', Rule::unique('products', 'sku')->where('business_id', $this->bid())->whereNull('deleted_at')],
            'barcode' => ['nullable', 'string', 'max:100', Rule::unique('products', 'barcode')->where('business_id', $this->bid())->whereNull('deleted_at')],
            'price' => ['required', 'numeric', 'min:0'],
            'cost' => ['nullable', 'numeric', 'min:0'],
            'quantity' => ['nullable', 'integer', 'min:0'],
            'alert_qty' => ['nullable', 'integer', 'min:0'],
            /* مرتبطٌ بالمخزون أم لا — انظر Product::tracksStock */
            'tracks_stock' => ['nullable', 'boolean'],
            // نسبتان لا مبلغان: خصمٌ فوق المئة يجعل سطر الفاتورة سالبًا،
            // وضريبةٌ ٩٠٠٪ تُخرج فاتورةً بعشرة أضعاف ثمنها. كانا يُقبلان
            'tax' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'discount' => ['nullable', 'numeric', 'min:0', 'max:100'],
            /*
             * والصورُ كلُّها من هذه الشاشة — الرئيسيةُ في `image` وما معها في
             * `images` — فلا يُنشأ الصنفُ ثمّ يُفتح للتعديل ليُكمَل معرضُه.
             *
             * وحدُّ الملفّ حدُّ المعرض نفسه (`uploadLimits`): رقمٌ واحدٌ تقرؤه
             * الشاشةُ والبابان، فلا يقبل الإنشاءُ ما يردّه التعديل.
             */
            'image' => ['nullable', 'image', 'max:'.$limits['perFile']],
            'images' => ['nullable', 'array'],
            'images.*' => ['image', 'max:'.$limits['perFile']],
            // التركيب يُملأ مع المنتج لا بعده — انظر ProductCompositionController::draftRules
        ] + ProductCompositionController::draftRules($this->bid()),
            ['category_id.exists' => __('قسم غير معروف')]
            + array_fill_keys(['image.image', 'images.*.image'], __('الملفّ ليس صورة.'))
            + array_fill_keys(['image.max', 'images.*.max'], __('حجم الصورة يتجاوز :n ميغابايت.', ['n' => round($limits['perFile'] / 1024, 1)]))
            + ProductCompositionController::draftMessages());

        // مسوّدةُ التركيب ليست عمودًا في products؛ تُنحّى قبل الإنشاء وتُكتب بعده
        $composition = $data['composition'] ?? [];
        unset($data['composition']);

        // وإسنادُ صنفٍ جديد إلى بوتيكٍ فعلُه — لا يُمنح بقسم «المنتجات» وحده (`BoutiqueAccess::products`)
        $this->assertMayAssignBoutique(null, $data['boutique_id'] ?? null);

        /*
         * والصورُ بترتيبها: الرئيسيةُ أوّلًا ثمّ المعرض — كما تقرؤها الشاشاتُ كلُّها.
         *
         * والسقفُ يُقاس قبل أن يُكتب ملفّ: سادسةٌ تُردّ الطلبَ كلَّه برسالةٍ
         * تقول كم اختار، لا أن تُحفظ خمسٌ وتُطرح واحدةٌ لا يعرف أيّها.
         */
        $files = array_values(array_filter([$request->file('image'), ...array_values($request->file('images', []))]));
        unset($data['image'], $data['images']);

        if (count($files) > ProductImages::MAX) {
            throw ValidationException::withMessages([
                'images' => __('لا يحمل المنتج أكثر من :max صور — اخترتَ :got.', [
                    'max' => ProductImages::MAX, 'got' => count($files),
                ]),
            ]);
        }

        $data['business_id'] = $this->bid();
        PlanLimits::enforce(auth()->user()->business, 'products');
        // القيم الرقمية الفارغة → افتراضياتها (الأعمدة NOT NULL؛ الفراغ يُحوَّل إلى null فيفشل)
        $data['cost'] = $data['cost'] ?? 0;
        /*
         * والافتراضُ «مرتبط»: كلُّ ما سبق المفتاحَ كان بضاعة. ومن فكّ الربطَ
         * لا كميّةَ له — صفرٌ لا يُخصم ولا يُحرَس ولا يُقيَّد رصيدًا افتتاحيًّا.
         */
        $data['tracks_stock'] = $request->boolean('tracks_stock', true);
        $data['quantity'] = $data['tracks_stock'] ? ($data['quantity'] ?? 0) : 0;
        // وكرتُ الهدية صنفًا: اسمُه واحدٌ في المتجر، وخارجَ المخزون دائمًا (`GiftCardProduct`)
        $data = GiftCardProduct::forSave($this->bid(), $data, null);
        $data['alert_qty'] = $data['alert_qty'] ?? 10;
        // الضريبة الفارغة تبقى فارغة: «اتبع نسبة المتجر» لا «صفر»
        $data['tax'] = ($data['tax'] ?? '') === '' ? null : $data['tax'];
        $data['discount'] = $data['discount'] ?? 0;
        // توليد رمز المنتج والباركود تلقائيًا إن تُركا فارغين
        $data['sku'] = ! empty($data['sku']) ? $data['sku'] : $this->generateSku();
        $data['barcode'] = ! empty($data['barcode']) ? $data['barcode'] : $this->generateBarcode();
        $data['active'] = $request->boolean('active', true);
        /*
         * «يُعرض على الإنترنت» غير «نشِط».
         *
         * والافتراضيّ معروض كافتراض العمود: متاجرُ مفتوحةٌ اليوم تعرض كلّ ما
         * فيها، وصنفٌ جديد يختفي عنها بلا سبب يراه صاحبه أسوأ من ظهوره.
         */
        $data['published'] = $request->boolean('published', true);
        // ونقطةُ البيع كالموقع: مفتوحةٌ افتراضًا، ومن أغلقها باعه في متجره على الإنترنت وحده
        $data['pos_enabled'] = $request->boolean('pos_enabled', true);
        // و«نفدت الكمية» لمن يرسمها موقعُه وحده — وغيرُه يولد متوفّرًا (`WebsiteSoldOut`)
        $data['website_sold_out'] = WebsiteSoldOut::allowed($this->bid()) && $request->boolean('website_sold_out');
        /*
         * والوصفُ في الموقع كما كان كلُّ وصف، وللكاشير حين يُطلب: لم يظهر
         * وصفٌ في الصندوق قطّ، فلا يظهر لصنفٍ لم يُسأل صاحبُه عنه.
         */
        $data['description_web_enabled'] = $request->boolean('description_web_enabled', true);
        $data['description_pos_enabled'] = $request->boolean('description_pos_enabled', false);
        /*
         * والاسمُ الإنجليزيّ ما كتبه التاجرُ بيده — أو لا اسم.
         *
         * كان يُملأ من المعجم إن تُرك فارغًا (`Lexicon::fill`)، فيقرأ الكاشيرُ
         * الأجنبيّ والإيصالُ الإنجليزيّ ولقطةُ البيع اسمًا لم يكتبه أحد:
         * «باقة ورد أحمر» ← «Red rose bouquet». واسمُ الصنف يكتبه التاجرُ
         * لبضاعته، وترجمتُه اختراعٌ عليه — فما لم يُكتب يُعرض بالعربيّة كما
         * كُتب (`ProductName::display`). والمعجمُ للأقسام والمقاسات وحدها.
         */
        /*
         * وما لم تُرفع له صورةٌ يبقى بلا صورة.
         *
         * كان يُكتب في عموده رابطُ `picsum.photos` — صورةٌ عشوائيّةٌ من
         * الإنترنت. فيصير المنتجُ في نظر النظام **مصوَّرًا**: يُنشر بها في
         * متجر التاجر على الإنترنت (`Storefront` تسأل `hasRealMain`)،
         * وتُعدّ في سقف الصور، ويُرسم لها زرُّ حذفٍ لملفٍّ لا وجود له.
         * ووقع على متجرٍ حقيقيّ: صنفٌ اسمه «لانيارد» يحمل صورةَ شيءٍ آخر.
         *
         * ═══ والملفّاتُ قبل الصفوف، والصفوفُ معاملةٌ واحدة ═══
         *
         * تُحفظ الصورُ وتُضغط أوّلًا (`putAll`) — وما تعذّر منها يمحو ما قبله
         * ويردّ الطلب برسالةٍ تقول أيّ صورة. ثمّ يُكتب الصنفُ ورصيدُه وصورُه
         * وتركيبُه معًا أو لا شيء: صنفٌ أُنشئ ثمّ سقط معرضُه يبقى في القائمة
         * بنصف صوره، ويُضاف ثانيةً فيصير صنفين.
         *
         * وإن سقطت المعاملة مُحيت الملفّاتُ التي حُفظت لها — فلا يبقى على
         * القرص ما لا يشير إليه صفّ.
         */
        /*
         * وصورةٌ في المتجر من قبل لا تُحفظ ثانيةً — يُعاد مسارُها (`ImageFingerprints`)،
         * و«الأصلُ» بصمةُ كلّ صورةٍ قبل أن يصغّرها المتصفّح بموضعها. وما اختير
         * مرّتين في الدفعة يُعرض مرّةً واحدة.
         */
        $paths = array_values(array_unique(
            ProductImages::putAll($files, $this->bid(), array_values((array) $request->input('originals', [])), $found)
        ));

        try {
            $product = \DB::transaction(function () use ($data, $paths, $composition) {
                // وبوتيكُه يُمسك قبل الكتابة: حُذف لحظتَها رُفض الحفظُ برسالته لا بصفحة خطأ (`BoutiqueHistory::holdForLink`)
                BoutiqueHistory::holdForLink($this->bid(), $data['boutique_id'] ?? null, 'boutique_id');
                /*
                 * المتجرُ قبل أوّل كتابة: إدراجُ الصنف يمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ)، ثمّ يطلب
                 * قيدُ الرصيد الافتتاحيّ (`Ledger::post`) قفلَه كاملًا — صنفان في اللحظة نفسها يسقط أحدهما (40P01).
                 */
                Business::whereKey($this->bid())->lockForUpdate()->first();
                $product = Product::create(['image' => $paths[0] ?? null] + $data);
                // إسناد الكمية الافتتاحية إلى الفرع الحالي/الأول ليبقى مجموع الفروع = كمية المنتج
                BranchStock::adjust($this->bid(), $this->defaultBranchId(), $product->id, (int) ($data['quantity'] ?? 0));
                /*
                 * والرصيدُ الافتتاحيّ يُقيَّد حركةً.
                 *
                 * وبلا هذا السطر يبدأ الصنفُ برقمٍ لا يقول أحدٌ من أين جاء: تُجمع
                 * حركاتُه كلُّها فلا تُساوي رصيدَه، ويبقى الفرقُ بلا تفسير. وكان
                 * ذلك واقعًا في الإنتاج — سبعةُ أصناف.
                 */
                StockLedger::note(
                    $this->bid(), $this->defaultBranchId(), $product,
                    (int) ($data['quantity'] ?? 0), StockLedger::OPENING, auth()->user()->name,
                );

                // وما بعد الرئيسية إلى المعرض بترتيبه — القاعدةُ نفسُها التي يرفع بها المعرض
                ProductImages::attach($product, array_slice($paths, 1));

                // المقاسات والوصفة والإضافات التي كُتبت في نفس الشاشة — بعد أن صار
                // للمنتج معرّفٌ تُعلَّق به
                if ($composition) {
                    ProductCompositionController::applyDraft($product, $composition);
                }

                return $product;
            });
        } catch (\Throwable $e) {
            ProductImages::forgetFiles($paths);

            throw $e;
        } finally {
            // ‏وما أُعيد استعمالُه حُجز حتى تُكتب الصفوف (`ImageFingerprints::claim`) — يُرفع الحجز الآن
            \App\Support\ImageFingerprints::settle(array_column($found, 'path'));
        }

        Activity::log('created', 'أضاف منتجًا: '.$data['name']);

        /*
         * الإضافة تنتهي فيُخرَج منها، خلافًا للتعديل الذي يبقى في مكانه.
         *
         * والقائمة هي الشاهد: المنتج الجديد يظهر فيها، فالإشعار يقول «تمّ»
         * والعين ترى الصفّ. أمّا البقاء في نموذجٍ فارغ فيترك الإشعار وحده
         * دليلًا، ولا يُرى المنتج إلا بخطوةٍ أخرى.
         */
        $notice = ProductImages::foundNotice($this->bid(), $found, $product->id);

        return redirect()->route('admin.products.index')->with('toast', [
            'msg' => $notice === null ? __('تم إضافة المنتج بنجاح') : __('تم إضافة المنتج بنجاح').' '.$notice,
            'type' => 'success',
        ]);
    }

    public function update(Request $request, $id)
    {
        $product = Product::where('business_id', $this->bid())->findOrFail($id);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'name_en' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            // والوصفُ الإنجليزيّ ما كتبه التاجرُ بيده — لا يُملأ ولا يُترجم (انظر `ProductDescription`)
            'description_en' => ['nullable', 'string'],
            // وأين يُعرض الوصف — غيرُ أين يُباع الصنف (`pos_enabled`/`published`)
            'description_pos_enabled' => ['nullable', 'boolean'],
            'description_web_enabled' => ['nullable', 'boolean'],
            // و«نفدت الكمية» في الموقع — لمن يرسمها موقعُه (`WebsiteSoldOut`)
            'website_sold_out' => ['nullable', 'boolean'],
            'category_id' => $this->categoryRule(),
            /*
             * وصاحبُ الصنف إن كان لبوتيك — ومن لا يُؤوي بوتيكاتٍ لا يُقبل منه.
             *
             * والقاعدةُ تُبنى في موضعٍ واحد (`boutiqueRule`): حقلٌ يُحرَس في
             * الإنشاء ويُنسى في التعديل يُسند صنفًا إلى بوتيكِ متجرٍ آخر
             * بتبديل رقمٍ في الطلب.
             */
            'boutique_id' => $this->boutiqueRule($product->boutique_id === null ? null : (int) $product->boutique_id),
            /*
             * الرمز والباركود فريدان داخل المتجر.
             *
             * صنفان بباركودٍ واحد يجعلان الماسح يختار أحدهما — فيُخصم من
             * صنفٍ ويبقى الآخر على الرفّ، ويظهر الفرق في الجرد بلا سبب.
             * والقيد في التحقّق لا في القاعدة: متاجر قائمة قد تحمل تكرارًا
             * اليوم، وقيدٌ في القاعدة يُسقط الهجرة على الإنتاج بدل أن يمنع
             * الخطأ القادم.
             */
            'sku' => ['nullable', 'string', 'max:100', Rule::unique('products', 'sku')->where('business_id', $this->bid())->whereNull('deleted_at')->ignore($product->id)],
            'barcode' => ['nullable', 'string', 'max:100', Rule::unique('products', 'barcode')->where('business_id', $this->bid())->whereNull('deleted_at')->ignore($product->id)],
            'price' => ['required', 'numeric', 'min:0'],
            'cost' => ['nullable', 'numeric', 'min:0'],
            'quantity' => ['nullable', 'integer', 'min:0'],
            'alert_qty' => ['nullable', 'integer', 'min:0'],
            'tracks_stock' => ['nullable', 'boolean'],
            // نسبتان لا مبلغان: خصمٌ فوق المئة يجعل سطر الفاتورة سالبًا،
            // وضريبةٌ ٩٠٠٪ تُخرج فاتورةً بعشرة أضعاف ثمنها. كانا يُقبلان
            'tax' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'discount' => ['nullable', 'numeric', 'min:0', 'max:100'],
            /*
             * والصورة ليست من هذا النموذج — بابها مسارُها.
             *
             * كانت تُرفع مع السعر والكمية والوصف في طلبٍ واحد، وهذا النموذج
             * يكتب الكمية **مطلقةً** ويُزيح رصيد الفرع بفارقها. فمن فتح
             * الشاشة ثمّ باع صنفًا على الصندوق ثمّ بدّل الصورة، أعاد الكمية
             * إلى ما كانت عليه قبل البيعة — بضاعةٌ تعود إلى الرفّ لأنّ أحدًا
             * غيّر صورة.
             *
             * فصارت الصور تُدار بطلباتٍ صغيرة لا تمسّ عمودًا آخر: انظر
             * `ProductImageController`. والإنشاء يبقى على حاله — لا معرّض
             * قبل أن يوجد المنتج.
             */
        ], ['category_id.exists' => __('قسم غير معروف')]);
        $data['name_en'] = $data['name_en'] ?? null;
        // ونقلُ الصنف بين المحلّ وبوتيكٍ فعلُه — وحفظةٌ تُبقيه حيث هو لا تُسأل
        if (array_key_exists('boutique_id', $data)) {
            $this->assertMayAssignBoutique($product->boutique_id, $data['boutique_id']);
        }
        /*
         * ولا يُوقَظ صنفٌ أُوقف بحفظةٍ لم تُرسله — كالعرض والربط سواء.
         *
         * كان السطر `$request->boolean('active', true)`: طلبٌ لا يحمل الحقل
         * يكتب `true`. والحقلان تحته محروسان بـ`has()` وتعليقُهما يقول
         * القاعدة بلفظها — ثمّ لم تُطبَّق على الثالث.
         *
         * وأثرُه أنّ صنفًا أوقفه صاحبُه (انتهى موسمُه، أو غلط سعرُه) يعود
         * إلى شاشة الصندوق بحفظةٍ لم تطلب ذلك، فيبيعه الكاشير — ولا سطرَ
         * في النظام يقول من أعاده.
         *
         * ولا بابَ اليوم يُرسل جزئيًّا إلى هنا؛ فهذا يُقفل النيّةَ قبل أن
         * يُكتب البابُ الذي يوقظها. والإنشاءُ يبقى على حاله: صنفٌ جديد
         * يُولد حيًّا (انظر `store`).
         */
        if ($request->has('active')) {
            $data['active'] = $request->boolean('active');
        }
        // ولا يُطفأ العرض بحفظةٍ لم تُرسله: نموذجٌ جزئيّ لا يعني «أخفِه»
        if ($request->has('published')) {
            $data['published'] = $request->boolean('published');
        }
        // ولا تُغلق نقطةُ البيع ولا تُفتح بحفظةٍ لم تُرسلها — صورةٌ أو سعرٌ أو قسمٌ لا يمسّها
        if ($request->has('pos_enabled')) {
            $data['pos_enabled'] = $request->boolean('pos_enabled');
        }
        // و«نفدت الكمية» كذلك — ولا تُكتب لمن لا يرسمها موقعُه ولو أُرسلت
        unset($data['website_sold_out']);
        if ($request->has('website_sold_out') && WebsiteSoldOut::allowed($this->bid())) {
            $data['website_sold_out'] = $request->boolean('website_sold_out');
        }
        // ومفتاحا الوصف كذلك — وقناةُ البيع لا تمسّهما ولا يمسّانها
        foreach (['description_pos_enabled', 'description_web_enabled'] as $flag) {
            if ($request->has($flag)) {
                $data[$flag] = $request->boolean($flag);
            }
        }
        // والاسمُ الإنجليزيّ كما أرسله النموذج — لا يُملأ من المعجم (انظر `store`)
        // القيم الرقمية الفارغة → افتراضياتها (الأعمدة NOT NULL)
        $data['cost'] = $data['cost'] ?? 0;
        // ولا يُبدَّل الربطُ بحفظةٍ لم تُرسله — كالعرض سواء
        if ($request->has('tracks_stock')) {
            $data['tracks_stock'] = $request->boolean('tracks_stock');
        }
        // وكرتُ الهدية صنفًا: اسمُه ثابت، ولا يُربط بالمخزون (`GiftCardProduct`)
        $data = GiftCardProduct::forSave($this->bid(), $data, $product);
        $data['quantity'] = $data['quantity'] ?? 0;
        $data['alert_qty'] = $data['alert_qty'] ?? 10;
        // الضريبة الفارغة تبقى فارغة: «اتبع نسبة المتجر» لا «صفر»
        $data['tax'] = ($data['tax'] ?? '') === '' ? null : $data['tax'];
        $data['discount'] = $data['discount'] ?? 0;
        // والقفل نفسه هنا: النموذج يكتب كميةً مطلقة، وفارقُها يذهب إلى الفرع
        \DB::transaction(function () use ($product, $data) {
            $locked = Product::where('business_id', $this->bid())->lockForUpdate()->findOrFail($product->id);
            // وبوتيكُه بعد رفّه وقبل الكتابة — ما بقي بوتيكَه لا يُسأل عن أرشفته (`BoutiqueHistory::holdForLink`)
            BoutiqueHistory::holdForLink($this->bid(), $data['boutique_id'] ?? null, 'boutique_id', $locked->boutique_id === null ? null : (int) $locked->boutique_id);
            /*
             * والمتجرُ بعد الرفّ وقبل أوّل كتابة — ترتيبُ الأقفال المعتمد (الرفوف ثمّ المتجر، `StockLedger::lockShelves`).
             * حركةُ المخزون تمسك صفَّ المتجر بقفل مشاركة ثمّ يطلب القيدُ قفلَه كاملًا: تعديلان متزامنان يسقط أحدهما (40P01).
             */
            Business::whereKey($this->bid())->lockForUpdate()->first();
            $oldQty = (int) $locked->quantity;
            /*
             * ومن فُكّ ربطُه تبقى كميّتُه كما هي ولا تُحرَّك.
             *
             * الشاشةُ تُخفي حقلَ الكميّة حين يُفكّ الربط فيصل فارغًا = صفرًا،
             * وكتابةُ الصفر كانت ستُقيَّد حركةً «تعديل يدويّ −N» على صنفٍ
             * لم يُمسّ رفُّه. فالكميّةُ تُترك، ليجدها صاحبُها إن أعاد الربط.
             */
            if (! ($data['tracks_stock'] ?? $locked->tracksStock())) {
                $data['quantity'] = $oldQty;
            }
            /*
             * وتغييرُ كميّة صنفٍ قائم تسويةُ مخزون — فعلٌ باسمه (`Permissions::STOCK_ADJUST`).
             *
             * يُسأل حين تتغيّر الكميّةُ وحدها: من يصحّح الاسمَ أو السعرَ يحفظ بالكميّة
             * نفسِها فيمضي. ولا تُكتب الكميّةُ بلا إذنٍ ثمّ تُردّ: يُردّ الحفظُ كلُّه بسببه.
             */
            if ((int) $data['quantity'] !== $oldQty && ! auth()->user()?->may(Permissions::STOCK_ADJUST)) {
                throw ValidationException::withMessages(['quantity' => __('ليس لديك صلاحية تسوية كمية المخزون — احفظ المنتج بكميته كما هي.')]);
            }
            BranchStock::ensureAllocated($this->bid(), $locked->id, $oldQty);
            // والخفضُ لا يتجاوز رصيدَ الفرع النشط — قبل أيّ كتابة (`BranchStock::refuseOverdraw`)
            BranchStock::refuseOverdraw($this->bid(), $this->defaultBranchId(), $locked, (int) $data['quantity'] - $oldQty);
            $locked->update($data);
            // مزامنة رصيد الفرع بفارق الكمية إن عُدّلت يدويًا من نموذج المنتج
            BranchStock::adjust($this->bid(), $this->defaultBranchId(), $locked->id, (int) $locked->quantity - $oldQty);
            /* وما غُيّر بيدٍ يُقرأ في حركات المخزون — لا يتغيّر الرصيدُ صامتًا */
            StockLedger::note(
                $this->bid(), $this->defaultBranchId(), $locked,
                (int) $locked->quantity - $oldQty, StockLedger::MANUAL, auth()->user()->name,
            );
            $product->setRawAttributes($locked->getAttributes());
        });
        Activity::log('updated', 'عدّل المنتج: '.$product->name, ['subject_id' => $product->id]);

        // ويبقى في صفحة التعديل كذلك: من يصحّح سعرًا يريد أن يرى أنه ثبت،
        // وغالبًا يتبعه بتعديل الكمية أو الصورة في القسم المجاور
        return redirect()->route('admin.products.edit', $product->id)->with('toast', ['msg' => __('تم تحديث المنتج بنجاح'), 'type' => 'success']);
    }

    /**
     * نسخ منتج.
     *
     * المتجر فيه قميصٌ بأربعة مقاسات: كانت العشرة حقول تُدخَل أربع مرّات.
     * والنسخة تُنشأ بكميةٍ صفر لا بكمية أصلها — نسخُ الرصيد يخلق بضاعةً لا
     * وجود لها على الرفّ، وهو أسوأ من حقلٍ يُملأ باليد.
     */
    public function duplicate($id)
    {
        $source = Product::where('business_id', $this->bid())->findOrFail($id);
        PlanLimits::enforce(auth()->user()->business, 'products');

        // وعلامةُ الكرت لا تُنسخ: النسخةُ صنفٌ عاديّ، والكرتُ واحدٌ في متجره (`GiftCardProduct`)
        $copy = $source->replicate(['sku', 'barcode', 'quantity', 'is_gift_card', 'created_at', 'updated_at']);
        $copy->name = $source->name.' — '.__('نسخة');
        $copy->sku = $this->generateSku();
        $copy->barcode = $this->generateBarcode();
        $copy->quantity = 0;
        /*
         * وصورةُ النسخة ملفٌّ خاصٌّ بها لا مسارٌ مشترك.
         *
         * كان `replicate` ينسخ المسار كما هو، فيتقاسم المنتجان ملفًّا واحدًا.
         * ثمّ يُحذف أحدهما وتمرّ عليه سلّةُ المحذوفات بعد تسعين يومًا فيُمحى
         * الملفّ — فيفقد الآخر، وهو حيٌّ معروضٌ في المتجر، صورتَه بلا أن
         * يلمسه أحد.
         */
        $copy->image = ProductImages::copyMainFile($source);

        /*
         * وتركيبُه معه: المقاسات والوصفة والإضافات.
         *
         * كان يُنسخ الصفّ وحده. فنسخةُ باقةٍ مركّبة تبدو في كل شاشةٍ نسخةً
         * طبق الأصل — الاسم والسعر والتكلفة والقسم — وتسلك سلوكًا آخر
         * تمامًا: تُباع فلا تُنقص من الرفّ ساقًا واحدة، لأنّ وصفتها فارغة.
         * ولا شيء يقول ذلك: التاجر نسخ «بوكيه الحب» ليصنع «بوكيه الحب
         * الكبير»، فصار عنده صنفٌ يبيع ورودًا لا يخصمها أحد، ويُقرأ ربحه
         * كاملًا لأنّ مكوّناته لم تُحتسب قطّ.
         *
         * والوصفة قد تتعلّق بمقاسٍ بعينه، فتُنسخ المقاسات أوّلًا ويُترجَم
         * مرجعُها — وإلّا أشارت وصفةُ النسخة إلى مقاسٍ في الأصل.
         */
        \DB::transaction(function () use ($source, $copy) {
            $copy->save();

            $variantMap = [];
            foreach ($source->variants()->get() as $variant) {
                $newVariant = $variant->replicate(['created_at', 'updated_at']);
                $newVariant->product_id = $copy->id;
                $newVariant->save();
                $variantMap[$variant->id] = $newVariant->id;
            }

            foreach ($source->recipeItems()->get() as $item) {
                $newItem = $item->replicate(['created_at', 'updated_at']);
                $newItem->product_id = $copy->id;
                $newItem->variant_id = $item->variant_id ? ($variantMap[$item->variant_id] ?? null) : null;
                $newItem->save();
            }

            // والجدول الوسيط يحمل `business_id` — فيُكتب صراحةً كما في syncAddons
            $links = \DB::table('product_addons')->where('product_id', $source->id)
                ->orderBy('sort_order')->get(['addon_id', 'sort_order', 'business_id']);

            foreach ($links as $link) {
                \DB::table('product_addons')->insert([
                    'business_id' => $link->business_id,
                    'product_id' => $copy->id,
                    'addon_id' => $link->addon_id,
                    'sort_order' => $link->sort_order,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        });

        Activity::log('created', 'نسخ المنتج: '.$source->name, ['subject_id' => $copy->id]);

        return redirect()->route('admin.products.edit', $copy->id)
            ->with('toast', ['msg' => __('نُسخ المنتج — عدّل اسمه وكميته'), 'type' => 'success']);
    }

    /**
     * تعديل السعر أو الكمية من الصفّ مباشرة.
     *
     * جردُ عشرين صنفًا كان أربعين نقرة: فتح، تعديل، حفظ، رجوع — لكلٍّ منها.
     */
    public function quickUpdate(Request $request, $id)
    {
        $product = Product::where('business_id', $this->bid())->findOrFail($id);

        $data = $request->validate([
            'price' => ['nullable', 'numeric', 'min:0'],
            'quantity' => ['nullable', 'integer', 'min:0'],
        ]);

        /*
         * القراءة والكتابة تحت قفلٍ واحد.
         *
         * الفارق يُحسب من كميةٍ قُرئت قبل الحفظ. وتعديلان سريعان على الصنف
         * نفسه — أو تعديلٌ وبيعةٌ — يقرآن الرقم نفسه، فيصير رصيد الفرع فرقًا
         * عن إجماليٍّ لم يعد صحيحًا: «مجموع الفروع = كمية المنتج» ينكسر بلا
         * أثرٍ في أيّ شاشة.
         */
        \DB::transaction(function () use ($product, $data) {
            $locked = Product::where('business_id', $this->bid())->lockForUpdate()->findOrFail($product->id);
            // والمتجرُ بعد الرفّ وقبل أوّل كتابة — انظر `update`
            Business::whereKey($this->bid())->lockForUpdate()->first();

            if (array_key_exists('price', $data) && $data['price'] !== null) {
                $locked->price = $data['price'];
            }

            if (array_key_exists('quantity', $data) && $data['quantity'] !== null && $locked->tracksStock()) {
                // وتغييرُها تسويةُ مخزون — كما في نموذج المنتج
                if ((int) $data['quantity'] !== (int) $locked->quantity && ! auth()->user()?->may(Permissions::STOCK_ADJUST)) {
                    throw ValidationException::withMessages(['quantity' => __('ليس لديك صلاحية تسوية كمية المخزون — احفظ المنتج بكميته كما هي.')]);
                }
                // الفارق يذهب إلى الفرع الحالي كما في نموذج المنتج، فيبقى
                // «مجموع الفروع = كمية المنتج»
                $old = (int) $locked->quantity;
                BranchStock::ensureAllocated($this->bid(), $locked->id, $old);
                BranchStock::refuseOverdraw($this->bid(), $this->defaultBranchId(), $locked, (int) $data['quantity'] - $old);
                $locked->quantity = (int) $data['quantity'];
                BranchStock::adjust($this->bid(), $this->defaultBranchId(), $locked->id, (int) $data['quantity'] - $old);
                /* والتعديلُ السريع تعديلٌ — سرعتُه لا تُسقط أثرَه */
                StockLedger::note(
                    $this->bid(), $this->defaultBranchId(), $locked,
                    (int) $data['quantity'] - $old, StockLedger::MANUAL, auth()->user()->name,
                );
            }

            $locked->save();
            $product->setRawAttributes($locked->getAttributes());
        });
        Activity::log('updated', 'عدّل سريعًا: '.$product->name, ['subject_id' => $product->id]);

        return back()->with('toast', ['msg' => __('حُفظ'), 'type' => 'success']);
    }

    /**
     * إجراء على المحدَّد: تفعيل، تعطيل، نقل إلى قسم، تغيير الأسعار بنسبة، حذف.
     *
     * رفعُ أسعار قسمٍ خمسةً بالمئة كان يعني فتح كل صنفٍ على حدة.
     */
    public function bulk(Request $request)
    {
        $data = $request->validate([
            'action' => ['required', 'in:activate,deactivate,category,price,delete'],
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
            'category_id' => $this->categoryRule(),
            /*
             * وصاحبُ الصنف إن كان لبوتيك — ومن لا يُؤوي بوتيكاتٍ لا يُقبل منه.
             *
             * والقاعدةُ تُبنى في موضعٍ واحد (`boutiqueRule`): حقلٌ يُحرَس في
             * الإنشاء ويُنسى في التعديل يُسند صنفًا إلى بوتيكِ متجرٍ آخر
             * بتبديل رقمٍ في الطلب.
             */
            'boutique_id' => $this->boutiqueRule(),
            // ±٩٠٪ سقفٌ يمنع الغلطة المطبعية: «٥٠٠» بدل «٥» تمسح تسعيرة متجر
            'percent' => ['nullable', 'numeric', 'min:-90', 'max:900'],
        ], ['category_id.exists' => __('قسم غير معروف')]);

        $query = Product::where('business_id', $this->bid())->whereIn('id', $data['ids']);
        $count = 0;
        $skipped = [];
        $kept = [];

        switch ($data['action']) {
            case 'activate':
            case 'deactivate':
                $count = $query->update(['active' => $data['action'] === 'activate']);
                break;

            case 'category':
                // القسم مفحوصٌ في التحقّق أعلاه — انظر categoryRule
                $count = $query->update(['category_id' => $data['category_id'] ?? null]);
                break;

            case 'price':
                $percent = (float) ($data['percent'] ?? 0);
                foreach ($query->get() as $p) {
                    // القيمة تُحسب في PHP لا في SQL: التقريب إلى ثلاث خانات
                    // يجب أن يطابق ما يعرضه الجدول، وضربُ decimal في المحرّك
                    // يترك ٩٫٩٩٩٩٩٩٩ في العمود
                    $p->update(['price' => max(0, round((float) $p->price * (1 + $percent / 100), 3))]);
                    $count++;
                }
                break;

            case 'delete':
                foreach ($query->get() as $p) {
                    /*
                     * والحارسُ هنا كما هو هناك.
                     *
                     * بابان لفعلٍ واحد، وحارسٌ على أحدهما لا يحرس شيئًا: من
                     * رُدّ عن الحذف المفرد يحدّد الصنف نفسه ويضغط «حذف» في
                     * الإجراء الجماعي فيمرّ.
                     */
                    if ($this->stockWarning($p, $request->boolean('ack_stock'))) {
                        $skipped[] = $p->name;
                        // ومعرّفُه معه: زرُّ «على أيّ حال» يُعاد على من بقي
                        // وحدَهم، لا على التحديد كلِّه — فما حُذف قد ذهب
                        $kept[] = $p->id;

                        continue;
                    }

                    /*
                     * ويُقيَّد لكلّ صنفٍ باسمه ونوعه — كما يفعل الحذف المفرد.
                     *
                     * شاشة المحذوفات تقرأ «من حذف» من سجلّ النشاط بالنوع
                     * والمعرّف معًا. والإجراء الجماعي كان يكتب سطرًا واحدًا
                     * بلا موضوع، فيظهر ما حُذف بالعشرات بلا فاعل — وأوّل سؤالٍ
                     * لصاحب متجرٍ فيه موظّفون هو مَن، لا ماذا.
                     */
                    Activity::log('deleted', 'حذف المنتج: '.$p->name, [
                        'subject_id' => $p->id, 'subject_type' => 'product',
                    ]);
                    $p->delete();   // إلى السلة لا إعدامًا — تُستعاد من المحذوفات
                    $count++;
                }
                break;
        }

        Activity::log('updated', "إجراء جماعي ({$data['action']}) على {$count} منتجًا");

        /*
         * وما لم يُحذف يُقال باسمه لا يُبتلع في العدد.
         *
         * «طُبّق على ٣ منتجات» بعد تحديد خمسةٍ تجعل التاجر يظنّ الاثنين حُذفا
         * — ويكتشف بقاءهما بعد أسبوع فيظنّ العطب في النظام.
         */
        if ($skipped) {
            return back()->with('toast', [
                'msg' => __('حُذف :n، وبقي :names — فيها بضاعة. عطّلها، أو أعِد الحذف مؤكَّدًا.', [
                    'n' => $count,
                    'names' => implode('، ', array_slice($skipped, 0, 3)).(count($skipped) > 3 ? '…' : ''),
                ]),
                'type' => 'warning',
                /*
                 * وزرُّ الإقرار هنا كما هو في الباب المفرد.
                 *
                 * كانت الرسالةُ تقول «أعِد الحذف مؤكَّدًا» ولا سبيلَ في
                 * الواجهة إلى ذلك: تكرارُ الحذف الجماعيّ يُعيد الرفضَ نفسَه
                 * أبدًا، لأن الشاشة لا ترسل الإقرار. فمن رُدَّ عن عشرين صنفًا
                 * كان سبيلُه الوحيد حذفَها واحدًا واحدًا — حيث الزرُّ موجود.
                 * بابٌ يُعرض ولا يُفتح.
                 *
                 * وعلى من بقي وحدَهم: إعادةُ التحديد كلِّه تحمل معرّفاتِ ما
                 * حُذف للتوّ، فيُقرأ العددُ الثاني خطأً ويُحسب أنّها حُذفت
                 * مرّتين.
                 */
                'confirm' => [
                    'url' => route('admin.products.bulk'),
                    'method' => 'post',
                    'label' => __('احذفها على أيّ حال'),
                    'data' => ['action' => 'delete', 'ids' => $kept],
                ],
            ]);
        }

        return back()->with('toast', ['msg' => __('طُبّق على :n منتجًا', ['n' => $count]), 'type' => 'success']);
    }

    /**
     * صنفٌ في يده بضاعةٌ يُحذف بعد أن يُقال العدد — لا صامتًا.
     *
     * كان الحذف يمرّ بلا سؤالٍ عن الرصيد: يضغط التاجر «حذف» على صنفٍ في
     * مستودعه مئتا قطعة، فتختفي البطاقة من كلّ شاشة وتنقص قيمةُ المخزون
     * مئتين × التكلفة في لحظة — بلا سببٍ يُقرأ في أيّ تقرير. وتبقى صفوفُ
     * `branch_stocks` تحمل المئتين إلى حين المحو النهائيّ: لا قيدَ مفتاحٍ
     * يأخذها معه، ولا شاشةَ تعرضها.
     *
     * **ولا يُمنع.** ستٌّ وعشرون ومئةٌ من أصل مئةٍ وسبعةٍ وعشرين صنفًا على
     * الإنتاج فيها بضاعة — فمنعٌ مطلق يعني ألّا يُحذف شيءٌ أبدًا، وصنفٌ كُتب
     * بالخطأ يبقى إلى الأبد. والعطبُ في الصمت لا في الفعل.
     *
     * فيُردّ الطلبُ الأوّل قائلًا العدد، ولا يُقبل إلا طلبٌ يحمل إقرارًا صريحًا
     * (`ack_stock`). والحارسُ في الخادم لا في نافذة التأكيد وحدها: النافذةُ
     * تُتخطّى بطلبٍ مباشر، فيعود الصمت.
     *
     * وأكثرُ من يضغط «حذف» يريد «عطّله»: موسمٌ انتهى، أو مورّدٌ توقّف — لا محوَ
     * رصيدٍ ولا تاريخ. فالردُّ يقول البديل، والبديلُ ضغطةٌ من الصفّ نفسه.
     *
     * @return string|null نصُّ الردّ — أو null إن جاز المضيّ
     */
    private function stockWarning(Product $product, bool $acknowledged): ?string
    {
        $onHand = (int) $product->quantity;

        if ($onHand === 0 || $acknowledged) {
            return null;
        }

        return __('«:name» في مخزونك منه :qty — وحذفُه يُنقص قيمةَ المخزون بمقداره. عطّله ليختفي من نقطة البيع ويبقى رصيدُه وتاريخه، أو أكّد الحذف.', [
            'name' => $product->name,
            'qty' => $onHand,
        ]);
    }

    /**
     * حالُ الصنف في الموقع — متوفّر، أو نفدت الكمية، أو مخفيّ — بطلبٍ لا يمسّ غيرَها.
     *
     * لا يمرّ بحفظ النموذج: ذاك يكتب الكمّيّةَ مطلقةً (انظر `update`)، ومن علّم
     * باقةً «نفدت» بعد أن باع الكاشير منها كان سيُعيد كمّيّتها. فيُكتب العمودان
     * وحدهما (`WebsiteSoldOut::columns`)، ويسري في الموقع بلا نشرٍ للتصميم.
     *
     * والصنفُ من متجر من سجّل الدخول وإلّا فـ٤٠٤ — قبل التحقّق من المدخلات.
     */
    public function websiteStatus(Request $request, $id): JsonResponse
    {
        abort_unless(WebsiteSoldOut::allowed($this->bid()), 404);

        $product = Product::where('business_id', $this->bid())->findOrFail($id);
        $data = $request->validate(['status' => ['required', Rule::in(WebsiteSoldOut::STATUSES)]]);

        $product->update(WebsiteSoldOut::columns($data['status']));

        Activity::log('updated', match ($data['status']) {
            WebsiteSoldOut::SOLD_OUT => 'علّم «'.$product->name.'» نفدت الكمية في الموقع',
            WebsiteSoldOut::HIDDEN => 'أخفى «'.$product->name.'» من الموقع',
            default => 'جعل «'.$product->name.'» متوفّرًا في الموقع',
        }, ['subject_id' => $product->id, 'subject_type' => 'product']);

        return response()->json([
            'ok' => true,
            'status' => WebsiteSoldOut::status($product),
            'published' => (bool) $product->published,
            'website_sold_out' => (bool) $product->website_sold_out,
        ]);
    }

    public function toggle($id)
    {
        $product = Product::where('business_id', $this->bid())->findOrFail($id);
        $product->update(['active' => ! $product->active]);

        Activity::log('updated', ($product->active ? 'فعّل المنتج: ' : 'عطّل المنتج: ').$product->name, [
            'subject_id' => $product->id, 'subject_type' => 'product',
        ]);

        return back()->with('toast', [
            'msg' => $product->active
                ? __('فُعّل «:name» — عاد يُباع في القنوات المختارة له.', ['name' => $product->name])
                : __('عُطّل «:name» — لا يُباع في نقطة البيع ولا في المتجر الإلكتروني، ورصيدُه وتاريخه كما هما.', ['name' => $product->name]),
            'type' => 'success',
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $product = Product::where('business_id', $this->bid())->findOrFail($id);

        if ($warning = $this->stockWarning($product, $request->boolean('ack_stock'))) {
            return back()->with('toast', [
                'msg' => $warning,
                'type' => 'warning',
                // وزرُّ التأكيد يحمل الإقرار معه، فلا يُسأل التاجر مرّتين
                'confirm' => [
                    'url' => route('admin.products.destroy', $product->id),
                    'label' => __('احذفه على أيّ حال'),
                ],
            ]);
        }

        Activity::log('deleted', 'حذف المنتج: '.$product->name, ['subject_id' => $product->id, 'subject_type' => 'product']);
        $product->delete();

        /*
         * «تراجع» في الإشعار نفسه، لا في شاشةٍ يبحث عنها.
         *
         * سلّة المحذوفات تحرس البيانات لكنها مدفونة في الإعدادات: من حذف
         * منتجًا بالخطأ لا يعرف أنها موجودة، فيتّصل بالدعم. والزرّ هنا يردّ
         * الخطأ في اللحظة التي وقع فيها.
         */
        return redirect()->route('admin.products.index')->with('toast', [
            'msg' => __('تم حذف المنتج'),
            'type' => 'success',
            'undo' => ['url' => route('admin.products.restore', $product->id), 'label' => $product->name],
        ]);
    }
}
