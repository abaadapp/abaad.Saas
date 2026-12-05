<?php

namespace App\Support;

use App\Models\Business;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use LogicException;

/**
 * ═══ السياساتُ المحاسبيّة الجديدة — مطفأةٌ لكلّ متجرٍ حتى يشغّلها صاحبُه ═══
 *
 * قرارُ المالك (الموجز T): النظامُ يعمل يومَ النشر كما يعمل اليوم، وكلُّ سياسةٍ
 * محاسبيّةٍ لم يعتمدها المحاسبُ بعدُ خلف مفتاحٍ مستقلٍّ لكلّ متجر، مطفأٍ افتراضًا،
 * لا يُشغَّل لمتجرٍ قائمٍ ولا جديدٍ تلقائيًّا، ولا يشغّل مفتاحٌ مفتاحًا آخر.
 *
 * هذا البابُ الواحد لها كلِّها: سجلٌّ واحد بالمفاتيح، وقراءةٌ واحدة، وتبديلٌ واحد.
 * ولا يقرأ أحدٌ صفوفَها من الإعدادات مباشرةً (`AnAccountingPolicyIsOffUntilTheOwnerTurnsItOnTest`).
 *
 * ═══ التخزين: «مشغّلةٌ منذ» لا «نعم/لا» ═══
 *
 * صفٌّ في إعدادات المتجر (`settings`، المفتاح `accounting_policy.<key>`) قيمتُه لحظةُ
 * التشغيل بصيغة ISO-8601. وما سوى ذلك **مطفأ**: لا صفّ، أو قيمةٌ فارغة، أو نصٌّ لا
 * يُقرأ لحظةً، أو خطأٌ في القراءة نفسها — المفتاحُ يُخطئ نحو الإطفاء. ولا تكتبه
 * هجرةٌ ولا بذرةٌ ولا إنشاءُ متجر: كلُّ متجرٍ قائمٍ أو قادمٍ مطفأ.
 *
 * والإطفاءُ يجعل القيمةَ فارغة؛ والتاريخُ كلُّه في سجلّ النشاط: من، ومتى، وكان
 * ماذا وصار ماذا.
 *
 * ═══ والعمليّةُ تحفظ سياستَها ═══
 *
 * المستهلكُ يقرأ المفتاحَ **مرّةً** داخل معاملته — بعد قفل المتجر، أو بـ`snapshot`
 * — ويكتب ما قرأه على العمليّة التي ينشئها. وما بعدها يتبع ما كُتب، لا المفتاحَ
 * الآن: فإطفاءُ سياسةٍ لا يعيد احتسابَ ما صدر وهي مشغّلة، وتشغيلُها لا يمسّ ما صدر
 * قبلها. والتبديلُ يأخذ قفلَ المتجر — القفلَ الذي تأخذه كلُّ عمليّةٍ ماليّة قبل
 * قيدها (`Ledger::post`) — فلا يقع بين قراءتين في عمليّةٍ واحدة.
 *
 * ═══ والتبعيّة: شرطٌ يُسأل في الخادم، ولا يُشغّل شيئًا ═══
 *
 * سياسةٌ تعتمد على أخرى (`depends_on`) لا تُشغَّل لمتجرٍ قبل أن تكون الأخرى مشغّلةً فيه
 * فعلًا، والأساسُ لا يُطفأ وسياسةٌ تعتمد عليه مشغّلة (قرارُ المالك 2026-12-01). ويُسأل
 * ذلك في الخادم تحت قفل المتجر، والسببُ يُقال بالعربيّة والإنجليزيّة في الشاشة وفي ردّ
 * الخادم. ولا يُشغَّل شيءٌ ولا يُطفأ تلقائيًّا: يُرفض الطلبُ ولا يُكتب حرف. فلا تبقى
 * سياسةٌ مشغّلةٌ لا تعمل، ولا تعود سياسةٌ تعمل وحدها.
 *
 * ═══ وإيقافُ المنصّة ═══
 *
 * لكلّ سياسةٍ مقبضُ إيقافٍ بيد مدير المنصّة (صفٌّ بلا متجر). فالمنصّةُ تُطفئ ولا تشغّل.
 *
 * ═══ والإتاحةُ في الكود — بوّابةُ الإنتاج (الموجز U §4) ═══
 *
 * سياسةٌ لم يعتمدها المحاسب لا تُشغَّل على الإنتاج ولو ملك صاحبُ النشاط الفعل. فلكلّ
 * مفتاحٍ في السجلّ `available`، وهو `false` لكلّ مفتاحٍ كما يُشحن — والحارسُ يقول ذلك.
 * وإتاحتُه طلبٌ يعدّل السجلَّ والحارسَ معًا: مراجعةٌ ثمّ دمجُ المالك ثمّ نشر. ولا يفتحه
 * متغيّرُ بيئةٍ ولا إعداد: إعداداتُ الإنتاج لا تبلغه. والاختباراتُ وحدها تفتحه بسجلٍّ
 * بديل (`fake`).
 *
 * فالفعّالُ = متاحٌ في الكود **و** ليست موقوفةً من المنصّة **و** شغّلها المتجر.
 */
