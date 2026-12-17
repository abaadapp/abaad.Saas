<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Category;
use App\Models\Customer;
use App\Models\CustomerAddress;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Support\Carbon;
use RuntimeException;

/**
 * متجرٌ تجريبيٌّ لتاجر موادَّ كيميائية — يبيع لجهاتٍ لا لمارّة.
 *
 * ═══ ما يُعرض ═══
 *
 * كتالوجٌ بعبواته (برميل ٢٠٠ لتر، جالون ٢٠ لتر، كيس ٢٥ كغ) في ستّة تصنيفات،
 * وجهاتٌ صناعيّةٌ وفندقيّةٌ وحكوميّة بسجلّاتها التجاريّة وأرقامها الضريبيّة،
 * ومشاريعُ توريدٍ وعقودٌ سنويّة، وعروضُ أسعارٍ بكلّ حالاتها، وفواتيرُ صدرت منها
 * وسُلّمت على دفعات وحُصّل بعضُها.
 *
 * ═══ ويُكتب بالأبواب الحقيقيّة ═══
 *
 * لا صفوفٌ تُرصّ: العرضُ بـ`Quotations::save`، والفاتورةُ بتحويله ثمّ
 * `CustomerInvoices::issue`، والتسليمُ بـ`InvoiceDeliveries::create`، والتحصيلُ
 * بـ`CustomerPayments::record`. فالذممُ والمخزونُ والقيودُ متوازنةٌ كما في متجرٍ
 * عامل — ومن يفتح «المالية» يجد ميزانًا لا أرقامًا مرصوصة.
 *
 * وكلّ ذلك تحت `DemoGuard` كأخيه `DemoStore`: لا يُكتب إلّا في متجرٍ موسوم.
 */
