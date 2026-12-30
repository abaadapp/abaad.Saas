<?php

namespace App\Support;

use App\Exceptions\LedgerRefused;
use App\Models\Account;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

/**
 * دفتر الأستاذ — البابُ الوحيد الذي تُكتب منه القيود.
 *
 * القيود تأتي من ثلاثة مصادر: الشاشة، والترحيل التلقائي من المبيعات
 * والمشتريات، ومسيرة الرواتب. ولو كتب كلٌّ منها بنفسه لتفرّقت قواعد التوازن
 * وترقيم المراجع وحساب الفترة — فبابٌ واحد يفرضها جميعًا.
 */
class Ledger
{
    /**
     * الشجرة الافتراضية لمتجرٍ جديد.
     *
     * مختصرةٌ عمدًا: خمسة جذور وما تحتها ممّا يحتاجه متجر تجزئة فعلًا. شجرةٌ
     * من مئتي حساب تُقرأ كأنها استمارةُ ضرائب، ويتركها التاجر كما هي فلا
     * يستعمل منها عشرة.
     */
    public const DEFAULT_CHART = [
        ['1', 'الأصول', 'أصل', 'debit', null, [
            ['1100', 'الصندوق', 'أصل', 'debit', 'cash'],
            ['1200', 'البنك', 'أصل', 'debit', 'bank'],
            /*
             * ضريبةُ ما اشتُري — أصلٌ يُستردّ، لا خصمٌ مستحقّ.
             *
             * كانت ضريبةُ المشتريات تُقيَّد مدينةً في «ضريبة مستحقّة» (2300)
             * نفسِها التي تُقيَّد فيها ضريبةُ المبيعات دائنة. والصافي صحيحٌ
             * محاسبيًّا — هو ما يُدفع للجهاز فعلًا — لكنّ الحساب الواحد لا
             * يقول منه شيئًا: من فتح الميزانية قرأ رقمًا لا يعرف أهو ما
             * حصّله من زبائنه أم ما دفعه لمورّديه، ولا يطابق سطرًا واحدًا في
             * الإقرار الذي يقسمهما.
             *
             * وهما في طبيعتهما شيئان لا شيء: المخرجاتُ مالُ الجهاز في يدك،
             * والمدخلاتُ مالُك عند الجهاز. خصمٌ وأصل — لا طرفا حسابٍ واحد.
             *
             * والإقرارُ نفسه لم يكن يقرأ الحساب أصلًا: `Vat` تبنيه من
             * الطلبات وسندات المورّدين. فالفصلُ لا يغيّر رقمًا يُقدَّم، يغيّر
             * ما تراه الميزانية.
             */
            ['1250', 'ضريبة المدخلات', 'أصل', 'debit', 'tax_input'],
            ['1300', 'ذمم العملاء', 'أصل', 'debit', 'receivable'],
            /*
             * شيكاتٌ قُبضت ولم تُصرَف بعد — أصلٌ حقيقيّ وليس نقدًا.
             *
             * الذمّةُ انتقلت من العميل إلى الورقة، والورقةُ لم تصل البنك.
             * ولو رُحّلت إلى «البنك» لَقال الدفترُ إنّ المال هناك — وقد يكون
             * الشيك بتاريخٍ بعد شهرين، وقد يرتدّ.
             */
            ['1350', 'شيكات تحت التحصيل', 'أصل', 'debit', 'cheques_receivable'],
            /*
             * ما دفعه العميلُ عبر Paymob ولم يصل البنكَ بعد — أصلٌ حقيقيّ لا نقد.
             *
             * نجاحُ الدفع يُخرج الذمّةَ من العميل إلى Paymob، والمالُ يُحوَّل
             * بعد أيّامٍ ناقصًا رسومَها. ولو رُحّل بنكًا لَقال الدفترُ إنّ
             * المالَ هناك قبل أن يصل، ولَما ظهرت الرسومُ مصروفًا أبدًا. ويخرج
             * من هنا بالتسوية (`PaymobSettlements::record`).
             */
            ['1360', 'Paymob تحت التسوية', 'أصل', 'debit', 'paymob_clearing'],
            /*
             * ما للمتجر على بوتيكٍ سدّد له المتجرُ ثمنَ قطعةٍ ثمّ أُلغيت بيعتُها وعادت.
             *
             * ليس التزامًا سالبًا في 2160: ذاك يقرؤه المحاسبُ «لا شيء للبوتيكات»
             * وهو في الحقيقة مالٌ للمتجر عند غيره. فيُنقل هنا بقيدٍ مسمّى،
             * ويُقاصّ بما يُستحقّ للبوتيك بعدُ أو يُستردّ نقدًا — انظر `BoutiqueDues`.
             */
            ['1370', 'مستحقّ على البوتيكات', 'أصل', 'debit', 'boutique_receivable'],
            ['1400', 'المخزون', 'أصل', 'debit', 'inventory'],
            // سلفٌ صُرفت لموظّفين وتُستردّ من رواتبهم: أصلٌ لا مصروف ولا إيراد
            ['1450', 'سلف الموظفين', 'أصل', 'debit', 'employee_advances'],
            // مصروفٌ دُفع لأشهرٍ قادمة — بمفتاح `expense_prepaid` فقط (`Books::recordExpense`)
            ['1460', 'مصروفات مدفوعة مقدّمًا', 'أصل', 'debit', 'prepaid_expenses'],
            ['1500', 'الأصول الثابتة', 'أصل', 'debit', 'fixed_assets'],
            // أصلٌ طبيعته دائنة — ولهذا لا تُشتقّ الطبيعة من النوع
            ['1590', 'مجمّع الإهلاك', 'أصل', 'credit', 'accumulated_depreciation'],
        ]],
        ['2', 'الخصوم', 'خصم', 'credit', null, [
            ['2100', 'ذمم الموردين', 'خصم', 'credit', 'payable'],
            ['2200', 'رواتب مستحقّة', 'خصم', 'credit', 'salaries_payable'],
            // مصروفٌ استُحقّ ولم يُسدَّد بعد — بمفتاح `expense_accrual` فقط (`Books::accrueExpense`)
            ['2210', 'مصروفات مستحقّة', 'خصم', 'credit', 'accrued_expenses'],
            // الرواتب (سياساتٌ مطفأة): اشتراكاتُ الحماية الاجتماعية المستحقّة للجهة، والجزاءاتُ المحتجزة حتى يُقرَّر مآلُها، ومخصّصُ مكافأة نهاية الخدمة
            ['2220', 'تأمينات اجتماعية مستحقة', 'خصم', 'credit', 'social_protection_payable'],
            ['2230', 'غرامات محتجزة (التزام مؤقت)', 'خصم', 'credit', 'penalties_held'],
            ['2250', 'مخصص مكافأة نهاية الخدمة', 'خصم', 'credit', 'eosb_provision'],
            ['2300', 'ضريبة مستحقّة', 'خصم', 'credit', 'tax_payable'],
            /*
             * بضاعةٌ على الرفّ لم تصل فاتورتُها بعد — خصمٌ حقيقيٌّ لا وهميّ.
             *
             * ═══ العطبُ الذي أنشأه ═══
             *
             * كان المخزونُ يُقيَّد مدينًا عند **سند المورّد** وحده، والبضاعةُ
             * تدخل الرفَّ عند **إذن الاستلام**. فما استُلم ولم تصل فاتورتُه
             * يجلس على الرفّ ولا يعرفه الدفتر، ثمّ يُباع فيُنقص المخزونَ
             * بتكلفته. وقيس على الإنتاج: رصيدُ المخزون سالبٌ — وأصلٌ برصيدٍ
             * دائن مستحيلٌ محاسبيًّا.
             *
             * ═══ ولمَ حسابٌ وسيط ولم يُقيَّد إلى «ذمم الموردين» مباشرةً ═══
             *
             * الذمّةُ لا تنشأ بالاستلام بل بالفاتورة: مبلغُها ليس معلومًا قبلها
             * (سعرٌ يختلف، خصمٌ، ضريبةٌ)، ولا يُطالب به مورّدٌ لم يُفوتر.
             * وتقريرُ أعمار الذمم يقرأ 2100 — فحشوُه بتقديراتٍ يجعل التاجر
             * يظنّ عليه ما ليس عليه.
             *
             * فيجلس المبلغُ هنا حتى يصل السند، فيُنقل إلى الذمّة بقيمتها
             * الحقيقيّة — انظر `SupplierInvoices::approve`.
             */
            ['2150', 'بضاعة مستلمة بلا فاتورة', 'خصم', 'credit', 'goods_received_not_invoiced'],
            /*
             * ما للبوتيكات عن أصنافها التي دخلت باقةً أو أُضيفت إليها.
             *
             * يُقيَّد دائنًا ساعةَ البيع بثمن الصنف، ومقابلُه تكلفةُ البضاعة
             * المباعة — فالباقةُ تُحمَّل ثمنَ ما فيها يومَ بيعها. ويُدان عند
             * السداد، فلا يُكتب عن المال نفسِه مصروفٌ ثانٍ.
             *
             * وحصّةُ البوتيك من الصنف المنفرد تمرّ من هنا كذلك منذ صارت
             * الورقةُ تُقيَّد يومَ صدورها (`Boutiques::write`): دائنًا بصافيها،
             * ومدينًا يومَ سدادها (`Books::recordExpense`). وورقةٌ صدرت قبل ذلك
             * لا تمرّ من هنا: مصروفُها يُقيَّد يومَ سداده كما كان.
             */
            ['2160', 'مستحقّات البوتيكات', 'خصم', 'credit', 'boutique_payable'],
        ]],
        ['3', 'حقوق الملكية', 'حقوق ملكية', 'credit', null, [
            ['3100', 'رأس المال', 'حقوق ملكية', 'credit', 'capital'],
            ['3200', 'الأرباح المحتجزة', 'حقوق ملكية', 'credit', 'retained_earnings'],
            /*
             * ما كان في الحساب قبل أن يعرفه النظام — ويُقيَّد هنا لا يُترك خارجًا.
             *
             * كان الرصيدُ الافتتاحيّ للحساب البنكيّ يُجمع على رصيد ورقته في
             * الشاشة ولا يدخل الدفتر أبدًا: «الحسابات البنكية» تقول ٦٠٥
             * والميزانيةُ تقول ١٠٥، ولا شيء يقول لماذا. شاشتان ترسمان رصيدَ
             * البنك برقمين — والتاجرُ يقارنهما.
             *
             * والسببُ الذي مُنع لأجله صحيح: لو قُيّد مقابلَ إيرادٍ لظهر ربحًا
             * لم يُكسب في أوّل شهرٍ يُقرأ. لكنّ الإيراد ليس مقابلَه: المالُ
             * الذي كان في البنك قبل أوّل يومٍ ليس دخلَ هذا الشهر، هو حقُّ
             * صاحبه في متجره. فيُقابَل بحقوق الملكية — وقائمةُ الدخل لا تمسّه.
             */
            ['3150', 'أرصدة افتتاحيّة', 'حقوق ملكية', 'credit', 'opening_balance_equity'],
            /*
             * ما يأخذه المالك لنفسه — حقوقُ ملكيةٍ طبيعتها مدينة.
             *
             * وليس مصروفًا: المصروف يُنقص الربح، وسحبُ المالك يُنقص حقّه في
             * المتجر ولا يمسّ ربح الشهر. وخلطُهما يجعل متجرًا رابحًا يقرأ
             * نفسه خاسرًا كلّما أخذ صاحبه مصروفه من الدرج.
             */
            ['3300', 'مسحوبات المالك', 'حقوق ملكية', 'debit', 'drawings'],
        ]],
        ['4', 'الإيرادات', 'إيراد', 'credit', null, [
            ['4100', 'إيراد المبيعات', 'إيراد', 'credit', 'sales'],
            /*
             * ═══ ومبيعاتُ الموقع ورقةٌ على حدة — لا فرعٌ تحت «إيراد المبيعات» ═══
             *
             * وهي أختُه لا ابنُه، والسببُ أنّ الدفترَ لا يُعاد كتابتُه:
             * مبيعاتُ كلّ متجرٍ في أبعاد مرحَّلةٌ إلى 4100 منذ أوّل يوم. ولو
             * صار أبًا لَامتنع الترحيلُ إليه (`Account::isPostable` تمنع
             * الترحيل إلى حسابٍ له فروع) — فتسقط كلُّ بيعةِ صندوقٍ بعد
             * الترقية برسالة «لا يُرحَّل إلى…». ونقلُ سطوره إلى ابنٍ جديد
             * تزويرٌ لقيودٍ مُرحَّلة.
             *
             * والأبُ واحد — «الإيرادات» — فقائمةُ الدخل تجمعهما كما كانت،
             * والمجموعُ لا يتبدّل بحرف.
             *
             * ═══ وما قبل هذه النسخة يبقى حيث هو ═══
             *
             * بيعاتُ الموقع المُرحَّلة قبل اليوم في 4100، ولا تُنقل. ومن أراد
             * تفصيلَها لكلّ التاريخ يقرؤه من «ملخّص المبيعات» بمُرشِّح
             * القناة: ذاك يقرأ `orders.channel` — وهو مكتوبٌ على كلّ طلبٍ
             * منذ وُجد العمود.
             */
            ['4150', 'مبيعات الموقع الإلكتروني', 'إيراد', 'credit', 'sales_website'],
            // ما يدخل من غير البيع: بيع أصلٍ بربح، فرق عملة، تعويض
            ['4800', 'إيرادات أخرى', 'إيراد', 'credit', 'other_income'],
            // إيرادٌ طبيعته مدينة: يُنقص الإيراد لا يزيده
            ['4900', 'مردودات المبيعات', 'إيراد', 'debit', 'sales_returns'],
            // حصّةُ البوتيك المقيَّدةُ يومَ البيع في عرض الوكيل (`BoutiqueSaleAccrual`): تُنقص الإيراد فيُقرأ صافيًا، و4100 و2300 لا يُمسّان
            ['4190', 'حصص البوتيك (مقابل إيراد)', 'إيراد', 'debit', 'boutique_shares'],
        ]],
        ['5', 'المصروفات', 'مصروف', 'debit', null, [
            ['5100', 'تكلفة البضاعة المباعة', 'مصروف', 'debit', 'cogs'],
            // حصّةُ البوتيك المقيَّدةُ يومَ البيع في عرض الأصيل (`BoutiqueSaleAccrual`): تكلفةُ بضاعةٍ لا مصروفٌ تشغيليّ
            ['5110', 'تكلفة بضاعة الأمانة', 'مصروف', 'debit', 'consigned_cogs'],
            ['5200', 'الرواتب والأجور', 'مصروف', 'debit', 'salaries'],
            ['5210', 'مصروف مكافأة نهاية الخدمة', 'مصروف', 'debit', 'eosb_expense'],
            ['5220', 'مصروف تأمينات اجتماعية', 'مصروف', 'debit', 'social_protection_expense'],
            ['5300', 'الإيجار', 'مصروف', 'debit', 'rent'],
            ['5400', 'مصروف الإهلاك', 'مصروف', 'debit', 'depreciation'],
            /*
             * أنواع المصروف الشائعة في متجرٍ صغير — تُبنى ولا تُترك لـ«أخرى».
             *
             * كانت المصروفات كلّها تُرحَّل إلى «مصروفات أخرى» ما عدا الإيجار،
             * فيصير سطرًا واحدًا يبتلع الكهرباء والتسويق والصيانة والنقل معًا.
             * ومن يقرأ قائمة الدخل يعرف كم أنفق ولا يعرف على ماذا — وهو أوّل
             * سؤالٍ يُسأل حين يُراد خفض المصروف.
             *
             * و«مشتريات مباشرة» ليست تكلفة البضاعة المباعة: تلك تُرحَّل من
             * البيع بلقطة التكلفة، وخلطُ الاثنين يُقيّد الوردةَ مرّتين.
             */
            ['5500', 'الكهرباء والماء', 'مصروف', 'debit', 'utilities'],
            ['5600', 'التسويق والإعلان', 'مصروف', 'debit', 'marketing'],
            ['5700', 'الصيانة', 'مصروف', 'debit', 'maintenance'],
            ['5800', 'النقل والتوصيل', 'مصروف', 'debit', 'transport'],
            ['5150', 'مشتريات مباشرة', 'مصروف', 'debit', 'direct_purchases'],
            // فقدُ قطعةِ أمانةٍ يتحمّله المحلّ بنصّ الاتّفاق — مقابلَ 2160، لا مخزونَ المحلّ (`StockLosses::consigned`)
            ['5120', 'فاقد وتلف', 'مصروف', 'debit', 'stock_loss'],
            // ما تقتطعه بوّابةُ الدفع من التسوية — مصروفٌ لا نقصٌ في التحصيل
            ['5850', 'رسوم بوابات الدفع', 'مصروف', 'debit', 'payment_gateway_fees'],
            ['5900', 'مصروفات أخرى', 'مصروف', 'debit', 'other_expenses'],
        ]],
    ];

