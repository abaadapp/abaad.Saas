<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\SettlementRefused;
use App\Http\Controllers\Controller;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiquePriceAgreement;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\BoutiqueSheetHold;
use App\Models\Business;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Support\BoutiqueAccess;
use App\Support\BoutiqueDues;
use App\Support\BoutiqueHistory;
use App\Support\BoutiqueHolds;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueMovements;
use App\Support\BoutiquePolicy;
use App\Support\BoutiqueReturns;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use App\Support\BoutiqueSales;
use App\Support\Boutiques;
use App\Support\Demo;
use App\Support\Search;
use App\Support\StockLedger;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * البوتيكات — تبويبٌ تحت «المنتجات» لا قسمٌ في الشريط.
 *
 * فهي طبقةٌ فوق الأصناف كما «المواسم»: من يفتح المنتجات يفتحها، ومن لا
 * يُؤوي بوتيكاتٍ لا يراها أصلًا (`Boutiques::enforce`).
 */
class BoutiqueController extends Controller
{
    private function bid(): int
    {
        return (int) (auth()->user()->business_id ?? Demo::bid());
    }

    private function shop(): Business
    {
        $business = Business::findOrFail($this->bid());

        Boutiques::enforce($business);

        return $business;
    }

    /** حارسُ المال: الكشوفُ والإصدارُ والسدادُ وقرارُ المرتجع — كلٌّ بفعله (`BoutiqueAccess`) */
    private function money(string $act = 'read'): void
    {
        abort_unless(BoutiqueAccess::{$act}(auth()->user()), 403, __('ليس لديك صلاحية على مال البوتيكات.'));
    }

    /**
     * حارسُ العمليّة على الشاشة: العرضُ والإدارةُ والشروطُ والربط — كلٌّ بفعله (`BoutiqueAccess`).
     *
     * على الخادم لا في الزرّ: من لم يُمنح الفعلَ يُردّ ولو أرسل الطلبَ بنفسه.
     */
    private function may(string $act): void
    {
        abort_unless(BoutiqueAccess::{$act}(auth()->user()), 403, __('ليس لديك صلاحية على هذه العملية في البوتيكات.'));
    }

    private function find(int $id): Boutique
    {
        return Boutique::where('business_id', $this->bid())->findOrFail($id);
    }

    /* ═══════════ القائمة ═══════════ */

    public function index()
    {
        $business = $this->shop();
        $this->may('view');
        $user = auth()->user();
        $seesMoney = BoutiqueAccess::read($user);
        $period = Boutiques::period(request()->query('period'));

        /*
         * وعدّادُ الأصناف ومبيعاتُ الشهر في الصفّ نفسه.
         *
         * «كم صنفًا له» سؤالُ إدارة، و«كم باع هذا الشهر» سؤالُ المال — ومن
         * فتح الشاشة آخرَ الشهر يسأل الثاني. فيُقرآن معًا بلا فتح كلّ صفّ.
         */
        $sold = $seesMoney ? $this->monthlyGross($business->id, $period) : [];
        $presentation = $seesMoney && BoutiqueSaleAccrual::presentationOpen((int) $business->id);
        // وباسم من يبيع: يظهر حين يُشغَّل أحدُ بابَي الاعتراف (يوم البيع أو مع الفاتورة)، وإلّا بقيت الصفحةُ بحالها حرفًا
        $soldInName = $seesMoney && BoutiqueSaleAccrual::presentationOpen((int) $business->id);

        /*
         * وما ينتظر ورقةً غيرُ ما بِيع.
         *
         * صار الشهرُ يُسوَّى على دفعات، فوجودُ ورقةٍ لا يعني أنّ الشهرَ
         * أُغلق: تُصدَر في العاشر ثمّ يُباع في الحادي عشر. و«سُوّي هذا
         * الشهر» على صفٍّ ينتظر مالًا تجعل صاحبَه يمرّ عليه ولا يفتحه.
         */
        $pending = $seesMoney ? $this->monthlyGross($business->id, $period, true) : [];

        $rows = Boutique::where('business_id', $business->id)
            ->withCount('products')
            ->orderByDesc('active')->orderBy('name')
            ->get()
            ->map(fn (Boutique $b) => [
                'id' => $b->id,
                'name' => $b->name,
                'name_en' => $b->name_en,
                'phone' => $b->phone,
                'contact_person' => $b->contact_person,
                'active' => (bool) $b->active,
                'products_count' => (int) $b->products_count,
                /*
                 * والنسبةُ وشروطُ الاتّفاقية ومبيعاتُ الشهر مالٌ: لا تُرسَل لمن لا يقرأه،
                 * ولا تكفي أن تُخفى في الشاشة. ونافذةُ التعديل لا تُفتح له (`canManage`) —
                 * فحقلٌ لم يصله لا يُرسَل فارغًا فيُمحى.
                 */
                ...($seesMoney ? [
                    'rate' => (float) $b->commission_rate,
                    // وما تحمله نافذةُ التعديل كلُّه — حقلٌ لا يصلها يُرسَل فارغًا فيُمحى
                    'notes' => $b->notes,
                    'returns_terms' => $b->returns_terms,
                    'returns_terms_ref' => $b->returns_terms_ref,
                    // وتصنيفُه المحاسبيّ (وكيل/أصيل/غير مصنَّف) وإجاباتُه لا تُرسَل إلّا لمتجرٍ شغّل أحدَ بابَي الاعتراف — وإلّا بقيت الصفحةُ بحالها حرفًا
                    ...($presentation ? ['accrual_class' => $b->accrual_class ?? Boutique::CLASS_UNCLASSIFIED] + $b->only(Boutique::CLASSIFICATION_FIELDS) : []),
                    ...($soldInName ? ['sold_in_name' => $b->sold_in_name ?? BoutiqueSaleAccrual::SOLD_BY_SHOP] : []),
                    'gross' => round((float) ($sold[$b->id] ?? 0), 3),
                    // وكم ينتظر ورقةً منه — به يُعرف الصفُّ الذي يُفتح
                    'pending' => round((float) ($pending[$b->id] ?? 0), 3),
                    // وأصدرتْ ورقةً في هذا الشهر؟ — خبرٌ عن المضى لا عن الانتظار
                    'settled' => BoutiqueSettlement::where('business_id', $business->id)
                        ->where('boutique_id', $b->id)->where('period', $period)->exists(),
                ] : []),
            ])->all();

        return Inertia::render('Admin/Boutiques/Index', [
            'boutiques' => $rows,
            'canSeeMoney' => $seesMoney,
            /*
             * وما يُرسم من أزرار — من السؤال نفسِه الذي يسأله الخادم (`BoutiqueAccess`).
             *
             * ونافذةُ البوتيك تحمل النسبةَ والشرطَ والملاحظات: لا تُفتح لتعديلٍ إلّا لمن
             * يقرأ ما فيها — فحقلٌ لم يصله لا يُرسَل فارغًا فيُمحى.
             */
            'canCreate' => BoutiqueAccess::manage($user) && BoutiqueAccess::terms($user),
            'canEdit' => BoutiqueAccess::manage($user) && $seesMoney,
            'canTerms' => BoutiqueAccess::terms($user),
            'period' => $period,
            'periods' => $this->periodOptions(),
        ]);
    }

    /* ═══════════ كشفُ الحساب ═══════════ */