final class DemoChemicals
{
    /** [الاسم، التصنيف، التكلفة، السعر، الوحدة] */
    private const CATALOG = [
        ['هيبوكلوريت الصوديوم 12% (كلور سائل) — جالون 20 لتر', 'معالجة المياه', 4.2, 6.5, 'جالون'],
        ['هيبوكلوريت الصوديوم 12% (كلور سائل) — برميل 200 لتر', 'معالجة المياه', 38, 55, 'برميل'],
        ['هيبوكلوريت الكالسيوم 70% (كلور حبيبات) — دلو 45 كغ', 'معالجة المياه', 52, 72, 'دلو'],
        ['كبريتات الألومنيوم (الشبّة) — كيس 50 كغ', 'معالجة المياه', 7.5, 11, 'كيس'],
        ['بولي كلوريد الألومنيوم PAC — كيس 25 كغ', 'معالجة المياه', 9, 13.5, 'كيس'],
        ['كربونات الصوديوم (صودا آش) — كيس 50 كغ', 'معالجة المياه', 8.2, 12, 'كيس'],
        ['مانع ترسّب لأغشية RO — جالون 25 كغ', 'معالجة المياه', 28, 42, 'جالون'],
        ['ميتابيسلفيت الصوديوم — كيس 25 كغ', 'معالجة المياه', 11, 16.5, 'كيس'],
        ['حمض الهيدروكلوريك 33% — جالون 30 لتر', 'أحماض', 5.5, 8.5, 'جالون'],
        ['حمض الهيدروكلوريك 33% — حاوية IBC 1000 لتر', 'أحماض', 140, 195, 'حاوية'],
        ['حمض الكبريتيك 98% — جالون 35 كغ', 'أحماض', 9, 13.5, 'جالون'],
        ['حمض النيتريك 60% — جالون 35 كغ', 'أحماض', 16, 24, 'جالون'],
        ['حمض الفوسفوريك 85% — جالون 35 كغ', 'أحماض', 22, 32, 'جالون'],
        ['حمض الستريك — كيس 25 كغ', 'أحماض', 19, 27, 'كيس'],
        ['صودا كاوية سائلة 50% — برميل 250 كغ', 'قلويات', 62, 88, 'برميل'],
        ['صودا كاوية رقائق 99% — كيس 25 كغ', 'قلويات', 9.8, 14.5, 'كيس'],
        ['هيدروكسيد البوتاسيوم رقائق — كيس 25 كغ', 'قلويات', 26, 37, 'كيس'],
        ['جير مطفأ (هيدروكسيد الكالسيوم) — كيس 25 كغ', 'قلويات', 2.8, 4.5, 'كيس'],
        ['بيكربونات الصوديوم — كيس 25 كغ', 'قلويات', 6.5, 9.5, 'كيس'],
        ['أسيتون صناعي — برميل 160 كغ', 'مذيبات', 120, 165, 'برميل'],
        ['كحول أيزوبروبيل IPA 99% — برميل 160 كغ', 'مذيبات', 150, 210, 'برميل'],
        ['ثنر مذيب الطلاء — جالون 18 لتر', 'مذيبات', 7, 10.5, 'جالون'],
        ['ميثانول — برميل 160 كغ', 'مذيبات', 55, 78, 'برميل'],
        ['زيلين — برميل 180 كغ', 'مذيبات', 105, 145, 'برميل'],
        ['جلايكول الإيثيلين (مضاد تجمّد) — برميل 230 كغ', 'مذيبات', 135, 185, 'برميل'],
        ['منظّف قلوي للأرضيات الصناعية — جالون 20 لتر', 'منظفات صناعية', 6, 9.5, 'جالون'],
        ['مزيل شحوم صناعي — جالون 20 لتر', 'منظفات صناعية', 8, 12.5, 'جالون'],
        ['منظّف CIP لمصانع الأغذية — جالون 25 كغ', 'منظفات صناعية', 14, 21, 'جالون'],
        ['معقّم رباعي الأمونيوم — جالون 20 لتر', 'منظفات صناعية', 12, 18, 'جالون'],
        ['بيروكسيد الهيدروجين 50% — جالون 30 كغ', 'منظفات صناعية', 13, 19.5, 'جالون'],
        ['جلسرين نقي 99.5% — جالون 25 كغ', 'منظفات صناعية', 18, 26, 'جالون'],
        ['كلوريد الكالسيوم — كيس 25 كغ', 'منظفات صناعية', 4.5, 7, 'كيس'],
        ['قفازات نتريل مقاومة للكيماويات — زوج', 'معدات السلامة', 1.2, 2.5, 'زوج'],
        ['نظارات واقية من الرذاذ', 'معدات السلامة', 0.9, 2, 'حبة'],
        ['كمامة نصف وجه بفلتر كيميائي', 'معدات السلامة', 6.5, 11, 'حبة'],
        ['بدلة واقية من المواد الكيميائية', 'معدات السلامة', 9, 15, 'حبة'],
        ['محطة غسيل العين الطارئة', 'معدات السلامة', 18, 29, 'حبة'],
        ['مضخة براميل يدوية', 'معدات السلامة', 8, 14, 'حبة'],
    ];

    /** [الاسم، المسؤول، المدينة] — جهاتٌ تشتري بالآجل وبعروض أسعار */
    private const COMPANIES = [
        ['شركة مسقط لتحلية المياه', 'م. سعيد البلوشي — مدير المشتريات', 'بركاء'],
        ['مصنع صحار للبلاستيك', 'أحمد الشعيلي — المشتريات', 'صحار'],
        ['فندق الخليج الكبير', 'منى الرواحي — الإدارة الهندسية', 'مسقط'],
        ['مصنع الريان للأغذية', 'خالد الكندي — مدير الجودة', 'الرسيل'],
        ['شركة البريمي للطلاء', 'ناصر العامري — مدير المصنع', 'البريمي'],
        ['مسابح الواحة', 'يوسف المعمري', 'مسقط'],
        ['جامعة مسقط الأهلية — المختبرات', 'د. هدى الهنائي', 'مسقط'],
        ['شركة الدقم للخدمات النفطية', 'م. راشد الزدجالي — العمليات', 'الدقم'],
        ['مستشفى النهضة الخاص', 'فاطمة السيابي — الخدمات المساندة', 'مسقط'],
        ['شركة الباطنة للمقاولات', 'حمد الغيثي — المشتريات', 'صحار'],
        ['مختبرات الجودة العُمانية', 'ريم البوسعيدي', 'مسقط'],
        ['شركة نزوى للصناعات المعدنية', 'طلال الحارثي — الصيانة', 'نزوى'],
        ['منتجع شاطئ صلالة', 'ماجد الكثيري — الخدمات', 'صلالة'],
        ['مصنع عُمان للمنظفات', 'أسماء البلوشي — التخطيط', 'الرسيل'],
        ['مصنع الشرق للمشروبات', 'سالم العلوي — الجودة', 'صحار'],
        ['بلدية السيب — قسم الصيانة', 'عبدالله الرحبي', 'السيب'],
        ['شركة صور للأسماك', 'سعيد العريمي', 'صور'],
        ['مغسلة النخبة الصناعية', 'لطيفة الشحي', 'مسقط'],
        ['مصنع الرستاق للأعلاف', 'حمود الرواحي', 'الرستاق'],
        ['مزرعة الوادي الأخضر', 'علي المحروقي', 'إبراء'],
        ['شركة إبراء للإنشاءات', 'م. خميس الحجري', 'إبراء'],
        ['مصنع الأمل للورق', 'شيماء الكندي — المشتريات', 'صحار'],
        ['شركة السلطنة للتبريد', 'أحمد الفارسي', 'مسقط'],
        ['مركز الخوض للياقة', 'نورة السعدي', 'الخوض'],
    ];

