<?php

namespace App\Support;

use App\Models\JobTitle;
use App\Models\User;

/**
 * صلاحيات الأقسام حسب الدور داخل لوحة النشاط.
 * '*' = كل الأقسام. dashboard و pos متاحة دائمًا لأي موظف يصل للوحة.
 */
class Permissions
{
    public const MAP = [
        'admin' => ['*'],
        'manager' => ['*'],
        /*
         * المحاسب يقرأ التقارير: هي عملُه لا زينةٌ فوقه.
         *
         * ═══ و«الموردون» و«المشتريات» أُضيفتا لأنّ غيابهما كان سهوًا ═══
         *
         * كان يُصدر فواتير العملاء ويحصّلها ويكتب الإشعار الدائن ويقرأ
         * الرواتب وشجرةَ الحسابات وميزانَ المراجعة — ولا يرى **الذمم
         * الدائنة**: فواتيرَ الموردين وسنداتِ استلامهم. فيقفل نصفَ الدفتر.
         *
         * والدليلُ أنّه سهوٌ لا تصميم: `ATTACHMENT_VIEW` كانت تشمله من
         * أوّل يوم — فهو مأذونٌ أن يفتح **مرفقَ** سندٍ لا يرى السندَ نفسَه.
         * القصدُ كان أن يقرأها، ونُسيت أفعالُ القراءة.
         *
         * ولا تُمنح معها كتابةٌ ولا اعتمادٌ ولا سداد: الاستلامُ عملُ من
         * يستلم البضاعة بيده، والاعتمادُ والصرفُ لمن يملك المال. ومن يُقيّد
         * لا يعتمد ما قيّده.
         */
        'accountant' => ['dashboard', 'orders', 'customers', 'finance', 'expenses',
            'employees', 'pos', 'reports', 'suppliers', 'purchases'],
        // من يجهّز البضاعة يرى لوحة التجهيز — وهي عملُه لا زينةٌ فوقه
        'inventory' => ['dashboard', 'products', 'inventory', 'suppliers', 'purchases', 'pos', 'preparation'],
        'sales' => ['dashboard', 'orders', 'customers', 'products', 'pos', 'preparation'],
        'cashier' => ['dashboard', 'pos'],
        // والسائق يقرأ ما سيحمله: العنوان والموعد والمستلِم
        'delivery' => ['dashboard', 'orders', 'pos', 'preparation'],
    ];

    /**
     * أفعالٌ تُمنح بأسمائها — لا أقسامٌ تُفتح.
     *
     * القسمُ يقول «أيّ شاشةٍ تفتح»، والفعلُ يقول «كم من الضرر تستطيع». وهما
     * سؤالان مختلفان: من فتحتَ له نقطةَ البيع ليبيع لم تفتح له بالضرورة أن
     * يعيد كتابة فاتورةٍ صدرت.
     *
     * ويعيشان في العمود نفسه (`users.permissions`) ولا يختلطان: اسمُ الفعل
     * فيه نقطة واسمُ القسم لا نقطة فيه، فلا يُقرأ فعلٌ قسمًا ولا العكس —
     * انظر `entersPanel` و`isAction`.
     *
     * والدورةُ المالية تُفصَّل هنا فعلًا فعلًا: قراءةٌ، وكتابةٌ، واعتمادٌ،
     * ورفضٌ، وتجاوزٌ، وسداد. وجمعُها في مفتاحٍ واحدٍ كان يعني أنّ من يُمنح
     * كتابةَ السند يُمنح معها الإقرارَ بالذمّة وإخراجَ المال — وهي ثلاثةُ
     * قراراتٍ يفعلها في المتاجر ثلاثةُ أشخاص.
     *
     * وما لا يحرس شيئًا لا يُكتب: `view_payroll_payment_proofs` في المواصفة
     * لا مستندَ له بعد (دفعاتُ الرواتب المجمّعة لم تُبنَ)، ومقبضٌ لا يُدير
     * شيئًا أسوأ من غياب المقبض.
     */
    /** قراءةُ طابور إشعارات الاستلام — وفيه تكاليفُ الشراء */
    public const RECEIPT_VIEW = 'receipt.view';

    /** كتابةُ إشعار استلام — ورقةٌ تنتظر، ولا يتحرّك بها رفّ */
    public const RECEIPT_CREATE = 'receipt.create';

    /** اعتمادُ استلام البضاعة — وهو الفعل الذي يُدخلها الرفّ */
    public const RECEIPT_APPROVE = 'receipt.approve';

    /** رفضُ إشعار استلام — نصفُ المراجعة الآمن، يُمنح وحدَه */
    public const RECEIPT_REJECT = 'receipt.reject';

    /** قراءةُ سندات الموردين — وفيها ما على المتجر وبكم اشترى */
    public const INVOICE_VIEW = 'invoice.view';

    /** كتابةُ سند مورّد — إدخالُ الورقة لا الإقرارُ بالذمّة */
    public const INVOICE_CREATE = 'invoice.create';

    /** اعتمادُ سند المورّد — وهو الفعل الذي يُنشئ الذمّة */
    public const INVOICE_APPROVE = 'invoice.approve';

    /** رفضُ سند المورّد — نصفُ المراجعة الآمن، يُمنح وحدَه */
    public const INVOICE_REJECT = 'invoice.reject';

    /** تجاوزُ عدم مطابقة السند لأمره — بسببٍ يُكتب ويُنسب */
    public const INVOICE_OVERRIDE = 'invoice.override';

    /** سدادُ سند المورّد — مالٌ يخرج، وهو فعلٌ غيرُ الاعتماد */
    public const INVOICE_PAY = 'invoice.pay';

    /**
     * تنزيلُ بيانات النشاط — النسخةُ الاحتياطيّةُ الكاملة، وأرشيفُ الشهر والأسبوع.
     *
     * ═══ ولمَ فعلٌ بذاته، وقسمُ «الإعدادات» موجود ═══
     *
     * من مُنح الإعدادات مُنحها ليضبط ضريبةً أو يضيف فرعًا. وتنزيلُ الأرشيف
     * شيءٌ آخر تمامًا: ملفٌّ واحد فيه مبيعاتُ الشهر كلِّها، وأسعارُ الشراء،
     * وأسماءُ العملاء وأرقامُهم، وميزانُ المراجعة — يخرج من النظام إلى جهازٍ
     * لا سلطانَ لنا عليه. وهو أكبرُ خروجٍ للبيانات في النظام كلِّه.
     *
     * والاسمُ فيه نقطة لأنّ `isAction` تفصل الفعلَ عن القسم بها — واسمٌ بلا
     * نقطةٍ يُقرأ قسمًا فيُفتح لمن يملك «الإعدادات» وحدَها، وهو عينُ ما
     * نمنعه.
     *
     * ═══ ولصاحب النشاط وحده بدوره — وغيرُه يُمنحه بالاسم ═══
     *
     * والنسخةُ الاحتياطيّةُ أوسعُ من الأرشيف: كلُّ جدولٍ في المتجر — الرواتبُ
     * ومسيراتُها، وأسعارُ الشراء، وكلُّ العملاء، والدفترُ كلُّه. فكان تنزيلُها
     * على «الإعدادات» وحدها يُخرج ما حُجب هذا الفعلُ ليحجبه.
     *
     * فصار التنزيلان (`backup.download` و`backup.latest.download`) والأرشيفُ
     * خلفه، وصار لصاحب النشاط بدوره وحده (`ACTION_ROLES`: `admin` بلا قائمةٍ
     * يدويّة هو `isOwner`). ومديرُ الفرع لا يرثه بدوره، ولا يرثه قسمٌ
     * (`LEGACY_SECTION_ACTIONS`) ولا تمنحه هجرة. ومن أراده صاحبُ النشاط أعطاه
     * إيّاه من «صلاحيات الموظفين» — فيُكتب في قائمته اليدويّة باسمه.
     *
     * والإنشاءُ على الخادم وتكرارُه باقيان على القسم: لا يُخرجان شيئًا. والاستعادةُ
     * لصاحب النشاط وحده كما كانت (`BackupController::ownerOnly`).
     */
    public const BUSINESS_EXPORT = 'business.export';

    /** قراءةُ مسيرة الرواتب — وفيها راتبُ كلّ موظّفٍ في المتجر */
    public const PAYROLL_VIEW = 'payroll.view';

    /** اعتمادُ المسيرة — وهو الفعل الذي يُنشئ الالتزام */
    public const PAYROLL_APPROVE = 'payroll.approve';

    /** صرفُ الرواتب — مالٌ يخرج، وهو فعلٌ غيرُ الاعتماد */
    public const PAYROLL_PAY = 'payroll.pay';

    /*
     * ═══ فواتيرُ العملاء: أفعالُ المال تُمنح بأسمائها ═══
     *
     * القسمُ («المبيعات») يفتح الشاشةَ ويكتب المسودّة — والمسودّةُ لا تُنشئ
     * ذمّةً ولا تكتب قيدًا، فلا تحتاج اسمًا. وما بعدها يحتاج: الإصدارُ يولد
     * الذمّة ويكتب القيد، والإلغاءُ يعكسه، والإشعارُ الدائن يُنقصه، والتحصيلُ
     * مالٌ يدخل الصندوق.
     *
     * وكان الأربعةُ يُملَكون بفتح «المبيعات» — فمن يُؤتمن على قراءة الطلبات
     * يُلغي فاتورةً صادرةً على وزارة.
     */

    /** إصدارُ فاتورة العميل — وهو الفعل الذي يُنشئ الذمّة ويكتب القيد */
    public const CUSTOMER_INVOICE_ISSUE = 'customerInvoice.issue';

    /** إلغاءُ فاتورةٍ صادرة — عكسُ قيدٍ وُقّع، لا محوُ ورقة */
    public const CUSTOMER_INVOICE_CANCEL = 'customerInvoice.cancel';

    /** إشعارٌ دائن — يُنقص دَينًا قائمًا على العميل */
    public const CUSTOMER_CREDIT_NOTE = 'customerCreditNote.create';

    /**
     * تصحيحُ رصيد نقاط العميل بيدٍ إداريّة — زيادةً أو نقصًا، بسببٍ مكتوب.
     *
     * ليس استبدالًا: لا يُنتج خصمًا ولا مالًا. الاستبدالُ مقابل خصمٍ بابُه
     * الصندوقُ وفاتورةُ العميل وحدهما، بقواعد التاجر (`Loyalty::quote`).
     * ولهذا الفعل اسمُه: يُمنح للمالك افتراضًا، ولغيره باسمه.
     */
    public const CUSTOMER_POINTS_ADJUST = 'customerPoints.adjust';

    /**
     * تشغيلُ سياسةٍ محاسبيّةٍ جديدة لهذا المتجر أو إطفاؤها (`AccountingPolicies`) — الموجز T.
     *
     * قرارٌ يغيّر كيف تُحسب أموالُ المتجر من لحظته: لصاحب النشاط وحده بدوره، ولغيره
     * باسمه بقرارٍ صريح. لا يرثه قسمٌ («الإعدادات» ولا غيرها)، ولا يُكتب في دورٍ آخر.
     */
    public const ACCOUNTING_POLICY_TOGGLE = 'accountingPolicy.toggle';

    /**
     * «حركات البوتيك»: كلُّ ما سُجّل له وسُدّد ورُدّ بمستنده وقيده (#276) — شاشةٌ ماليّةٌ جديدة.
     *
     * لا تُفتح إلّا وسياسةُ صفوف مال البوتيكات مشغّلة (`BoutiqueSwitches::CASH_ROWS`). ثمّ لصاحب النشاط
     * بدوره، ولغيره باسمه بقرارٍ صريح: لا يرثها قسمٌ («المنتجات» ولا «المصاريف»)، فلا يصل موظّفٌ قائمٌ
     * إلى شاشةٍ ماليّةٍ جديدة وحده (U§8).
     */
    public const BOUTIQUE_MOVEMENTS_VIEW = 'boutique.movements';

    /** تسجيلُ تحصيل — مالٌ يدخل، وهو فعلٌ غيرُ الإصدار */
    public const CUSTOMER_PAYMENT_CREATE = 'customerPayment.create';

    /**
     * إلغاءُ تحصيلٍ مسجَّل — عكسُ قيدِه وإعادةُ الذمّة كما كانت.
     *
     * ═══ ما كان ═══
     *
     * بابُ الإلغاء (`customerPayments.cancel`) محسوبٌ على «المالية» في
     * `ALIASES` ولا يسأل غيرَها: من مُنح القسمَ ليقرأ أرصدةَ البنوك كان يُلغي
     * سندَ قبضٍ وقّعه زبون — فيعود الدَّينُ عليه، ويُعكس قيدُ الصندوق — بسببٍ
     * يكتبه هو.
     *
     * ═══ وما هو ═══
     *
     * فعلٌ باسمه كإلغاء الفاتورة (`CUSTOMER_INVOICE_CANCEL`): للمالك ومدير
     * الفرع بدورهما، ومن سواهما يُمنحه باسمه. ولا يُورَث بقسم «المالية» ولا
     * بفعل التحصيل — فليس في `LEGACY_SECTION_ACTIONS`، ولا تمنحه هجرة: من
     * سجّل المالَ ليس بالضرورة من يُؤتمن على ردّه.
     *
     * وبه يُسجَّل **ارتدادُ الشيك** كذلك (`ChequeController::bounce`): أثرُه أثرُ
     * الإلغاء — قيدُ القبض يُعكس والدَّينُ يعود — فلا يُترك بابًا ثانيًا له.
     */
    public const CUSTOMER_PAYMENT_CANCEL = 'customerPayment.cancel';