    public function show(int $id)
    {
        $business = $this->shop();
        $this->may('view');
        $boutique = $this->find($id);
        $period = Boutiques::period(request()->query('period'));
        $user = auth()->user();
        $seesMoney = BoutiqueAccess::read($user);

        // والكشفُ لمن يقرأ المال — لا يُحسب لغيره ولا يُرسَل
        $statement = $seesMoney ? Boutiques::statement($business->id, $boutique->id, $period) : null;

        /*
         * وآخرُ ورقةٍ لا أوّلُها.
         *
         * صار الشهرُ يحمل ورقاتٍ، و`first()` بلا ترتيبٍ تُعطي أقدمَها —
         * فيقرأ صاحبُ المحلّ ورقةً سُدِّدت من زمنٍ ويظنّها آخرَ ما صدر.
         */
        $settlement = $seesMoney ? BoutiqueSettlement::where('business_id', $business->id)
            ->where('boutique_id', $boutique->id)->where('period', $period)
            ->with('expense:id,status,amount,reference')->latest('id')->first() : null;

        return Inertia::render('Admin/Boutiques/Show', [
            'boutique' => [
                'id' => $boutique->id,
                'name' => $boutique->name,
                'name_en' => $boutique->name_en,
                'phone' => $boutique->phone,
                'contact_person' => $boutique->contact_person,
                // والنسبةُ وشروطُ الاتّفاقية وملاحظاتُها مالٌ — `null` لمن لا يقرؤه
                'rate' => $seesMoney ? (float) $boutique->commission_rate : null,
                'active' => (bool) $boutique->active,
                'notes' => $seesMoney ? $boutique->notes : null,
                'returns_terms' => $seesMoney ? $boutique->returns_terms : null,
                'returns_terms_ref' => $seesMoney ? $boutique->returns_terms_ref : null,
            ],
            'canSeeMoney' => $seesMoney,
            // وحركاتُ البوتيك: لا مفتاحَ في الصفحة والسياسةُ مطفأة — كما في main؛ ومشغّلةً لقارئها بفعله وحده
            ...(BoutiqueMovements::writesCash((int) $boutique->business_id)
                ? ['canSeeMovements' => $seesMoney && (bool) $user?->may(\App\Support\Permissions::BOUTIQUE_MOVEMENTS_VIEW)] : []),
            'canIssue' => BoutiqueAccess::issue($user),
            // والأسعارُ المتّفق عليها: لا مفتاحَ في الصفحة والسياسةُ مطفأة ولا لمن لا يملك فعلَها — كما في main
            ...($this->mayAgree((int) $business->id) ? ['agreements' => $this->agreementsOf((int) $business->id, (int) $boutique->id)] : []),
            'canPay' => BoutiqueAccess::pay($user),
            // والربطُ والنزعُ فعلُهما — يُردّ على الخادم لمن لم يُمنحه (`attach`)
            'canAttach' => BoutiqueAccess::products($user),
            'statement' => $statement,
            /*
             * «مبيعات البوتيك وفواتيره» لصاحب المتجر ومن أذن له بالمال وحده
             * (`BoutiqueSales::mayRead`). ومن لا يملكه لا تصله قائمةُ البوتيكات
             * ولا يُرسم له القسم — والأبوابُ الثلاثة تردّه هي أيضًا (٤٠٣).
             */
            'canSeeSales' => $seesSales = BoutiqueSales::mayRead(auth()->user()),
            'boutiqueOptions' => $seesSales ? Boutique::where('business_id', $business->id)->orderBy('name')->orderBy('id')
                ->get(['id', 'name'])->map(fn (Boutique $b) => ['value' => (int) $b->id, 'label' => (string) $b->name])->all() : [],
            // تحصيلٌ أُلغي بعد صدور الورقة: ما عُلّق سدادُه وما سُدّد قبل تحصيله — انظر `BoutiqueHolds`
            // ولا مفتاحَ في الصفحة لمتجرٍ لم يُكتب فيه معلّقٌ ولا سياسةَ تكتبه — كما في main
            ...(BoutiqueHolds::reachable((int) $business->id) ? ['holds' => $seesMoney && (bool) $user?->may(\App\Support\Permissions::BOUTIQUE_HOLDS)
                ? BoutiqueHolds::of((int) $business->id, (int) $boutique->id) : null] : []),
            // وفواتيرُ العملاء لمتجرٍ يقرؤها وحده — فما سواه يرى نصوصَ main وشاشاتِه (`BoutiqueInvoiceDues::used`)
            // ومالُ البوتيك من الفواتير: سياستُه استُعملت، ولقارئه فعلُه باسمه — وإلّا فالصفحةُ كما في main
            ...(BoutiqueInvoiceDues::used((int) $business->id) ? ['invoice_dues' => (bool) $user?->may(\App\Support\Permissions::BOUTIQUE_INVOICE_MONEY)] : []),
            // مرتجعاتٌ بعد الورقة وما ينتظر منها — انظر `BoutiqueReturns`
            'returns' => $seesMoney ? $this->returnsOf((int) $business->id, $boutique) : null,
            'period' => $period,
            'periods' => $this->periodOptions(),
            /*
             * أصنافُ هذا البوتيك — وهي غيرُ «المنتجات المباعة» أسفلَ الكشف.
             *
             * ذاك جدولُ شهرٍ مضى، وهذا ما يحمله البوتيكُ اليوم: يُقرأ ليُعرف
             * ما عنده، ويُنزع منه صنفٌ رُدّ إلى صاحبه. ولولاه لبقي الإسنادُ
             * في بطاقة كلّ صنفٍ على حدة — وصاحبُ البوتيك يأتي بعشرين قطعة.
             */
            'products' => $this->attached($business->id, $boutique->id),
            /*
             * وما يُختار منه — مُرشَّحًا في الخادم لا مُرسَلًا كلُّه.
             *
             * كتالوجُ محلٍّ يكبر، وإرسالُه كلَّه في كلّ فتحةِ شاشةٍ حِملٌ
             * يثقل مع كلّ صنفٍ يُضاف. فيُبحث فيه من هنا (`only: ['catalog']`)
             * ويُقطع عند حدٍّ يُقال للقارئ أنّه قُطع.
             */
            'catalog' => $this->catalog($business->id),
            'q' => Search::term(request()),
            /*
             * وأُغلق الشهر؟ — في الكشف نفسِه (`partial`) لا في خاصيّةٍ ثانية.
             *
             * كانت `closed` هنا و`partial` هناك يقولان الشيء نفسَه مقلوبًا،
             * وخاصيّتان لسؤالٍ واحد تفترقان يومًا. والجوابُ من الخادم في
             * الحالين: «الشهرُ الجاري» عند متصفّحٍ على توقيتٍ آخر غيرُه عند
             * الخادم الذي يردّ الطلب.
             */
            'settlement' => $settlement ? [
                'id' => $settlement->id,
                'number' => $settlement->number,
                'net' => (float) $settlement->net,
                'gross' => (float) $settlement->gross,
                'commission' => (float) $settlement->commission,
                'issued_at' => optional($settlement->issued_at)->format('Y-m-d H:i'),
                'paid' => $settlement->paid(),
                'expense_reference' => $settlement->expense?->reference,
                ...self::componentsOf($settlement),
            ] : null,
            // الرصيدُ بين المتجر والبوتيك وحركاتُه — لمن يقرأ المال، وفُتح للمتجر سجلُّ المكوّنات أو سُجّل لبوتيكه شيءٌ من قبل
            'ledger' => $seesMoney && BoutiqueDues::reachable((int) $business->id, (int) $boutique->id) ? BoutiqueDues::ledgerFor((int) $business->id, (int) $boutique->id) : null,
            /*
             * وتاريخُ ما صدر — فيُقرأ ما مضى بلا تنقّلٍ بين الشهور.
             */
            'history' => ! $seesMoney ? [] : BoutiqueSettlement::where('business_id', $business->id)
                ->where('boutique_id', $boutique->id)->with('expense:id,status')
                ->orderByDesc('period')->limit(24)->get()
                ->map(fn (BoutiqueSettlement $s) => [
                    'id' => $s->id, 'number' => $s->number, 'period' => $s->period,
                    'gross' => (float) $s->gross, 'commission' => (float) $s->commission,
                    'net' => (float) $s->net, 'paid' => $s->paid(),
                    ...self::componentsOf($s),
                ])->all(),
        ]);
    }