    private const SUPPLIERS = [
        'الشركة الوطنية للكيماويات', 'كيماويات الخليج — جبل علي', 'مؤسسة المحيط للتجارة',
        'شركة صلالة للمواد الصناعية', 'المتحدة للبتروكيماويات', 'معدات السلامة المتقدمة',
    ];

    private const TERMS = "الأسعار بالريال العماني ولا تشمل ضريبة القيمة المضافة 5%.\nالتوريد خلال 7 أيام عمل من تاريخ أمر الشراء، تسليم موقع العميل داخل مسقط.\nالدفع خلال 30 يومًا من تاريخ الفاتورة.\nشهادة التحليل (COA) وصحيفة بيانات السلامة (SDS) مرفقة مع كل شحنة.";

    /** @var array<string, int> [اسم التصنيف => معرّفه] */
    private array $categories = [];

    /** @var array<int, string> [معرّف المنتج => وحدته] */
    private array $units = [];

    /** @var array<int, string> [معرّف المنتج => تصنيفه] */
    private array $categoryOf = [];

    /** @var array<int, list<int>> */
    private array $opening = [];

    private const BULK = ['برميل', 'حاوية', 'دلو'];

    /** [التصنيف => فهرسُ مورّده في `SUPPLIERS`] */
    private const SUPPLIER_OF = [
        'معالجة المياه' => 0, 'أحماض' => 1, 'منظفات صناعية' => 2,
        'قلويات' => 3, 'مذيبات' => 4, 'معدات السلامة' => 5,
    ];

    public function __construct(private readonly Business $business, private readonly array $size)
    {
        DemoGuard::assertDemo($business);
    }

    /** الفرعان: المستودعُ الرئيسيّ وفرعٌ في المنطقة الصناعيّة */
    public static function branchNames(): array
    {
        return ['المستودع الرئيسي — الرسيل', 'فرع صحار الصناعية'];
    }

    /** ضريبةُ القيمة المضافة مفعّلة وتُضاف فوق السعر — كما يُسعِّر البيعُ للجهات */
    public function settings(): void
    {
        foreach (['vat_enabled' => '1', 'vat_rate' => '5', 'tax_mode' => 'exclusive'] as $key => $value) {
            Setting::updateOrCreate(['business_id' => $this->business->id, 'key' => $key], ['value' => $value]);
        }

        BusinessTypes::provision($this->business);
        $this->categories = Category::where('business_id', $this->business->id)->pluck('id', 'name')->all();
    }