final class AccountingPolicies
{
    /** بادئةُ صفّ المتجر — لا يقرؤها غيرُ هذا الصنف */
    public const PREFIX = 'accounting_policy.';

    /** وبادئةُ إيقاف المنصّة — صفٌّ بلا متجر، و«0» = موقوفة */
    public const KILL_PREFIX = 'accounting_policy_kill.';

    /**
     * ═══ السجلّ — كلُّ مستهلكٍ يضيف مفتاحَه هنا في طلبه ═══
     *
     * لكلّ مفتاح:
     *   - `label`: اسمُه كما يقرؤه صاحبُ النشاط (عربيّ، وله سطرٌ في `lang/en.json`).
     *   - `warning`: ما يتغيّر حين يُشغَّل — يُعرض قبل التأكيد.
     *   - `depends_on` (اختياريّ): ما يلزم تشغيلُه قبله — شرطٌ يُسأل في الخادم (`set`): لا يُشغَّل
     *     قبله، ولا يُطفأ الأساسُ وهو مشغّل. **ولا يشغّل شيئًا ولا يُطفئ شيئًا.**
     *   - `kill` (اختياريّ): مفتاحُ إيقاف المنصّة إن كان له صفٌّ قديم (مثل
     *     `InvoiceCorrectionsSwitch::KEY`) — وإلّا `KILL_PREFIX.<key>`.
     *   - `available`: أاعتُمدت فتُتاح للتشغيل؟ — `false` حتى يعتمدها المحاسبُ ويأذن المالك.
     *
     * @var array<string, array{label: string, warning: string, available: bool, depends_on?: list<string>, kill?: string}>
     */
    public const REGISTRY = [
        // #276 · القرار 15 — مالُ البوتيكات صفوفٌ في «الحركات»
        'boutique_cash_rows' => [
            'label' => 'صفوف مال البوتيكات في الحركات',
            'warning' => 'من يوم التشغيل يُكتب سدادُ قطع البوتيكات واستردادُ رصيدها وقبضُ مطالباتها صفوفًا في «الحركات»، فتدخل «الداخل والخارج» وملخّص الماليّة. القيودُ لا تتغيّر، وما قبل يوم التشغيل يبقى كما كان. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
        ],
        // #271 · القرارات 6 و7 و8 — فاتورةُ العميل بلا طلب تُستحقّ لبوتيكاتها يومَ صدورها
        'boutique_invoice_dues' => [
            'label' => 'مستحق البوتيكات من فواتير العملاء',
            'warning' => 'من يوم التشغيل تحفظ كلُّ فاتورة عميلٍ بلا طلب حصّةَ بوتيك كلِّ صنفٍ فيها ساعةَ إصدارها، فيُقيَّد مستحقُّه (مدين 5900 دائن 2160) والإيرادُ كما هو، ويُسدَّد بعد اكتمال تحصيلها بورقة التسوية، ويُعلَّق إن أُلغي تحصيلُها بعد الورقة. لا يُعبَّأ به ما صدر قبل التشغيل: فالفواتير السابقة لا يُستحقّ لها شيء، وما صدر أثناءه يبقى مستحقًّا إن أُطفئ. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
        ],
        // #277 · القراران 10 و11 و14 — قطعُ البوتيك داخل باقات فاتورة العميل. مستقلٌّ عن مستحقّ بنود الفاتورة (#271)
        'boutique_invoice_pieces' => [
            'label' => 'قطع البوتيك داخل باقات فواتير العملاء',
            'warning' => 'من يوم التشغيل تحفظ كلُّ فاتورة عميلٍ بلا طلب قطعَ البوتيك داخل باقاتها وإضافاتها ساعةَ إصدارها بحاسبة الصندوق، فتُقيَّد تكلفتُها في تكلفة البضاعة (5100) مقابل 2160، وتُسدَّد بورقة التسوية بعد تحصيل الفاتورة. ويُرفض إصدارُ فاتورةٍ يأكل خصمُها ما للبوتيكات عن قطعها. وإشعارُ الدائن يسأل عن كلّ قطعة: عادت أم لم تعد. ولا يعمل إلّا في متجرٍ فُعّلت له مكوّنات البوتيك في الباقات، وإلّا لم يُكتب شيء. ما صدر قبل التشغيل لا يُستحقّ له شيء، وما صدر أثناءه يبقى مستحقًّا إن أُطفئ. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
        ],
        // #278 · القرارات 4 و5 و6 و12 — السعرُ المتّفق عليه وانتظارُ التحصيل في كلّ باب
        'boutique_agreed_price' => [
            'label' => 'حصة البوتيك من السعر المتفق عليه وانتظار التحصيل',
            'warning' => 'من يوم التشغيل تُحسب حصّةُ البوتيك من السعر المتّفق عليه لكلّ صنفٍ له اتّفاقٌ سارٍ، لا ممّا كُتب في الفاتورة: فالخصمُ والكوبونُ والنقاطُ وتخفيضُ السعر على المتجر، وما زاد للمتجر. وكلُّ بندٍ يُباع بها في الصندوق والموقع وقطعُه لا تحمله ورقةُ التسوية قبل اكتمال تحصيل طلبه، ويُعلَّق سدادُه إن أُلغي تحصيلُه بعد الورقة. ولا شاشةَ بعدُ لإدخال الاتّفاقات (تُبنى على حدة)، فلا أثرَ سعريّ إلّا لصنفٍ له اتّفاقٌ؛ وصنفٌ بلا اتّفاقٍ يُحسب بالقاعدة القائمة ويكتفي بنده الجديد بانتظار التحصيل. ما بيع قبل التشغيل يبقى بقاعدته، وما بيع أثناءه يبقى بسعره المحفوظ إن أُطفئ. قرارٌ محاسبيّ وتعاقديّ: لا يُشغَّل إلّا بموافقة المحاسب ونصّ الاتّفاق.',
            'available' => false,
        ],
        // #272 · القرار 2 «ب» — التقريبُ على البند
        'boutique_line_rounding' => [
            'label' => 'تقريب حصة البوتيك على كل بند',
            'warning' => 'من يوم التشغيل تُحسب عمولةُ كلّ بندٍ بوتيكيٍّ إلى أقرب بيسة والنصفُ إلى أعلى ثمّ تُجمع، في الكشف والورقة والتقرير وقسم المبيعات، فلا يبقى فرقُ تقريبٍ بينها. وقد يختلف مستحقُّ البوتيك في الورقة بيسةً لكلّ بند عن القاعدة الحالية (جمعُ الصنف ثمّ تقريبُه). ويُطبَّق عند إصدار الورقة، فيشمل ما بيع قبل التشغيل ولم تحمله ورقةٌ بعد: أصدر الأوراق القديمة أوّلًا. الأوراقُ الصادرة قبل التشغيل تبقى بقاعدتها، ومرتجعُها يُحسب بها. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
        ],
        // #272 · القرار 1 «ب» — العمولةُ قبل الضريبة المشمولة
        'boutique_commission_before_vat' => [
            'label' => 'عمولة البوتيك قبل الضريبة المشمولة',
            'warning' => 'من يوم التشغيل تُحسب عمولةُ المتجر على بند البوتيك من مبلغه بعد إخراج الضريبة المشمولة في سعره، لا من المبلغ شاملًا الضريبة. فينقص مستحقُّ البوتيك ولا يزيد: بندٌ بسعر 10.500 شاملًا ضريبة 5٪ وعمولة 10٪ يُدفع للبوتيك عنه 9.450 اليوم و9.000 بعد التشغيل، وبعمولة 20٪ يصير 8.400 ثمّ 8.000. ولا أثر إلّا لمتجرٍ ضريبتُه مفعّلة وأسعارُه شاملةٌ لها. ما بيع قبل التشغيل يبقى بقاعدته. قرارٌ محاسبيّ وتعاقديّ: لا يُشغَّل إلّا بموافقة المحاسب ونصّ العقد.',
            'available' => false,
        ],
        /*
         * #195 — تعديلُ فاتورة العميل بعد كتابتها: المسودّةُ تُعدَّل، والصادرةُ تُصحَّح بإشعارٍ
         * دائنٍ أو مدين بتاريخ اليوم، وتُلغى وتُستبدل لعميلٍ آخر. ينتظر أ1 وأ4–أ7 وأ9 وأ11.
         * ومفتاحُ الطوارئ القديم على المنصّة (`InvoiceCorrectionsSwitch`) إيقافُها.
         */
        'invoice_corrections' => [
            'label' => 'تعديل فواتير العملاء وتصحيحها بعد كتابتها',
            'warning' => 'تُفتح للمسودّة شاشة تعديل، وتُصحَّح الفاتورة الصادرة بإشعار دائن لما نقص وإشعار مدين لما زاد بتاريخ اليوم وقيده وضريبته، وتُلغى الصادرة وتُصدر بديلتها لعميل آخر — لمن مُنح أفعالها. ما صدر قبل التشغيل لا يتغيّر.',
            'available' => false,
            'kill' => InvoiceCorrectionsSwitch::KEY,
        ],
        /*
         * #292 — قواعدُ نقاط الإرجاع م15–م18 (قرّرها المالك، وينتظر المحاسبُ تأكيدَ معالجتها):
         * الإرجاعُ على ورقةٍ مسّت الولاءَ بالبنود، والمستبدلةُ تعود بحصّة البنود، والمكتسبةُ
         * تتبع الصافي، والعجزُ يُسجَّل بلا خصم. ومعها الإرجاعُ بالبنود نفسُه.
         */
        'loyalty_return_rules' => [
            'label' => 'إرجاع البضاعة بالبنود وأثره في نقاط الولاء',
            'warning' => 'يُرجَع ما بِيع على فاتورة لها أثر في الولاء ببنوده وكمياته لا بمبلغ، وتعود النقاط المستبدلة بحصة البنود المُرجَعة، وتُسحب المكتسبة بقدر ما نقص من صافي المشتريات، ويُسجَّل العجز في سجل النشاط بلا خصم. ما صدر قبل التشغيل لا تُعاد نقاطه.',
            'available' => false,
        ],
        /*
         * #304 · إرجاعُ قطعة بوتيكٍ من طلبٍ مفوتَر بحالها — دون إلغاء الطلب كلِّه (الموجز الخامس، والتصميم «أ»).
         * يمرّ بالإرجاع بالبنود، فلا يُشغَّل قبل قواعد نقاط الإرجاع (`depends_on`)، ولا يشغّلها.
         */
        'boutique_partial_returns' => [
            'label' => 'إرجاع قطع البوتيك من طلب مفوتر',
            'warning' => 'من يوم التشغيل تُرجَع قطعة البوتيك من طلب صدرت له فاتورة عميل بإشعار إرجاع يسمّي بندها، دون إلغاء الطلب كله، ويُسأل عن كل قطعة: عادت إلى المخزون أو تلفت أو لم تعد. ما حملته ورقة تسوية يُكتب مرتجعًا عليها يُحسم بشرط الاتفاقية أو ينتظر قرارًا، وقطعة الباقة يُعكس مستحقها بسعرها يوم البيع. والقطعة التي لم تحملها ورقة بعد لا تُرجَع إلا بسياسة الخصم من ورقتها القادمة.',
            'available' => false,
            'depends_on' => ['loyalty_return_rules'],
        ],
        // #304 · وخصمُ قطعةٍ لم تحملها ورقةٌ بعد من ورقتها القادمة — لا يُشغَّل قبل إرجاع القطع، ولا يشغّله
        'boutique_return_netting' => [
            'label' => 'خصم قطعة البوتيك المُرجَعة من ورقتها القادمة',
            'warning' => 'من يوم التشغيل تُرجَع قطعة البوتيك التي لم تحملها ورقة تسوية بعد، ويُخصم ما رُدّ منها من مستحق صاحبها في ورقته القادمة بسعرها ونسبتها يوم البيع، مرة واحدة، بلا قيد ولا مطالبة لأن الورقة لم تصدر. وتُخصم القطعة التالفة والمفقودة كذلك، وهذا مما ينتظر قرار صاحب النشاط والمحاسب.',
            'available' => false,
            'depends_on' => ['boutique_partial_returns'],
        ],
    ];

