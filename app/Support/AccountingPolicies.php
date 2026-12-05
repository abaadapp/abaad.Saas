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
        // الرواتب · القرار 3 — خصمُ الغياب والتأخير يخفّض مصروفَ الرواتب بدل أن يكون إيرادًا آخر
        'payroll_deduction_treatment' => [
            'label' => 'معالجة خصومات الرواتب حسب نوعها',
            'warning' => 'من يوم التشغيل، حين تُعتمد مسيرةُ رواتب، يُقيَّد خصمُ بنود «غياب» و«تأخير» تخفيضًا لمصروف رواتب الموظف (5200)، لا دائنًا في «إيرادات أخرى» (4800): فينقص مصروفُ الرواتب ولا يزيد الإيرادُ الآخر. أمّا «جزاء» و«أخرى» وما لا بنودَ له من خصم المسيرات القديمة فيبقى إيرادًا آخر 4800 كما اليوم — والجزاءُ التزامٌ مؤقّت في 2230 بمفتاحٍ مستقلّ هو «احتجاز الجزاءات الإدارية التزامًا مؤقتًا». وقسطُ السلفة يخفّض «سلف الموظفين» 1450 دائمًا في كلّ حال. لا تُعاد معالجةُ مسيرةٍ اعتُمدت: كلُّ مسيرةٍ تُقيَّد بما كانت عليه السياسةُ ساعةَ اعتمادها. قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
        ],
        // الرواتب · القرار 4 — سلفُ الموظفين (1450) وأقساطُها من الراتب. تعتمد على معالجة الخصومات حسب نوعها
        'employee_advances_enabled' => [
            'label' => 'سلف الموظفين وأقساطها من الراتب',
            'warning' => 'من يوم التشغيل يُصرف للموظف سلفةٌ من تبويب «السلف» في الرواتب: مدين «سلف الموظفين» 1450 دائن الصندوق، بلا فائدة، ويُتابَع رصيدُها وأقساطُها. ويُخصم قسطُ السلفة بندًا في سطر الموظف بالمسيرة، فيخفّض رصيدَ السلفة ويُقيَّد دائنًا في 1450 حين تُعتمد المسيرة، لا إيرادًا. ولا يتجاوز القسطُ رصيدَ السلفة. لا حدَّ للأقساط من الأجر في الكود بعد (توصيةُ اللجنة: مجموع الاستقطاع لا يتجاوز ربع الأجر — لم تُنفَّذ). لا تُشغَّل قبل «معالجة خصومات الرواتب حسب نوعها». قرارٌ محاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'depends_on' => ['payroll_deduction_treatment'],
            'available' => false,
        ],
        // الرواتب — مسودّةُ مسيرة الشهر تُفتح وحدها أوّلَ الشهر (لا قيد)
        'payroll_auto_draft' => [
            'label' => 'فتح مسودة مسيرة الرواتب تلقائيًا أول الشهر',
            'warning' => 'من يوم التشغيل تُفتح لهذا المتجر وحدها، أوّلَ كلّ شهر في السادسة صباحًا، مسودّةُ مسيرة الشهر الجاري بالرواتب المسجَّلة لموظّفيه النشطين، إن لم تكن للشهر مسيرة. مسودّةٌ فقط: لا قيدَ ولا اعتمادَ ولا صرفَ، وللمحاسب أن يعدّل سطورَها أو يحذفها قبل الاعتماد، ولا يدخل الدفترَ شيءٌ حتى يعتمدها بيده. لا أثر على مسيراتٍ قائمة.',
            'available' => false,
        ],
        // الرواتب — الشهرُ الجزئيّ بأيام التقويم من تاريخَي التعيين والمغادرة
        'payroll_proration' => [
            'label' => 'احتساب الشهر الجزئي من تاريخي التعيين والمغادرة',
            'warning' => 'من يوم التشغيل، حين تُفتح مسودّةُ مسيرة، يُحسب أساسيُّ الموظف وبدلاتُه بنسبة أيام عمله الفعليّة من أيام الشهر التقويميّ (من تاريخ التعيين وإلى تاريخ المغادرة إن وقعا في الشهر)، ويُكتب سببُ النقص في ملاحظة السطر. ويدخل المسيرةَ من غادر خلال الشهر ولو صارت حالتُه غيرَ نشط، ولا يدخلها من عُيّن بعد نهايته ولا من غادر قبل بدايته. أساسُ الأيام تقويميٌّ دائمًا: بديلُ الثلاثين يومًا الذي توصي به اللجنة (`payroll_day_basis`) لم يُبنَ بعد. لا يتغيّر سطرٌ في مسودّةٍ فُتحت قبل التشغيل.',
            'available' => false,
        ],
        // الرواتب — صرفُ راتب السطر على دفعات
        'payroll_part_payment' => [
            'label' => 'صرف راتب الموظف على دفعات',
            'warning' => 'من يوم التشغيل تظهر في شاشة صرف الرواتب خانةُ مبلغٍ لكلّ سطر، فيُصرف للموظف جزءٌ من صافي راتبه: مدين «رواتب مستحقّة» 2200 بقدر المدفوع فقط ودائن الصندوق أو البنك، ويبقى الباقي في 2200 ينتظر، ويُسجَّل كلُّ صرفٍ في جدول دفعاتٍ بتاريخه وقيده. لا يتجاوز المبلغُ المتبقّي، ولا تُكرَّر دفعةٌ بالمبلغ نفسه خلال لحظات. لا تصير المسيرةُ «مصروفة» حتى يُسدَّد كلُّ سطر. بلا التشغيل يُصرف السطرُ كلُّه كما اليوم. الكودُ لا يشترط التحويلَ البنكيَّ للإبراء (يقبل النقديّ والبنكيّ).',
            'available' => false,
        ],
        // الرواتب · م61 من قانون العمل 53/2023 — مكافأة نهاية الخدمة لغير المنتفعين بالحماية الاجتماعية
        'payroll_eosb' => [
            'label' => 'استحقاق مكافأة نهاية الخدمة شهريًا',
            'warning' => 'من يوم التشغيل، حين تُعتمد مسيرةُ رواتب، يُقيَّد لكلّ موظفٍ علّمتَه «مشمول بمكافأة نهاية الخدمة (م61)» فقط: مدين «مصروف مكافأة نهاية الخدمة» 5210 ودائن «مخصّص مكافأة نهاية الخدمة» 2250 بمقدار الأساسي في سطره ÷ 12 (يُقرَّب لأقرب بيسة)، وللشهر الجزئيّ كما حُسب أساسيُّ السطر. لا يُقيَّد شيءٌ لموظفٍ غيرِ معلَّم، والعلمُ يبدأ «لا» لكلّ موظف: لا يُعمَّم على الجميع (النصُّ لغير المنتفعين بقانون الحماية الاجتماعية، وهم في الواقع غالبًا غيرُ العمانيين — والتعليمُ بيدك لا باستنتاج). لا حسابَ «سنة مكتملة» ولا فصلَ بين ما قبل 2023 وبعدها: النصُّ لا يذكرهما. وتسويةُ المكافأة عند الانتهاء من شاشة «نهاية الخدمة»: مدين 2250 بقدر رصيد الموظف من المخصّص، وما زاد على الرصيد مدين 5210. لا أثرَ رجعيّ على مسيرةٍ اعتُمدت ولا على خدمةٍ سابقة، ولا يُحوَّل رصيدٌ إلى نظام الادخار (قيدٌ يدويّ). قرارٌ محاسبيّ وقانونيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
        ],
        // الرواتب · قانون الحماية الاجتماعية 52/2023 — الاشتراكات من جدول نسبٍ يكتبه المحاسب
        'payroll_social_protection' => [
            'label' => 'استحقاق اشتراكات الحماية الاجتماعية من المسيرة',
            'warning' => 'من يوم التشغيل، حين تُعتمد مسيرةُ رواتب، يُقيَّد لكلّ موظفٍ علّمتَه «مشمول بالحماية الاجتماعية» فقط، وبصفوف جدول «نسب الحماية الاجتماعية» السارية في آخر يومٍ من شهر المسيرة: حصّةُ صاحب العمل مدين «مصروف تأمينات اجتماعية» 5220 ودائن «تأمينات اجتماعية مستحقة» 2220، وحصّةُ الموظف تُحجز من صافي راتبه فتُقيَّد دائنةً في 2220 وينقص بها «رواتب مستحقّة» 2200 ويظهر الحجزُ في سطره. لا نسبةَ ولا سقفَ ولا تاريخَ في الكود: كلُّها صفوفٌ تُدخلها أنت، والسقفُ يقيّد الأجرَ المحتسب لا الاشتراك. وأجرُ الاحتساب الأساسيُّ + البدلات (دون العمل الإضافي) ما لم يُحدَّد في الصفّ «الأساسي». إن لم تكن للشهر صفوفٌ ساريةٌ لم يُقيَّد شيءٌ ولا يُحجز من أحد، وتقول الشاشةُ ذلك. وصفوفٌ تتداخل تواريخُها في الفرع والجهة نفسيهما تُرفض عند الحفظ وعند الاعتماد. وسدادُ الاشتراكات للجهة (خلال أول 15 يومًا من الشهر التالي) يُقيَّد يدويًّا مدينًا 2220: لا يُنفَّذ هنا ولا تذكيرَ به. لا يتغيّر ما اعتُمد. قرارٌ محاسبيّ وقانونيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
        ],
        // الرواتب · م65 من قانون العمل والقرار الوزاري 618/2024 — الجزاءُ الإداريّ التزامٌ مؤقّت
        'payroll_penalty_liability' => [
            'label' => 'احتجاز الجزاءات الإدارية التزامًا مؤقتًا',
            'warning' => 'من يوم التشغيل يُقيَّد خصمُ بند «جزاء» عند اعتماد المسيرة دائنًا في «غرامات محتجزة (التزام مؤقت)» 2230 بدل «إيرادات أخرى» 4800 — لأنّ النصوصَ لا تحدّد وجهةَ حصيلة الجزاء، فيبقى الالتزامُ مفتوحًا حتى يقرّر المحاسبُ بقيدٍ يدويّ (لا يُحوَّل لإيرادٍ ولا لخزينةٍ تلقائيًّا). ويُشترط لحفظ بند الجزاء حقولٌ إلزاميّة: تاريخ الإخطار الكتابيّ، وتاريخ سماع العامل، وأيام الجزاء — لا تزيد على 5 أيام في الشهر للسطر، ولا يزيد مبلغُه على أيامه × الأجر الأساسي اليوميّ (أساسي السطر ÷ أيام الشهر التقويميّ؛ بديل الثلاثين يومًا لم يُبنَ). والأساسُ هو الأجر الأساسي لا الشامل. ولا يحلّ الجزاءُ محلّ الغياب. لا يتغيّر ما اعتُمد: كلُّ مسيرةٍ بما كانت عليه ساعةَ اعتمادها. قرارٌ قانونيّ ومحاسبيّ: لا يُشغَّل إلّا بموافقة المحاسب.',
            'available' => false,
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