    /**
     * الكتالوج — بلا رصيد: الرصيدُ يدخل يومَ الافتتاح بجرده (`DemoChemicalsYear::open`).
     *
     * كان المنتجُ يُولد بكميّته وأرصدةِ فروعه صفوفًا تُكتب، بلا حركةٍ ولا قيد.
     * فالرفُّ يقول مئتين، و«حركات المخزون» تقول لا شيء، والدفترُ لا يعرف أنّ
     * في المستودع بضاعةً أصلًا — ومنه خرج حسابُ مخزونٍ سالب في الميزانيّة.
     *
     * @param  list<Branch>  $branches
     * @return list<Product>
     */
    public function products(array $branches): array
    {
        $bid = $this->business->id;
        $products = [];

        foreach (self::CATALOG as $i => [$name, $category, $cost, $price, $unit]) {
            // المخزونُ بالعبوة: البراميلُ بالعشرات، والأكياسُ والجوالينُ بالمئات
            $qty = in_array($unit, self::BULK, true) ? mt_rand(18, 40) : mt_rand(90, 220);

            $products[] = $p = Product::create([
                'business_id' => $bid,
                'category_id' => $this->categories[$category] ?? null,
                'name' => $name,
                'description' => __('درجة صناعية — مع شهادة تحليل وصحيفة بيانات السلامة.'),
                'sku' => 'CHEM-'.str_pad((string) ($i + 1), 4, '0', STR_PAD_LEFT),
                'barcode' => '629'.str_pad((string) (2000000 + $i), 10, '0', STR_PAD_LEFT),
                'price' => $price, 'cost' => $cost, 'quantity' => 0,
                'alert_qty' => in_array($unit, self::BULK, true) ? 10 : 40,
                'tax' => 5, 'discount' => 0, 'active' => true,
            ]);
            $this->units[$p->id] = $unit;
            $this->categoryOf[$p->id] = $category;

            // ثلثاه في المستودع الرئيسيّ والباقي في الفرع
            $main = (int) ceil($qty * 2 / 3);
            $this->opening[$p->id] = [];
            foreach ($branches as $k => $branch) {
                BranchStock::create([
                    'business_id' => $bid, 'branch_id' => $branch->id, 'product_id' => $p->id, 'quantity' => 0,
                ]);
                $this->opening[$p->id][$k] = $k === 0 ? $main : ($k === 1 ? $qty - $main : 0);
            }
        }

        return $products;
    }

    /** @return array<int, list<int>> [المنتج => رصيدُ افتتاح كلّ فرع] */
    public function opening(): array
    {
        return $this->opening;
    }

    /** البراميلُ والحاوياتُ والدلاء — تُباع بالواحد وتُخزَّن بالعشرات */
    public function isBulk(Product $p): bool
    {
        return in_array($this->units[$p->id] ?? '', self::BULK, true);
    }

    public function unitOf(Product $p): ?string
    {
        return $this->units[$p->id] ?? null;
    }

    /** مورّدُ الصنف من تصنيفه — انظر `SUPPLIERS` */
    public function supplierIndex(Product $p): int
    {
        return self::SUPPLIER_OF[$this->categoryOf[$p->id] ?? ''] ?? 0;
    }

    /** @return list<Customer> */
    public function customers(): array
    {
        $bid = $this->business->id;
        $out = [];

        foreach (self::COMPANIES as $i => [$name, $contact, $city]) {
            $out[] = $c = Customer::create([
                'business_id' => $bid,
                'name' => $name,
                'legal_name' => $name.' ش.م.م',
                'customer_type' => str_contains($name, 'بلدية') ? 'جهة حكومية' : 'شركة',
                'contact_person' => $contact,
                'phone' => '+9682'.str_pad((string) mt_rand(0, 9999999), 7, '0', STR_PAD_LEFT),
                'email' => 'procurement'.($i + 1).'@example.om',
                'address' => $city.' — عُمان',
                'billing_address' => __('ص.ب :box، :city، سلطنة عُمان', ['box' => 100 + $i * 7, 'city' => $city]),
                'tax_number' => 'OM1100'.str_pad((string) mt_rand(0, 999999), 6, '0', STR_PAD_LEFT),
                'commercial_registration' => (string) mt_rand(1000000, 1399999),
                'payment_terms_days' => $i % 4 === 0 ? 60 : 30,
                'credit_limit' => [5000, 10000, 15000, 25000][$i % 4],
                'allow_credit_sales' => true,
            ]);

            CustomerAddress::create([
                'customer_id' => $c->id, 'label' => __('الموقع'),
                'city' => $city, 'area' => __('المنطقة الصناعية'), 'street' => __('شارع :n', ['n' => 1 + $i % 30]),
                'is_default' => true,
            ]);
        }

        return $out;
    }