    /**
     * يبني الشجرة لنشاطٍ لا شجرة له — ولا يلمس شجرةً قائمة.
     *
     * يُستدعى عند إنشاء النشاط وعند أوّل فتحٍ لشاشة الحسابات: متجرٌ أُنشئ قبل
     * هذه النسخة لا شجرة له، وشاشةٌ فارغة لا تقول له ماذا يفعل.
     */
    public static function seedChart(int $businessId): int
    {
        if (Account::where('business_id', $businessId)->exists()) {
            return 0;
        }

        $created = 0;

        DB::transaction(function () use ($businessId, &$created) {
            foreach (self::DEFAULT_CHART as [$code, $name, $type, $side, $key, $children]) {
                $parent = Account::create([
                    'business_id' => $businessId, 'code' => $code, 'name' => $name,
                    'type' => $type, 'normal_side' => $side, 'system_key' => $key,
                ]);
                $created++;

                foreach ($children as [$ccode, $cname, $ctype, $cside, $ckey]) {
                    Account::create([
                        'business_id' => $businessId, 'parent_id' => $parent->id,
                        'code' => $ccode, 'name' => $cname, 'type' => $ctype,
                        'normal_side' => $cside, 'system_key' => $ckey,
                    ]);
                    $created++;
                }
            }
        });

        return $created;
    }