    /** @var array<string, array{label: string, warning: string, available: bool, depends_on?: list<string>, kill?: string}>|null */
    private static ?array $fake = null;

    /** @return array<string, array{label: string, warning: string, available: bool, depends_on?: list<string>, kill?: string}> */
    public static function registry(): array
    {
        return self::$fake ?? self::REGISTRY;
    }

    /**
     * سجلٌّ بديلٌ للاختبارات وحدها — ولا يُفتح خارجها.
     *
     * @internal
     */
    public static function fake(?array $registry): void
    {
        if (! app()->runningUnitTests()) {
            throw new LogicException('AccountingPolicies::fake للاختبارات وحدها.');
        }

        self::$fake = $registry;
    }

    /* ═══ القراءة ═══ */

    /** أمشغّلةٌ هذه السياسةُ لهذا المتجر الآن؟ */
    public static function on(int $businessId, string $key): bool
    {
        return self::since($businessId, $key) !== null;
    }

    /** منذ متى هي مشغّلة — `null` = مطفأة (أو موقوفةٌ من المنصّة، أو لا تُقرأ) */
    public static function since(int $businessId, string $key): ?Carbon
    {
        $value = self::snapshot($businessId, [$key])[$key];

        return $value === null ? null : Carbon::parse($value);
    }