    /** @return list<Supplier> */
    public function suppliers(): array
    {
        return collect(self::SUPPLIERS)->map(fn (string $name, int $i) => Supplier::create([
            'business_id' => $this->business->id,
            'name' => $name,
            'phone' => '+9682'.str_pad((string) mt_rand(0, 9999999), 7, '0', STR_PAD_LEFT),
            'email' => 'sales'.($i + 1).'@supplier.example',
            'contact_person' => ['سالم الحارثي', 'Rajesh Kumar', 'خالد البلوشي', 'ناصر الكثيري', 'Ahmed Farouk', 'مها الرواحي'][$i],
            'notes' => __('مورّد مواد كيميائية — متجر تجريبي'),
        ]))->all();
    }

    /**
     * المشاريعُ وعروضُ الأسعار والفواتيرُ والتسليمُ والتحصيل — أحداثٌ في سنة المتجر.
     *
     * كلُّ خطوةٍ تقع في يومها والساعةُ عليه (`DemoChemicalsYear`): العرضُ يُكتب يومَ
     * يُكتب، ويُرسل بعده بيوم، ويُقبل بعد أيّام، والفاتورةُ تصدر ثمّ تُسلَّم من رفٍّ
     * فيه ما يُسلَّم — وما نقص منه طُلب من مورّده قبلها — ثمّ تُحصَّل في أجلها.
     *
     * @param  list<Product>  $products
     * @param  list<Customer>  $customers
     * @param  list<User>  $staff
     */
    public function trade(DemoChemicalsYear $year, array $products, array $customers, array $staff, Carbon $from): void
    {
        $bid = $this->business->id;
        $owner = $staff[0];
        $today = $year->today;
        $byCategory = collect($products)->groupBy(fn (Product $p) => $this->categoryOf[$p->id] ?? '');
        $pick = fn (array $cats, int $n) => collect($cats)->flatMap(fn ($c) => $byCategory->get($c, collect()))->shuffle(mt_rand())->take($n)->values();

        $projects = [
            ['توريد مواد معالجة المياه — محطة تحلية بركاء', 0, 'توريد', Project::ACTIVE, ['معالجة المياه', 'أحماض', 'قلويات'], 'بركاء — المنطقة الصناعية'],
            ['عقد سنوي لمواد التنظيف والتعقيم', 2, 'عقد سنوي', Project::ACTIVE, ['منظفات صناعية', 'معدات السلامة'], 'مسقط — القرم'],
            ['تجهيز خط الإنتاج الجديد بمواد CIP', 3, 'توريد', Project::ACTIVE, ['منظفات صناعية', 'أحماض', 'قلويات'], 'الرسيل'],
            ['توريد مذيبات لخط الطلاء', 4, 'توريد', Project::DONE, ['مذيبات'], 'البريمي'],
            ['صيانة المسابح — موسم الصيف', 5, 'صيانة', Project::ACTIVE, ['معالجة المياه', 'معدات السلامة'], 'مسقط'],
            ['كيماويات المختبرات — الفصل الدراسي', 6, 'توريد', Project::ON_HOLD, ['أحماض', 'مذيبات', 'معدات السلامة'], 'مسقط — الخوض'],
            ['تنظيف خزانات الوقود — منشأة الدقم', 7, 'خدمات', Project::ACTIVE, ['منظفات صناعية', 'مذيبات', 'معدات السلامة'], 'الدقم'],
        ];

        $days = max(30, (int) $from->diffInDays($today));

        foreach ($projects as $k => [$name, $ci, $kind, $status, $cats, $site]) {
            $customer = $customers[$ci];
            $start = $from->copy()->addDays((int) ($days * ($k / (count($projects) + 1))) + 5)->setTime(9, 0);

            $year->at($start, 'مشروع', function () use ($year, $bid, $owner, $customer, $name, $kind, $status, $cats, $site, $k, $pick, $today) {
                $project = Projects::save($bid, null, [
                    'name' => $name, 'customer_id' => $customer->id, 'kind' => $kind, 'status' => Project::ACTIVE,
                    'location' => $site, 'budget' => 1000,
                    'starts_at' => now()->toDateString(),
                    'ends_at' => now()->addMonths($kind === 'عقد سنوي' ? 12 : 4)->toDateString(),
                ], $owner->id);

                // دفعاتُ المشروع: عرضٌ يُقبل فيصير فاتورةً تُسلَّم وتُحصَّل — حتى اليوم
                $at = now()->copy()->setTime(10, 0);
                for ($round = 0; $round < 4 && $at->lt($today->copy()->subDays(3)); $round++) {
                    $year->at($at->copy(), 'عرض مشروع', function () use ($year, $customer, $project, $cats, $round, $owner, $name, $k, $pick) {
                        $q = $this->quote($customer, $project, $pick($cats, 2 + ($round % 3)), $owner, $round === 0 ? $name : null);
                        $this->settle($year, $q, $customer, $owner, $round, $k);
                    });
                    $at = $at->copy()->addDays(mt_rand(18, 40));
                }

                /*
                 * وقيمةُ المشروع تُقاس على حجمه لا تُكتب قبله: الجاري فُوتر نصفُه
                 * أو ثلثاه، والمكتملُ فُوتر كلُّه، والمعلَّقُ لم يبلغ ثلثَه.
                 */
                $year->afterwards(function () use ($project, $status, $k) {
                    $quoted = (float) Projects::summary($project->fresh())['quoted'];
                    $factor = match ($status) {
                        Project::DONE => 1.0,
                        Project::ON_HOLD => 3.2,
                        default => [1.5, 1.8, 2.2][$k % 3],
                    };
                    $project->update([
                        'status' => $status,
                        'budget' => max(1000, (int) (ceil($quoted * $factor / 500) * 500)),
                    ]);
                });
            });
        }

        /*
         * وعروضُ الأيّام الأخيرة — مفتوحةٌ تنتظر الجهة.
         *
         * بلاها يفتح من يُعرض عليه النظامُ قائمةً كلُّ ما فيها حُسم، فلا يرى
         * العرضَ في أوّل حياته: مسودّةٌ تُراجَع، ومُرسَلٌ ينتظر، ومقبولٌ لم يُفوتر بعد.
         */
        foreach ([
            [9, 'مسودة', 'تسعير مواد معالجة مياه التبريد'],
            [1, 'مُرسل', 'توريد شهري — حبيبات الكلور والشبّة'],
            [13, 'مُرسل', 'مذيبات لتنظيف خطوط الإنتاج'],
            [2, 'مقبول', 'توريد مواد التنظيف — الربع القادم'],
            [17, 'مسودة', 'مستلزمات السلامة لفريق الصيانة'],
            [0, 'مُرسل', 'توسعة محطة التحلية — المرحلة الثانية'],
        ] as $n => [$ci, $state, $subject]) {
            $customer = $customers[$ci % count($customers)];
            $year->at($today->copy()->subDays(1 + $n * 2)->setTime(11, 0), 'عرض مفتوح', function () use ($bid, $customer, $state, $subject, $staff, $n, $pick) {
                $project = Project::where('business_id', $bid)->where('customer_id', $customer->id)
                    ->where('status', Project::ACTIVE)->first();
                $q = $this->quote($customer, $project, $pick(array_keys(self::SUPPLIER_OF), 2 + $n % 3), $staff[$n % count($staff)], $subject);
                if ($state !== Quotation::DRAFT) {
                    Quotations::mark($q, Quotation::SENT);
                }
                if ($state === Quotation::ACCEPTED) {
                    Quotations::mark($q->fresh(), Quotation::ACCEPTED);
                }
            });
        }

        // وعروضٌ لجهاتٍ بلا مشروع — بيعٌ متفرّق بكلّ الحالات
        $others = array_slice($customers, 8);
        $count = max(18, intdiv((int) $this->size['orders'], 12));
        for ($i = 0; $i < $count; $i++) {
            $customer = $others[$i % count($others)];
            $at = $from->copy()->addDays((int) ($days * ($i / $count)) + mt_rand(2, 10))->setTime(10, 15);
            if ($at->gt($today->copy()->subDay())) {
                $at = $today->copy()->subDays(1 + $i % 5)->setTime(10, 15);
            }
            $year->at($at, 'عرض سعر', function () use ($year, $customer, $staff, $owner, $i, $pick) {
                $q = $this->quote($customer, null, $pick(array_keys(self::SUPPLIER_OF), 1 + $i % 4), $staff[$i % count($staff)], null);
                // والملحُ لا يُلغي الترقيم: (7i + 3·(2i+1)) ٪ 10 يمرّ على المصائر العشرة كلّها
                $this->settle($year, $q, $customer, $owner, $i, 2 * $i + 1);
            });
        }
    }