    /* ═══════════ مبيعاتُ البوتيك وفواتيرُه ═══════════ */

    /*
     * ثلاثةُ أبوابٍ للقراءة وحدها. حارسُها ثلاثُ طبقات: المتجرُ يؤوي بوتيكات
     * (`shop`)، وصلاحيّةُ المنتجات على المسار (لتُفتح شاشةُ البوتيك أصلًا)،
     * ثمّ إذنُ المال (`BoutiqueSales::mayRead`) — فموظّفُ المتجر الذي مُنح المنتجاتِ
     * ليُدخل أصنافَ البوتيكات ويرتّبها لا يقرأ عمولاتٍ
     * ولا مستحقّاتٍ ولا فواتير. وكلُّ استعلامٍ مقيَّدٌ بمتجر الجالس — والبوتيكُ
     * والفاتورةُ من متجرٍ آخر يُقرآن «لا شيء» (`filters` و`invoice`).
     */

    private function salesShop(): Business
    {
        $business = $this->shop();
        $this->may('view');
        abort_unless(BoutiqueSales::mayRead(auth()->user()), 403);

        return $business;
    }

    /** صفوفُ الفواتير — صفحةً صفحة من القاعدة */
    public function sales(Request $request)
    {
        $business = $this->salesShop();
        $page = BoutiqueSales::rows((int) $business->id, BoutiqueSales::filters($request, (int) $business->id));

        return response()->json([
            'rows' => $page->items(),
            'page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'total' => $page->total(),
            'per_page' => $page->perPage(),
        ]);
    }

    /**
     * حركاتُ البوتيك — ما سُجّل له وما سُدّد وما رُدّ، كلٌّ بمستنده وقيده (`BoutiqueMovements`).
     *
     * لمن يقرأ مالَ البوتيكات وحده، كالكشف.
     */
    public function movements(Request $request, int $id)
    {
        $business = $this->shop();
        // فعلُها يُسأل أوّلًا على مساره (`may:`، ٤٠٣ كسائر أبواب القسم) — ثمّ سياستُها: مطفأةً لا وجودَ لها (٤٠٤)
        abort_unless(BoutiqueMovements::writesCash((int) $business->id), 404);
        $this->money();
        $boutique = $this->find($id);

        return response()->json(BoutiqueMovements::page((int) $business->id, (int) $boutique->id, BoutiqueMovements::filters($request), auth()->user()));
    }

    /**
     * سعرٌ متّفقٌ عليه لصنفٍ من أصناف البوتيك — سطرٌ بتاريخه ومرجعه (`BoutiquePolicy::record`).
     *
     * بإذن الإصدار: سعرٌ يحسب منه ما على المتجر. ولا أثرَ له إلّا لمتجرٍ سرت عليه السياسة.
     */
    public function agree(Request $request, int $id)
    {
        $business = $this->shop();
        // وفعلُه سُئل على مساره (`may:`، ٤٠٣). ثمّ سياستُه (`boutique_agreed_price`): مطفأةً لا وجودَ له (٤٠٤)
        abort_unless(BoutiquePolicy::on((int) $business->id), 404);
        $this->money('issue');
        $boutique = $this->find($id);
        $data = $request->validate([
            'product_id' => ['required', 'integer'],
            // مقاسُ هذا الصنف وحده — لا مقاسُ صنفٍ آخر ولا متجرٍ آخر
            'variant_id' => ['nullable', 'integer', \Illuminate\Validation\Rule::exists('product_variants', 'id')->where('product_id', (int) $request->input('product_id'))],
            'price' => ['required', 'numeric', 'gt:0', 'max:1000000'],
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'ends_on' => ['nullable', 'date_format:Y-m-d'],
            'reference' => ['required', 'string', 'max:255'],
        ], [], [
            'product_id' => __('الصنف'), 'variant_id' => __('المقاس'), 'price' => __('السعر المتفق عليه'),
            'starts_on' => __('يسري من'), 'ends_on' => __('حتى'), 'reference' => __('مرجع الاتفاق'),
        ]);

        BoutiquePolicy::record((int) $business->id, $boutique, $data, auth()->id(), future: true);

        return back()->with('toast', ['msg' => __('سُجّل السعر المتفق عليه'), 'type' => 'success']);
    }

    /**
     * إنهاءُ اتّفاقٍ على سعر — سطرُ إنهاءٍ بتاريخ سريانه ومرجعه (`BoutiquePolicy::end`)، وسطرُ الاتّفاق لا يُمسّ.
     *
     * بالبابَين نفسِهما: فعلُه على مساره (٤٠٣)، ثمّ سياستُه (٤٠٤)، ثمّ إذنُ الإصدار.
     */
    public function endAgreement(Request $request, int $id, int $agreement)
    {
        $business = $this->shop();
        abort_unless(BoutiquePolicy::on((int) $business->id), 404);
        $this->money('issue');
        $boutique = $this->find($id);
        $data = $request->validate([
            'effective_on' => ['required', 'date_format:Y-m-d'],
            'reference' => ['required', 'string', 'max:255'],
        ], [], [
            'effective_on' => __('يسري الإنهاء من'), 'reference' => __('مرجع الإنهاء'),
        ]);

        BoutiquePolicy::end((int) $business->id, $boutique, $agreement, $data['effective_on'], $data['reference'], auth()->id());

        return back()->with('toast', ['msg' => __('سُجّل إنهاء السعر المتفق عليه'), 'type' => 'success']);
    }

    /** ملخّصُ الشهر — للبوتيك المختار أو للكلّ */
    public function salesSummary(Request $request)
    {
        $business = $this->salesShop();

        return response()->json(BoutiqueSales::summary((int) $business->id, BoutiqueSales::filters($request, (int) $business->id)));
    }

    /** فاتورةٌ بما لبوتيكاتها فيها — والكاملةُ من قسم المبيعات لمن يملكه */
    public function salesOrder(int $order)
    {
        $business = $this->salesShop();
        // الفاتورةُ كاملةً لمن يفتح المبيعات — ومن لا يملكها يرى ما للبوتيكات فيها وحده
        $canOpen = (bool) auth()->user()?->allows('orders');
        $data = BoutiqueSales::invoice((int) $business->id, $order, $canOpen);
        abort_if($data === null, 404);

        return response()->json($data + [
            'can_open' => $canOpen,
            'url' => $canOpen ? route('admin.orders.show', $data['order']['number']) : null,
        ]);
    }

    /** فاتورةُ عميلٍ بلا طلب، بما لبوتيكاتها فيها — بالحارس نفسِه */
    public function salesInvoice(int $invoice)
    {
        $business = $this->salesShop();
        // فعلُها يُسأل أوّلًا على مساره (`may:`، ٤٠٣) — ثمّ سياستُها: مستحقُّ بنود الفاتورة (#271)، وإلّا فلا وجودَ لها (٤٠٤)
        abort_unless(BoutiqueInvoiceDues::used((int) $business->id), 404);
        $canOpen = (bool) auth()->user()?->allows('orders');
        $data = BoutiqueSales::customerInvoice((int) $business->id, $invoice, $canOpen);
        abort_if($data === null, 404);

        return response()->json($data + [
            'can_open' => $canOpen,
            'url' => $canOpen ? route('admin.customerInvoices.show', $data['order']['id']) : null,
        ]);
    }