    /**
     * يستدرك حسابًا نظاميًّا أُضيف إلى الشجرة الافتراضية بعد بناء شجرة النشاط.
     *
     * `seedChart` لا تلمس شجرةً قائمة — وهو الصواب: التاجر يعدّل شجرته
     * ويحذف منها ويضيف، فإعادةُ بنائها تمحو عملَه. لكنّ النتيجة أن كل حسابٍ
     * يضيفه النظام لاحقًا (كـ«إيرادات أخرى» حين صار بيع الأصول يُرحَّل) لا
     * يصل إلا إلى المتاجر الجديدة، فيسقط الترحيل التلقائي عند القدماء
     * برسالة «حسابٌ غير موجود» لا يفهمها أحد.
     *
     * فيُبنى الناقص وحده تحت أبيه، ولا يُمسّ ما سواه. والرمز يُزاح إن كان
     * مشغولًا بحسابٍ أنشأه التاجر بيده.
     *
     * @return int عدد ما أُضيف
     */
    public static function ensureSystemAccounts(int $businessId): int
    {
        if (! Account::where('business_id', $businessId)->exists()) {
            return self::seedChart($businessId);
        }

        $existing = Account::where('business_id', $businessId)->pluck('system_key')->filter()->all();
        $added = 0;

        foreach (self::DEFAULT_CHART as [$code, $name, $type, $side, $key, $children]) {
            foreach ($children as [$ccode, $cname, $ctype, $cside, $ckey]) {
                if (in_array($ckey, $existing, true)) {
                    continue;
                }

                // الأب قد يكون محذوفًا أو مُعاد تسميته — يُطلب برمزه ثم يُبنى
                $parent = Account::firstOrCreate(
                    ['business_id' => $businessId, 'code' => $code],
                    ['name' => $name, 'type' => $type, 'normal_side' => $side, 'system_key' => $key],
                );

                Account::create([
                    'business_id' => $businessId,
                    'parent_id' => $parent->id,
                    'code' => self::freeCode($businessId, $ccode),
                    'name' => $cname,
                    'type' => $ctype,
                    'normal_side' => $cside,
                    'system_key' => $ckey,
                ]);
                $added++;
            }
        }

        return $added;
    }

    /**
     * حساباتٌ نظاميّةٌ لا تدخل الشجرةَ الافتراضيّة — تُبنى للمتجر عند أوّل قيدٍ يحتاجها وحدَه (`onDemand`).
     *
     * «فروق تقريب المشتريات» (5910): بيساتُ التقريب الحسابيّ عند الاستلام وحده (`GoodsReceipts::roundingOf`) — بين ما
     * سيخرج من المخزون بالبيع (الكمّيّة × البطاقة المقرَّبة) وما دُفع. مصروفٌ آخر لا تكلفةُ مبيعات: لا يُقرأ في لقطات
     * البنود فتبقى اللوحةُ = الدفتر، ورصيدُه قد يكون دائنًا. ولا يدخله فرقُ سعر السند ولا الجردُ ولا التالف ولا الخصمُ
     * ولا الشحن ولا الضريبة.
     *
     * ولمَ لا في `DEFAULT_CHART`: متجرٌ لم يستلم بربطةٍ أو بمتوسّطٍ لا ينقسم لا يحتاجه، فلا يتغيّر دليلُه ولا دليلُ
     * متجرٍ جديد ما لم يُحتج — و`ensureSystemAccounts` لا تبنيه.
     */
    public const ON_DEMAND = [
        // [المفتاح => [رمزُ الأب، الرمز، الاسم، النوع، الطبيعة]]
        'purchase_rounding' => ['5', '5910', 'فروق تقريب المشتريات', 'مصروف', 'debit'],
    ];