    /**
     * طلبُ الدفع من عميلٍ برابط Paymob — فعلٌ غيرُ التحصيل وغيرُ «المالية».
     *
     * ═══ ما كان ═══
     *
     * الرابطُ يُطلب من «المالية ← روابط الدفع» وحدها، وبفعل التحصيل نفسِه
     * (`CUSTOMER_PAYMENT_CREATE`). فالبائعُ الذي يُصدر فاتورةَ عميلٍ ويرسل له
     * رابطَ دفعها كان يحتاج أن يُمنح الماليّةَ كلَّها — أرصدةَ البنوك وتسوياتِ
     * Paymob وقيودَ اليوم — وتسجيلَ تحصيلٍ نقديٍّ بلا مالٍ في يده.
     *
     * ═══ وما هو ═══
     *
     * طلبٌ لا مال: الرابطُ يُنشأ ويُرسَل، ولا يُكتب تحصيلٌ إلّا حين تؤكّد
     * Paymob الدفعَ بإشعارٍ موقَّع (`PaymentLinks::callback`). فيُمنح بالاسم
     * من «صلاحيات الموظفين» لمن يُراد — ولا يفتح شاشةً ماليّة، ولا يلغي
     * رابطًا، ولا يسجّل تحصيلًا، ولا يبلغ إعدادات Paymob.
     */
    public const PAYMENT_LINK_CREATE = 'paymentLink.create';

    /** فتحُ مرفقات المستندات المالية — وفيها أثمنُ ما في المتجر: أسعارُ شرائه */
    public const ATTACHMENT_VIEW = 'attachment.view';

    /**
     * ضبطُ الموقع — تصميمُه وصفحاتُه ونطاقُه، لا تشغيلُه اليوميّ.
     *
     * وقسمُ `website` كان يجمع الاثنين: من مُنح «الموقع» ليتفقّد منتجاتِه
     * الظاهرة كلَّ صباح مُنح معه تبديلَ قالب الموقع وحذفَ صفحاته وتحويلَ
     * نطاقه. وهما عملان لا يفعلهما الشخص نفسه: الأوّل يوميٌّ يفعله الموظّف،
     * والثاني يُضبط مرّةً ويملكه صاحب المتجر.
     *
     * فالقسمُ يبقى للتشغيل (لوحةُ الموقع ومنتجاتُه)، وهذا الفعلُ يحرس الضبط.
     * ويرثه `admin` و`manager` كما كانا — انظر `ACTION_ROLES` — فلا يفقد
     * أحدٌ اليومَ بابًا كان يفتحه أمس.
     */
    public const WEBSITE_CONFIGURE = 'website.configure';

    /**
     * من يبلغه جرسُ طلبات الموقع.
     *
     * وليست فتحًا لشاشة: «المبيعات» هي التي تفتح الطلبات، وهذه تقرّر من
     * يُوقَظ لها. والموقعُ يبيع في ساعةٍ لا أحدَ فيها في المحلّ، فالطلبُ
     * ينتظر حتّى يفتح أحدٌ الشاشةَ صدفة — وباقةُ زهرٍ لموعدٍ بعد ساعتين
     * تفوت موعدَها بلا أن يُخطئ أحد.
     *
     * وتُمنح بالاسم لا تُورَث بالقسم: متجرٌ فيه عشرةٌ يفتحون «المبيعات»
     * لا يريد عشرةَ أجراسٍ تدقّ لطلبٍ واحد — يريد من يجهّزه.
     */
    public const ORDER_WEBSITE_NOTIFY = 'order.websiteNotify';

    /**
     * إلغاءُ طلبٍ من لوحة التجهيز — فعلٌ لا قسم.
     *
     * «ملغي» من اللوحة إلغاءٌ كامل: يعيد المخزون والنقاط والكوبون ويعكس قيد
     * الإيراد (`OrderCorrection::cancel`). ومن يُمنح «لوحة التجهيز» ليجهّز
     * الباقات لا يعني أنّه يمحو بيعةً بضغطة. فللمالك والمدير بدورهما، ومن
     * سواهما يُمنحه باسمه.
     */
    public const PREPARATION_CANCEL = 'preparation.cancel';

    /**
     * تعديلُ بيانات التجهيز والتسليم من لوحة التجهيز — الموعدُ والمستلِمُ والعنوانُ
     * والفرعُ والبطاقة، لمهمّة فاتورة عميلٍ لم تُسلَّم. لا مالَ فيه: لا بندَ ولا
     * سعرَ ولا ضريبةَ ولا تحصيل (`CustomerInvoicePreparations::save`).
     *
     * فعلٌ جديد لم يملكه أحدٌ قبله: فلا يُورَث بقسم «لوحة التجهيز» ولا بدور
     * مدير الفرع، ولا تمنحه هجرة. لصاحب النشاط بدوره، ومن سواه يُمنحه باسمه.
     */
    public const CUSTOMER_INVOICE_PREPARATION_EDIT = 'customerInvoice.preparation.edit';

    /**
     * قيدٌ مبسّط من نقطة البيع — مالٌ يخرج من الدرج أو يدخله بغير بيع.
     *
     * فعلٌ لا قسم: من يفتح «نقطة البيع» ليبيع لا يعني أنّه يُخرج من الدرج
     * عشرين ريالًا «كهرباء» بلا سؤال. فللمالك والمدير بدورهما، والكاشيرُ
     * يُمنحه باسمه من «صلاحيات الموظفين» إن أُريد.
     */
    public const POS_MOVEMENT = 'pos.movement';

    /**
     * ═══ وعملياتُ الفروع — نقلُ المخزون وطلباتُ التزويد ═══
     *
     * أفعالٌ لا قسم: من يُمنح «المخزون» ليرى رفوفَه أو يجرد لا يعني أنّه
     * يُخرج بضاعةً من فرعٍ إلى آخر، ولا أنّه يعتمد ما يطلبه غيرُه. فكلُّ مرحلةٍ
     * من السند فعلٌ باسمه، ويُفحص معه إسنادُ الموظّف إلى الفرع (`User::worksAt`)
     * في `App\Support\BranchTransfers` — لا الدورُ وحده.
     *
     * وصاحبُ النشاط يملكها كلَّها بدوره. ومديرُ الفرع يملك التشغيلَ في فروعه —
     * الطلبَ والتجهيزَ والإرسالَ والاستلام — لا الاعتمادَ ولا تسويةَ الفرق ولا
     * رؤيةَ تحويلات الفروع كلِّها: تلك تُمنح باسمه. وأمينُ المخزن يُرسل
     * ويستلم. والموظّفُ العاديّ لا يُمنح منها شيئًا بدوره.
     */
    public const TRANSFER_VIEW = 'transfer.view';

    public const TRANSFER_VIEW_ALL = 'transfer.viewAll';

    public const TRANSFER_CREATE = 'transfer.create';

    public const TRANSFER_APPROVE = 'transfer.approve';

    public const TRANSFER_DISPATCH = 'transfer.dispatch';

    public const TRANSFER_RECEIVE = 'transfer.receive';

    public const TRANSFER_RESOLVE = 'transfer.resolve';

    public const SUPPLY_CREATE = 'supply.create';

    /*
     * ═══ ثماني عمليّاتٍ ماليّة تُسمّى أفعالًا (#294، الخيار «هـ») ═══
     *
     * كانت كلٌّ منها تُفتح بقسمها وحده: من يملك «المالية» يعكس القيدَ اليدويّ،
     * ومن يملك «المصروفات» يحذف المصروف، وهكذا. فصار لكلٍّ منها فعلٌ باسمه
     * يضيّق قسمَها ولا يفتح بابًا: البابُ يسأل قسمَه أوّلًا ثمّ الفعل.
     *
     * ومن حُفظت صلاحياتُه قبل أن تُسمّى يبقى على ما كان (`INHERITED_FROM_SECTIONS`):
     * لا يتغيّر أحدٌ صباحَ النشر، ولا يُكتب في قائمته شيء. ومن يحفظ صاحبُ النشاط
     * صلاحياتِه بعدها تُقرأ قائمتُه حرفًا بحرف. والموظّفُ الجديد لا يُمنحها بدوره
     * إلّا صاحبُ النشاط — وسواه يُمنحها بالاسم من «صلاحيات الموظفين».
     */
    public const JOURNAL_REVERSE = 'journal.reverse';

    public const BOOKS_CLOSE = 'books.close';

    public const BANK_RECONCILE = 'bank.reconcile';

    public const PAYMOB_SETTLE = 'paymob.settle';

    public const EXPENSE_DELETE = 'expense.delete';

    public const PURCHASE_DELETE = 'purchase.delete';

    public const STOCK_ADJUST = 'stock.adjust';

    public const STOCK_COUNT = 'stock.count';

    /*
     * ═══ ثمانيةُ أفعالٍ للبوتيكات (نسخة 2027-01) ═══
     *
     * كانت شاشةُ البوتيك تُفتح بـ«المنتجات»، وبها يُربط الصنفُ ويُفكّ. وبـ«المصروفات»
     * فوقها يُنشأ البوتيكُ وتُغيَّر نسبتُه ويُحذف ويُقرَّر من يتحمّل المرتجع، وبـ«اعتماد
     * سند المورّد» تُصدر الورقة وبـ«سداد سندات الموردين» تُسدَّد. فصار لكلٍّ فعلٌ باسمه.
     *
     * ومن حُفظت صلاحياتُه قبلها يبقى على ما كان بالضبط (`INHERITED_FROM_SECTIONS`):
     * لا يتغيّر أحدٌ يومَ النشر. ومن يُحفظ بعدها يُقرأ حرفًا بحرف — فالقسمُ وحده لا
     * يمنح الجديدَ عمليّةَ بوتيكٍ حسّاسة، ولا يمنحها إلّا صاحبُ النشاط بالاسم.
     */
    public const BOUTIQUE_VIEW = 'boutique.view';

    public const BOUTIQUE_MANAGE = 'boutique.manage';

    public const BOUTIQUE_TERMS = 'boutique.terms';

    public const BOUTIQUE_PRODUCTS = 'boutique.products';

    public const BOUTIQUE_DUES = 'boutique.dues';

    public const BOUTIQUE_SETTLE = 'boutique.settle';

    public const BOUTIQUE_PAY = 'boutique.pay';

    public const BOUTIQUE_RETURNS = 'boutique.returns';

    /** أفعالُ البوتيكات — تُعرض في «صلاحيات الموظفين» لمحلٍّ يُؤوي بوتيكاتٍ وحده */
    public const BOUTIQUE_ACTIONS = [
        self::BOUTIQUE_VIEW,
        self::BOUTIQUE_MANAGE,
        self::BOUTIQUE_TERMS,
        self::BOUTIQUE_PRODUCTS,
        self::BOUTIQUE_DUES,
        self::BOUTIQUE_SETTLE,
        self::BOUTIQUE_PAY,
        self::BOUTIQUE_RETURNS,
    ];

    /**
     * عرضُ «الطلبات والفواتير غير المحصّلة» — قائمةٌ تُقرأ ولا تكتب.
     *
     * ═══ ولمَ فعلٌ وقسمُ «المالية» يفتح الذمم ═══
     *
     * القائمةُ تسمّي العميلَ والمبلغَ والعمرَ والمصدرَ صفًّا صفًّا — ومن فُتحت
     * له «المالية» ليقرأ رصيدَ البنك لم يُفتح له بذلك من يدين للمتجر وبكم.
     * فهي لصاحب النشاط بدوره (`isOwner`)، ولا تُورَث بقسمٍ ولا بدور: ليست في
     * `INHERITED_FROM_SECTIONS` ولا في `LEGACY_SECTION_ACTIONS`، ولا تمنحها
     * هجرة. ومن أرادها صاحبُ النشاط أعطاه إيّاها بالاسم من «صلاحيات الموظفين».
     *
     * والبابُ يسأل «المالية» أوّلًا كأخواتها، ثمّ الفعل. والعرضُ لا يفتح غيرَه:
     * التحصيلُ والتعديلُ والإلغاءُ أفعالُها كما كانت (`UncollectedList::actionsFor`).
     */
    public const RECEIVABLES_UNCOLLECTED_VIEW = 'receivables.uncollected.view';

    /**
     * نسخةُ مفردات الأفعال — تُكتب على الموظّف حين تُحفظ صلاحياتُه (`users.permissions_known`).
     *
     * بصيغة «سنة-شهر» فتُقارَن نصًّا. وفعلٌ يُسمّى غدًا لعمليّةٍ قائمة يحمل نسخةً أحدث
     * (`since`)، فيرثه كلُّ من حُفظ قبلها ولا يرثه من حُفظ بعدها.
     *
     * «2027-01» سمّت أفعالَ البوتيكات الثمانية: من حُفظ بـ«2026-12» أو قبلها يرثها.
     */
    public const ACTIONS_VERSION = '2027-01';