    /* ═══════════ الإنشاء والتعديل ═══════════ */

    public function store(Request $request)
    {
        /*
         * الإنشاءُ إدارةٌ، ونسبةُ العمولة وشرطُ المرتجع فيه شروطٌ: يُسألان معًا —
         * فلا يولد بوتيكٌ بنسبةٍ كتبها من لا يُغيّرها.
         */
        $this->may('manage');
        $this->may('terms');
        $business = $this->shop();

        $data = $this->validated($request);
        $this->classification($data, (int) $business->id, true);
        $this->soldInName($data, (int) $business->id, true);

        unset($data['classification_reason']);
        Boutique::create($data + ['business_id' => $business->id]);

        return back()->with('toast', ['msg' => __('أُضيف البوتيك'), 'type' => 'success']);
    }

    public function update(Request $request, int $id)
    {
        $this->may('manage');
        $this->shop();
        $boutique = $this->find($id);
        $user = auth()->user();

        /*
         * ═══ والنسبةُ تتغيّر لِما يأتي لا لِما مضى ═══
         *
         * بنودُ ما بِيع تحمل نسبتَها ساعتَها (`order_items.boutique_rate`)،
         * فرفعُها اليوم لا يُعيد حسبةَ كشفِ الشهر الماضي. وهذا مقصودٌ
         * ومحروس — انظر ترويسة الهجرة.
         */
        $before = [$boutique->returns_terms, $boutique->returns_terms_ref];
        $data = $this->validated($request, BoutiqueAccess::terms($user));
        $this->classification($data, (int) $boutique->business_id, BoutiqueAccess::terms($user));
        $this->soldInName($data, (int) $boutique->business_id, BoutiqueAccess::terms($user));

        /*
         * ═══ والشروطُ فعلُها ═══
         *
         * من يُدير البوتيكَ بلا «تغيير نسبة العمولة» يُعدّل اسمَه وهاتفه وحاله —
         * ويُرسل النسبةَ والشرطَ كما هما أو لا يُرسلهما. وقيمةٌ تختلف عمّا حُفظ تُردّ.
         * والملاحظاتُ لا تبلغ من لا يقرأ الكشوف، فلا تُكتب منه: حقلٌ لم يصله لا يُمحى بفراغه.
         */
        if (! BoutiqueAccess::terms($user)) {
            abort_if($this->changesTerms($request, $boutique), 403, __('ليس لديك صلاحية على هذه العملية في البوتيكات.'));
            unset($data['commission_rate'], $data['returns_terms'], $data['returns_terms_ref']);
        }
        if (! BoutiqueAccess::read($user)) {
            unset($data['notes']);
        }

        /*
         * والتعديلُ تحت قفل صفّ البوتيك: حفظان معًا للإجابات يتتابعان، فيبقى في سجلّ التصنيف الأحدثُ واحدًا
         * وعمودُ التصنيف يوافقه. (بيعٌ يقع في اللحظة نفسها يقرأ تصنيفًا واحدًا ويختمه على بنده كاملًا — قديمًا أو جديدًا، لا مزيجًا.)
         */
        $reason = trim((string) ($data['classification_reason'] ?? ''));
        unset($data['classification_reason']);
        $boutique = \Illuminate\Support\Facades\DB::transaction(function () use ($boutique, $data, $reason) {
            $locked = Boutique::where('business_id', $boutique->business_id)->lockForUpdate()->findOrFail($boutique->id);
            $locked->classificationReason = $reason !== '' ? mb_substr($reason, 0, 500) : null;
            $locked->update($data);

            return $locked;
        });

        // وشرطُ المرتجع يحسم مَن يتحمّل — فمن غيّره ومتى يُقرأ في السجلّ
        if ($before !== [$boutique->returns_terms, $boutique->returns_terms_ref]) {
            \App\Support\Activity::log('updated', 'شرط مرتجع البوتيك '.$boutique->name.': '.($boutique->returns_terms ?? 'غير موثّق')
                .($boutique->returns_terms_ref ? ' — '.$boutique->returns_terms_ref : ''), ['subject_id' => $boutique->id, 'subject_type' => 'boutique']);
        }

        return back()->with('toast', ['msg' => __('حُفظ البوتيك'), 'type' => 'success']);
    }

    /**
     * يُحذف البوتيك الذي لا سجلَّ له — وتبقى أصنافُه على الرفّ.
     *
     * فالبضاعةُ الموجودةُ فعلًا لا تُمحى بحذف صفٍّ إداريّ، والبيعةُ التي
     * وقعت تحمل اسمَه لقطةً فلا تفقد معناها.
     *
     * وبوتيكٌ له سجلٌّ ماليّ لا يُحذف — بيعٌ لم تحمله ورقة، أو ورقةٌ مسدَّدةٌ أو لا،
     * أو قطعٌ في باقات، أو مرتجع (`BoutiqueHistory`). فحذفُه يمحو أوراقه بالمفتاح
     * ويُضيّع ما له. والرسالةُ تقول السبب وتدلّ على الإيقاف بدلَه.
     *
     * ويُسأل تحت قفل أصنافه ثمّ المتجر (`BoutiqueHistory::destroy`): فلا يُقرأ السجلُّ
     * فارغًا ثمّ يُكتب فيه قبل الحذف.
     */
    public function destroy(int $id)
    {
        $this->may('manage');
        $this->shop();
        $boutique = $this->find($id);

        // وما له في فواتير عملاء صدرت: بانتظار التحصيل، أو اكتمل ولم تحمله ورقة
        if (BoutiqueInvoiceDues::awaiting((int) $boutique->business_id, (int) $boutique->id)->exists()
            || BoutiqueInvoiceDues::ready((int) $boutique->business_id, (int) $boutique->id, null)->exists()) {
            return back()->withErrors(['boutique' => __('له مستحقٌّ في فواتير عملاء لم تُسوَّ بعد — سوِّه قبل حذفه.')]);
        }

        $refusal = BoutiqueHistory::destroy($boutique);

        if ($refusal !== null) {
            return back()->with('toast', ['msg' => $refusal, 'type' => 'danger'])->withErrors(['boutique' => $refusal]);
        }

        return back()->with('toast', ['msg' => __('حُذف البوتيك — وبقيت أصنافه على الرفّ'), 'type' => 'success']);
    }

    /** جزءُ المكوّنات في ورقة — ونوعُها: تسويةٌ أم سندُ استرداد */
    private static function componentsOf(BoutiqueSettlement $s): array
    {
        return [
            'kind' => $s->kind ?? BoutiqueSettlement::SETTLEMENT,
            'components_due' => (float) $s->components_due,
            'components_credit' => (float) $s->components_credit,
            'components_net' => (float) $s->components_net,
            'components_paid' => $s->components_paid_at !== null || (float) $s->components_due <= 0,
            'standalone_paid' => (int) $s->lines_count === 0 || ($s->expense !== null && $s->expense->status === \App\Models\Expense::PAID),
        ];
    }

    /* ═══════════ التسوية ═══════════ */

    /** طرقُ السداد والاسترداد — ما يعرفه `Books::payingAccount` */
    private const METHODS = ['نقدي', 'تحويل', 'بطاقة', 'شيك'];