    /**
     * حسابٌ من `ON_DEMAND` بمفتاحه — يُبنى إن غاب، تحت أبيه، برمزه أو بأوّل رمزٍ حرٍّ بعده (`freeCode`).
     *
     * يُنادى داخل معاملةٍ تمسك صفَّ المتجر (`lockForUpdate`): فبابان يحتاجانه أوّلَ مرّةٍ معًا يتتابعان، والثاني يجده.
     * والحسابُ يُعرف بمفتاحه لا برمزه — رمزٌ أخذه التاجر بيده يُزاح عنه.
     */
    public static function onDemand(int $businessId, string $key): Account
    {
        $found = Account::where('business_id', $businessId)->where('system_key', $key)->first();
        if ($found) {
            return $found;
        }

        [$parentCode, $code, $name, $type, $side] = self::ON_DEMAND[$key];
        $parentRow = collect(self::DEFAULT_CHART)->firstWhere(0, $parentCode);
        $parent = Account::firstOrCreate(
            ['business_id' => $businessId, 'code' => $parentCode],
            ['name' => $parentRow[1], 'type' => $parentRow[2], 'normal_side' => $parentRow[3], 'system_key' => $parentRow[4]],
        );

        return Account::create([
            'business_id' => $businessId, 'parent_id' => $parent->id, 'code' => self::freeCode($businessId, $code),
            'name' => $name, 'type' => $type, 'normal_side' => $side, 'system_key' => $key,
        ]);
    }

    /** أوّل رمزٍ غير مشغول ابتداءً من المطلوب — الرمز فريدٌ في القاعدة */
    private static function freeCode(int $businessId, string $wanted): string
    {
        $code = $wanted;
        $n = 0;

        while (Account::where('business_id', $businessId)->where('code', $code)->exists()) {
            $code = $wanted.'-'.(++$n);
        }

        return $code;
    }

    /**
     * حسابٌ بمفتاحه النظاميّ — ويُبنى إن غاب بدل أن يُردّ فارغًا.
     *
     * كانت `ensureSystemAccounts` تُستدعى في `index` كلّ شاشةٍ ماليّة ولا
     * تُستدعى في كتاباتها: التسوية والسند والراتب والأصل كلّها تُرحّل بلا أن
     * تسأل هل في الشجرة ما تُرحّل إليه. فالكتابة تعتمد على أنّ القراءة سبقتها
     * — وهي تسبقها في المتصفّح دائمًا، فبقي العطب كامنًا لا ظاهرًا.
     *
     * وسبعةُ متحكّمات على هذا النسق، فالإصلاح في السطر الذي يقرأ الحساب لا في
     * سبعة مواضع تُنسى الثامنةُ منها. والبناء عند الغياب وحده: الطريق المعتاد
     * يجد الحساب من أوّل استعلامٍ ولا يدفع شيئًا.
     */
    public static function account(int $businessId, string $systemKey): ?Account
    {
        $account = Account::where('business_id', $businessId)->where('system_key', $systemKey)->first();

        if ($account) {
            return $account;
        }

        self::ensureSystemAccounts($businessId);

        return Account::where('business_id', $businessId)->where('system_key', $systemKey)->first();
    }

    /**
     * المفتاحُ النظاميُّ ← ورقتُه في الشجرة.
     *
     * و«البنك» وحده يمرّ بطبقةٍ ثانية: المفتاح يقصد ورقةً واحدة (1200)،
     * والمتجر قد يكون له أكثر من حسابٍ بنكيّ لكلٍّ ورقتُه. فالوجهةُ ورقةُ
     * **الحساب الرئيسيّ** — وهو الذي يسقط إليه ما لا يُنسب في
     * `CustomerPayments::accountFor` أيضًا. قاعدةٌ واحدة في موضعين لا
     * تفترقان: الصفُّ يقول «بنك مسقط» والدفترُ يقول ورقتَه هي.
     *
     * ومن قصد ورقةً بعينها يمرّرها كائنًا — `Account` — فلا يُسأل هنا.
     */
    private static function resolve(int $businessId, string $key): ?Account
    {
        if ($key === 'bank') {
            return Bank::leaf($businessId) ?? self::account($businessId, 'bank');
        }

        return self::account($businessId, $key);
    }