    /**
     * ما تحفظه العمليّةُ على نفسها: لكلّ مفتاحٍ لحظةُ تشغيله (ISO-8601) أو `null`.
     *
     * استعلامٌ واحدٌ لصفوف المتجر وآخرُ لإيقاف المنصّة — فلا تختلط قيمتان قُرئتا في
     * لحظتين. ومفتاحٌ لا يعرفه السجلّ خطأٌ برمجيّ لا «مطفأ»: اسمٌ مكتوبٌ خطأً كان
     * يُطفئ سياسةً بصمت.
     *
     * @param  list<string>  $keys
     * @return array<string, ?string>
     */
    public static function snapshot(int $businessId, array $keys): array
    {
        $registry = self::registry();
        foreach ($keys as $key) {
            self::entry($key, $registry);
        }

        $out = array_fill_keys($keys, null);
        if ($keys === []) {
            return $out;
        }

        try {
            $rows = DB::table('settings')
                ->where('business_id', $businessId)
                ->whereIn('key', array_map(fn (string $k) => self::PREFIX.$k, $keys))
                ->orderBy('id')
                ->pluck('value', 'key');
            $killed = self::killedMany($keys, $registry);
        } catch (\Throwable $e) {
            report($e);

            return $out;
        }

        foreach ($keys as $key) {
            $out[$key] = self::available($key) && ! $killed[$key] ? self::parse($rows[self::PREFIX.$key] ?? null) : null;
        }

        return $out;
    }