    /**
     * ═══ ما كان القسمُ يفتحه قبل أن يُسمّى فعلًا — ولمن يبقى ═══
     *
     * لكلّ فعل: نسختُه (`since`)، والأقسامُ التي كانت تفتح عمليّتَه. ومن لم تُحفظ
     * صلاحياتُه بعد تلك النسخة يرثه إن كان أحدُ تلك الأقسام في قائمته أو دوره —
     * وهذا وصولُه أمسِ نفسُه، لا أوسع:
     *
     *   - البابُ ما زال يسأل قسمَه، فوراثةُ «تسوية المخزون» من «المنتجات» تفتح له
     *     كميّةَ نموذج المنتج كما كانت، ولا تفتح له شاشةَ «المخزون».
     *   - والمحوُ النهائيّ للمصروف يسأل «الإعدادات» فوق «المصروفات» كما كان.
     *   - وقسمٌ لم يكن في قائمته لا يُورِّثه شيئًا.
     *
     * ولا تُورَث بـ«*» ولا بغير ما في القائمة: هي أقسامُ عمليّتها وحدها.
     */
    public const INHERITED_FROM_SECTIONS = [
        self::JOURNAL_REVERSE => ['since' => '2026-12', 'sections' => ['finance']],
        self::BOOKS_CLOSE => ['since' => '2026-12', 'sections' => ['settings']],
        self::BANK_RECONCILE => ['since' => '2026-12', 'sections' => ['finance']],
        self::PAYMOB_SETTLE => ['since' => '2026-12', 'sections' => ['finance']],
        self::EXPENSE_DELETE => ['since' => '2026-12', 'sections' => ['expenses']],
        self::PURCHASE_DELETE => ['since' => '2026-12', 'sections' => ['purchases']],
        // والكميّةُ تُكتب من «المخزون» ومن نموذج المنتج بقسم «المنتجات» — بابان بقسمين
        self::STOCK_ADJUST => ['since' => '2026-12', 'sections' => ['inventory', 'products']],
        self::STOCK_COUNT => ['since' => '2026-12', 'sections' => ['inventory']],

        /*
         * والبوتيكات — كلٌّ بما كان يفتحه أمسِ، لا أوسع:
         *
         *   - الشاشةُ والربطُ بـ«المنتجات»: هي بابُ الشاشة اليوم.
         *   - الإنشاءُ والتعديلُ والنسبةُ والكشوفُ وقرارُ المرتجع بـ«المصروفات» — والبابُ
         *     ما زال يسأل «المنتجات» فوقها، فلا يبلغها إلّا من كان يبلغها.
         *   - والإصدارُ والسدادُ بفعليهما القائمين (`actions`): كانا «المصروفات» مع
         *     «اعتماد سند المورّد» أو «سداد سندات الموردين»، والكشوفُ تُسأل قبلهما.
         *
         * وقرارُ «من يتحمّل المرتجع» كان يُفتح بقسم القراءة وحده. يبقى لمن كان يفعله —
         * وهو سؤالٌ لصاحب النشاط أيبقى (PERMISSIONS-MATRIX)، فسطرُه وحده يُحذف إن قال لا.
         */
        self::BOUTIQUE_VIEW => ['since' => '2027-01', 'sections' => ['products']],
        self::BOUTIQUE_MANAGE => ['since' => '2027-01', 'sections' => ['expenses']],
        self::BOUTIQUE_TERMS => ['since' => '2027-01', 'sections' => ['expenses']],
        self::BOUTIQUE_PRODUCTS => ['since' => '2027-01', 'sections' => ['products']],
        self::BOUTIQUE_DUES => ['since' => '2027-01', 'sections' => ['expenses']],
        self::BOUTIQUE_SETTLE => ['since' => '2027-01', 'sections' => [], 'actions' => [self::INVOICE_APPROVE]],
        self::BOUTIQUE_PAY => ['since' => '2027-01', 'sections' => [], 'actions' => [self::INVOICE_PAY]],
        self::BOUTIQUE_RETURNS => ['since' => '2027-01', 'sections' => ['expenses']],
    ];

    /**
     * ═══ ومحادثاتُ واتساب — قراءتُها والردُّ فيها ═══
     *
     * فعلان لا قسم، ولا يُحفظان في قائمة الأقسام (`users.permissions`) بل في
     * عمودٍ وحده (`users.whatsapp_inbox`: فارغٌ، أو `view`، أو `reply`).
     *
     * ولمَ عمودٌ وحده: رسائلُ الزبائن أخصُّ ما في المتجر. فلا تُورَث بدورٍ —
     * لا «مدير الفرع» ولا «المحاسب» — ولا بقسم «أدوات التسويق» ولا
     * «التطبيقات التكاملية»، ولا تُمنح باختيار «اتبع صلاحيات الوظيفة» ولا
     * تسقط به. وصاحبُ النشاط وحده يملكها بدوره، ويمنحها وحده
     * (`grantable`)، ولا يمنحها موظّفٌ لنفسه ولا لغيره.
     *
     * ويُسألان بـ`User::may` كأيّ فعل: الحارسُ على المسار (`may:`) والشاشةُ
     * (`mayActions`) يقرآن الجوابَ نفسَه.
     */
    public const INBOX_VIEW = 'whatsapp.inbox.view';

    public const INBOX_REPLY = 'whatsapp.inbox.reply';

    public const INBOX_ACTIONS = [self::INBOX_VIEW, self::INBOX_REPLY];

    /** أفعالُ السند كلُّها — من يملك أحدَها يرى سنداتِ فروعه */
    public const TRANSFER_ACTIONS = [
        self::TRANSFER_VIEW, self::TRANSFER_VIEW_ALL, self::TRANSFER_CREATE, self::TRANSFER_APPROVE,
        self::TRANSFER_DISPATCH, self::TRANSFER_RECEIVE, self::TRANSFER_RESOLVE, self::SUPPLY_CREATE,
    ];

    public const ACTIONS = [
        /*
         * والاسمُ يقول ما يشمل: فاتورةُ الصندوق وطلبُ الموقع كلاهما `Order`،
         * ويُصحَّحان من المسار نفسِه — فالمفتاحُ واحدٌ كما كان.
         */
        'order.edit' => 'تعديل فواتير المبيعات وطلبات الموقع',
        self::WEBSITE_CONFIGURE => 'ضبط الموقع: التصميم والصفحات والنطاق',
        self::ORDER_WEBSITE_NOTIFY => 'تنبيهُ طلبات الموقع الإلكتروني',
        self::PREPARATION_CANCEL => 'إلغاء طلب مبيعات',
        self::CUSTOMER_INVOICE_PREPARATION_EDIT => 'تعديل بيانات التجهيز والتسليم',
        self::POS_MOVEMENT => 'قيد مبسّط من نقطة البيع',
        /*
         * ائتمانُ العميل: وضعُ حدّه وتجاوزُه — فعلٌ واحدٌ لا فعلان.
         *
         * التجاوزُ في البيع يُكتب بسببه ويُسجَّل. ووضعُ الحدّ كان مفتوحًا بقسم
         * «العملاء»، فمن لا يملك التجاوز يمحو الحدَّ (والفراغُ «بلا حدّ»)
         * ويبيع بلا سقف. ومفتاحان لثقةٍ واحدة يفترقان يومًا — انظر
         * `ReceivablesController::credit`.
         */
        'credit.override' => 'ضبط ائتمان العميل وتجاوز حدّه',
        /*
         * وتجاوزُ حظر البيع فعلٌ آخر: الحظرُ يضعه صاحبُ المتجر على زبونٍ
         * بعينه، وتجاوزُه مرّةً قرارُ من يُؤتمن عليه — لا كلِّ من يفتح
         * «العملاء». ومقبضُ الإعدادات يُطفئه كلَّه (CustomerFlags).
         */
        \App\Support\CustomerFlags::OVERRIDE => 'تجاوز حظر البيع على عميل',
        /*
         * ومن يكتب الاستلام ليس بالضرورة من يعتمده.
         *
         * قسمُ «المشتريات» يُمنح لمن يطلب البضاعة ويستلمها؛ وإدخالُها الرفَّ
         * وترجيحُ متوسّط تكلفتها قرارٌ آخر — كميّةٌ تُكتب أكبر ممّا وصل
         * تُفسد تسعير كلّ بيعةٍ بعدها ولا يكشفها إلّا الجرد.
         */
        self::RECEIPT_VIEW => 'عرض إشعارات الاستلام',
        self::RECEIPT_CREATE => 'تسجيل استلام بضاعة',
        self::RECEIPT_APPROVE => 'اعتماد استلام البضاعة',
        /*
         * والرفضُ يُفصل عن الاعتماد: هو نصفُ المراجعة الآمن.
         *
         * ورقةٌ تُرفض لا تُحرّك رفًّا ولا تكتب قيدًا — فمن يُوثَق به ليقول
         * «هذه ناقصة» لا يلزم أن يُوثَق به ليقول «هذه صحيحة فأدخِلها».
         */
        self::RECEIPT_REJECT => 'رفض إشعار استلام',
        /*
         * وسندُ المورّد أربعةُ أفعالٍ لا فعلٌ واحد.
         *
         * من يُدخل الأوراق ليس بالضرورة من يقرّ بأنّ المتجر مدينٌ بها، ولا
         * من يخرج المال بها — وسندٌ يُرحَّل لحظةَ كتابته كان يجعل الثلاثة
         * فعلًا واحدًا.
         */
        self::INVOICE_VIEW => 'عرض سندات الموردين',
        self::INVOICE_CREATE => 'إدخال سند مورّد',
        self::INVOICE_APPROVE => 'اعتماد سند المورّد',
        self::INVOICE_REJECT => 'رفض سند المورّد',
        /*
         * والتجاوزُ منفصلٌ عن الاعتماد: من يعتمد السنداتِ المطابِقة يوميًّا
         * ليس بالضرورة من يقرّر الدفعَ عن بضاعةٍ لم تصل.
         */
        self::INVOICE_OVERRIDE => 'تجاوز عدم مطابقة سند المورّد',
        // والسدادُ آخرُها: مالٌ يخرج مقابل ذمّةٍ نشأت، لا مقابل ورقةٍ وصلت
        self::INVOICE_PAY => 'سداد سندات الموردين',
        /*
         * والرواتب: قراءتُها وحدها فعلٌ يُمنح.
         *
         * مسيرةُ الرواتب كانت تحت قسم «الرواتب والموظفين»، فمن مُنح القسمَ
         * ليضيف موظّفًا أو يصحّح مسمّاه كان يقرأ راتبَ كلّ من في المتجر —
         * وهو أكثرُ ما يُفسد بين الموظّفين إن تسرّب.
         */
        self::PAYROLL_VIEW => 'عرض مسيرة الرواتب',
        self::PAYROLL_APPROVE => 'اعتماد مسيرة الرواتب',
        self::PAYROLL_PAY => 'صرف الرواتب',
        /*
         * والمرفقاتُ بابٌ واحدٌ لكلّ المستندات المالية.
         *
         * ورقةُ المورّد فيها أسعارُ شرائك — أثمنُ ما في متجرك عند منافسك.
         */
        /*
         * وتنزيلُ بيانات النشاط: أكبرُ خروجٍ للبيانات في النظام.
         *
         * النسخةُ الاحتياطيّةُ الكاملة وأرشيفُ الشهر — ملفٌّ فيه الرواتبُ وأسعارُ
         * الشراء وأسماءُ العملاء وأرقامُهم والدفتر — يخرج إلى جهازٍ لا سلطانَ
         * لنا عليه.
         */
        self::BUSINESS_EXPORT => 'تنزيل نسخة احتياطية من بيانات النشاط',
        self::CUSTOMER_INVOICE_ISSUE => 'إصدار فاتورة عميل',
        self::CUSTOMER_INVOICE_CANCEL => 'إلغاء فاتورة عميل صادرة',
        self::CUSTOMER_CREDIT_NOTE => 'إصدار إشعار دائن',
        self::CUSTOMER_POINTS_ADJUST => 'تصحيح رصيد نقاط العميل',
        self::ACCOUNTING_POLICY_TOGGLE => 'تشغيل السياسات المحاسبية الجديدة وإطفاؤها',
        self::BOUTIQUE_MOVEMENTS_VIEW => 'عرض حركات البوتيك',
        self::CUSTOMER_PAYMENT_CREATE => 'تسجيل تحصيل من عميل',
        self::CUSTOMER_PAYMENT_CANCEL => 'إلغاء تحصيل عميل',
        self::PAYMENT_LINK_CREATE => 'إنشاء روابط الدفع',
        self::ATTACHMENT_VIEW => 'فتح مرفقات المستندات المالية',
        self::TRANSFER_VIEW => 'مشاهدة تحويلات فروعه',
        self::TRANSFER_VIEW_ALL => 'مشاهدة جميع تحويلات النشاط',
        self::TRANSFER_CREATE => 'إنشاء طلب نقل مخزون',
        self::TRANSFER_APPROVE => 'الموافقة على النقل وطلبات التزويد',
        self::TRANSFER_DISPATCH => 'تجهيز البضاعة وتأكيد الإرسال',
        self::TRANSFER_RECEIVE => 'تأكيد استلام التحويل',
        self::TRANSFER_RESOLVE => 'معالجة فرق الاستلام',
        self::SUPPLY_CREATE => 'إنشاء طلب تزويد',
        self::JOURNAL_REVERSE => 'عكس قيد يدوي',
        self::BOOKS_CLOSE => 'إقفال الدفاتر وتاريخ آخر إقرار',
        self::BANK_RECONCILE => 'مطابقة كشف البنك',
        self::PAYMOB_SETTLE => 'تسويات Paymob',
        self::EXPENSE_DELETE => 'حذف مصروف واستعادته',
        self::PURCHASE_DELETE => 'حذف أمر شراء',
        self::STOCK_ADJUST => 'تسوية كمية المخزون',
        self::STOCK_COUNT => 'اعتماد نتيجة الجرد',
        self::BOUTIQUE_VIEW => 'عرض البوتيكات',
        self::BOUTIQUE_MANAGE => 'إنشاء البوتيك وتعديل بياناته وأرشفته',
        self::BOUTIQUE_TERMS => 'تغيير نسبة العمولة والسعر المتفق عليه',
        self::BOUTIQUE_PRODUCTS => 'ربط المنتجات بالبوتيك وفك الربط',
        self::BOUTIQUE_DUES => 'عرض مستحقات البوتيك وكشوفه',
        self::BOUTIQUE_SETTLE => 'إصدار ورقة تسوية البوتيك',
        self::BOUTIQUE_PAY => 'سداد مستحقات البوتيك',
        self::BOUTIQUE_RETURNS => 'تحديد من يتحمّل مرتجع البوتيك',
        self::RECEIVABLES_UNCOLLECTED_VIEW => 'عرض الطلبات والفواتير غير المحصّلة',
    ];