    /**
     * سدادُ جزء المكوّنات من ورقة — مدين 2160، ودائن 1370 بما قاصّته، والنقدُ بالباقي.
     *
     * وجزءُ المنفرد لا يُسدَّد من هنا: مصروفُه في «المبالغ المستحقة» كما كان.
     */
    public function payComponents(Request $request, int $id, int $settlement)
    {
        $this->money('pay');
        $business = $this->shop();
        $boutique = $this->find($id);
        // ما صدر يُسدَّد ولو أُطفئ حسابُ القطع — فالمفتاحُ يوقف الجديد لا الدين
        abort_unless(BoutiqueDues::reachable((int) $business->id, (int) $boutique->id), 404);
        $data = $request->validate(['method' => ['required', 'string', \Illuminate\Validation\Rule::in(self::METHODS)]]);

        $doc = BoutiqueSettlement::where('business_id', $business->id)->where('boutique_id', $boutique->id)
            ->where('kind', BoutiqueSettlement::SETTLEMENT)->findOrFail($settlement);
        try {
            BoutiqueDues::pay($doc, $data['method']);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['components' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('سُجّل سدادُ مستحقّات المكوّنات في :number', ['number' => $doc->number]), 'type' => 'success']);
    }

    /** سندُ استرداد: البوتيكُ ردّ نقدًا ما للمتجر عليه — كلَّه أو بعضَه */
    public function refund(Request $request, int $id)
    {
        $this->money('pay');
        $business = $this->shop();
        $boutique = $this->find($id);
        abort_unless(BoutiqueDues::reachable((int) $business->id, (int) $boutique->id), 404);
        $data = $request->validate([
            'method' => ['required', 'string', \Illuminate\Validation\Rule::in(self::METHODS)],
            'amount' => ['nullable', 'numeric', 'gt:0', 'max:1000000'],
        ]);

        try {
            $doc = BoutiqueDues::refund($business, $boutique, $data['method'], null, auth()->user()?->name,
                isset($data['amount']) ? (float) $data['amount'] : null);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['refund' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('سُجّل الاسترداد :number', ['number' => $doc->number]), 'type' => 'success']);
    }

    /* ═══════════ مرتجعٌ بعد الورقة ═══════════ */

    /**
     * قرارُ المحاسب في مرتجعٍ لا يحسمه شرطٌ موثَّق — على البوتيك أو على المتجر، بسببه.
     *
     * بقسم المصروفات لا بقسم المنتجات وحده: هو من يسدّد الأوراق، والقرارُ
     * يُنقص مستحقًّا أو يُنشئ مطالبة.
     */
    public function reviewReturn(Request $request, int $id)
    {
        // قرارٌ يحرّك المستحقَّ أو المطالبة — بفعله لا بالقراءة (`BoutiqueAccess::decide`)
        $this->money('decide');
        $business = $this->shop();
        $boutique = $this->find($id);

        $data = $request->validate([
            'note' => ['required', 'integer'],
            'bearer' => ['required', \Illuminate\Validation\Rule::in(['boutique', 'shop'])],
            'why' => ['required', 'string', 'max:500'],
        ]);

        $note = BoutiqueReturn::where('business_id', $business->id)->where('boutique_id', $boutique->id)->findOrFail($data['note']);

        try {
            BoutiqueReturns::review($note, $data['bearer'], $data['why']);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['returns' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('حُسم المرتجع'), 'type' => 'success']);
    }

    /* ═══════════ تحصيلٌ أُلغي بعد الورقة — `BoutiqueHolds` ═══════════ */

    private function hold(Business $business, Boutique $boutique, int $hold): BoutiqueSheetHold
    {
        // فعلُه يُسأل أوّلًا على مساره (`may:`، ٤٠٣) — ثمّ سياستُه: لا وجودَ له لمتجرٍ لم يُكتب فيه معلّق (٤٠٤)
        abort_unless(BoutiqueHolds::reachable((int) $business->id), 404);

        return BoutiqueSheetHold::where('business_id', $business->id)->where('boutique_id', $boutique->id)->findOrFail($hold);
    }

    /** يُفرج عن معلَّقٍ بسببٍ مكتوب — بإذن السداد: يُطلق مالًا لم يُقبض ثمنُه */
    public function releaseHold(Request $request, int $id, int $hold)
    {
        $this->money('pay');
        $business = $this->shop();
        $row = $this->hold($business, $this->find($id), $hold);
        $data = $request->validate(['why' => ['required', 'string', 'min:3', 'max:255']]);

        try {
            BoutiqueHolds::release($row, $data['why']);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['holds' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('أُفرج عن المعلّق — يُسدَّد الآن'), 'type' => 'success']);
    }

    /** «سُدّد قبل تحصيله» رُوجع — لا قيدَ ولا سداد */
    public function reviewHold(Request $request, int $id, int $hold)
    {
        $this->money();
        $business = $this->shop();
        $row = $this->hold($business, $this->find($id), $hold);
        $data = $request->validate(['why' => ['required', 'string', 'min:3', 'max:255']]);

        try {
            BoutiqueHolds::review($row, $data['why']);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['holds' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('حُفظت المراجعة'), 'type' => 'success']);
    }

    /** يُسدَّد ما سُدّدت الورقةُ دونه بعد أن فُكّ تعليقُه */
    public function payHold(Request $request, int $id, int $hold)
    {
        $this->money('pay');
        $business = $this->shop();
        $row = $this->hold($business, $this->find($id), $hold);
        $data = $request->validate(['method' => ['required', 'string', \Illuminate\Validation\Rule::in(self::METHODS)]]);

        try {
            $amount = BoutiqueHolds::pay($row, $data['method']);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['holds' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('سُدّد المعلّق :amount', ['amount' => number_format($amount, 3)]), 'type' => 'success']);
    }

