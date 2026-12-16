<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Category;
use App\Models\Customer;
use App\Models\CustomerAddress;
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

    /** @param  list<Branch>  $branches @return list<Product> */
    public function products(array $branches): array
    {
        $bid = $this->business->id;
        $products = [];

        foreach (self::CATALOG as $i => [$name, $category, $cost, $price, $unit]) {
            // المخزونُ بالعبوة: البراميلُ بالعشرات، والأكياسُ والجوالينُ بالمئات
            $qty = in_array($unit, ['برميل', 'حاوية', 'دلو'], true) ? mt_rand(25, 90) : mt_rand(120, 480);

            $products[] = $p = Product::create([
                'business_id' => $bid,
                'category_id' => $this->categories[$category] ?? null,
                'name' => $name,
                'description' => __('درجة صناعية — مع شهادة تحليل وصحيفة بيانات السلامة.'),
                'sku' => 'CHEM-'.str_pad((string) ($i + 1), 4, '0', STR_PAD_LEFT),
                'barcode' => '629'.str_pad((string) (2000000 + $i), 10, '0', STR_PAD_LEFT),
                'price' => $price, 'cost' => $cost, 'quantity' => $qty,
                'alert_qty' => in_array($unit, ['برميل', 'حاوية', 'دلو'], true) ? 10 : 40,
                'tax' => 5, 'discount' => 0, 'active' => true,
            ]);
            $this->units[$p->id] = $unit;

            // الرصيدُ ثلثاه في المستودع الرئيسيّ والباقي في الفرع — ومجموعُه كميّةُ المنتج
            $main = (int) ceil($qty * 2 / 3);
            foreach ($branches as $k => $branch) {
                BranchStock::create([
                    'business_id' => $bid, 'branch_id' => $branch->id, 'product_id' => $p->id,
                    'quantity' => $k === 0 ? $main : ($k === 1 ? $qty - $main : 0),
                ]);
            }
        }

        return $products;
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
     * المشاريعُ وعروضُ الأسعار والفواتيرُ والتسليمُ والتحصيل.
     *
     * @param  list<Product>  $products
     * @param  list<Customer>  $customers
     * @param  list<User>  $staff
     */
    public function trade(array $products, array $customers, array $staff, Carbon $from): void
    {
        $bid = $this->business->id;
        $owner = $staff[0];
        $byCategory = collect($products)->groupBy(fn (Product $p) => array_search($p->category_id, $this->categories, true) ?: '');
        $pick = fn (array $cats, int $n) => collect($cats)->flatMap(fn ($c) => $byCategory->get($c, collect()))->shuffle(mt_rand())->take($n)->values();

        $projects = [
            ['توريد مواد معالجة المياه — محطة تحلية بركاء', 0, 'توريد', 18000, Project::ACTIVE, ['معالجة المياه', 'أحماض', 'قلويات'], 'بركاء — المنطقة الصناعية'],
            ['عقد سنوي لمواد التنظيف والتعقيم', 2, 'عقد سنوي', 9600, Project::ACTIVE, ['منظفات صناعية', 'معدات السلامة'], 'مسقط — القرم'],
            ['تجهيز خط الإنتاج الجديد بمواد CIP', 3, 'توريد', 7500, Project::ACTIVE, ['منظفات صناعية', 'أحماض', 'قلويات'], 'الرسيل'],
            ['توريد مذيبات لخط الطلاء', 4, 'توريد', 12000, Project::DONE, ['مذيبات'], 'البريمي'],
            ['صيانة المسابح — موسم الصيف', 5, 'صيانة', 4200, Project::ACTIVE, ['معالجة المياه', 'معدات السلامة'], 'مسقط'],
            ['كيماويات المختبرات — الفصل الدراسي', 6, 'توريد', 3500, Project::ON_HOLD, ['أحماض', 'مذيبات', 'معدات السلامة'], 'مسقط — الخوض'],
            ['تنظيف خزانات الوقود — منشأة الدقم', 7, 'خدمات', 15000, Project::ACTIVE, ['منظفات صناعية', 'مذيبات', 'معدات السلامة'], 'الدقم'],
        ];

        $days = max(30, (int) $from->diffInDays(now()));

        foreach ($projects as $k => [$name, $ci, $kind, $budget, $status, $cats, $site]) {
            $customer = $customers[$ci];
            $start = $from->copy()->addDays((int) ($days * ($k / (count($projects) + 1))) + 5);

            $project = Projects::save($bid, null, [
                'name' => $name, 'customer_id' => $customer->id, 'kind' => $kind, 'status' => Project::ACTIVE,
                'location' => $site, 'budget' => $budget,
                'starts_at' => $start->toDateString(),
                'ends_at' => $start->copy()->addMonths($kind === 'عقد سنوي' ? 12 : 4)->toDateString(),
            ], $owner->id);

            // دفعاتُ المشروع: عرضٌ يُقبل فيصير فاتورةً تُسلَّم وتُحصَّل — حتى اليوم
            $at = $start->copy();
            for ($round = 0; $round < 4 && $at->lt(now()->subDays(3)); $round++) {
                $q = $this->quote($customer, $project, $pick($cats, 2 + ($round % 3)), $at, $owner, $round === 0 ? $name : null);
                $this->settle($q, $customer, $owner, $at, $round, $k);
                $at = $at->copy()->addDays(mt_rand(18, 40));
            }

            /*
             * وقيمةُ المشروع تُقاس على حجمه لا تُكتب قبله: الجاري فُوتر نصفُه
             * أو ثلثاه، والمكتملُ فُوتر كلُّه، والمعلَّقُ لم يبلغ ثلثَه.
             */
            $quoted = (float) Projects::summary($project)['quoted'];
            $factor = match ($status) {
                Project::DONE => 1.0,
                Project::ON_HOLD => 3.2,
                default => [1.5, 1.8, 2.2][$k % 3],
            };
            $project->update([
                'status' => $status,
                'budget' => max(1000, (int) (ceil($quoted * $factor / 500) * 500)),
            ]);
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
            $project = Project::where('business_id', $bid)->where('customer_id', $customer->id)
                ->where('status', Project::ACTIVE)->first();
            $q = $this->quote($customer, $project, $pick(array_keys($this->categories), 2 + $n % 3), now()->subDays(1 + $n * 2), $staff[$n % count($staff)], $subject);
            if ($state !== Quotation::DRAFT) {
                Quotations::mark($q, Quotation::SENT);
            }
            if ($state === Quotation::ACCEPTED) {
                Quotations::mark($q, Quotation::ACCEPTED);
            }
        }

        // وعروضٌ لجهاتٍ بلا مشروع — بيعٌ متفرّق بكلّ الحالات
        $others = array_slice($customers, 8);
        $count = max(18, intdiv((int) $this->size['orders'], 30));
        for ($i = 0; $i < $count; $i++) {
            $customer = $others[$i % count($others)];
            $at = $from->copy()->addDays((int) ($days * ($i / $count)) + mt_rand(0, 10));
            if ($at->gt(now()->subDay())) {
                $at = now()->subDays(1 + $i % 5);
            }
            $q = $this->quote($customer, null, $pick(array_keys($this->categories), 1 + $i % 4), $at, $staff[$i % count($staff)], null);
            // والملحُ لا يُلغي الترقيم: (7i + 3·(2i+1)) ٪ 10 يمرّ على المصائر العشرة كلّها
            $this->settle($q, $customer, $owner, $at, $i, 2 * $i + 1);
        }
    }

    /** @param  \Illuminate\Support\Collection<int, Product>  $items */
    private function quote(Customer $customer, ?Project $project, $items, Carbon $at, User $by, ?string $subject): Quotation
    {
        $lines = $items->map(function (Product $p) {
            $big = in_array($this->units[$p->id] ?? '', ['برميل', 'حاوية', 'دلو'], true);

            return [
                'product_id' => $p->id,
                'description' => $p->name,
                'quantity' => $big ? mt_rand(2, 12) : mt_rand(10, 80),
                'unit' => $this->units[$p->id] ?? null,
                // سعرُ الجهة: خصمُ كميّةٍ أحيانًا على سعر القائمة
                'unit_price' => round((float) $p->price * (mt_rand(0, 2) === 0 ? 0.95 : 1), 3),
                'discount' => 0,
            ];
        })->all();

        if (mt_rand(0, 3) === 0) {
            $lines[] = ['product_id' => null, 'description' => __('نقل وتوصيل إلى موقع العميل'), 'quantity' => 1, 'unit' => __('رحلة'), 'unit_price' => 35, 'discount' => 0];
        }

        $quotation = Quotations::save($this->business->id, null, $customer, [
            'project_id' => $project?->id,
            'issued_at' => $at->toDateString(),
            'valid_until' => $at->copy()->addDays(15)->toDateString(),
            'subject' => $subject ?? __('توريد مواد كيميائية'),
            'attention_to' => $customer->contact_person,
            'terms' => self::TERMS,
        ], $lines, $by->id);

        $quotation->forceFill(['created_at' => $at, 'updated_at' => $at])->saveQuietly();

        return $quotation;
    }

    /**
     * مصيرُ العرض — والأقدمُ أكثرُ حسمًا.
     *
     * أغلبُها يُقبل ويصير فاتورةً تُسلَّم وتُحصَّل، وبعضُها يُرفض، وما صدر في
     * الأسبوعين الأخيرين يبقى مفتوحًا ينتظر الجهة، وبعضُ القديم ينتهي بلا جواب.
     */
    private function settle(Quotation $q, Customer $customer, User $owner, Carbon $at, int $i, int $salt): void
    {
        $age = (int) $at->diffInDays(now());
        $roll = ($i * 7 + $salt * 3) % 10;

        if ($age < 14) {
            if ($roll % 2 === 0) {
                Quotations::mark($q, Quotation::SENT);
            }

            return;
        }
        if ($roll === 0) {
            Quotations::mark($q, Quotation::SENT);
            Quotations::mark($q, Quotation::REJECTED);

            return;
        }
        if ($roll === 1) {
            // أُرسل ولم يُجب — ومضى تاريخُه فيُقرأ منتهيًا
            Quotations::mark($q, Quotation::SENT);

            return;
        }

        Quotations::mark($q, Quotation::SENT);
        Quotations::mark($q, Quotation::ACCEPTED);
        $q->forceFill(['decided_at' => $at->copy()->addDays(3)])->saveQuietly();

        $invoiceDay = $at->copy()->addDays(4);
        $invoice = Quotations::convert($q->fresh(), $owner->id);
        $invoice->update([
            'issued_at' => $invoiceDay->toDateString(),
            'due_at' => $invoiceDay->copy()->addDays((int) ($customer->payment_terms_days ?? 30))->toDateString(),
            'po_number' => 'PO-'.mt_rand(24000, 26999),
        ]);
        $invoice = CustomerInvoices::issue($invoice->fresh(), $owner->id)->load('items');

        // التسليم: كاملٌ للقديم، وعلى دفعتين لبعضه، ولم يبدأ لأحدثه
        $lines = $invoice->items;
        $partial = $roll % 3 === 0;
        $deliverDay = $invoiceDay->copy()->addDays(2);
        if ($deliverDay->lt(now())) {
            $first = $lines->mapWithKeys(fn ($l) => [$l->id => $partial ? max(1, (int) floor((float) $l->quantity / 2)) : (float) $l->quantity]);
            $this->deliver($invoice, $first->all(), $deliverDay);

            if ($partial && $deliverDay->copy()->addDays(10)->lt(now()) && $roll !== 3) {
                $left = InvoiceDeliveries::remaining($invoice);
                $this->deliver($invoice, $left, $deliverDay->copy()->addDays(10));
            }
        }

        // التحصيل: الأقدمُ مسدَّد، وبعضُه جزئيّ، والأحدثُ ينتظر أجله — وبعضُه تأخّر
        $total = (float) $invoice->total;
        $paidOn = $invoiceDay->copy()->addDays(mt_rand(15, 45));
        // وبعضُها لم يُسدَّد بعد أجله — فيظهر في «المتأخرة» وفي أعمار الذمم
        if ($paidOn->gt(now()) || in_array($roll, [4, 9], true)) {
            return;
        }
        $amount = $roll === 5 ? round($total * 0.5, 3) : $total;
        CustomerPayments::record($this->business->id, $customer, $amount, [
            'method' => $roll % 2 === 0 ? PaymentMethods::TRANSFER : PaymentMethods::CASH,
            'occurred_at' => $paidOn->toDateString(),
            'external_reference' => 'TRF-'.mt_rand(100000, 999999),
        ], [$invoice->id => $amount], $owner->id);
    }

    /** @param  array<int, float|int>  $quantities */
    private function deliver($invoice, array $quantities, Carbon $on): void
    {
        $quantities = array_filter($quantities, fn ($q) => (float) $q > 0);
        if ($quantities === []) {
            return;
        }

        try {
            InvoiceDeliveries::create($invoice, $quantities, [
                'delivered_at' => $on->toDateString(),
                'driver' => ['سعيد — شاحنة 4521', 'محمود — بيك أب 7733', 'راشد — شاحنة 9014'][mt_rand(0, 2)],
            ], null, __('أمين المستودع'));
        } catch (RuntimeException) {
            // رفٌّ لا يكفي في الديمو — تبقى الفاتورةُ بلا تسليم، كما يقع فعلًا
        }
    }
}