    /**
     * كتابة قيدٍ وترحيله في عمليّةٍ واحدة.
     *
     * `$lines` مصفوفة: ['account' => مفتاح نظاميّ أو Account, 'debit'|'credit' => مبلغ, 'memo' => نص].
     *
     * والمعاملة تلفّ الكل: قيدٌ يُكتب رأسُه ثم تسقط سطوره يترك في الدفتر
     * رأسًا بلا مبلغ — يظهر في القوائم ولا يعني شيئًا، ولا يُعرف ما كان.
     *
     * @throws RuntimeException إن اختلّ التوازن أو غاب حسابٌ أو كان غير قابلٍ للترحيل، أو كان المرجعُ لغير متجر القيد
     */
    public static function post(
        int $businessId,
        string $description,
        array $lines,
        ?Carbon $date = null,
        string $source = 'يدوي',
        ?int $branchId = null,
        ?int $userId = null,
        $sourceable = null,
        bool $unwinding = false,
    ): JournalEntry {
        if (count($lines) < 2) {
            throw new LedgerRefused(__('القيد يحتاج سطرين على الأقل: مدين ودائن'));
        }

        self::assertOwnSource($businessId, $sourceable);

        return DB::transaction(function () use (
            $businessId, $description, $lines, $date, $source, $branchId, $userId, $sourceable, $unwinding
        ) {
            /*
             * ═══ والفترةُ المقفلة تُسأل هنا، تحت قفل المتجر ═══
             *
             * هنا لا في المتحكّمات: كلُّ قيدٍ يمرّ من هذا الباب — يدويٌّ أو
             * عكسٌ أو إلغاءٌ أو ترحيلٌ تلقائيّ — فبابٌ يُنسى فيه الفحصُ لا
             * يكتب. انظر `BooksPeriod::assertOpen`.
             *
             * وتحت القفل لا قبله: حفظُ تاريخ الإقفال يأخذ صفَّ المتجر نفسه
             * (`SettingController::update`). فقيدٌ يُكتب والإقفالُ يُحفظ معًا
             * لا يقرأ «مفتوحة» ثمّ يُكتب في فترةٍ أُقفلت قبل أن يلتزم: إمّا
             * سبقه القيدُ فكُتب قبل الإقفال، وإمّا سبقه الإقفالُ فقرأه القيد.
             */
            Business::whereKey($businessId)->lockForUpdate()->first();
            BooksPeriod::assertOpen($businessId, $date ?? now());

            /*
             * ورقمُ القيد يُقرأ تحت قفل — انظر `JournalEntry::nextNumber`.
             *
             * وهو الفرقُ بين صندوقين يبيعان معًا فيمرّان، وبينهما يقرآن
             * الرقمَ نفسَه فيُردُّ أحدُهما بخطأ خادم.
             */
            $entry = JournalEntry::create([
                'business_id' => $businessId,
                'branch_id' => $branchId,
                'number' => JournalEntry::nextNumber($businessId),
                'entry_date' => ($date ?? now())->toDateString(),
                'description' => $description,
                'source' => $source,
                'sourceable_type' => $sourceable ? $sourceable::class : null,
                'sourceable_id' => $sourceable?->id,
                'created_by' => $userId,
            ]);

            $sides = [];

            foreach ($lines as $line) {
                $account = $line['account'] instanceof Account
                    ? $line['account']
                    : self::resolve($businessId, (string) $line['account']);

                if (! $account) {
                    throw new LedgerRefused(__('حسابٌ غير موجود في الشجرة: :key', ['key' => (string) $line['account']]));
                }

                /*
                 * ═══ والعكسُ لا يُسأل عن قابليّة الترحيل ═══
                 *
                 * الحارسُ يمنع **دخولًا جديدًا** إلى حسابٍ أُغلق أو صار أبًا،
                 * وهو صواب. لكنّ العكسَ ليس دخولًا: هو إخراجُ ما دخل فعلًا،
                 * ولا يزيد رصيدَ الحساب بشيءٍ لم يكن فيه — يردّه إلى صفره.
                 *
                 * وكان يُسأل عنه، فصار الإغلاقُ بابًا يُقفل على مستندٍ لا
                 * يُلغى أبدًا: يكتب التاجرُ قيدًا على حسابه، ثمّ يُغلقه —
                 * والشاشةُ نفسُها تدعوه إلى ذلك: «أغلقه إن لم تعد تستعمله» —
                 * ثمّ يضغط «عكس القيد» فيُردّ بخطأ خادمٍ لا رسالةَ فيه. وكذلك
                 * إلغاءُ سند مورّد، وارتدادُ شيك، وإلغاءُ تحصيل: كلُّها تمرّ
                 * من هنا.
                 *
                 * والبابُ لا يتّسع بهذا: `reverse` وحدها ترفع العلَم، وسطورُها
                 * مبنيّةٌ من قيدٍ مُرحَّلٍ قائم — لا من حمولةٍ تصل من متصفّح.
                 */
                if (! $unwinding && ! $account->isPostable()) {
                    throw new LedgerRefused(__('لا يُرحَّل إلى «:name»: حسابٌ مغلق أو له حسابات فرعية', ['name' => $account->name]));
                }

                $debit = round((float) ($line['debit'] ?? 0), 3);
                $credit = round((float) ($line['credit'] ?? 0), 3);

                // سطرٌ بطرفين أو بلا طرف يمرّ من التوازن ويُفسد دفتر الأستاذ
                if (($debit > 0) === ($credit > 0)) {
                    throw new LedgerRefused(__('كل سطر إمّا مدينٌ وإمّا دائن — لا كلاهما ولا واحدَ منهما'));
                }

                /*
                 * والحساب لا يقع في طرفي القيد الواحد.
                 *
                 * «مدين الصندوق ٥٠ / دائن الصندوق ٥٠» متوازنٌ تمامًا ولا يعني
                 * شيئًا: لا يتحرّك به رصيد، ويتضخّم به مجموعا ميزان المراجعة
                 * بمالٍ لم يوجد. وهو أوّل ما يقع فيه من يملأ نموذج القيد
                 * اليدويّ فيختار الحساب نفسه في السطرين سهوًا — ولا شيء كان
                 * يردّه، فيبقى في الدفتر قيدٌ لا يُقرأ ولا يُشرح.
                 *
                 * والسطران في الطرف الواحد مقبولان: «دائن الصندوق ٣٠ إيجارًا
                 * ودائن الصندوق ٢٠ كهرباءً» بيانٌ أوضح من ضمّهما.
                 */
                $side = $debit > 0 ? 'd' : 'c';
                $seen = $sides[$account->id] ?? null;

                if ($seen !== null && $seen !== $side) {
                    throw new LedgerRefused(__('«:name» في طرفي القيد معًا — مدينًا ودائنًا: قيدٌ يُلغي نفسه ولا يحرّك رصيدًا.', ['name' => $account->name]));
                }

                $sides[$account->id] = $side;

                JournalLine::create([
                    'journal_entry_id' => $entry->id,
                    'account_id' => $account->id,
                    'debit' => $debit,
                    'credit' => $credit,
                    'memo' => $line['memo'] ?? null,
                ]);
            }

            // يسقط هنا فتُلغى المعاملة كلّها: لا رأسَ بلا سطور ولا قيدَ مختلّ
            $entry->post();

            return $entry->fresh('lines');
        });
    }

    /**
     * عكسُ قيدٍ مُرحَّل — والإلغاء لا يكون بغيره.
     *
     * القيد المُرحَّل لا يُحذف ولا تُغيَّر سطورُه في مكانها: من قرأ الميزان
     * أمس قرأ رقمًا، ومن يقرؤه اليوم يقرأ غيره، ولا شيء يقول إنّ شيئًا كان.
     * فالإلغاء قيدٌ ثانٍ يعكس الأوّل، والاثنان يبقيان معلَّقين بمستندهما
     * فيُقرأ تاريخُه كاملًا: بيعةٌ وقعت، ثمّ أُلغيت، ومتى.
     *
     * ولا يُعكس القيد مرّتين: يُقرأ بقفلٍ ويُختم بـ`reversed_at`، فطلبان
     * متزامنان على الإلغاء نفسه لا يكتبان عكسين فيقلبان الرصيد.
     *
     * وسطورُه تُبنى بحسابها لا بمفتاحها النظاميّ: القيد قد يكون على حسابٍ
     * أنشأه التاجر بيده ولا مفتاح له، فالبحث بالمفتاح لا يجده.
     *
     * @return JournalEntry|null القيد العكسيّ — أو null إن كان معكوسًا أصلًا
     */
    /**
     * مرجعُ القيد مستندٌ من متجر القيد نفسه — وإلّا لا يُكتب شيء.
     *
     * كان `sourceable` يُكتب كما وصل: قيدٌ في متجرٍ مصدرُه مصروفُ متجرٍ آخر
     * يمرّ بلا اعتراض، فتقرأ شاشاتُ الجار «قيدُه حيّ» عن مصروفٍ لم يُقيّده هو.
     * وكلُّ مستدعٍ اليوم يمرّر مستنده، فهذا حارسُ ما يُكتب غدًا أو يُستدعى
     * مباشرةً — لا فحصٌ في متحكّمٍ يُنسى في غيره.
     *
     * والقاعدةُ عامّةٌ لا قائمة: كلُّ نوعٍ يُرحَّل عليه اليوم (مصروف، حركة، طلب،
     * فاتورة، سند، ورقة بوتيك، حركة مخزون، تسوية Paymob، أصل، رواتب، حساب بنك…)
     * صفُّه يحمل `business_id`. وما لا يُعرف متجرُه — نموذجٌ بلا العمود، أو لم
     * يُحفظ، أو ليس نموذجًا — لا يُفترض آمنًا. والرسالةُ لا تذكر المستند ولا
     * صاحبه: لا تؤكّد لأحدٍ أنّ رقمًا ما موجودٌ عند غيره.
     */
    private static function assertOwnSource(int $businessId, mixed $sourceable): void
    {
        if ($sourceable === null) {
            return;
        }

        $owner = null;

        if ($sourceable instanceof Model && $sourceable->exists && $sourceable->getKey() !== null) {
            $owner = array_key_exists('business_id', $sourceable->getAttributes())
                ? $sourceable->getAttribute('business_id')
                // نموذجٌ قُرئت بعضُ أعمدته: يُسأل الصفُّ نفسُه، لا يُفترض
                : (Schema::hasColumn($sourceable->getTable(), 'business_id')
                    ? $sourceable->newQueryWithoutScopes()->whereKey($sourceable->getKey())->value('business_id')
                    : null);
        }

        if ($owner === null || (int) $owner !== $businessId) {
            throw new RuntimeException(__('مرجعُ هذا القيد لا يتبع هذا النشاط، فلم يُكتب القيد.'));
        }
    }