    /** استلامٌ من البوتيك بمستندٍ ومرجع — يُطفئ مطالباتِه الأقدمَ أوّلًا */
    public function returnReceipt(Request $request, int $id)
    {
        $this->money('pay');
        $business = $this->shop();
        $boutique = $this->find($id);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'gt:0', 'max:1000000'],
            'method' => ['required', 'string', \Illuminate\Validation\Rule::in(self::METHODS)],
            'reference' => ['required', 'string', 'max:120'],
        ]);

        try {
            BoutiqueReturns::receipt($business, $boutique, (float) $data['amount'], $data['method'], $data['reference']);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['returns' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('سُجّل الاستلام من البوتيك'), 'type' => 'success']);
    }

    /** خصمُ المطالبات المفتوحة من ورقةٍ لاحقة لهذا البوتيك لم تُسدَّد */
    public function returnOffset(Request $request, int $id)
    {
        $this->money('pay');
        $business = $this->shop();
        $boutique = $this->find($id);

        $data = $request->validate(['settlement' => ['required', 'integer']]);
        $target = BoutiqueSettlement::where('business_id', $business->id)->where('boutique_id', $boutique->id)->findOrFail($data['settlement']);

        try {
            $total = BoutiqueReturns::offset($business, $boutique, $target);
        } catch (SettlementRefused $e) {
            return back()->withErrors(['returns' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => __('خُصم :amount من الورقة :number', ['amount' => number_format($total, 3), 'number' => $target->number]), 'type' => 'success']);
    }

    /**
     * مرتجعاتُ البوتيك بعد أوراقها — وما يُخصم منه وما يُفعل.
     *
     * @return array{notes: list<array<string, mixed>>, open: float, review: int, targets: list<array<string, mixed>>, can_decide: bool}
     */
    private function returnsOf(int $businessId, Boutique $boutique): array
    {
        $notes = BoutiqueReturn::where('business_id', $businessId)->where('boutique_id', $boutique->id)
            ->with(['settlement:id,number', 'order:id,number'])->latest('id')->limit(100)->get();

        // أوراقٌ لم تُسدَّد قُيّدت يومَ صدورها — منها وحدها يُخصم
        $targets = BoutiqueSettlement::where('business_id', $businessId)->where('boutique_id', $boutique->id)
            ->where('kind', BoutiqueSettlement::SETTLEMENT)->whereNotNull('expense_id')->with('expense')->latest('id')->limit(24)->get()
            ->filter(fn (BoutiqueSettlement $s) => $s->expense && ! $s->expense->isPaid() && Boutiques::accrued($s->expense))
            ->map(fn (BoutiqueSettlement $s) => ['id' => $s->id, 'number' => $s->number, 'payable' => BoutiqueHolds::payNow($s->expense)])
            ->values()->all();

        return [
            'notes' => $notes->map(fn (BoutiqueReturn $n) => [
                'id' => $n->id,
                'order' => $n->order?->number,
                'sheet' => $n->settlement?->number,
                'name' => $n->name,
                'quantity' => (int) $n->quantity,
                'amount' => (float) $n->amount,
                'condition' => $n->condition,
                'status' => $n->status,
                'basis' => $n->basis,
                'terms_ref' => $n->terms_ref,
                'decision_note' => $n->decision_note,
                'sold_at' => optional($n->sold_at)->format('Y-m-d'),
                'returned_at' => optional($n->returned_at)->format('Y-m-d'),
                'booked_at' => optional($n->booked_at)->format('Y-m-d'),
                'remaining' => $n->status === BoutiqueReturn::CLAIM ? BoutiqueReturns::remaining($n) : 0.0,
            ])->all(),
            'open' => round(BoutiqueReturns::claims($businessId, (int) $boutique->id)->sum(fn ($c) => BoutiqueReturns::remaining($c)), 3),
            'review' => $notes->where('status', BoutiqueReturn::REVIEW)->count(),
            'targets' => $targets,
            'can_decide' => BoutiqueAccess::decide(auth()->user()),
            // والاستلامُ والمقاصّةُ مالٌ: بإذن السداد لا بالقراءة
            'can_receive' => BoutiqueAccess::pay(auth()->user()),
        ];
    }

    public function settle(Request $request, int $id)
    {
        $this->money('issue');
        $business = $this->shop();
        $boutique = $this->find($id);
        $period = Boutiques::period($request->input('period'));

        try {
            $settlement = Boutiques::settle($business, $boutique, $period, auth()->user()?->name);
        } catch (SettlementRefused $e) {
            // وما ليس رفضًا يصعد: عطبُ القاعدة يُسجَّل ولا يُعرض جوابًا
            return back()->withErrors(['settlement' => $e->getMessage()]);
        }

        return back()->with('toast', [
            'msg' => __('صدرت التسوية :number — ودخلت المبالغ المستحقة', ['number' => $settlement->number]),
            'type' => 'success',
        ]);
    }

    /* ═══════════ ربطُ الأصناف ═══════════ */

    /**
     * يُسند صنفٌ إلى بوتيك أو يُنزع منه — من شاشة البوتيك نفسها.
     *
     * وشاشةُ الصنف تفعلها أيضًا (حقلٌ في بطاقته). وهما بابان لبابٍ واحد:
     * من يُدخل بضاعةَ بوتيكٍ دفعةً واحدة يريد شاشتَه، ومن يُصحّح صنفًا
     * واحدًا يريد بطاقته.
     */
    public function attach(Request $request, int $id)
    {
        $business = $this->shop();
        // من الشاشة: يراها، ويُسند ويَنزع بفعله (`BoutiqueAccess::products`)
        $this->may('view');
        $this->may('products');
        $boutique = $this->find($id);

        $data = $request->validate([
            'product_ids' => ['required', 'array', 'min:1'],
            'product_ids.*' => ['integer'],
            'detach' => ['nullable', 'boolean'],
        ]);

        $detach = (bool) ($data['detach'] ?? false);

        // وبوتيكٌ مؤرشَف لا تُربط به أصنافٌ جديدة — وفكُّ ما رُبط به مسموح (`BoutiqueHistory`)
        if (! $detach && ! $boutique->active) {
            return back()->withErrors(['product_ids' => BoutiqueHistory::newLinkRefusal((int) $business->id, $boutique->id)]);
        }

        /*
         * ولا يُنقل صنفٌ من بوتيكٍ إلى بوتيكٍ في صمت.
         *
         * `update` لا تسأل عمّا كان: صنفُ «دانة» يصير صنفَ «ريم» بضغطةٍ من
         * شاشة ريم، ولا أحد يُخبر دانة. وكشفُ حسابها بعدها ينقص صنفًا كانت
         * تبيعه — لا لأنّه رُدّ إليها بل لأنّه نُسب لغيرها.
         *
         * فمن أراد النقلَ ينزعه من الأوّل ثمّ يُسنده إلى الثاني: خطوتان
         * يراهما صاحبُهما، لا خطوةٌ واحدةٌ لا تُرى. والشاشةُ تمنع اختيارَه
         * أصلًا وتقول أين هو — وهذا الحاجزُ لمن لم يمرّ بالشاشة.
         */
        /*
         * والكتابةُ في معاملةٍ واحدة، بالترتيب الواحد للأقفال: رفوفُ الأصناف أوّلًا
         * (`StockLedger::lockShelves`)، ثمّ صفُّ البوتيك بالمشاركة (`BoutiqueHistory::holdForLink`)،
         * ثمّ الفحصُ والكتابة.
         *
         * فحذفُ البوتيك لحظةَ الربط لا يُسقط الربطَ بصفحة خطأ: إن سبق الحذفُ رُفض الربطُ برسالته
         * ولم يُكتب شيء، وإن سبق الربطُ رأى الحذفُ الصنفَ المربوط فرُفض. والفحصُ بعد قفل الرفوف:
         * فربطان للصنف نفسه ببوتيكين يتتابعان، فيرى الثاني ما كتبه الأوّل.
         */
        $n = DB::transaction(function () use ($business, $boutique, $data, $detach): int {
            StockLedger::lockShelves((int) $business->id, $data['product_ids']);

            if (! $detach) {
                BoutiqueHistory::holdForLink((int) $business->id, $boutique->id, 'product_ids');

                $held = Product::where('business_id', $business->id)
                    ->whereIn('id', $data['product_ids'])
                    ->whereNotNull('boutique_id')
                    ->where('boutique_id', '!=', $boutique->id)
                    ->count();

                if ($held > 0) {
                    throw ValidationException::withMessages([
                        'product_ids' => __(':n صنفًا مرتبطًا ببوتيكٍ آخر — انزعه من بوتيكه أوّلًا.', ['n' => $held]),
                    ]);
                }
            }

            return Product::where('business_id', $business->id)
                ->whereIn('id', $data['product_ids'])
                ->when($detach, fn ($q) => $q->where('boutique_id', $boutique->id))
                ->update(['boutique_id' => $detach ? null : $boutique->id]);
        });

        return back()->with('toast', [
            'msg' => $detach
                ? __(':n صنفًا نُزعت من البوتيك', ['n' => $n])
                : __(':n صنفًا أُسندت إلى البوتيك', ['n' => $n]),
            'type' => 'success',
        ]);
    }

    /* ═══════════ مساعدات ═══════════ */

    /** حدُّ ما يُرسل من الكتالوج في الفتحة الواحدة — ويُقال للقارئ إن قُطع */
    private const PICK = 50;

    /**
     * أصنافُ البوتيك كما تُقرأ في شاشته — استعلامٌ واحد بلا استعلامٍ لكلّ صفّ.
     *
     * @return list<array<string, mixed>>
     */
    /** يُرسم قسمُ الأسعار المتّفق عليها؟ — بشرط بابِ كتابتها نفسِه: السياسةُ مشغّلة، وفعلُها، وإذنُ الإصدار */
    private function mayAgree(int $businessId): bool
    {
        $user = auth()->user();

        return BoutiquePolicy::on($businessId) && $user !== null
            && $user->may(\App\Support\Permissions::BOUTIQUE_AGREEMENTS) && BoutiqueAccess::issue($user);
    }

    /**
     * سطورُ الاتّفاق لهذا البوتيك — الأحدثُ سريانًا أوّلًا، بحالها اليوم. تاريخٌ يُقرأ ولا يُعدَّل.
     *
     * @return list<array<string, mixed>>
     */
    private function agreementsOf(int $businessId, int $boutiqueId): array
    {
        $today = now()->toDateString();
        $all = BoutiquePriceAgreement::where('business_id', $businessId)->where('boutique_id', $boutiqueId)->with('ending')
            ->orderByDesc('starts_on')->orderByDesc('id')->limit(500)->get();
        $last = [];
        foreach ($all->groupBy('product_id') as $lines) {
            $last += BoutiquePolicy::lastDays($lines);
        }

        return $all->take(200)->map(function (BoutiquePriceAgreement $a) use ($businessId, $today, $last) {
            $from = $a->starts_on->toDateString();
            $end = $last[$a->id] ?? null;

            return [
                'id' => $a->id,
                'product' => Product::withTrashed()->where('business_id', $businessId)->whereKey($a->product_id)->value('name'),
                'variant' => $a->variant_id ? \App\Models\ProductVariant::where('product_id', $a->product_id)->whereKey($a->variant_id)->value('name') : null,
                'price' => (float) $a->price,
                'starts_on' => $from,
                'ends_on' => $a->ends_on?->toDateString(),
                // آخرُ يومٍ يسري فيه فعلًا: نهايتُه المكتوبة أو إنهاؤه أو حلولُ دائمٍ أحدثَ محلَّه
                'last_day' => $end,
                'reference' => $a->reference,
                'by' => $a->created_by ? \App\Models\User::where('business_id', $businessId)->whereKey($a->created_by)->value('name') : null,
                'at' => $a->created_at?->format('Y-m-d H:i'),
                'ending' => $a->ending ? [
                    'effective_on' => $a->ending->effective_on->toDateString(),
                    'reference' => $a->ending->reference,
                    'by' => $a->ending->created_by ? \App\Models\User::where('business_id', $businessId)->whereKey($a->ending->created_by)->value('name') : null,
                    'at' => $a->ending->created_at?->format('Y-m-d H:i'),
                ] : null,
                'state' => $end !== null && $end < $today ? 'ended'
                    : ($from > $today ? 'upcoming' : ($end !== null ? 'ending' : 'active')),
                // يُنهى ما لم يُنهَ ولم ينتهِ: السارياتُ وما لم يبدأ
                'can_end' => $a->ending === null && ($end === null || $end >= $today),
            ];
        })->values()->all();
    }

    private function attached(int $businessId, int $boutiqueId): array
    {
        return Product::where('business_id', $businessId)
            ->where('boutique_id', $boutiqueId)
            ->orderBy('name')
            ->get(['id', 'name', 'sku', 'active', 'quantity', 'alert_qty', 'tracks_stock'])
            ->map(fn (Product $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'sku' => $p->sku,
                'active' => (bool) $p->active,
                // ومن لا يمسك جردًا لا رقمَ له: صفرٌ يُقرأ «نفد» وهو لم ينفد
                'quantity' => $p->tracksStock() ? (int) $p->quantity : null,
                'stock' => $p->tracksStock()
                    ? Product::statusFor((int) $p->quantity, (int) $p->alert_qty)
                    : null,
            ])->all();
    }

    /**
     * ما يُعرض في نافذة الاختيار — أصنافُ هذا المحلّ وحدَه.
     *
     * والمحذوفُ ناعمًا خارجٌ من نفسه: النموذجُ عليه `SoftDeletes`. ويُقال عن
     * كلّ صنفٍ أين هو الآن، فلا يُختار ما هو عند بوتيكٍ آخر بلا علمِ مختاره.
     *
     * وأسماءُ البوتيكات تُقرأ دفعةً واحدة: جدولٌ صغيرٌ وصفٌّ لكلّ منها، لا
     * استعلامٌ لكلّ صنفٍ في القائمة.
     *
     * @return array{rows: list<array<string, mixed>>, more: bool}
     */
    private function catalog(int $businessId): array
    {
        $term = Search::term(request());

        $rows = Product::where('business_id', $businessId)
            ->when($term !== '', fn ($q) => $q->where(function ($w) use ($term) {
                $like = Search::like();
                $w->where('name', $like, '%'.$term.'%')
                    ->orWhere('name_en', $like, '%'.$term.'%')
                    ->orWhere('sku', $like, '%'.$term.'%');
            }))
            ->orderBy('name')
            ->limit(self::PICK + 1)
            ->get(['id', 'name', 'sku', 'boutique_id']);

        $more = $rows->count() > self::PICK;
        $names = Boutique::where('business_id', $businessId)->pluck('name', 'id');

        return [
            'rows' => $rows->take(self::PICK)->map(fn (Product $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'sku' => $p->sku,
                'boutique_id' => $p->boutique_id ? (int) $p->boutique_id : null,
                'boutique_name' => $p->boutique_id ? ($names[$p->boutique_id] ?? null) : null,
            ])->values()->all(),
            'more' => $more,
        ];
    }

    /**
     * إجماليُّ ما بِيع لكلّ بوتيك في الشهر — استعلامٌ واحد لا استعلامٌ لكلّ صفّ.
     *
     * @return array<int, float>
     */
    private function monthlyGross(int $businessId, string $period, bool $pendingOnly = false): array
    {
        $from = Carbon::createFromFormat('Y-m-d', $period.'-01')->startOfMonth();
        $to = (clone $from)->endOfMonth();

        return OrderItem::query()
            ->whereNotNull('order_items.boutique_id')
            // وما ينتظر ورقةً هو ما لا ختمَ عليه — انظر `Boutiques::unsettled`
            ->when($pendingOnly, fn ($q) => $q->whereNull('order_items.boutique_settlement_id')
                // وما بيع بالسياسة لا ينتظر ورقةً قبل اكتمال تحصيله
                ->where(fn ($w) => $w->whereNull('order_items.boutique_policy')
                    ->orWhereIn('order_items.order_id', Order::where('business_id', $businessId)->whereRaw(BoutiquePolicy::orderCollectedSql())->select('id'))))
            ->whereIn('order_items.order_id', Order::where('business_id', $businessId)->sold()
                ->whereBetween('ordered_at', [$from, $to])->select('id'))
            ->selectRaw('order_items.boutique_id, COALESCE(SUM(order_items.total), 0) as gross')
            ->groupBy('order_items.boutique_id')
            ->pluck('gross', 'boutique_id')
            ->map(fn ($v) => (float) $v)
            ->pipe(fn ($sold) => $this->withInvoices($sold->all(), $businessId, $period, $pendingOnly));
    }

    /**
     * وما اكتمل تحصيلُه في الشهر من فواتير العملاء — بما بقي منه، وما رُدّ بعد ورقته خارجٌ كبنود الطلبات.
     *
     * @param  array<int, float>  $sold
     * @return array<int, float>
     */
    private function withInvoices(array $sold, int $businessId, string $period, bool $pendingOnly): array
    {
        $add = function ($rows) use (&$sold) {
            foreach ($rows as $id => $gross) {
                $sold[(int) $id] = round(($sold[(int) $id] ?? 0.0) + (float) $gross, 3);
            }
        };

        $add(BoutiqueInvoiceDues::ready($businessId, null, $period)->toBase()
            ->selectRaw('boutique_invoice_lines.boutique_id, SUM(boutique_invoice_lines.gross - returned_gross) as gross')
            ->groupBy('boutique_invoice_lines.boutique_id')->pluck('gross', 'boutique_id'));

        if (! $pendingOnly) {
            $from = Carbon::createFromFormat('Y-m-d', $period.'-01')->startOfMonth();
            $add(BoutiqueInvoiceLine::where('business_id', $businessId)->whereNotNull('boutique_settlement_id')
                ->whereBetween('collected_at', [$from, (clone $from)->endOfMonth()])
                ->groupBy('boutique_id')->selectRaw('boutique_id, SUM(gross - returned_gross) as gross')->pluck('gross', 'boutique_id'));
        }

        return $sold;
    }

    /**
     * الشهورُ التي تُقرأ: اثنا عشر مضت والشهرُ الجاري.
     *
     * ولا تُبنى في الشاشة: قائمةٌ تُحسب في المتصفّح تختلف عن شهر الخادم
     * لمن جهازُه على توقيتٍ آخر، فيفتح كشفًا لشهرٍ غير الذي اختار.
     *
     * @return list<array{value: string, label: string}>
     */
    private function periodOptions(): array
    {
        $out = [];

        for ($i = 0; $i < 13; $i++) {
            $m = now()->startOfMonth()->subMonths($i);
            $out[] = ['value' => $m->format('Y-m'), 'label' => $m->translatedFormat('F Y')];
        }

        return $out;
    }

    /**
     * أتغيّرت النسبةُ أو شرطُ المرتجع عمّا حُفظ؟ — لمن لا يملك فعلَ الشروط.
     *
     * حقلٌ لم يُرسَل لم يتغيّر. والنسبةُ تُقارَن رقمًا بثلاث خانات، والشرطُ نصًّا بعد التقليم
     * — والفراغُ هو «غير موثَّق» نفسُه.
     */
    private function changesTerms(Request $request, Boutique $boutique): bool
    {
        if ($request->has('commission_rate') && round((float) $request->input('commission_rate'), 3) !== round((float) $boutique->commission_rate, 3)) {
            return true;
        }

        foreach (['returns_terms', 'returns_terms_ref'] as $field) {
            if ($request->has($field) && trim((string) $request->input($field)) !== trim((string) $boutique->{$field})) {
                return true;
            }
        }

        return false;
    }

    /**
     * عقدُه وإجاباتُه عن الاستبيان — تُقبل لمتجرٍ شغّل أحدَ بابَي الاعتراف (قيدَ الحصّة يومَ البيع أو مستحقَّ فواتير العملاء)
     * ولمن يملك فعلَ الشروط وحدَه. والتصنيفُ **محسوبٌ** منها (`Boutique::deriveClassification`) لا يُكتب، ولا يُقبل حقلٌ باسمه.
     *
     * وغيرُ ذلك يسقط من الطلب: لا يُكتب لمن لا يراه، ولا قبل المفتاح. والإجابةُ الفارغةُ أو «لا أعرف» فراغ.
     * وتغيّرُ الإجابات يسري على ما يُباع بعده فقط — ما قُيّد يبقى بحسابه.
     *
     * @param  array<string, mixed>  $data
     */
    private function classification(array &$data, int $businessId, bool $terms): void
    {
        $fields = [...Boutique::CLASSIFICATION_FIELDS, 'classification_reason'];

        if (! $terms || ! BoutiqueSaleAccrual::presentationOpen($businessId)) {
            $data = array_diff_key($data, array_flip($fields));

            return;
        }

        foreach (Boutique::ANSWERS as $q) {
            if (array_key_exists($q, $data)) {
                $data[$q] = in_array($data[$q], [Boutique::YES, Boutique::NO], true) ? $data[$q] : null;
            }
        }
    }

    /**
     * باسم من يبيع — يُكتب لمن يغيّر الشروط وحده، والبابُ مفتوح (مستحقّ الفواتير أو يوم البيع). والمتجرُ فراغٌ.
     *
     * @param  array<string, mixed>  $data
     */
    private function soldInName(array &$data, int $businessId, bool $terms): void
    {
        if (! $terms || ! BoutiqueSaleAccrual::presentationOpen($businessId)) {
            unset($data['sold_in_name']);

            return;
        }

        if (array_key_exists('sold_in_name', $data)) {
            $data['sold_in_name'] = $data['sold_in_name'] === BoutiqueSaleAccrual::SOLD_BY_BOUTIQUE ? BoutiqueSaleAccrual::SOLD_BY_BOUTIQUE : null;
        }
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, bool $terms = true): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'name_en' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:32'],
            'contact_person' => ['nullable', 'string', 'max:120'],
            /*
             * والنسبةُ بين صفرٍ ومئة.
             *
             * فوق المئة يعني أنّ المحلّ يأخذ أكثرَ ممّا بِيع فيصير الصافي
             * سالبًا — دَينًا على البوتيك لا له. وهو رقمٌ يُكتب سهوًا
             * (١٢٠ بدل ١٢) ولا يُكتشف إلّا في كشف آخر الشهر.
             */
            // ومن لا يملك فعلَ الشروط لا يُطلب منه رقمٌ لا يغيّره (`update`)
            'commission_rate' => [$terms ? 'required' : 'nullable', 'numeric', 'min:0', 'max:100'],
            'active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
            /*
             * وشرطُ المرتجع في الاتّفاقية بمرجعه — شرطٌ بلا مرجعٍ لا يُوثَّق.
             *
             * وبلا شرطٍ لا يُفترض أنّ البوتيك يتحمّل: يُعرض كلُّ مرتجعٍ بعد
             * ورقته للمراجعة المحاسبيّة (`BoutiqueReturns::settle`).
             */
            'returns_terms' => ['nullable', \Illuminate\Validation\Rule::in(BoutiqueReturns::TERMS)],
            'returns_terms_ref' => ['nullable', 'required_with:returns_terms', 'string', 'max:255'],
            // وعقدُه وإجاباتُه عن استبيان التصنيف (نعم/لا/لا أعرف)، ويسقط ما لم يُشغَّل أحدُ بابَي الاعتراف (`classification`)
            'contract_ref' => ['nullable', 'string', 'max:190'],
            ...array_fill_keys(Boutique::ANSWERS, ['nullable', \Illuminate\Validation\Rule::in([Boutique::YES, Boutique::NO, 'unknown'])]),
            'tax_registration_no' => ['nullable', 'string', 'max:60'],
            'tax_registered_on' => ['nullable', 'date'],
            'accrual_signoff_ref' => ['nullable', 'string', 'max:190'],
            'classification_reason' => ['nullable', 'string', 'max:500'],
            // وباسم من يبيع: المتجرُ (الفراغ) أو البوتيك — ويسقط ما لم يُشغَّل أحدُ بابَي الاعتراف (`soldInName`)
            'sold_in_name' => ['nullable', \Illuminate\Validation\Rule::in(BoutiqueSaleAccrual::SOLD_IN_NAMES)],
        ], [
            'name.required' => __('اسم البوتيك مطلوب'),
            'commission_rate.max' => __('النسبة لا تتجاوز ١٠٠٪ — وإلا صار الصافي دَينًا على البوتيك.'),
        ]) + ['active' => (bool) $request->boolean('active', true)];
    }
}