    /** @param  \Illuminate\Support\Collection<int, Product>  $items */
    private function quote(Customer $customer, ?Project $project, $items, User $by, ?string $subject): Quotation
    {
        $lines = $items->map(function (Product $p) {
            $big = $this->isBulk($p);

            return [
                'product_id' => $p->id,
                'description' => $p->name,
                // الجهاتُ تشتري بالجملة: براميلُ بالعشرات وأكياسٌ بالمئات
                'quantity' => $big ? mt_rand(3, 14) : mt_rand(20, 120),
                'unit' => $this->units[$p->id] ?? null,
                // سعرُ الجهة: خصمُ كميّةٍ أحيانًا على سعر القائمة
                'unit_price' => round((float) $p->price * (mt_rand(0, 2) === 0 ? 0.95 : 1), 3),
                'discount' => 0,
            ];
        })->all();

        if (mt_rand(0, 3) === 0) {
            $lines[] = ['product_id' => null, 'description' => __('نقل وتوصيل إلى موقع العميل'), 'quantity' => 1, 'unit' => __('رحلة'), 'unit_price' => 35, 'discount' => 0];
        }

        return Quotations::save($this->business->id, null, $customer, [
            'project_id' => $project?->id,
            'issued_at' => now()->toDateString(),
            'valid_until' => now()->addDays(15)->toDateString(),
            'subject' => $subject ?? __('توريد مواد كيميائية'),
            'attention_to' => $customer->contact_person,
            'terms' => self::TERMS,
        ], $lines, $by->id);
    }