    /**
     * من يفعلها بدوره وحده — ومن سواه يُمنحها بالاسم.
     *
     * وليست `'*'`: صاحبُ النشاط ومديرُ الفرع يملكان كلَّ قسم، ولا يعني ذلك
     * أنّ كلّ فعلٍ يقع تحت `*` صامتًا يوم يُضاف. فما لا يُذكر هنا لا يُمنح.
     */
    public const ACTION_ROLES = [
        'order.edit' => ['admin', 'manager'],
        /*
         * وضبطُ الموقع لصاحبه ومديره — والموظّفُ يُمنحه باسمه إن أُريد.
         *
         * والوراثةُ هنا تحفظ ما كان: هذان الدوران يفتحان شاشاتِ الموقع اليوم
         * بقسم `website`، فلا يُقفل عليهما بابٌ بإضافة فعل.
         */
        self::WEBSITE_CONFIGURE => ['admin', 'manager'],
        /*
         * وجرسُ الموقع لمن يجهّز ويوصّل — ولصاحبه ومديره.
         *
         * والوراثةُ تحفظ ما كان: هؤلاء يفتحون «المبيعات» اليوم فيصلهم صفُّ
         * «بانتظار التجهيز» لكلّ طلبٍ جديد — فلا يُقطع عنهم ما يصلهم بإضافة
         * فعل. والمحاسبُ يخرج منها بقصد: تجهيزُ باقةٍ ليس عمله، وهو يقرأ
         * البيعةَ في دفترها حين تقع.
         */
        self::ORDER_WEBSITE_NOTIFY => ['admin', 'manager', 'sales', 'delivery'],
        // والإلغاءُ من اللوحة للمالك والمدير — ومن يجهّز يُمنحه باسمه إن أُريد
        self::PREPARATION_CANCEL => ['admin', 'manager'],
        // وتعديلُ التسليم من اللوحة لصاحب النشاط وحده — ومن يجهّز يُمنحه باسمه
        self::CUSTOMER_INVOICE_PREPARATION_EDIT => ['admin'],
        // والقيدُ من الدرج للمالك والمدير — والكاشيرُ يُمنحه باسمه
        self::POS_MOVEMENT => ['admin', 'manager'],
        // والكاشير لا يتجاوز حدًّا وضعه صاحبُ المتجر: يطلبه ممّن وضعه
        'credit.override' => ['admin', 'manager'],
        // ولصاحب المتجر وحده افتراضًا — والمديرُ يُمنحه بالاسم من «صلاحيات الموظفين»
        \App\Support\CustomerFlags::OVERRIDE => ['admin'],
        /*
         * وتصديرُ بيانات النشاط لصاحبه ومديره — والمحاسبُ يُمنحه باسمه.
         *
         * ولم يُورَّث للمحاسب بدوره وإن كان أقربَ الناس إليه عملًا: من يقرأ
         * الدفترَ في الشاشة يُؤتمن على قراءته، ولا يعني ذلك أنّه يُؤتمن على
         * إخراج الشهر كلِّه في ملفٍّ يحمله معه يوم يترك العمل. فيُمنح بالاسم
         * لمن يُراد — وهي ضغطةٌ واحدة في «صلاحيات الموظفين».
         */
        // لصاحب النشاط وحده — ومديرُ الفرع يُمنحه بالاسم إن أُريد (انظر `BUSINESS_EXPORT`)
        self::BUSINESS_EXPORT => ['admin'],
        /*
         * والقراءةُ والكتابةُ تُورَثان بالدور كما كانتا قبل التفصيل.
         *
         * فمن يفتح «المخزون» و«المشتريات» اليوم بدوره يبقى يفتحهما غدًا:
         * التفصيلُ يضيّق ما يُخرج المالَ ويُنشئ الذمّة، ولا يقطع عن أحدٍ
         * شاشةً يعمل عليها.
         */
        /*
         * والقراءةُ تشمل المحاسب: الذمّةُ الدائنة نصفُ الدفتر، ومن يُقفل
         * الحسابات لا يُقفلها على نصفٍ لا يراه. والكتابةُ لا تشمله —
         * الاستلامُ عملُ من يستلم البضاعة بيده.
         */
        self::RECEIPT_VIEW => ['admin', 'manager', 'accountant', 'inventory'],
        self::RECEIPT_CREATE => ['admin', 'manager', 'inventory'],
        self::INVOICE_VIEW => ['admin', 'manager', 'accountant', 'inventory'],
        self::INVOICE_CREATE => ['admin', 'manager', 'inventory'],
        self::ATTACHMENT_VIEW => ['admin', 'manager', 'accountant', 'inventory'],
        // والاعتمادُ والرفضُ للمالك ومدير الفرع — ومن سواهما يُمنحهما بالاسم
        self::RECEIPT_APPROVE => ['admin', 'manager'],
        self::RECEIPT_REJECT => ['admin', 'manager'],
        self::INVOICE_APPROVE => ['admin', 'manager'],
        self::INVOICE_REJECT => ['admin', 'manager'],
        // والتجاوزُ للمالك وحده: دفعٌ عن بضاعةٍ لم تصل قرارُ من يملك المال
        self::INVOICE_OVERRIDE => ['admin'],
        /*
         * والسدادُ يضيق عمّا كان: كان أمينُ المخزن يسدّد للمورّد لأنّه يملك
         * «المشتريات». وإخراجُ المال ليس من عمله — يطلبه ممّن يملكه.
         */
        self::INVOICE_PAY => ['admin', 'manager'],
        /*
         * والرواتب: المحاسبُ يقرؤها لأنّها عملُه، ولا يعتمد ولا يصرف.
         * والاعتمادُ إقرارٌ بالتزام، والصرفُ إخراجُ مال — كلاهما لصاحبهما.
         */
        /*
         * وفواتيرُ العملاء: البائعُ يكتب المسودّة بقسمه، ولا يُصدر ولا يُلغي.
         *
         * والمحاسبُ يُصدر ويحصّل ويُصدر الإشعارَ الدائن — فذلك عملُه. والإلغاءُ
         * وحدَه للمالك ومدير الفرع: عكسُ قيدٍ وُقّع على وزارةٍ ليس تصحيحَ
         * خطأٍ مطبعيّ.
         */
        self::CUSTOMER_INVOICE_ISSUE => ['admin', 'manager', 'accountant'],
        self::CUSTOMER_PAYMENT_CREATE => ['admin', 'manager', 'accountant'],
        /*
         * وإلغاءُ التحصيل كإلغاء الفاتورة: للمالك ومدير الفرع. والمحاسبُ
         * يسجّل ولا يُلغي بدوره — يُمنحه باسمه إن أُريد.
         */
        self::CUSTOMER_PAYMENT_CANCEL => ['admin', 'manager'],
        /*
         * وطلبُ الدفع برابط: لمن كان يطلبه أمس بدوره — لا يُقطع عنه ولا
         * يُوسَّع به أحد. كان يحتاج «المالية» وفعلَ التحصيل معًا، وهما
         * لهؤلاء الثلاثة. والبائعُ يُمنحه باسمه إن أُريد.
         */
        self::PAYMENT_LINK_CREATE => ['admin', 'manager', 'accountant'],
        self::CUSTOMER_CREDIT_NOTE => ['admin', 'manager', 'accountant'],
        // وتصحيحُ رصيد النقاط للمالك وحده بدوره — وغيرُه يُمنحه باسمه
        self::CUSTOMER_POINTS_ADJUST => ['admin'],
        // وتشغيلُ السياسات المحاسبية الجديدة للمالك وحده بدوره — وغيرُه يُمنحه باسمه (`AccountingPolicies`)
        self::ACCOUNTING_POLICY_TOGGLE => ['admin'],
        self::BOUTIQUE_MOVEMENTS_VIEW => ['admin'],
        self::CUSTOMER_INVOICE_CANCEL => ['admin', 'manager'],
        self::PAYROLL_VIEW => ['admin', 'manager', 'accountant'],
        self::PAYROLL_APPROVE => ['admin', 'manager'],
        self::PAYROLL_PAY => ['admin', 'manager'],
        // عملياتُ الفروع — انظر `TRANSFER_VIEW`
        self::TRANSFER_VIEW => ['admin', 'manager', 'inventory'],
        self::TRANSFER_VIEW_ALL => ['admin'],
        self::TRANSFER_CREATE => ['admin', 'manager'],
        self::TRANSFER_APPROVE => ['admin'],
        self::TRANSFER_DISPATCH => ['admin', 'manager', 'inventory'],
        self::TRANSFER_RECEIVE => ['admin', 'manager', 'inventory'],
        self::TRANSFER_RESOLVE => ['admin'],
        self::SUPPLY_CREATE => ['admin', 'manager'],
        /*
         * والعمليّاتُ الثماني لصاحب النشاط وحده بدوره — لمن يُحفظ بعد تسميتها.
         *
         * ومن حُفظ قبلها يبقى على ما كان بقسمه (`INHERITED_FROM_SECTIONS`) — فمديرُ
         * الفرع والمحاسبُ وأمينُ المخزن القائمون لا يفقدون شيئًا. والجديدُ يُمنحها
         * بالاسم إن أراد صاحبُ النشاط: لا تأتيه ماليّةٌ حسّاسةٌ بوظيفته.
         */
        self::JOURNAL_REVERSE => ['admin'],
        self::BOOKS_CLOSE => ['admin'],
        self::BANK_RECONCILE => ['admin'],
        self::PAYMOB_SETTLE => ['admin'],
        self::EXPENSE_DELETE => ['admin'],
        self::PURCHASE_DELETE => ['admin'],
        self::STOCK_ADJUST => ['admin'],
        self::STOCK_COUNT => ['admin'],
        /*
         * والبوتيكات: الشاشةُ لمن يفتح «المنتجات» بوظيفته كما اليوم، والسبعةُ الباقية
         * لصاحب النشاط وحده بدوره. ومن كان يفعلها قبل تسميتها يبقى بقسمه
         * (`INHERITED_FROM_SECTIONS`)، والجديدُ يُمنحها بالاسم إن أراد صاحبُ النشاط.
         */
        self::BOUTIQUE_VIEW => ['admin', 'manager', 'inventory', 'sales'],
        self::BOUTIQUE_MANAGE => ['admin'],
        self::BOUTIQUE_TERMS => ['admin'],
        self::BOUTIQUE_PRODUCTS => ['admin'],
        self::BOUTIQUE_DUES => ['admin'],
        self::BOUTIQUE_SETTLE => ['admin'],
        self::BOUTIQUE_PAY => ['admin'],
        self::BOUTIQUE_RETURNS => ['admin'],
        // ولصاحب النشاط وحده بدوره — ولا يرثه أحدٌ بقسمٍ ولا بوظيفة (انظر `RECEIVABLES_UNCOLLECTED_VIEW`)
        self::RECEIVABLES_UNCOLLECTED_VIEW => ['admin'],
    ];

    /**
     * ما كان القسمُ يبيحه قبل أن تُفصَّل أفعالُ الدورة المالية.
     *
     * مصدرٌ واحد تقرأ منه هجرةُ الترقية (فتمنح من خُصِّصت صلاحياتُه يدويًّا
     * ما كان يفعله أمسِ) ويقرأ منه الاختبارُ حين يبني موظّفًا بقائمةٍ يدوية.
     * وقائمتان تُكتبان باليد تفترقان يومًا، فيمرّ الاختبارُ ويُردّ الموظّف.
     *
     * والاعتمادُ والرفضُ والتجاوزُ ليست فيها: لم تكن تُملَك بقسمٍ يومًا.
     */
    public const LEGACY_SECTION_ACTIONS = [
        'inventory' => [self::RECEIPT_VIEW, self::ATTACHMENT_VIEW],
        'purchases' => [
            self::RECEIPT_CREATE,
            self::INVOICE_VIEW,
            self::INVOICE_CREATE,
            self::INVOICE_PAY,
            self::ATTACHMENT_VIEW,
        ],
        /*
         * و«المبيعات» كانت تبيح ثلاثةً: من فتحها أصدر وألغى وأصدر الإشعارَ
         * الدائن.
         *
         * والتحصيلُ ليس منها: بابُه `customerPayments` وهو محسوبٌ على
         * «المالية» في `ALIASES` — فمن مُنح «المبيعات» وحدها لم يكن يبلغه
         * أصلًا. ووضعُه هنا كان يمنح البائعَ فعلًا لم يملكه يومًا.
         */
        'orders' => [
            self::CUSTOMER_INVOICE_ISSUE,
            self::CUSTOMER_INVOICE_CANCEL,
            self::CUSTOMER_CREDIT_NOTE,
        ],

        // والتحصيلُ لمن كانت له «المالية» — وهي بابُه قبل التفصيل وبعده
        'finance' => [self::CUSTOMER_PAYMENT_CREATE],
        'employees' => [self::PAYROLL_VIEW, self::PAYROLL_APPROVE, self::PAYROLL_PAY],
        'expenses' => [self::ATTACHMENT_VIEW],
    ];