    public static function reverse(
        JournalEntry $entry,
        ?Carbon $date = null,
        ?int $userId = null,
        ?string $reason = null,
    ): ?JournalEntry {
        return DB::transaction(function () use ($entry, $date, $userId, $reason) {
            $original = JournalEntry::whereKey($entry->id)->lockForUpdate()->first();

            if (! $original || $original->reversed_at) {
                return null;
            }

            $lines = $original->lines()->with('account')->get()->map(fn ($line) => [
                'account' => $line->account,
                'debit' => (float) $line->credit,
                'credit' => (float) $line->debit,
                'memo' => $line->memo,
            ])->all();

            if (count($lines) < 2) {
                return null;
            }

            /*
             * والسببُ يبقى كاملًا: يُقصَّر وصفُ الأصل لا سببُ العكس.
             *
             * كان القطعُ من الآخر — فأصلٌ طويلُ الوصف يمحو السببَ من عكسه،
             * وهو وحده ما يقول لماذا عُكس.
             */
            $tail = $reason ? ' — '.$reason : '';

            $reversal = self::post(
                $original->business_id,
                mb_substr(mb_substr(__('عكس: ').$original->description, 0, max(0, 255 - mb_strlen($tail))).$tail, 0, 255),
                $lines,
                $date ?? now(),
                mb_substr(__('عكس ').$original->source, 0, 30),
                $original->branch_id,
                $userId,
                $original->sourceable,
                unwinding: true,
            );

            $reversal->update(['reverses_id' => $original->id]);
            $original->update(['reversed_at' => now()]);

            return $reversal;
        });
    }

    /**
     * عكسٌ جزئيّ لقيدٍ حيّ: كلُّ سطره معكوسٌ إلّا ما نُقص منه بحسب `$less`.
     *
     * `[مفتاحُ الحساب => مبلغٌ يُنقص من سطره المعكوس]` — لإلغاء طلبٍ سُمّي عن بنوده العاديّة خصمٌ أو تصحيحٌ بقيدٍ حيّ لا يُمسّ:
     * قيدُ الإلغاء يُقيَّد بما بقي (الباقي = الأصل − قيد الإشعار)، فيساوي إشعارَ الإلغاء المطبوعَ تمامًا،
     * ولا يُعكس قيدُ الإشعار ولا يُحرَّر معه مستندٌ بلا قيد. وإن لم يوجد السطرُ أو كان أصغرَ من المنقوص رُفض بلا كتابة.
     *
     * @param  array<string, float>  $less
     */
    public static function reversePartly(JournalEntry $entry, array $less, ?int $userId = null, ?string $reason = null): ?JournalEntry
    {
        return DB::transaction(function () use ($entry, $less, $userId, $reason) {
            $original = JournalEntry::whereKey($entry->id)->lockForUpdate()->first();
            if (! $original || $original->reversed_at) {
                return null;
            }

            $lines = [];
            $left = $less;
            foreach ($original->lines()->with('account')->get() as $line) {
                $debit = (float) $line->credit;
                $credit = (float) $line->debit;
                $key = (string) $line->account->system_key;
                if (isset($left[$key]) && $left[$key] > 0) {
                    $side = $debit > 0 ? 'debit' : 'credit';
                    $own = $side === 'debit' ? $debit : $credit;
                    if ($own + 0.0005 < $left[$key]) {
                        throw new LedgerRefused(__('لا يُعكس القيد جزئيًّا: سطرُ :account أصغر من المنقوص.', ['account' => $line->account->name]));
                    }
                    ${$side} = round($own - $left[$key], 3);
                    unset($left[$key]);
                }
                if ($debit > 0.0005 || $credit > 0.0005) {
                    $lines[] = ['account' => $line->account, 'debit' => $debit, 'credit' => $credit, 'memo' => $line->memo];
                }
            }
            if ($left !== []) {
                throw new LedgerRefused(__('لا يُعكس القيد جزئيًّا: لا سطرَ لحساب :account.', ['account' => implode('،', array_keys($left))]));
            }
            // قيدٌ لا يبقى منه سطران لا يُترك حيًّا بصمت: يُرفض بلا كتابة (والإلغاء يسأل قبل ذلك `BilledOrderCancel::cutsFit`)
            if (count($lines) < 2) {
                throw new LedgerRefused(__('لا يُعكس القيد جزئيًّا: لا يبقى منه سطران بعد المنقوص.'));
            }

            $tail = $reason ? ' — '.$reason : '';
            $reversal = self::post(
                $original->business_id,
                mb_substr(mb_substr(__('عكس: ').$original->description, 0, max(0, 255 - mb_strlen($tail))).$tail, 0, 255),
                $lines,
                now(),
                mb_substr(__('عكس ').$original->source, 0, 30),
                $original->branch_id,
                $userId,
                $original->sourceable,
                unwinding: true,
            );
            $reversal->update(['reverses_id' => $original->id]);
            $original->update(['reversed_at' => now()]);

            return $reversal;
        });
    }

    /**
     * ميزان المراجعة — كل حسابٍ ورصيده، ومجموع الطرفين.
     *
     * والمجموعان يجب أن يتطابقا دائمًا. إن لم يتطابقا فالخلل ليس في الشاشة
     * بل في الدفتر، ويعني أن قيدًا كُتب من غير هذا الباب.
     */
    /**
     * رصيدُ حسابٍ نظاميّ — بإشارته الطبيعيّة.
     *
     * ويُقرأ من سطور القيود لا من عمودٍ مجمَّع: عمودُ رصيدٍ يُحدَّث مع كلّ
     * قيدٍ يفترق عن مصدره أوّلَ قيدٍ يُكتب من بابٍ نسي تحديثَه. وهو ما تُطابق
     * به `Receivables::reconcile` ذممَ العملاء بدفتر الأستاذ.
     */
    public static function balance(int $businessId, string $systemKey, ?Carbon $through = null): float
    {
        $account = self::account($businessId, $systemKey);

        if (! $account) {
            return 0.0;
        }

        $q = JournalLine::where('journal_lines.account_id', $account->id);

        if ($through) {
            $q->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
                ->where('journal_entries.entry_date', '<', $through->copy()->addDay()->toDateString());
        }

        $debit = (float) (clone $q)->sum('journal_lines.debit');
        $credit = (float) (clone $q)->sum('journal_lines.credit');
        $diff = $debit - $credit;

        return round($account->normal_side === 'credit' ? -$diff : $diff, 3);
    }