    /**
     * مصيرُ العرض — والأقدمُ أكثرُ حسمًا.
     *
     * أغلبُها يُقبل ويصير فاتورةً تُسلَّم وتُحصَّل، وبعضُها يُرفض، وما صدر في
     * الأسبوعين الأخيرين يبقى مفتوحًا ينتظر الجهة، وبعضُ القديم ينتهي بلا جواب.
     */
    private function settle(DemoChemicalsYear $year, Quotation $q, Customer $customer, User $owner, int $i, int $salt): void
    {
        $age = (int) now()->diffInDays($year->today);
        $roll = ($i * 7 + $salt * 3) % 10;
        $send = fn () => Quotations::mark($q->fresh(), Quotation::SENT);

        if ($age < 14) {
            if ($roll % 2 === 0) {
                $year->at(now()->addHours(3), 'إرسال عرض', $send);
            }

            return;
        }

        $year->at(now()->addDay()->setTime(9, 0), 'إرسال عرض', $send);

        if ($roll === 0) {
            $year->at(now()->addDays(5)->setTime(13, 0), 'رفض عرض', fn () => Quotations::mark($q->fresh(), Quotation::REJECTED));

            return;
        }
        if ($roll === 1) {
            // أُرسل ولم يُجب — ومضى تاريخُه فيُقرأ منتهيًا
            return;
        }

        $year->at(now()->addDays(3)->setTime(12, 0), 'قبول عرض', fn () => Quotations::mark($q->fresh(), Quotation::ACCEPTED));
        $year->at(now()->addDays(4)->setTime(10, 0), 'فاتورة من عرض', fn () => $this->invoice($year, $q, $customer, $owner, $roll));
    }