    /**
     * قائمةٌ يدوية مضافًا إليها ما كانت أقسامُها تبيحه — كما تفعل الهجرة.
     *
     * @param  list<string>  $list
     * @return list<string>
     */
    public static function withLegacyActions(array $list): array
    {
        foreach (self::LEGACY_SECTION_ACTIONS as $section => $actions) {
            if (in_array($section, $list, true)) {
                $list = array_merge($list, $actions);
            }
        }

        return array_values(array_unique($list));
    }

    /**
     * ما يفتحه هذا الموظّف ولا يفتحه الفاعل — وفارغةٌ تعني «يُمسّ حسابُه».
     *
     * ═══ ولماذا هنا لا في المتحكّم ═══
     *
     * سؤالان يُسألان عن الشيء نفسه: الحارسُ يسأله ليردّ، والشاشةُ تسأله
     * لترسم. ولو كُتب في موضعين لافترقا يومًا — فتُرسم أزرارُ «إعادة تعيين
     * كلمة المرور» و«تعطيل الحساب» لمن يردّه الخادمُ عنها، وهو أسوأ من
     * غيابها: الموظّف يظنّ العطبَ في النظام ويعيد المحاولة.
     *
     * والقاعدة: من لا يملك أن **يَمنح** الصلاحية لا يملك أن **يأخذها**
     * بكلمة مرور. انظر `EmployeeController::refuseTouchingSomeoneAboveMe`.
     *
     * @return list<string> مفاتيحُ ما يفوقه به — أقسامًا وأفعالًا
     */
    public static function beyond(?User $actor, User $employee): array
    {
        if (! $actor) {
            return ['*'];
        }

        /*
         * صاحبُ النشاط يمسّ الجميع، ونفسُه ليست فوقه.
         *
         * و**بشرطِ أن يكون دورُه هو سلطتَه**: صفٌّ دورُه `admin` وصلاحياتُه
         * مخصّصةٌ ليس صاحبَ النشاط — هو حسابٌ ضُيّق عمدًا، و`allows`/`may`
         * تقرآن قائمتَه لا دورَه. فإعفاؤه هنا بالدور كان يعطيه على **الحسابات**
         * ما نُزع عنه في **الشاشات**: يمسّ كلَّ موظّفٍ في المتجر — ويعيد تعيين
         * كلمة مرور المالك — وهو لا يفتح نصف أقسامه.
         *
         * وحارسُ المنح يمنع إنشاء مثله (انظر `EmployeeController::refuseGrantingMoreThanIHave`)،
         * وهذا حارسٌ ثانٍ: صفٌّ كهذا قد يكون مكتوبًا من قبلُ، أو من هجرة، أو
         * بيدِ المالك نفسِه وهو يضيّق شريكًا. ويبقى المالكُ الحقيقيّ — دورُه
         * `admin` بلا تخصيص — على ما كان: يمسّ الجميع بلا قياس.
         */
        if (self::isOwner($actor) || $actor->id === $employee->id) {
            return [];
        }

        return [
            ...array_filter(
                self::SECTIONS,
                fn ($s) => $employee->allows($s) && ! $actor->allows($s),
            ),
            ...array_filter(
                self::actions(),
                fn ($a) => $employee->may($a) && ! $actor->may($a),
            ),
            /*
             * ومن يقرأ محادثاتِ الزبائن لا يمسّ حسابَه من لا يقرؤها: إعادةُ
             * تعيين كلمة مروره بابٌ إلى رسائلَ لم يُؤذن له بها.
             */
            ...array_filter(
                self::INBOX_ACTIONS,
                fn ($a) => $employee->may($a) && ! $actor->may($a),
            ),
        ];
    }

    /**
     * أيملك هذا المستخدمُ فعلًا من أفعال المحادثات؟ — يسأله `User::may`.
     *
     * صاحبُ النشاط يملك الاثنين بدوره، ومن سواه بما كُتب في عموده وحده.
     */
    public static function inboxMay(User $user, string $action): bool
    {
        if (self::isOwner($user)) {
            return true;
        }

        $level = $user->whatsapp_inbox;

        return match ($action) {
            self::INBOX_VIEW => in_array($level, \App\Support\WhatsAppInbox::LEVELS, true),
            self::INBOX_REPLY => $level === \App\Support\WhatsAppInbox::REPLY,
            default => false,
        };
    }

    /**
     * أيمنح هذا الفاعلُ صلاحياتِ المحادثات؟ — صاحبُ النشاط، أو مديرُه المخوَّل.
     *
     * والمخوَّلُ من خوّله صاحبُ النشاط: مديرٌ (`isAdmin`) يملك قسمَ الموظّفين،
     * ومنحه صاحبُ النشاط الردَّ على المحادثات بنفسه. فالمالكُ يقرّر من يدير
     * المحادثات بقرارٍ واحد يُرى في ملفّ ذلك المدير — ولا يمنحها مديرٌ لا يملكها،
     * ولا يرفع أحدٌ صلاحيته هو (`EmployeeController::inboxGrant`).
     */
    public static function grantsInbox(?User $actor): bool
    {
        if (self::isOwner($actor)) {
            return true;
        }

        return $actor !== null && $actor->business_id !== null && $actor->isAdmin()
            && $actor->allows('employees') && self::inboxMay($actor, self::INBOX_REPLY);
    }

    /**
     * أصاحبُ النشاطِ هذا؟ — سؤالٌ واحدٌ يُسأل في ثلاثة أبواب.
     *
     * ═══ والدورُ وحده لا يجيبه ═══
     *
     * صفٌّ دورُه `admin` وصلاحياتُه مخصّصةٌ ليس صاحبَ النشاط: هو شريكٌ
     * ضُيّق عمدًا، و`allows`/`may` تقرآن قائمتَه لا دورَه. فمن أعفاه بالدور
     * أعطاه على **الحسابات** ما نُزع عنه في **الشاشات**.
     *
     * ═══ وثلاثةُ أبوابٍ كانت تسأله بثلاث صيغ ═══
     *
     * `beyond` وحدَها كانت تسأله تامًّا. وبابا `EmployeeController` —
     * `refuseGrantingMoreThanIHave` و`refuseRaisingMyself` — كانا يسألان
     * «أدورُه admin؟» فحسب. وثمنُه أنّ الشريكَ المُضيَّق:
     *
     *   ١ — يُنشئ حسابًا بوظيفةٍ دورُها «مدير فرع» — وهي `'*'` — بكلمة مرورٍ
     *       يكتبها بيده، فيدخل بها فيملك ما لا يملكه صاحبُ الحساب الذي هو
     *       فيه. قِسناه: ٣٠٢ وصفٌّ دورُه `manager`.
     *   ٢ — ويبدّل **وظيفةَ نفسِه** إلى تلك الوظيفة، فيرتفع في صفّه هو.
     *       قِسناه: ٣٠٢ ودورُه صار `manager`.
     *
     * وفي كلتيهما كانت الشاشةُ تقول الصوابَ وحدها: `blockedTitles` تُبنى من
     * `mayAssignRole` فتُعطّل الوظيفةَ في القائمة — ويقبلها الخادم. وفحصان
     * لسؤالٍ واحد يفترقان يوم يُبدَّل أحدهما، وقد افترقا.
     */
    public static function isOwner(?User $actor): bool
    {
        return $actor !== null && $actor->role === 'admin' && ! $actor->hasManualPermissions();
    }

    /**
     * «عرض الأرقام المالية في لوحة التحكم» — يُسأل في الخادم قبل أن يُحسب رقم.
     *
     * صاحبُ النشاط يراها دائمًا، ولا يُطفئها عنه عمود. وغيرُه بعمود
     * `users.dashboard_money`: فارغٌ كما كان قبل العمود (يرى من يملك اللوحة)،
     * و`false` لا يرى، و`true` منحه صاحبُ النشاط. ودخولُ اللوحة نفسُه سؤالٌ
     * آخر (قسم `dashboard`) لا يمسّه هذا.
     *
     * ويُسأل في كلّ بابٍ يخرج منه مالُ اللوحة: الصفحةُ (`DashboardController::admin`)،
     * والنبضةُ (`adminStats`)، و`/app` — فلا يصل الرقمُ إلى المتصفّح ليُخفى هناك.
     * ولا يمسّ قسمًا آخر: المبيعاتُ والعملاءُ والماليةُ والتقاريرُ بصلاحيّاتها.
     */
    public static function seesDashboardMoney(?User $user): bool
    {
        if ($user === null) {
            return false;
        }

        if ($user->isSuperAdmin() || self::isOwner($user)) {
            return true;
        }

        return $user->dashboard_money !== false;
    }

    /**
     * ما يملك هذا الفاعلُ أن **يمنحه** — أقسامًا وأفعالًا.
     *
     * ويقرؤها الحارسُ والشاشةُ معًا: الحارسُ ليردّ، والنموذجُ ليُعطّل ما لا
     * يُمنح. ولو حُسبت في موضعين لافترقا يومًا — فيُعرض مربّعٌ يُؤشَّر ثمّ
     * تُصفع به صفحةُ ٤٠٣ عند الحفظ، ويضيع النموذجُ كلُّه.
     *
     * @return list<string>
     */
    public static function grantable(?User $actor): array
    {
        if (! $actor) {
            return [];
        }

        return [
            ...array_values(array_filter(self::SECTIONS, fn ($s) => $actor->allows($s))),
            ...array_values(array_filter(self::actions(), fn ($a) => $actor->may($a))),
        ];
    }

    /**
     * ما تحمله وظيفةٌ بدورها — أقسامًا وأفعالًا.
     *
     * وهي سلطةٌ كامنةٌ تبقى في الصفّ ولو ضُيّقت بقائمةٍ مخصّصة: `beyond`
     * تقرأ الدور، و`PANEL_ROLES` تقرؤه، وتقرؤه `MAP` كاملةً يومَ تُنزع
     * القائمة. فمن أسند دورًا أسند ما يحمله.
     *
     * @return list<string>
     */
    public static function roleGrants(string $role): array
    {
        return [
            ...array_values(array_filter(self::SECTIONS, fn ($s) => self::allows($role, $s))),
            ...array_values(array_filter(self::actions(), fn ($a) => self::allowsAction($role, $a))),
        ];
    }

    /**
     * ما تفتحه كلُّ وظيفةٍ في هذا المتجر — تسميةً ← مفاتيحَ.
     *
     * تقرؤها الشاشةُ حين يختار المديرُ «اتبع صلاحيات الوظيفة»: تعرض له ما
     * سيفتحه الموظّف فعلًا، وتتبدّل حين يبدّل المسمّى في النموذج نفسِه.
     *
     * ═══ ولمَ لا تُحسب في الشاشة ═══
     *
     * الدورُ عمودٌ في صفّ الوظيفة لا يصل الواجهةَ أصلًا، و`MAP` تعيش هنا.
     * وشاشةٌ تخمّن ما يفتحه دورٌ تقول للمدير غيرَ ما يقع — وتقريرُ حالٍ كاذب
     * أسوأ من غياب التقرير. فتُرسل محسوبةً من المصدر الذي يحكم.
     *
     * @return array<string, list<string>>
     */
    public static function titleGrants(int $businessId): array
    {
        return JobTitle::where('business_id', $businessId)->orderBy('name')->get()
            ->mapWithKeys(fn ($t) => [$t->name => self::roleGrants((string) $t->role)])
            ->all();
    }

    /** أيُسند هذا الفاعلُ وظيفةً بهذا الدور؟ */
    public static function mayAssignRole(?User $actor, string $role): bool
    {
        return array_diff(self::roleGrants($role), self::grantable($actor)) === [];
    }

    /** هل يمسّ هذا الفاعلُ حسابَ هذا الموظّف؟ */
    public static function mayTouch(?User $actor, User $employee): bool
    {
        return self::beyond($actor, $employee) === [];
    }

    /** هل هذا المفتاح فعلٌ لا قسم؟ — النقطة تفصلهما */
    public static function isAction(string $key): bool
    {
        return str_contains($key, '.');
    }

    /** @return list<string> */
    public static function actions(): array
    {
        return array_keys(self::ACTIONS);
    }

    /** أسماء الأفعال كما تُعرض للتاجر */
    public static function actionLabels(): array
    {
        return collect(self::ACTIONS)->map(fn ($label) => __($label))->all();
    }

    /**
     * أسماءُ الأفعال لشاشة «صلاحيات الموظفين» في هذا المحلّ.
     *
     * ومحلٌّ لا يُؤوي بوتيكاتٍ لا تُرسم له أفعالُها: لا يُسأل صاحبُه عمّا لا يعرف.
     * والإخفاءُ عرضٌ لا نزع — ما في قائمة الموظّف منها يبقى ويُحفظ كما هو.
     */
    public static function actionLabelsFor(?\App\Models\Business $business): array
    {
        $labels = self::actionLabels();

        return Boutiques::holds($business) ? $labels : array_diff_key($labels, array_flip(self::BOUTIQUE_ACTIONS));
    }