    /** نوعُ حساب المصروف في الشجرة — وتحته تكلفةُ البضاعة وما سواها */
    public const EXPENSE_TYPE = 'مصروف';

    /**
     * المصروفاتُ التشغيليّة — من الدفتر وحده، والمصدرُ الرسميّ لها في النظام كلّه.
     *
     * ═══ لمَ الدفترُ لا جدولُ المصروفات ═══
     *
     * جدولُ المصروفات سجلُّ ما كُتب من شاشته: لا رواتبَ فيه ولا إهلاك. فكان
     * «صافي الربح» على اللوحة يطرح الإيجارَ ولا يطرح الرواتب — ربحٌ أعلى من
     * الحقيقة بقدر مسيرة الشهر. والدفترُ يجمع كلَّ حدثٍ مرّةً واحدة بقيده:
     * المصروفُ اليدويّ المدفوع (`ExpenseController::postToLedger`)، والراتبُ
     * عند اعتماد المسيرة لا عند صرفها (الصرفُ يسدّد «رواتب مستحقّة» ولا يمسّ
     * المصروف)، والإهلاكُ، وأيُّ حساب «مصروف» يُضاف غدًا بلا تعديلٍ هنا.
     *
     * ═══ وما لا يدخل ═══
     *
     *   - تكلفةُ البضاعة المباعة (`cogs`): بندٌ مستقلٌّ في قائمة الدخل، تُقرأ
     *     من لقطة التكلفة يوم البيع (`Demo::cogsFor`).
     *   - فاتورةُ المورّد للمخزون: مخزونٌ مقابلَ ذمّة، لا مصروف. والتكلفةُ
     *     تظهر يوم يُباع في تكلفة البضاعة.
     *   - المصروفُ غيرُ المدفوع: لا قيدَ له اليوم، فلا يُعدّ.
     *
     * ═══ والقراءة ═══
     *
     * قيدٌ مرحَّل لهذا النشاط، على حسابٍ نوعُه «مصروف» من حساباته، مدينٌ
     * ناقصَ دائن. والقيدُ العكسيّ يُجمع مع أصله فيصيران صفرًا — لا يُستثنى
     * أحدُهما. والفترةُ بتاريخ القيد `[start, end)` بالتاريخ وحده، والفرعُ
     * فرعُ القيد إن طُلب.
     */
    public static function operatingExpenses(
        int $businessId,
        ?Carbon $start = null,
        ?Carbon $end = null,
        ?int $branchId = null,
    ): float {
        return round((float) self::operatingExpenseLines($businessId, $start, $end, $branchId)
            ->sum(DB::raw('journal_lines.debit - journal_lines.credit')), 3);
    }

    /**
     * سطورُ المصروفات التشغيليّة — الاستعلامُ الذي يقرؤه المجموعُ والتوزيعُ على الزمن.
     *
     * @return Builder
     */
    public static function operatingExpenseLines(
        int $businessId,
        ?Carbon $start = null,
        ?Carbon $end = null,
        ?int $branchId = null,
    ) {
        return self::postedLines($businessId, $start, $end, $branchId)
            ->where('accounts.type', self::EXPENSE_TYPE)
            // `IS NULL OR <>`: حسابٌ بلا مفتاح (أنشأه التاجر) مصروفٌ تشغيليّ، و`<>` وحدها تُسقطه
            ->where(fn ($q) => $q->whereNull('accounts.system_key')->orWhereNotIn('accounts.system_key', ['cogs', 'consigned_cogs']));
    }