    /** الفاتورةُ من العرض، ثمّ تسليمُها من المستودع، ثمّ تحصيلُها في أجلها */
    private function invoice(DemoChemicalsYear $year, Quotation $q, Customer $customer, User $owner, int $roll): void
    {
        $invoice = Quotations::convert($q->fresh(), $owner->id);
        $invoice->update([
            'issued_at' => now()->toDateString(),
            'due_at' => now()->addDays((int) ($customer->payment_terms_days ?? 30))->toDateString(),
            'po_number' => 'PO-'.mt_rand(24000, 26999),
        ]);
        $invoice = CustomerInvoices::issue($invoice->fresh(), $owner->id)->load('items');

        // ما صدرت به الفاتورةُ محجوزٌ على رفّ المستودع — وما نقص منه يُطلب الآن
        $wanted = $invoice->items->filter(fn ($l) => $l->product_id)
            ->groupBy('product_id')->map(fn ($ls) => (int) $ls->sum('quantity'))->all();
        $year->commit($wanted);
        $year->reorder(array_map('intval', array_keys($wanted)));

        // التسليم: كاملٌ لأغلبها، وعلى دفعتين لبعضها — والثانيةُ لم تخرج لبعضه
        $partial = $roll % 3 === 0;
        $first = $invoice->items->mapWithKeys(fn ($l) => [$l->id => $partial ? max(1, (int) floor((float) $l->quantity / 2)) : (int) $l->quantity])->all();
        $year->at(now()->addDays(5)->setTime(8, 30), 'تسليم فاتورة', function () use ($year, $invoice, $first, $partial, $roll) {
            $this->deliver($year, $invoice, $first, 0);

            if ($partial && $roll !== 3) {
                $year->at(now()->addDays(10)->setTime(8, 30), 'تسليم الدفعة الثانية',
                    fn () => $this->deliver($year, $invoice, InvoiceDeliveries::remaining($invoice->fresh('items')), 0));
            }
        });

        // التحصيل: الأقدمُ مسدَّد، وبعضُه جزئيّ، والأحدثُ ينتظر أجله — وبعضُه تأخّر
        if (in_array($roll, [4, 9], true)) {
            return;
        }
        $year->at(now()->addDays(mt_rand(15, 45))->setTime(12, 30), 'تحصيل فاتورة', function () use ($invoice, $customer, $owner, $roll) {
            $invoice = $invoice->fresh();
            $total = (float) $invoice->total;
            $amount = $roll === 5 ? round($total * 0.5, 3) : $total;

            CustomerPayments::record($this->business->id, $customer->fresh(), $amount, [
                'method' => $roll % 2 === 0 ? PaymentMethods::TRANSFER : PaymentMethods::CASH,
                'occurred_at' => now()->toDateString(),
                'external_reference' => 'TRF-'.mt_rand(100000, 999999),
            ], [$invoice->id => $amount], $owner->id);
        });
    }

    /**
     * مذكّرةُ تسليم — وما لا يحمله الرفُّ بعدُ ينتظر شحنةَ مورّده أيّامًا.
     *
     * @param  array<int, float|int>  $quantities  [بند الفاتورة => الكميّة]
     */
    private function deliver(DemoChemicalsYear $year, CustomerInvoice $invoice, array $quantities, int $attempt): void
    {
        $quantities = array_filter($quantities, fn ($q) => (float) $q > 0);
        if ($quantities === []) {
            return;
        }

        try {
            InvoiceDeliveries::create($invoice->fresh('items'), $quantities, [
                'delivered_at' => now()->toDateString(),
                'driver' => ['سعيد — شاحنة 4521', 'محمود — بيك أب 7733', 'راشد — شاحنة 9014'][mt_rand(0, 2)],
            ], null, __('أمين المستودع'));
        } catch (RuntimeException $e) {
            if ($attempt >= 4) {
                throw $e;
            }
            $year->at(now()->addDays(3)->setTime(8, 30), 'تسليم مؤجّل', fn () => $this->deliver($year, $invoice, $quantities, $attempt + 1));

            return;
        }

        // وما خرج لم يعد محجوزًا
        $items = $invoice->items->keyBy('id');
        $out = [];
        foreach ($quantities as $itemId => $qty) {
            $pid = $items[$itemId]->product_id ?? null;
            if ($pid) {
                $out[$pid] = ($out[$pid] ?? 0) + (int) $qty;
            }
        }
        $year->commit($out, -1);
    }
}