    /**
     * سطرٌ يشرح الفعلَ تحت اسمه في «صلاحيات الموظفين» — لما لا يكفيه اسمُه.
     *
     * عرضٌ لا قاعدة: لا يمنح ولا يمنع شيئًا.
     */
    public const ACTION_HINTS = [
        self::ACCOUNTING_POLICY_TOGGLE => 'تشغيل سياسةٍ محاسبيةٍ جديدة لهذا المتجر أو إطفاؤها من «الإعدادات ← السياسات المحاسبية»، بعد قراءة تحذيرها وتأكيده: تسري على ما يصدر من لحظتها، ولا تمسّ ما صدر قبلها. لصاحب النشاط وحده، ولا يُمنح بقسم «الإعدادات» ولا بالدور.',
        self::BOUTIQUE_MOVEMENTS_VIEW => 'قراءة «حركات البوتيك»: ما سُجّل لكلّ بوتيكٍ وما سُدّد له وما رُدّ منه، بمستنده وقيده. تُفتح حين تُشغَّل سياسةُ صفوف مال البوتيكات وحدها. لصاحب النشاط، ولغيره باسمه — لا يرثها قسمٌ ولا دور.',
        self::CUSTOMER_PAYMENT_CREATE => 'تسجيل مالٍ قُبض فعلًا من العميل (نقدًا أو ببطاقة أو تحويل أو شيك). غيرُ «إنشاء روابط الدفع».',
        self::BUSINESS_EXPORT => 'تنزيل النسخة الاحتياطية الكاملة وأرشيف الشهر والأسبوع: فيها كلّ الفروع والرواتب وأسعار الشراء والعملاء والدفتر. لصاحب النشاط وحده، ولا يُمنح بقسم «الإعدادات» ولا بالدور.',
        self::CUSTOMER_PAYMENT_CANCEL => 'إلغاء سند قبض مسجَّل بسببٍ يُكتب، وتسجيل ارتداد الشيك: يُعكس قيدُه ويعود الدَّين على العميل. لا يُمنح بقسم «المالية» ولا بتسجيل التحصيل.',
        self::PAYMENT_LINK_CREATE => 'إنشاء رابط دفع Paymob لفاتورة عميل أو لعميل، ونسخه وإرساله. لا يسجّل تحصيلًا ولا يفتح شاشات المالية ولا إعدادات Paymob ولا يلغي رابطًا — والمال يُسجَّل حين تؤكّد Paymob الدفع وحدها.',
        self::CUSTOMER_INVOICE_PREPARATION_EDIT => 'من لوحة التجهيز: تعديل موعد التسليم والمستلم وهاتفه والعنوان والفرع ونوع التسليم والتعليمات والملاحظات وبطاقة الهدية لمهمة فاتورة عميل لم تُسلَّم، ولو بعد سدادها. لا يغيّر بندًا ولا سعرًا ولا ضريبة ولا تحصيلًا.',
        self::PREPARATION_CANCEL => 'إلغاء الطلب من صفحته في «المبيعات» أو من لوحة التجهيز: يعيد المخزون والنقاط والكوبون ويعكس قيد الإيراد.',
        'order.edit' => 'يسمح بتعديل كمية البنود أو وسيلة الدفع في نفس يوم البيع، سواء كانت الفاتورة من نقطة البيع أو الموقع الإلكتروني. وحيث فُتحت الميزة للنشاط: إضافة صنف أو استبداله في يوم البيع، وتعديل ملاحظة المنتج، وتحصيل المتبقّي.',
        self::TRANSFER_VIEW => 'سندات النقل وطلبات التزويد التي تخصّ الفروع المسندة إليه.',
        self::TRANSFER_VIEW_ALL => 'سندات النقل وطلبات التزويد في كل فروع النشاط، ولو لم يُسنَد إليها.',
        self::TRANSFER_CREATE => 'طلب نقل بضاعة من فرعٍ مسند إليه أو إليه. لا يحرّك المخزون حتى يُعتمد ويُرسل.',
        self::TRANSFER_APPROVE => 'اعتماد طلبات النقل والتزويد أو رفضها لفروعٍ مسندة إليه. لا يعتمد طلبًا قدّمه هو.',
        self::TRANSFER_DISPATCH => 'تجهيز السند المعتمد وتأكيد إرساله من فرعٍ مسند إليه: تخرج الكمية من رفّ المصدر وتصير قيد النقل.',
        self::TRANSFER_RECEIVE => 'تأكيد الكميات التي وصلت إلى فرعٍ مسند إليه: تدخل رفّه، وما نقص يبقى فرقًا معلّقًا.',
        self::TRANSFER_RESOLVE => 'تسوية فرق الاستلام بسببٍ يُكتب: فُقد أو تلف (يُقيَّد خسارة)، أو أُعيد إلى المصدر، أو وصل متأخرًا.',
        self::SUPPLY_CREATE => 'طلب بضاعة لفرعٍ مسند إليه من الإدارة. لا يحرّك المخزون.',
        self::BOOKS_CLOSE => 'تغيير تاريخ «الدفاتر مقفلة حتى» وتاريخ «آخر إقرار قُدِّم» في الإعدادات. يحتاج معه قسم «الإعدادات»، وحفظ الإعدادات الأخرى لا يحتاجه.',
        self::STOCK_ADJUST => 'تسوية المخزون وحركته اليدوية، وتغيير كمية منتج قائم من نموذجه أو التعديل السريع أو الاستيراد. الكمية الافتتاحية لمنتج جديد لا تحتاجه.',
        self::BOUTIQUE_VIEW => 'فتح شاشة البوتيكات وقائمة أصناف كل بوتيك. لا يعرض عمولةً ولا مستحقًّا ولا يغيّر شيئًا.',
        self::BOUTIQUE_MANAGE => 'إضافة بوتيك، وتعديل اسمه وهاتفه وملاحظاته، وإيقافه أو أرشفته، وحذف بوتيك بلا سجلٍّ مالي. نسبةُ العمولة وشرطُ المرتجع فعلٌ آخر.',
        self::BOUTIQUE_TERMS => 'تغيير نسبة عمولة المتجر من البوتيك، والسعر المتفق عليه، وشرط المرتجع في الاتفاقية. يسري على ما يُباع بعده وحده.',
        self::BOUTIQUE_PRODUCTS => 'إسناد صنفٍ إلى بوتيك أو نزعه منه، من شاشة البوتيك أو من نموذج المنتج. يغيّر لمن يُستحقّ ثمنُ ما يُباع بعده.',
        self::BOUTIQUE_DUES => 'قراءة كشف البوتيك ومستحقاته وأوراقه، والعمولة والصافي في التقارير. قراءةٌ لا تُصدر ولا تسدّد.',
        self::BOUTIQUE_SETTLE => 'إصدار ورقة تسوية لشهر: تُقيَّد مستحقًّا على المتجر. يحتاج معه «عرض مستحقات البوتيك وكشوفه».',
        self::BOUTIQUE_PAY => 'سداد ورقة البوتيك أو مستحقّ قطعه، واسترداد رصيده، واستلام المطالبة منه وخصمها من ورقة لاحقة. يحتاج معه «عرض مستحقات البوتيك وكشوفه».',
        self::BOUTIQUE_RETURNS => 'تقرير من يتحمّل مرتجعًا بعد ورقته: البوتيك أو المتجر. يحرّك المستحق أو المطالبة. يحتاج معه «عرض مستحقات البوتيك وكشوفه».',
        self::RECEIVABLES_UNCOLLECTED_VIEW => 'قائمة للقراءة فقط بكل طلب وفاتورة لم يُحصَّلا كاملًا: الإجمالي والمدفوع والمتبقي وحالة التحصيل والمصدر. لا تحصّل ولا تعدّل ولا تلغي، فتلك صلاحيات منفصلة. يحتاج معها قسم «المالية»، ولا تُمنح بالقسم ولا بالوظيفة.',
    ];

    /** @return array<string, string> */
    public static function actionHints(): array
    {
        return collect(self::ACTION_HINTS)->map(fn ($hint) => __($hint))->all();
    }

    /** هل يفعلها هذا الدور بلا منحٍ باسمه؟ */
    public static function allowsAction(?string $role, string $action): bool
    {
        return in_array($role, self::ACTION_ROLES[$action] ?? [], true);
    }

    /**
     * أيرث هذا الموظّفُ الفعلَ من قسمه؟ — يسأله `User::may` بعد القائمة والدور.
     *
     * نعم إن حُفظت صلاحياتُه قبل تسمية الفعل (`savedBefore`) وكان أحدُ أقسام عمليّته
     * في قائمته أو دوره (`INHERITED_FROM_SECTIONS`) — أي إن كان يفعلها أمسِ. ولا لمن
     * حفظ صاحبُ النشاط صلاحياتِه بعدها: قائمتُه تُقرأ حرفًا بحرف، وما لم يُؤشَّر لا يعود.
     */
    public static function inheritsFromSections(User $user, string $action): bool
    {
        $rule = self::INHERITED_FROM_SECTIONS[$action] ?? null;

        if ($rule === null || ! self::savedBefore($user->permissions_known, $rule['since'])) {
            return false;
        }

        foreach ($rule['sections'] as $section) {
            if ($user->allows($section)) {
                return true;
            }
        }

        /*
         * ووراثةٌ من فعلٍ قائم — لعمليّةٍ كان يفتحها فعلٌ لا قسم (إصدارُ ورقة البوتيك
         * بـ«اعتماد سند المورّد»، وسدادُها بـ«سداد سندات الموردين»).
         *
         * والفعلُ المذكور لا قاعدةَ وراثةٍ له، ولا هو من أفعال المحادثات — يحرسه
         * اختبار: فلا يدور السؤالُ على نفسه، ولا يصل إلى ما يمنحه صاحبُ النشاط وحده.
         */
        foreach ($rule['actions'] ?? [] as $held) {
            if ($user->may($held)) {
                return true;
            }
        }

        return false;
    }

    /**
     * حُفظت قبل هذه النسخة؟ — والفارغةُ لم تُحفظ بعد أيّ تسميةٍ أصلًا.
     *
     * نسختان بصيغة «سنة-شهر» تُقارَنان نصًّا: «2026-12» قبل «2027-03».
     */
    public static function savedBefore(?string $known, string $since): bool
    {
        return $known === null || $known === '' || strcmp($known, $since) < 0;
    }

    /**
     * ما يرثه الموظّفُ من أفعالٍ ليست في قائمته ولا في دوره.
     *
     * تقرؤه الشاشةُ فتؤشّره: حفظٌ بلا تغييرٍ يُرسل ما يملكه فعلًا، فلا ينزع شيئًا —
     * ويقرؤه الحفظُ فيعرف أنّ الصلاحيات لم تتغيّر (`EmployeeController::update`).
     *
     * @return list<string>
     */
    public static function inheritedActions(User $user): array
    {
        $list = is_array($user->permissions) ? $user->permissions : null;

        return array_values(array_filter(
            array_keys(self::INHERITED_FROM_SECTIONS),
            fn ($action) => ! ($list !== null ? in_array($action, $list, true) : self::allowsAction($user->role, $action))
                && self::inheritsFromSections($user, $action),
        ));
    }

    /**
     * قائمتُه اليدويّةُ كما تعرضها الشاشة: المحفوظةُ ومعها ما يرثه — و`null` لمن يتبع وظيفته.
     *
     * @return list<string>|null
     */
    public static function shownList(User $user): ?array
    {
        if (! is_array($user->permissions)) {
            return null;
        }

        return array_values(array_unique([...$user->permissions, ...self::inheritedActions($user)]));
    }

    /**
     * ═══ ما يصير إليه الموظّفُ بحفظةٍ — يقرّره هذا وحده ═══
     *
     * يقرؤه حفظُ الموظّف (`EmployeeController::update`) فيكتب ما يقول، وتقرؤه الاختباراتُ
     * فتبني تأكيدَها منه — فلا تُحسب الحالُ بعد الحفظ في موضعين يفترقان يومًا.
     *
     *   - قائمةٌ أُرسلت كما هي (بما يرثه مؤشَّرًا)، أو «اتبع الوظيفة» لمن يتبعها: لا يُكتب شيء.
     *   - قائمةٌ غيّرها صاحبُ النشاط، أو نمطٌ بُدّل: تُكتب كما أُرسلت ومعها نسخةُ المفردات.
     *   - وظيفةٌ بُدّلت لمن لم يُحفظ بعد التسمية: تُكتب قائمتُه بما يرثه (إن كانت يدويّة)
     *     ومعها النسخة — لا يرث بالوظيفة الجديدة ما لم يكن يفعله.
     *
     * و`fingerprint` لتبديل الوظيفة أو النمط حين يتغيّر ما يملكه — وإلّا `null`.
     *
     * @param  list<string>|null  $submitted  القائمةُ المرسَلة، أو `null` لـ«اتبع الوظيفة»
     * @return array{writes: bool, permissions: list<string>|null, known: ?string, before: list<string>, after: list<string>, fingerprint: ?string}
     */
    public static function permissionsPlan(User $employee, string $role, bool $submittedPresent, ?array $submitted): array
    {
        $before = self::shownList($employee) ?? self::shownRoleGrants($employee);
        $permissions = $employee->permissions;
        $known = $employee->permissions_known;
        $writes = false;

        if ($submittedPresent && self::permissionsChange($employee, $submitted)) {
            [$permissions, $known, $writes] = [$submitted, self::ACTIONS_VERSION, true];
        } elseif ($role !== $employee->role && self::savedBefore($known, self::ACTIONS_VERSION)) {
            [$permissions, $known, $writes] = [self::shownList($employee), self::ACTIONS_VERSION, true];
        }

        $next = $employee->replicate();
        $next->id = $employee->id;
        $next->role = $role;
        $next->permissions = $permissions;
        $next->permissions_known = $known;
        $after = self::shownList($next) ?? self::shownRoleGrants($next);

        $asks = $role !== $employee->role || is_array($permissions) !== is_array($employee->permissions);

        return [
            'writes' => $writes, 'permissions' => $permissions, 'known' => $known,
            'before' => $before, 'after' => $after,
            'fingerprint' => $asks ? self::permissionsChangeFingerprint($before, $after) : null,
        ];
    }