    /** أأُتيحت في الكود بعد اعتماد المحاسب؟ — وما لم يُكتب `true` صريحًا غيرُ متاح */
    public static function available(string $key): bool
    {
        return (self::entry($key)['available'] ?? false) === true;
    }

    /** أأوقفتها المنصّة؟ — وخطأُ القراءة إيقاف */
    public static function killed(string $key): bool
    {
        try {
            return self::killedMany([$key], self::registry())[$key];
        } catch (\Throwable $e) {
            report($e);

            return true;
        }
    }

    /**
     * @param  list<string>  $keys
     * @return array<string, bool>
     */
    private static function killedMany(array $keys, array $registry): array
    {
        $names = [];
        foreach ($keys as $key) {
            $names[$key] = self::entry($key, $registry)['kill'] ?? self::KILL_PREFIX.$key;
        }

        $rows = DB::table('settings')->whereNull('business_id')->whereIn('key', array_values($names))
            ->orderBy('id')->pluck('value', 'key');

        return array_map(fn (string $name) => isset($rows[$name]) && (string) $rows[$name] === '0', $names);
    }

    /** لحظةٌ تُقرأ بصيغتها الكاملة وحدها — وما سواها مطفأ */
    private static function parse(mixed $value): ?string
    {
        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/', $value)) {
            return null;
        }