    /**
     * سطورُ القيود المرحَّلة لهذا النشاط في الفترة والفرع — أساسُ كلّ قراءةٍ للربح.
     *
     * والفترةُ بتاريخ القيد `[start, end)` بالتاريخ وحده، والفرعُ فرعُ القيد إن طُلب.
     *
     * @return Builder
     */
    private static function postedLines(int $businessId, ?Carbon $start, ?Carbon $end, ?int $branchId)
    {
        return DB::table('journal_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('journal_entries.business_id', $businessId)
            ->where('accounts.business_id', $businessId)
            ->where('journal_entries.posted', true)
            ->when($start, fn ($q) => $q->where('journal_entries.entry_date', '>=', $start->toDateString()))
            ->when($end, fn ($q) => $q->where('journal_entries.entry_date', '<', $end->toDateString()))
            ->when($branchId !== null, fn ($q) => $q->where('journal_entries.branch_id', $branchId));
    }

    /** نوعُ حساب الإيراد في الشجرة — المبيعات ومبيعات الموقع والإيرادات الأخرى والمردودات */
    public const REVENUE_TYPE = 'إيراد';

    /**
     * صافي الإيرادات — من الدفتر وحده، والمصدرُ الرسميّ للإيراد في النظام كلّه.
     *
     * ═══ لمَ الدفترُ لا الطلباتُ ولا الحركة ═══
     *
     * الطلباتُ لا تعرف فاتورةَ العميل اليدويّة: تُرحَّل إلى «إيراد المبيعات»
     * (`CustomerInvoices::post`) ولا طلبَ لها ولا حركةَ دخل. فكان صافي الربح
     * يُسقطها، والميزانيّةُ تعدّها. وجمعُ الطلبات والفواتير بيدٍ يعدّ مرّتين
     * الفاتورةَ المولودة من طلب — وهي لا قيدَ لها لهذا السبب نفسه.
     *
     * والدفترُ يعدّ كلَّ بيعةٍ مرّةً بقيدها: الصندوقُ والموقع
     * (`Books::recordSale`)، والفاتورةُ اليدويّة الصادرة، وأيُّ حساب «إيراد»
     * يُضاف غدًا.
     *
     * ═══ والقراءة ═══
     *
     * دائنٌ ناقصَ مدين على كلّ حسابٍ نوعُه «إيراد». فالضريبةُ خارجه (خصمٌ في
     * «ضريبة مستحقّة»)، والمردوداتُ وإشعارُ الدائن يُنقصانه (حسابٌ طبيعتُه
     * مدينة تحت الإيرادات)، والقيدُ العكسيّ لإلغاء بيعةٍ أو فاتورة يُجمع في
     * يومه هو — الإلغاءُ حدثٌ في يومه، لا محوٌ لما وقع قبله.
     */
    public static function netRevenue(
        int $businessId,
        ?Carbon $start = null,
        ?Carbon $end = null,
        ?int $branchId = null,
    ): float {
        return round((float) self::revenueLines($businessId, $start, $end, $branchId)
            ->sum(DB::raw('journal_lines.credit - journal_lines.debit')), 3);
    }

    /** @return Builder */
    public static function revenueLines(int $businessId, ?Carbon $start = null, ?Carbon $end = null, ?int $branchId = null)
    {
        return self::postedLines($businessId, $start, $end, $branchId)
            ->where('accounts.type', self::REVENUE_TYPE);
    }

    /**
     * حصصُ البوتيكات المقيَّدةُ يومَ البيع في عرض الوكيل (4190) — مدينٌ ناقصَ دائن.
     *
     * تُنقص `netRevenue` بالبناء (حسابُها إيراد طبيعتُه مدينة)، فيُردّ إليها هنا ما يُظهر الإجماليّ:
     * «المبيعات» = صافي الإيراد + الضريبة + هذه، و«صافي الإيراد» = المبيعات − الضريبة − هذه.
     */
    public static function boutiqueShares(int $businessId, ?Carbon $start = null, ?Carbon $end = null, ?int $branchId = null): float
    {
        return round((float) self::boutiqueShareLines($businessId, $start, $end, $branchId)
            ->sum(DB::raw('journal_lines.debit - journal_lines.credit')), 3);
    }

    /** @return Builder */
    public static function boutiqueShareLines(int $businessId, ?Carbon $start = null, ?Carbon $end = null, ?int $branchId = null)
    {
        return self::postedLines($businessId, $start, $end, $branchId)->where('accounts.system_key', 'boutique_shares');
    }

    /** تكلفةُ بضاعة الأمانة المقيَّدةُ يومَ البيع في عرض الأصيل (5110) — تُقرأ مع تكلفة البضاعة لا المصروفات التشغيليّة */
    public static function consignedCostLines(int $businessId, ?Carbon $start = null, ?Carbon $end = null, ?int $branchId = null)
    {
        return self::postedLines($businessId, $start, $end, $branchId)->where('accounts.system_key', 'consigned_cogs');
    }

    /**
     * ضريبةُ المبيعات في الدفتر — «ضريبة مستحقّة» في القيود التي فيها إيراد.
     *
     * لا رصيدُ الحساب كلُّه: سدادُ الضريبة للجهاز يُنقصه ولا يُنقص ما بيع.
     * فتُقرأ في قيد البيعة والفاتورة وإشعار الدائن وعكوسها وحدها — وبها
     * يصير «إجمالي المبيعات» صافيَ الإيرادات مع ضريبته من الدفتر نفسِه.
     */
    public static function outputTax(int $businessId, ?Carbon $start = null, ?Carbon $end = null, ?int $branchId = null): float
    {
        return round((float) self::outputTaxLines($businessId, $start, $end, $branchId)
            ->sum(DB::raw('journal_lines.credit - journal_lines.debit')), 3);
    }

    /** @return Builder */
    public static function outputTaxLines(int $businessId, ?Carbon $start = null, ?Carbon $end = null, ?int $branchId = null)
    {
        return self::postedLines($businessId, $start, $end, $branchId)
            ->where('accounts.system_key', 'tax_payable')
            ->whereExists(fn ($q) => $q->selectRaw('1')
                ->from('journal_lines as rl')
                ->join('accounts as ra', 'ra.id', '=', 'rl.account_id')
                ->whereColumn('rl.journal_entry_id', 'journal_entries.id')
                ->where('ra.type', self::REVENUE_TYPE));
    }

    /**
     * سطورُ الإيراد أو ضريبته مقسومةً على الزمن — `[مفتاح الخانة => دائن − مدين]`.
     *
     * ويومُ القيد لا ساعةَ فيه: فساعةُ البيعة تُقرأ من طلبها (`ordered_at`)،
     * وما لا طلبَ له (فاتورةٌ يدويّة) يقع في أوّل ساعات اليوم — كالمصروف.
     *
     * @param  Builder  $lines  من `revenueLines` أو `outputTaxLines`
     * @return array<string, float>
     */
    public static function creditByBucket($lines, string $unit): array
    {
        if ($unit === 'hour') {
            $lines->leftJoin('orders', fn ($j) => $j->on('orders.id', '=', 'journal_entries.sourceable_id')
                ->where('journal_entries.sourceable_type', Order::class));
            $bucket = 'COALESCE('.Demo::bucketSql('COALESCE(orders.ordered_at, orders.created_at)', 'hour').", '00')";
        } else {
            $bucket = Demo::bucketSql('journal_entries.entry_date', $unit);
        }

        return $lines->selectRaw("{$bucket} as bucket, SUM(journal_lines.credit - journal_lines.debit) as v")
            ->groupBy('bucket')->get()
            ->mapWithKeys(fn ($r) => [(string) $r->bucket => (float) $r->v])->all();
    }

    /**
     * المصروفاتُ التشغيليّة مقسومةً على الزمن — `[مفتاح الخانة => المبلغ]`.
     *
     * @param  string  $bucketSql  تعبيرُ الخانة على `journal_entries.entry_date`
     * @return array<string, float>
     */
    public static function operatingExpensesByBucket(int $businessId, string $bucketSql, ?Carbon $start = null, ?Carbon $end = null): array
    {
        return self::operatingExpenseLines($businessId, $start, $end)
            ->selectRaw("{$bucketSql} as bucket, SUM(journal_lines.debit - journal_lines.credit) as v")
            ->groupBy('bucket')->get()
            ->mapWithKeys(fn ($r) => [(string) $r->bucket => (float) $r->v])->all();
    }

    /**
     * حتى تاريخٍ شاملًا — بحدٍّ أعلى حصريٍّ (اليوم التالي).
     *
     * `<=` على نصّ التاريخ كان يُسقط قيودَ اليوم نفسه في SQLite وحده (يخزّن `Y-m-d 00:00:00`)،
     * ولا يغيّر PostgreSQL (عمودُه date): فالحدّ الحصريّ يوحّد المحرّكين.
     */
    public static function trialBalance(int $businessId, ?Carbon $through = null): array
    {
        $rows = Account::where('accounts.business_id', $businessId)
            ->leftJoin('journal_lines', 'journal_lines.account_id', '=', 'accounts.id')
            ->when($through, function ($q) use ($through) {
                $q->leftJoin('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
                    ->where(fn ($w) => $w->whereNull('journal_entries.id')
                        ->orWhere('journal_entries.entry_date', '<', $through->copy()->addDay()->toDateString()));
            })
            ->groupBy('accounts.id', 'accounts.code', 'accounts.name', 'accounts.type', 'accounts.normal_side')
            ->orderBy('accounts.code')
            ->get([
                'accounts.id', 'accounts.code', 'accounts.name', 'accounts.type', 'accounts.normal_side',
                DB::raw('COALESCE(SUM(journal_lines.debit),0) as debit'),
                DB::raw('COALESCE(SUM(journal_lines.credit),0) as credit'),
            ]);

        $totalDebit = 0.0;
        $totalCredit = 0.0;
        $accounts = [];

        foreach ($rows as $row) {
            $debit = (float) $row->debit;
            $credit = (float) $row->credit;
            $totalDebit += $debit;
            $totalCredit += $credit;

            $diff = $debit - $credit;
            $accounts[] = [
                'id' => $row->id,
                'code' => $row->code,
                'name' => $row->name,
                'type' => $row->type,
                'debit' => round($debit, 3),
                'credit' => round($credit, 3),
                'balance' => round($row->normal_side === 'credit' ? -$diff : $diff, 3),
            ];
        }

        return [
            'accounts' => $accounts,
            'total_debit' => round($totalDebit, 3),
            'total_credit' => round($totalCredit, 3),
            'balanced' => abs($totalDebit - $totalCredit) < 0.0005,
        ];
    }
}