    /**
     * أغيّر صاحبُ النشاط صلاحياتِ الموظّف؟ — يُقاس بما يملكه فعلًا لا بما في عموده.
     *
     * والمقياسُ ما تعرضه الشاشة (`shownList`): القائمةُ المحفوظةُ ومعها ما يرثه. فحفظةٌ
     * بلا تغييرٍ لا تُحسب تغييرًا، ولا تُكتب بها قائمتُه.
     *
     * @param  list<string>|null  $submitted
     */
    public static function permissionsChange(User $employee, ?array $submitted): bool
    {
        $before = self::shownList($employee);

        if (($before === null) !== ($submitted === null)) {
            return true;
        }

        if ($submitted === null) {
            return false;
        }

        $was = array_values(array_unique($before));
        $now = array_values(array_unique($submitted));
        sort($was);
        sort($now);

        return $was !== $now;
    }

    /**
     * بصمةُ تبديلٍ يمسّ الصلاحيات — ما يملكه قبله وما سيملكه بعده، مرتّبَين — و`null` إن لم يتغيّر شيء.
     *
     * نصٌّ لا تجزئة: تبنيه الشاشةُ من الخصائص نفسِها فتُرسله مع التأكيد، ويبنيه الخادمُ
     * من الصفّ كما هو ساعةَ الحفظ. فإن تغيّر شيءٌ منذ فُتحت الشاشة افترقا، فرُدّ التأكيد.
     *
     * @param  list<string>  $before
     * @param  list<string>  $after
     */
    public static function permissionsChangeFingerprint(array $before, array $after): ?string
    {
        $was = array_values(array_unique($before));
        $now = array_values(array_unique($after));
        sort($was);
        sort($now);

        return $was === $now ? null : 'v1:'.implode(',', $was).'>'.implode(',', $now);
    }

    /**
     * ما يُسحب وما يُمنح — بأسمائه كما تعرضها الشاشة.
     *
     * @param  list<string>  $before
     * @param  list<string>  $after
     */
    public static function permissionsChangeSummary(array $before, array $after): string
    {
        $label = fn (string $k) => self::sectionLabels()[$k] ?? self::actionLabels()[$k] ?? $k;
        $lost = array_map($label, array_values(array_diff($before, $after)));
        $gained = array_map($label, array_values(array_diff($after, $before)));

        return __('هذا التبديل يغيّر صلاحيات الموظف — راجع المقارنة وأكّدها قبل الحفظ. يُسحب: :lost. ويُمنح: :gained.', [
            'lost' => $lost === [] ? '—' : implode('، ', $lost),
            'gained' => $gained === [] ? '—' : implode('، ', $gained),
        ]);
    }

    /**
     * ما يفتحه باتّباع وظيفته — ومعه ما يرثه هو إن كان يتبعها اليوم.
     *
     * ومن قائمتُه يدويّة ثمّ يُعاد إلى وظيفته يُحفظ بعد التسمية، فلا يرث: تُعرض له
     * الوظيفةُ وحدها (`roleGrants`).
     *
     * @return list<string>
     */
    public static function shownRoleGrants(User $user): array
    {
        $inherited = is_array($user->permissions) ? [] : self::inheritedActions($user);

        return array_values(array_unique([...self::roleGrants((string) $user->role), ...$inherited]));
    }

    /** كل الأقسام التي تظهر في لوحة النشاط — مصدر واحد تقرأ منه الواجهة */
    public const SECTIONS = [
        'dashboard', 'customers', 'products', 'orders', 'marketing',
        'inventory', 'finance', 'expenses', 'settings',
        /*
         * الموقع الإلكتروني قسمٌ مستقلّ عن «الإعدادات».
         *
         * من مُنح الإعدادات ليضبط ضريبةً أو يضيف فرعًا كان يُمنح معها نشرَ
         * موقع المتجر على الإنترنت وتبديلَ ما يقرؤه كلّ زائر. وهما عملان لا
         * يفعلهما الشخص نفسه في أكثر المتاجر.
         */
        'website',
        /*
         * التطبيقات التكاملية قسمٌ مستقلّ عن «أدوات التسويق».
         *
         * ربطُ أداةٍ خارجية يعني تسليمَ مفتاحٍ يُنفِق على حساب المتجر، أو
         * فتحَ قناةٍ تخاطب زبائنه باسمه. وهذا قرارُ صاحبِ المتجر، لا قرارُ
         * من يكتب كوبونًا أو يردّ على تقييم — وكلاهما كان يُمنح «التسويق»
         * فيُمنح معه مفتاحُ Places ووصلةُ واتساب.
         */
        'integrations',
        'suppliers', 'purchases', 'employees', 'pos', 'reports',
        /*
         * التجهيز قسمٌ مستقلّ لا جزءٌ من «المبيعات».
         *
         * «المبيعات» تفتح الفواتير وإجماليّاتها ومجموعَ ما رُشّح — وهي أوسع
         * بكثير ممّا يحتاجه من يصنع الباقة. ومنحُها لعامل التجهيز يعني أنّ
         * كلّ من يقف عند الطاولة يقرأ مبيعات المحلّ.
         */
        'preparation',
    ];

    /**
     * الأدوار التي تدخل لوحة النشاط. الكاشير ليس منها — صلاحية `dashboard`
     * وحدها لا تكفي، لأن حارس المسار دورٌ لا صلاحية.
     *
     * مصدرٌ واحد: يقرأه middleware المسار، ويقرأه الخادم ليخبر الواجهة هل
     * تُظهر زر «العودة إلى اللوحة» أم لا. الفصل بينهما كان سيُظهر زرًّا
     * يقود إلى 403.
     */
    public const PANEL_ROLES = ['admin', 'manager', 'accountant', 'inventory', 'sales', 'delivery'];

    /**
     * لا قسم مفتوحًا بلا منح.
     *
     * كانت «لوحة التحكم» و«نقطة البيع» و«الفروع» تُفتح لكل من دخل مهما كانت
     * صلاحياته — فصاحب النشاط يرفع علامة عنها ولا يتغيّر شيء، وهو أسوأ ما
     * يكون: منعٌ ظاهرٌ في الشاشة لا وجود له في الواقع. صارت الثلاثة تُمنح
     * صراحةً كغيرها، فما لم يُعلَّم لا يُفتح.
     */
    public const ALWAYS_OPEN = [];

    /**
     * أقسام خارج لوحة النشاط: تُمنح ولا تفتح بابها.
     *
     * نقطة البيع شاشةٌ قائمة بذاتها، فمنحُها وحدها لا يجعل صاحبها يدخل
     * اللوحة — وإلا لصار كل كاشير في اللوحة بمجرّد أن يبيع.
     */
    public const OUTSIDE_PANEL = ['pos'];

    /**
     * هل يدخل هذا المستخدم لوحة النشاط؟
     *
     * الدور وحده لا يكفي منذ صارت الصلاحيات تُخصَّص يدويًّا: كاشيرٌ مُنح
     * صلاحية المخزون كان يُمنع عند الباب فلا تصل صلاحيته إلى الفحص أصلًا —
     * ميزةٌ تُحفَظ في القاعدة ولا تعمل. فمن مُنح قسمًا من أقسام اللوحة يدخل
     * ليصل إليه، ويبقى ما لم يُمنح محجوبًا عنه بحارس القسم.
     */
    public static function entersPanel(?User $user): bool
    {
        /*
         * ومن مُنح محادثاتِ واتساب وحدها يدخل ليقرأها — والفعلُ هنا بابٌ
         * بقصد: له شاشتُه في اللوحة (`ACTION_ROUTES`)، ولا يُطلب معه قسم.
         * ولا يفتح دخولُه غيرَها: انظر `entersBySections`.
         */
        return self::entersBySections($user) || WhatsAppInbox::canView($user);
    }

    /**
     * أيدخل اللوحةَ بأقسامه — لا بمحادثات واتساب وحدها؟
     *
     * الكاشيرُ يحمل «لوحة التحكم» بدوره ولا يدخل اللوحة. فلو فتح له دخولُ
     * المحادثات أقسامَه لَقرأ مبيعاتِ اليوم في اللوحة لأنّه مُنح الردَّ على
     * الزبائن. فمن دخل بالمحادثات وحدها لا يبلغ في اللوحة إلّا صندوقَها
     * وهيكلَها (`CheckAbility`).
     */
    public static function entersBySections(?User $user): bool
    {
        if ($user === null) {
            return false;
        }

        if ($user->isSuperAdmin() || in_array($user->role, self::PANEL_ROLES, true)) {
            return true;
        }

        /*
         * والفعلُ لا يفتح بابًا.
         *
         * `permissions` تحمل الأقسام والأفعال معًا، ومن مُنح «تصحيح فاتورة»
         * وحدَه لم يُمنح شاشةً واحدة — فلو عُدَّ منحُه دخولًا لوقف عند أوّل
         * قسمٍ بـ٤٠٣، أو رأى لوحةً فارغة لا شيء فيها له.
         */
        return collect($user->permissions ?? [])
            ->filter(fn ($s) => in_array($s, self::SECTIONS, true))
            ->reject(fn ($s) => in_array($s, self::OUTSIDE_PANEL, true))
            ->isNotEmpty();
    }

    /**
     * أوّل صفحةٍ في اللوحة يفتحها هذا المستخدم فعلًا — أو null.
     *
     * `entersPanel` تجيب «هل يدخل؟» ولا تقول «إلى أين». وزرّ «لوحة النشاط»
     * في نقطة البيع كان يعتمد عليها ثم يقود إلى `admin.dashboard` دائمًا،
     * فموظّفٌ مُنح المخزون وحده يرى الزرّ — لأنه يدخل اللوحة — ويصطدم بـ403
     * على قسمٍ لم يُمنحه. بابٌ يُعرض ولا يُفتح، وهو أسوأ من بابٍ لا يُعرض:
     * الموظّف يظنّ العطب في النظام ويعيد المحاولة، والتاجر يظنّ أن صلاحياته
     * لم تُحفظ.
     *
     * فيُسأل عن الوجهة لا عن الإذن، ومن لا وجهة له لا يرى الزرّ.
     */
    public static function panelEntry(?User $user): ?string
    {
        if ($user === null || ! self::entersPanel($user)) {
            return null;
        }

        if ($user->isSuperAdmin()) {
            return route('super-admin.dashboard');
        }

        // ومن دخل بالمحادثات وحدها فوجهتُه صندوقُها — لا قسمٌ يحمله دورُه ولا يبلغه
        if (! self::entersBySections($user)) {
            return route('admin.whatsappInbox.index');
        }

        return collect(self::SECTIONS)
            ->reject(fn ($s) => in_array($s, self::OUTSIDE_PANEL, true))
            ->filter(fn ($s) => $user->allows($s))
            ->map(fn ($s) => self::routeFor($s))
            ->first(fn ($r) => $r !== null);
    }

    /**
     * شاشاتٌ يحرسها فعلٌ لا قسم — المقطعُ الثاني من اسم المسار ← الفعل.
     *
     * `CheckAbility` يسأل عن القسم المشتقّ من الاسم، و`whatsappInbox` ليس
     * قسمًا يملكه أحد: لو سُئل لَفتحه `'*'` لكلّ مديرِ فرعٍ، وأغلقه على
     * موظّفٍ مُنح المحادثاتِ وحدها. فيُسأل عن الفعل بدله.
     */
    public const ACTION_ROUTES = [
        'whatsappInbox' => self::INBOX_VIEW,
    ];

    /** الفعلُ الذي يحرس هذا المسار بدل قسمه — أو لا شيء */
    public static function routeAction(?string $route): ?string
    {
        $parts = explode('.', (string) $route);

        return ($parts[0] ?? '') === 'admin' ? (self::ACTION_ROUTES[$parts[1] ?? ''] ?? null) : null;
    }

    /** القسم → مساره. مصدرٌ واحد يقرؤه التوجيه بعد الدخول وروابط التنبيهات */
    public const ROUTES = [
        'dashboard' => 'admin.dashboard', 'customers' => 'admin.customers.index',
        'products' => 'admin.products.index', 'orders' => 'admin.orders.index',
        'marketing' => 'admin.marketing.loyalty', 'inventory' => 'admin.inventory.index',
        'finance' => 'admin.finance.index', 'expenses' => 'admin.expenses.index',
        'website' => 'admin.website.index',
        'integrations' => 'admin.integrations.index',
        'settings' => 'admin.settings.index', 'suppliers' => 'admin.suppliers.index',
        'purchases' => 'admin.purchases.index', 'employees' => 'admin.employees.index',
        'pos' => 'pos.index',
        // «التقارير» كانت في SECTIONS ولا مسار لها هنا: من أوّلُ ما مُنح له
        // التقاريرُ يسقط على `ROUTES['reports']` غير الموجود، فيرتفع خطأ
        // مفتاحٍ ناقص داخل HandleInertiaRequests — أي ٥٠٠ على كل صفحةٍ يفتحها
        'reports' => 'admin.reports.index',
        'preparation' => 'admin.preparation.index',
    ];