        try {
            $at = Carbon::createFromFormat('Y-m-d\TH:i:sP', str_replace('Z', '+00:00', $value));
        } catch (\Throwable) {
            return null;
        }

        // «2026-13-40…» يُقرأ تاريخًا آخر بلا شكوى — فتُقارن القيمةُ بما تعود إليه
        return $at && $at->format('Y-m-d\TH:i:sP') === str_replace('Z', '+00:00', $value) ? $value : null;
    }

    /** @return array{label: string, warning: string, available: bool, depends_on?: list<string>, kill?: string} */
    private static function entry(string $key, ?array $registry = null): array
    {
        $registry ??= self::registry();

        if (! isset($registry[$key])) {
            throw new LogicException("سياسةٌ محاسبيّة لا يعرفها السجلّ: {$key}");
        }

        return $registry[$key];
    }

    /* ═══ التبديل ═══ */

    /**
     * يشغّل سياسةً لمتجرٍ أو يُطفئها — لصاحب النشاط، أو لمن مُنح الفعلَ باسمه.
     *
     * يُسأل في الخادم لا في الشاشة وحدها: الفعلُ، والمتجرُ، والتأكيدُ الصريح، وإيقافُ
     * المنصّة. ثمّ تحت قفل المتجر: يُقرأ ما كان، ويُكتب ما صار، ويُقيَّد في سجلّ
     * النشاط بمن ومتى وكان ماذا وصار ماذا. وما لم يتغيّر لا يُكتب ولا يُقيَّد.
     *
     * @return ?Carbon لحظةُ التشغيل — أو `null` بعد الإطفاء
     *
     * @throws AuthorizationException|ValidationException
     */
    public static function set(int $businessId, string $key, bool $on, User $by, bool $confirmed): ?Carbon
    {
        $entry = self::entry($key);

        if ((int) $by->business_id !== $businessId || ! $by->may(Permissions::ACCOUNTING_POLICY_TOGGLE)) {
            throw new AuthorizationException(__('تشغيلُ السياسات المحاسبية وإطفاؤها لصاحب النشاط، أو لمن مُنح ذلك باسمه.'));
        }

        if (! $confirmed) {
            throw ValidationException::withMessages(['confirm' => __('اقرأ التحذير وأكّده قبل أن تغيّر سياسةً محاسبية.')]);
        }

        if ($on && ! self::available($key)) {
            throw ValidationException::withMessages(['enabled' => __('بانتظار اعتماد المحاسب — لا تُشغَّل هذه السياسة بعد.')]);
        }

        if ($on && self::killed($key)) {
            throw ValidationException::withMessages(['enabled' => __('أوقفت إدارةُ المنصّة هذه السياسة — لا تُشغَّل الآن.')]);
        }

        return DB::transaction(function () use ($businessId, $key, $on, $entry) {
            // قفلُ المتجر أوّلًا — قبل أيّ قراءة، كما تأخذه كلُّ عمليّةٍ ماليّة قبل قيدها
            Business::whereKey($businessId)->lockForUpdate()->firstOrFail();

            $row = DB::table('settings')->where('business_id', $businessId)->where('key', self::PREFIX.$key)
                ->orderByDesc('id')->first(['id', 'value']);
            $was = self::parse($row?->value);

            if (($was !== null) === $on) {
                return $was === null ? null : Carbon::parse($was);
            }

            // والتبعيّةُ تُسأل هنا — بعد قفل المتجر، فلا يقع تبديلٌ آخرُ بين السؤال والكتابة
            $blocked = $on ? self::waitingFor($businessId, $key) : self::dependentsOn($businessId, $key);
            if ($blocked !== []) {
                throw ValidationException::withMessages(['enabled' => $on ? self::cannotTurnOn($key, $blocked) : self::cannotTurnOff($key, $blocked)]);
            }

            $now = $on ? now()->startOfSecond() : null;
            $value = $now?->format('Y-m-d\TH:i:sP');

            if ($row) {
                DB::table('settings')->where('id', $row->id)->update(['value' => $value, 'updated_at' => now()]);
                $id = (int) $row->id;
            } else {
                $id = (int) DB::table('settings')->insertGetId([
                    'business_id' => $businessId, 'key' => self::PREFIX.$key, 'value' => $value,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }

            $label = $entry['label'];
            Activity::log('settings', $on
                ? "شغّل السياسة المحاسبية «{$label}» ({$key}): كانت مطفأة، وصارت مشغّلة منذ {$value}"
                : "أطفأ السياسة المحاسبية «{$label}» ({$key}): كانت مشغّلة منذ {$was}، وصارت مطفأة", [
                    'business_id' => $businessId,
                    'subject_type' => Setting::class,
                    'subject_id' => $id,
                ]);

            return $now;
        });
    }

    /* ═══ الشاشة ═══ */

    /**
     * ما تعرضه شاشةُ «السياسات المحاسبية» — لمن يملك التبديل وحده، وإلّا لا شيء.
     *
     * ولكلّ سياسةٍ ما تعتمد عليه وحالُه، و`blocked`: لماذا لا يُتاح تبديلُها الآن — النصُّ نفسُه
     * الذي يردّ به الخادمُ طلبًا مكتوبًا بيد.
     *
     * @return list<array{key: string, label: string, warning: string, depends_on: list<array{key: string, label: string, on: bool}>, blocked: ?string, on: bool, since: ?string, killed: bool, available: bool}>
     */
    public static function panel(int $businessId, ?User $user): array
    {
        if (! $user || (int) $user->business_id !== $businessId || ! $user->may(Permissions::ACCOUNTING_POLICY_TOGGLE)) {
            return [];
        }

        $registry = self::registry();
        $keys = array_keys($registry);
        $snap = self::snapshot($businessId, $keys);

        return array_map(fn (string $key) => [
            'key' => $key,
            'label' => __($registry[$key]['label']),
            'warning' => __($registry[$key]['warning']),
            'depends_on' => array_map(fn (string $d) => ['key' => $d, 'label' => __($registry[$d]['label'] ?? $d), 'on' => ($snap[$d] ?? null) !== null], $registry[$key]['depends_on'] ?? []),
            'blocked' => self::blocked($businessId, $key, $snap[$key] !== null),
            'on' => $snap[$key] !== null,
            'since' => $snap[$key],
            'killed' => self::killed($key),
            'available' => self::available($key),
            'note' => AccountingPolicyNotes::for($businessId, $key),
        ], $keys);
    }
    /* ═══ التبعيّة ═══ */

    /** لماذا لا يُتاح تبديلُها الآن — أو `null` */
    private static function blocked(int $businessId, string $key, bool $on): ?string
    {
        if ($on) {
            $dependents = self::dependentsOn($businessId, $key);

            return $dependents === [] ? null : self::cannotTurnOff($key, $dependents);
        }

        $waiting = self::waitingFor($businessId, $key);

        return $waiting === [] ? null : self::cannotTurnOn($key, $waiting);
    }

    /**
     * ما تعتمد عليه ولم يُشغَّل فعلًا لهذا المتجر — والموقوفُ من المنصّة وغيرُ المتاح مطفأ.
     *
     * @return list<string>
     */
    private static function waitingFor(int $businessId, string $key): array
    {
        $needs = self::entry($key)['depends_on'] ?? [];
        $snap = self::snapshot($businessId, $needs);

        return array_values(array_filter($needs, fn (string $d) => $snap[$d] === null));
    }

    /**
     * ما يعتمد عليها وصفُّه مشغّلٌ لهذا المتجر — يُقرأ الصفُّ نفسُه، فالموقوفةُ من المنصّة
     * تعود تعمل حين تُرفع، وأساسُها مطفأ.
     *
     * @return list<string>
     */
    private static function dependentsOn(int $businessId, string $key): array
    {
        $dependents = array_keys(array_filter(self::registry(), fn (array $e) => in_array($key, $e['depends_on'] ?? [], true)));
        if ($dependents === []) {
            return [];
        }

        $rows = DB::table('settings')->where('business_id', $businessId)
            ->whereIn('key', array_map(fn (string $k) => self::PREFIX.$k, $dependents))
            ->orderBy('id')->pluck('value', 'key');

        return array_values(array_filter($dependents, fn (string $d) => self::parse($rows[self::PREFIX.$d] ?? null) !== null));
    }

    private static function cannotTurnOn(string $key, array $waiting): string
    {
        return __('لا تُشغَّل «:policy» قبل «:required»، فهي تعتمد عليها. شغّل «:required» أوّلًا — ولا يُشغَّل شيءٌ تلقائيًّا.', [
            'policy' => __(self::entry($key)['label']),
            'required' => self::labels($waiting),
        ]);
    }

    private static function cannotTurnOff(string $key, array $dependents): string
    {
        return __('لا تُطفأ «:policy» و«:dependent» مشغّلة، فهي تعتمد عليها. أطفئ «:dependent» أوّلًا — ولا يُطفأ شيءٌ تلقائيًّا.', [
            'policy' => __(self::entry($key)['label']),
            'dependent' => self::labels($dependents),
        ]);
    }

    /** @param  list<string>  $keys */
    private static function labels(array $keys): string
    {
        return implode(app()->getLocale() === 'ar' ? '»، «' : '", "', array_map(fn (string $k) => __(self::entry($k)['label']), $keys));
    }
}