    /**
     * مسار القسم إن كان له باب — وإلا null.
     *
     * القراءة المباشرة من ROUTES كانت تنفجر على قسمٍ نُسي فيها بدل أن تتخطّاه:
     * والفشل هنا يقع في مشاركة Inertia، فيصير خمسمئةً على كلّ صفحة لا بابًا
     * مفقودًا في قائمة.
     */
    private static function routeFor(string $section): ?string
    {
        return isset(self::ROUTES[$section]) ? route(self::ROUTES[$section]) : null;
    }

    /**
     * أوّل صفحة يراها المستخدم بعد الدخول.
     *
     * كانت تُختار بالدور وحده، فتُرسل كلّ من ليس مديرًا إلى نقطة البيع. ومنذ
     * صارت الصلاحيات تُخصَّص، صار ذلك يعني دخولًا ناجحًا ينتهي إلى 403: موظفٌ
     * مُنح المخزون ولم يُمنح نقطة البيع يُدفع إلى بابٍ مغلق في وجهه. فيُختار
     * القسم من صلاحياته: لوحته إن ملكها، ثمّ نقطة البيع، ثمّ أوّل ما مُنح.
     *
     * وبابان يجب أن يتّفقا هنا: صلاحية القسم، ودخول اللوحة. الكاشير يملك
     * صلاحية «لوحة التحكم» بحكم دوره ولا يدخل اللوحة — فإرساله إليها دخولٌ
     * ينتهي إلى 403. فلا يُقترح قسمٌ من اللوحة على من لا يدخلها.
     */
    public static function homeFor(User $user): string
    {
        if ($user->isSuperAdmin()) {
            return route('super-admin.dashboard');
        }

        $panel = self::entersPanel($user);

        if (self::entersBySections($user) && $user->allows('dashboard')) {
            return route(self::ROUTES['dashboard']);
        }

        if ($user->allows('pos')) {
            return route(self::ROUTES['pos']);
        }

        // بلا صلاحية واحدة: تُرفض الآن عند الحفظ، لكن حسابًا قديمًا قد يسبقها
        return ($panel ? self::panelEntry($user) : null) ?? route('login');
    }

    /** أسماء الأقسام كما تُعرض للتاجر — الواجهة لا تخمّنها من المفتاح */
    public static function sectionLabels(): array
    {
        $labels = [
            'dashboard' => 'لوحة التحكم', 'customers' => 'العملاء', 'products' => 'المنتجات',
            'orders' => 'المبيعات', 'marketing' => 'أدوات التسويق', 'inventory' => 'المخزون',
            'finance' => 'المالية', 'expenses' => 'مصاريف شهرية', 'settings' => 'الإعدادات',
            'website' => 'الموقع الإلكتروني',
            'integrations' => 'التطبيقات التكاملية',
            'suppliers' => 'الموردين', 'purchases' => 'المشتريات',
            'employees' => 'الرواتب والموظفين', 'pos' => 'نقطة البيع',
            // كانت ساقطةً فتُعرض «reports» بحروفٍ لاتينية في قائمة صلاحيات عربية
            'reports' => 'التقارير',
            'preparation' => 'لوحة التجهيز',
        ];

        return collect(self::SECTIONS)
            ->mapWithKeys(fn ($s) => [$s => __($labels[$s] ?? $s)])
            ->all();
    }

    public static function sections(): array
    {
        return self::SECTIONS;
    }

    /**
     * ما يفتحه الدور — والمجهول لا يفتح شيئًا.
     *
     * كان السطر ينتهي بـ`?? ['*']`، فأيّ دورٍ لا تعرفه الخريطة يمرّ بكلّ
     * قسم: خطأٌ مطبعيّ في الحقل، أو صفٌّ قديم بدورٍ أُلغي، أو طلبٌ يُرسَل
     * إلى المسار مباشرةً بدورٍ مخترَع — كلّها كانت تنتهي إلى صلاحياتٍ كاملة.
     * والفشل في بابٍ يجب أن يُغلقه لا أن يفتحه على مصراعيه.
     *
     * وصاحبُ النشاط ومديرُ الفرع يبقيان على `*` صراحةً في الخريطة، فلا
     * يمسّ هذا التشديدُ أحدًا يعمل اليوم.
     */
    public static function abilities(?string $role): array
    {
        return self::MAP[$role] ?? [];
    }

    public static function allows(?string $role, string $section): bool
    {
        if ($role === 'super_admin') {
            return true;
        }
        $abilities = self::abilities($role);
        if (in_array('*', $abilities, true)) {
            return true;
        }
        if (in_array($section, self::ALWAYS_OPEN, true)) {
            return true;
        }

        return in_array($section, $abilities, true);
    }

    /**
     * مسارات هيكل اللوحة لا أقسامها: الجرس، والبحث، ومبدّلا اللغة والعملة.
     *
     * هذه أدوات الشريط العلوي التي يراها كلّ من دخل اللوحة أيًّا كان قسمه —
     * ليست بابًا إلى بيانات قسم، فلا يُشتقّ لها مفتاح صلاحية. والبحث يصفّي
     * نتائجه بنفسه حسب ما يملكه صاحبه (انظر SearchController).
     */
    public const SHELL = [
        'admin.search', 'admin.currency.switch', 'admin.language.update',
        'admin.notifications.feed', 'admin.notifications.dismiss', 'admin.notifications.clear',
        /*
         * ومتابعةُ التنبيه كقراءته — من الهيكل لا من الأقسام.
         *
         * وهذه الأبوابُ لا تُوسّع ما يراه أحد: كلٌّ منها يُعيد بناءَ قائمة
         * صاحبها، والبناءُ يُرشّح بالقسم والفعل والنشاط. فكاشيرٌ يفتح
         * «المبيعات» وحدها لا يجد مفتاحَ المخزون في قائمته، فلا يُنجزه ولا
         * يؤجّله — ويُردّ بـ«لم يعد قائمًا» لا بصفعةِ ٤٠٣ على بابٍ عامّ.
         *
         * ونسبتُها إلى قسمٍ كانت ستمنع من يرى التنبيهَ من أن يتصرّف به:
         * «notifications» ليس قسمًا في `SECTIONS`، فلا يملكه أحد.
         */
        'admin.notifications.open', 'admin.notifications.done',
        'admin.notifications.snooze', 'admin.notifications.reopen',
        'admin.notifications.history',
        /*
         * و«المساعدة والدعم» من الهيكل لا من الأقسام.
         *
         * قسمٌ يُمنح يعني قسمًا يُمنع — وبابُ دعمٍ يُغلق أمام كاشيرٍ يرى
         * العطبَ بعينه يعني أن يمرّ البلاغُ بصاحب المتجر أو لا يمرّ. ومن
         * يدخل اللوحة يستطيع أن يسأل، كما يستطيع أن يبحث ويقرأ تنبيهاته.
         *
         * والحصرُ بمتجره قائمٌ على كلّ حال في `HelpController::mine` — فهذا
         * إعفاءٌ من سؤال «أيُّ قسمٍ؟» لا من سؤال «أيُّ متجر؟».
         */
        'admin.help.index', 'admin.help.store', 'admin.help.show',
        'admin.help.reply', 'admin.help.attachment',
    ];

    /**
     * مسارٌ اسمه لا يشتقّ قسمه — يُنسب صراحةً إلى القسم الذي يملكه.
     *
     * الاشتقاق من الاسم يعمل ما دام الاسم يطابق مفتاح الصلاحية. وحين يفترقان
     * يُنتج مفتاحًا لا وجود له في SECTIONS، فلا يملكه أحد: يُمنع منه كلّ من
     * خُصّصت صلاحياته يدويًّا مهما مُنح، ويُمنع منه كلُّ دورٍ إلا المالك
     * والمدير (لهما '*'). والنتيجة صفحةٌ في القائمة لا تُفتح، أو علامةٌ
     * يرفعها صاحب النشاط ولا تغيّر شيئًا.
     *
     * أوضحها «الفروع»: مساره admin.branches يشتقّ 'branches' والمفتاح
     * 'branch' — فمنحُها كان بلا أثر.
     */
    public const ALIASES = [
        // تبديل الفرع صار في قائمة الحساب بالهيدر، وصفحة الفروع في الإعدادات
        'branches' => 'settings',
        'branch' => 'settings',
        'addons' => 'products',
        /* والمواسمُ تبويبٌ في المنتجات: من يملك المنتجات يملكها */
        'seasons' => 'products',
        /* والبوتيكاتُ مثلُها — وحارسُها الثاني أنّ المحلّ يُؤويها أصلًا */
        'boutiques' => 'products',
        'jobTitles' => 'employees',
        // مسيرة الرواتب وصرفها من قسم «الرواتب والموظفين» — لا مفتاح ثالث لها
        'payroll' => 'employees',
        'coupons' => 'marketing',
        'bank' => 'finance',
        'expenseTypes' => 'expenses',
        'goals' => 'dashboard',
        'alerts' => 'settings',
        // قوالبُ الطلب المخصَّص تُكتب في الإعدادات — ولا مفتاحَ ثالثٌ لها
        'customOrders' => 'settings',
        'backup' => 'settings',
        /*
         * والأرشيفُ الشهريّ يجاور النسخةَ الاحتياطيّة في تبويبها.
         *
         * ولولا هذا السطرُ لاستُنتج له قسمٌ اسمُه `archives` لا وجودَ له في
         * `SECTIONS` — فيردّ البابُ كلَّ من صلاحيّاتُه مخصَّصةٌ يدويًّا، ولو
         * مُنح `business.export` بالاسم. ويمرّ صاحبُ النشاط وحده لأنّ له
         * `'*'` — فيبدو البابُ عاملًا وهو مغلقٌ على من قُصد أن يُفتح له.
         *
         * والفعلُ فوق القسم لا بدلًا منه: `may:business.export` على المسار.
         */
        'archives' => 'settings',
        // فواتيرُ العملاء مستندُ بيع: من يرى الطلبات يراها
        'customerInvoices' => 'orders',
        // والتحصيلُ مالٌ يدخل الصندوق: بابُه المالية
        'customerPayments' => 'finance',
        // تهيئةُ المتجر أوّلَ مرّة تكتب بيانات النشاط — فتتبع بابَها
        'setup' => 'settings',
        'activity' => 'settings',
        // أجهزة نقطة البيع إعدادٌ إداريّ: من يملك الإعدادات يفعّل ويُلغي
        'devices' => 'settings',
        // معاينةُ المتجر تتبع الشاشة التي يُضبط فيها — «الإعدادات»
        'store' => 'settings',
        // «إضافات متجرك» شاشةُ اشتراك — تتبع الإعدادات، والطلبُ لصاحب النشاط وحده
        'subscription' => 'settings',
    ];

    /**
     * التصدير يتبع قسم ما يُصدَّر: admin.export.orders → orders.
     *
     * وما ليس هنا يسقط إلى «الإعدادات» — أضيقُ ما يُمنح. و`reports` كانت
     * ساقطةً فيه: زرّ «CSV» في ملخّص المبيعات يُرسم لكل من يفتح الصفحة،
     * ويُطالَب صاحبه عند الضغط بصلاحية الإعدادات. فالمحاسب — وهو أكثر من
     * يُصدّر — يفتح تقريرًا مأذونًا له ويُردّ بـ٤٠٣ عن ملفّه.
     */
    public const EXPORT_ALIASES = [
        'products' => 'products', 'orders' => 'orders', 'customers' => 'customers',
        'transactions' => 'finance', 'expenses' => 'expenses', 'inventory' => 'inventory',
        'reports' => 'reports',
        // و«الموردون» كانت ساقطةً مثلها: زرّ CSV في شاشة المورّدين يُرسم لمن
        // يملك القسم، ويُطالَب عند الضغط بصلاحية الإعدادات — وأمين المخزن
        // يملك المورّدين ولا يملك الإعدادات، فلا يُنزِّل ملفّ شاشته أبدًا.
        // وحارسٌ في ReportsTellTheirScopeTest يمنع سقوط الثامن.
        'suppliers' => 'suppliers',
    ];

    /** هل هذا المسار من هيكل اللوحة لا من أقسامها؟ */
    public static function isShell(?string $route): bool
    {
        return $route !== null && in_array($route, self::SHELL, true);
    }

    /** استخراج القسم من اسم المسار: admin.products.index → products */
    public static function sectionFromRoute(?string $route): string
    {
        if (! $route) {
            return 'dashboard';
        }
        // شاشة المدفوعات داخل نقطة البيع شاشة مالية لا شاشة بيع: تعرض
        // تحصيلات اليوم وطرق الدفع. الكاشير يبيع ولا يطّلع على حصيلة
        // الصندوق، فتتبع صلاحية «finance» لا صلاحية «pos» المفتوحة للجميع.
        if ($route === 'pos.payments') {
            return 'finance';
        }
        if (str_starts_with($route, 'pos.')) {
            return 'pos';
        }
        $parts = explode('.', $route);
        $section = $parts[1] ?? 'dashboard';

        if ($section === 'export') {
            // ما لا يُعرف ما يُصدَّر يتبع الإعدادات: أضيقُ ما يُمنح
            return self::EXPORT_ALIASES[$parts[2] ?? ''] ?? 'settings';
        }

        return self::ALIASES[$section] ?? $section;
    }
}
