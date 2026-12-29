<?php

namespace App\Support;

use App\Models\Account;
use App\Models\Business;
use App\Models\Expense;
use App\Models\ExpenseType;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\StorePaymentIntent;
use App\Models\Transaction;
use App\Models\User;
use App\Support\SalesChannel;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * الجسر بين ما يقع في المحلّ وما يُكتب في دفتر الأستاذ.
 *
 * كان في النظام دفتران لا يلتقيان:
 *
 *   `transactions` — دفتر صندوقٍ بسيط: دخلٌ ومصروف. تكتب فيه نقطةُ البيع
 *   وشاشةُ المصروفات، وتقرأ منه التقارير والأرباح.
 *
 *   `journal_entries` — قيدٌ مزدوج بشجرة حسابات وميزان مراجعة. تكتب فيه
 *   سنداتُ الموردين والرواتب والأصول الثابتة وتسويات المخزون والقيود اليدوية.
 *
 * فالمبيعات لم تكن تصل إلى الثاني أبدًا. ونتيجتُه على متجرٍ حقيقيّ: شجرةٌ
 * فيها «إيراد المبيعات» برصيد صفر بينما باع صاحبُها، ومخزونٌ يزيد بالشراء
 * ولا ينقص بالبيع، ورواتبُ وإهلاكٌ بلا إيرادٍ يقابلها. وميزانُ المراجعة
 * يقول «متوازن» — وهو متوازنٌ فعلًا، لأنّ كلّ قيدٍ كُتب متوازن — فيطمئنّ
 * التاجر إلى دفترٍ ليس فيه عملُه.
 *
 * وأثبتُّه على الإنتاج قبل أن أكتب هذا: متجرٌ حقيقيّ فيه ١٠٦ ر.ع مبيعاتٍ في
 * دفتر الصندوق، و«إيراد المبيعات» في شجرته صفر. والمتجر التجريبيّ وحده
 * كانت قيودُه كاملة — لأنّ البذرة تكتب الاثنين — فكان العرض يُظهر ميزةً لا
 * وجود لها عند من يشتري.
 *
 * ولا يُعدّ المبلغ مرّتين: التقارير والأرباح تُقرأ من `transactions`
 * و`expenses` كما كانت، والقيد هنا للدفتر المحاسبيّ وحده.
 */
class Books
{
    /** مصدرُ القيود المكتوبة من هنا — به تُعرَف وتُحذف */
    public const SALE = 'مبيعات';

    public const SALE_COST = 'تكلفة مبيعات';

    public const EXPENSE = 'مصروف';

    /** مصروفٌ استُحقّ ولم يُسدَّد — مدينٌ مصروفه، دائنٌ «مصروفات مستحقّة» (سياسة `expense_accrual` في السجلّ، مطفأة) */
    public const EXPENSE_ACCRUAL = 'مصروف مستحق';

    public const ACCRUAL_KEY = 'expense_accrual';

    /** حصّةُ شهرٍ تُحرَّر من «مصروفات مدفوعة مقدّمًا» إلى مصروفها (سياسة `expense_prepaid` في السجلّ، مطفأة) */
    public const EXPENSE_RELEASE = 'تحرير مصروف مقدّم';

    public const PREPAID_KEY = 'expense_prepaid';

    /**
     * قيدا البيعة: الإيراد وتكلفتُه.
     *
     * ولا يُكتبان مرّتين — `sourceable` هو الشاهد، فإعادةُ النداء (من أمر
     * الاستدراك، أو من محاولةٍ ثانية) لا تُضاعف الدفتر.
     *
     * ═══ والسؤالُ «أله قيد؟» تحت قفل المتجر — لا قبله ═══
     *
     * كان يُسأل قبل أيّ قفل، والقفلُ يُؤخذ بعده في `Ledger::post`. فيدان معًا
     * — أمرُ الليل المجدول وآخرُ شُغّل بيدٍ، أو الأمرُ وتصحيحُ فاتورةٍ لم
     * تُرحَّل — تسألان فتجيب كلٌّ «لا»، ثمّ تصطفّان على القفل وتكتب كلٌّ
     * قيدَيها: الإيرادُ والضريبةُ والتكلفةُ مرّتين، والميزانُ متوازنٌ لا يشي.
     * فصار يُسأل تحت القفل نفسِه الذي يُصفّ كلَّ قيدٍ في هذا المتجر: الثانية
     * تنتظر الأولى حتّى تلتزم، ثمّ تقرأ قيدَها فتنصرف (والقراءةُ بعد الانتظار
     * ترى ما التزم: PostgreSQL على READ COMMITTED، ولا يُغيَّر في هذا المستودع).
     *
     * والقفلُ أوّلُ ما يُؤخذ هنا — قبله لا شيء يُقفل، وبعده ما كان يُؤخذ بعده.
     * فلا ترتيبَ جديد: من يحمل الرفوفَ أو الطلبَ (الصندوق، التصحيح) يحملها
     * قبل المتجر كما كان، وما يحمل المتجرَ أصلًا (الصندوق، الموقع) يعيده
     * لنفسه بلا انتظار. انظر `ASaleIsPostedOnceWhateverPostsItAtOnceTest`.
     */
    public static function recordSale(Order $order): void
    {
        DB::transaction(function () use ($order) {
            Business::whereKey($order->business_id)->lockForUpdate()->first();

            if (self::hasEntry($order)) {
                return;
            }

            self::writeSale($order);
        });
    }

    /** قيدا البيعة كما كانا يُكتبان — لا يُنادى إلّا من `recordSale` تحت القفل وبعد السؤال */
    private static function writeSale(Order $order): void
    {
        $subtotal = round((float) $order->subtotal - (float) $order->discount + (float) $order->delivery_fee, 3);
        $tax = round((float) $order->tax, 3);
        $total = round((float) $order->total, 3);

        $at = Carbon::parse($order->ordered_at ?? $order->created_at);
        $cost = round(self::costOf($order), 3);

        /*
         * ═══ وبيعةٌ بلا ثمن تُخرج بضاعةً ═══
         *
         * كان الصفرُ يُنهي الدالّة كلَّها: `if ($total <= 0) return`. وبيعةٌ
         * بكوبون «١٠٠٪» أو بنقاطٍ تغطّي ثمنَها كلَّه إجماليُّها صفر — فتخرج
         * الباقةُ من الرفّ، ويُنقص المخزونُ الفعليّ، ولا يُكتب في الدفتر
         * حرفٌ واحد. فيبقى المخزونُ في الميزانية بتكلفة بضاعةٍ لم تعد فيه،
         * وتُقرأ الأرباحُ أعلى ممّا هي بكلّ هديّةٍ وُزّعت.
         *
         * ولا يُكتشف بالنظر: الميزان متوازن (لأنّ ما لم يُكتب لا يُخلّ به)،
         * والحملةُ التي وُضعت لتجلب زبائن تُظهر ربحًا لا نقصان.
         *
         * فصار الصفرُ يمنع قيدَ الإيراد وحدَه — وتكلفةُ ما خرج تُكتب.
         */
        if ($total <= 0 && $cost <= 0 && BoutiqueDues::owedFor($order) <= 0) {
            return;
        }

        /*
         * الطرف المدين يتبع ما وقع فعلًا.
         *
         * فاتورةٌ لم تُدفع ليست نقدًا في الدرج بل ذمّةً على العميل. وبطاقةٌ
         * أو تحويلٌ يدخلان البنك لا الصندوق — وخلطُهما يجعل تسوية كشف البنك
         * مستحيلة، وهي شاشةٌ قائمة في النظام.
         *
         * ═══ وأيُّ بنك: الذي ختمته البيعة ═══
         *
         * كان `'bank'` يقصد ورقةَ الحساب **الرئيسيّ** دائمًا. ومتجرٌ بجهازَي
         * شبكةٍ على بنكين يقرأ رصيدَ أحدهما لا يتحرّك ومالَه كلَّه في ورقة
         * الآخر. فالوجهةُ لقطةُ الطلب — انظر `Bank::depositFor` — وما لا
         * لقطةَ له (طلبٌ قديم، أو بيعةٌ من غير صندوق) يسقط إلى الرئيسيّ كما
         * كان.
         */
        $debit = match (true) {
            (string) $order->payment_status === 'غير مدفوع' => 'receivable',
            in_array((string) $order->payment_method, ['نقدي', 'كاش'], true) => 'cash',
            self::paidThroughPaymob($order) => self::paymobDebit($order),
            default => Bank::leaf((int) $order->business_id, $order->bank_account_id) ?? 'bank',
        };

        /*
         * ═══ وطرفُ الدرج أو البنك: ما دُفع في البيعة نفسِها ═══
         *
         * فاتورةٌ دُفعت ثمّ تغيّرت بنودُها (`OrderCorrection::addLine`) لا يدخل
         * فرقُها الدرجَ من تلقاء نفسه:
         *
         * - ما بقي على العميل (`orders.balance_due`) ذمّةٌ يُدين بها الذمم.
         * - وما حُصِّل منه بعدُ أو رُدّ (`orders.paid_after_sale`) له قيدُه
         *   بيومه على الذمم — فهنا يبقى ذمّةً (مدينةً إن حُصِّل، دائنةً إن
         *   رُدّ) يُقفلها ذاك القيد.
         *
         * فالدرجُ أو البنك يُدان بما دُفع في البيعة وحده — الإجماليّ ناقصًا
         * الاثنين — وإعادةُ ترحيلها بعد تصحيحٍ لا تُدخل فيه مالًا لم يدخل.
         * وفاتورةٌ بلا شيءٍ منهما قيدُها كما كان.
         */
        $paid = $debit === 'receivable'
            ? $total
            : round(max(0.0, $total - (float) ($order->balance_due ?? 0) - (float) ($order->paid_after_sale ?? 0)), 3);
        $owed = $debit === 'receivable' ? 0.0 : round($total - $paid, 3);

        DB::transaction(function () use ($order, $debit, $total, $subtotal, $tax, $cost, $at, $paid, $owed) {
            // ‏ولا قيدَ إيرادٍ بصفر: طرفاه صفران، وهو سطرٌ يقول لا شيء
            if ($total > 0 || $paid > 0) {
                $lines = array_values(array_filter([
                    $paid > 0 ? ['account' => $debit, 'debit' => $paid] : null,
                    $owed > 0 ? ['account' => 'receivable', 'debit' => $owed] : null,
                    $owed < 0 ? ['account' => 'receivable', 'credit' => -$owed] : null,
                ]));

                if ($subtotal > 0) {
                    $lines[] = ['account' => self::salesAccount($order), 'credit' => $subtotal];
                }
                if ($tax > 0) {
                    $lines[] = ['account' => 'tax_payable', 'credit' => $tax];
                }

                Ledger::post(
                    $order->business_id,
                    __('بيع — فاتورة ').$order->number,
                    $lines,
                    $at,
                    self::SALE,
                    $order->branch_id,
                    $order->user_id,
                    $order,
                );
            }

            /*
             * البضاعة تخرج من المخزون بتكلفتها لا بثمنها — وبلا هذا القيد
             * ينتفخ المخزون في الميزانية بكلّ ما بيع منه.
             *
             * ═══ وما للبوتيك منها لا يخرج من مخزون المتجر ═══
             *
             * صنفُ بوتيكٍ دخل الباقة أمانةٌ لم يشترها المتجر: تكلفتُه في
             * اللقطة ثمنُه الذي يُستحقّ لصاحبه، ودائنُه «مستحقّات البوتيكات»
             * لا «المخزون». والسدادُ يُدين ذاك الحساب — فلا مصروفَ ثانٍ.
             */
            $owed = BoutiqueDues::owedFor($order);
            $shelf = round(max(0.0, $cost - $owed), 3);
            $charged = round($shelf + $owed, 3);

            if ($charged > 0) {
                Ledger::post(
                    $order->business_id,
                    __('تكلفة بيع — فاتورة ').$order->number,
                    array_values(array_filter([
                        ['account' => 'cogs', 'debit' => $charged],
                        $shelf > 0 ? ['account' => 'inventory', 'credit' => $shelf] : null,
                        $owed > 0 ? ['account' => 'boutique_payable', 'credit' => $owed] : null,
                    ])),
                    $at,
                    self::SALE_COST,
                    $order->branch_id,
                    $order->user_id,
                    $order,
                );
            }

            // وحصّةُ بنود البوتيك يومَ البيع — خلف مفتاحها، ولكلّ بندٍ قيدُه (`BoutiqueSaleAccrual`)
            BoutiqueSaleAccrual::accrue($order, $at);
        });
    }

    /**
     * إلغاءُ بيعةٍ رُحّلت: عكسٌ لا محو.
     *
     * كان الإلغاء يحذف قيدَي البيعة من الدفتر، فتصير بيعةٌ وقعت كأنّها لم
     * تقع: يقرأ المحاسب الميزان فلا يجد أثرًا لها ولا لإلغائها، ولا يعرف
     * أنّ رقمًا قرأه أمسِ تغيّر. ومن ألغى ومتى وكم كان المبلغ — كلُّه يذهب
     * مع الصفّ المحذوف.
     *
     * فصار الأصلُ يبقى ويُكتب مقابله عكسُه. والأثر صفرٌ في الرصيد كما كان،
     * والتاريخ مقروء.
     *
     * ولا يُعكس ما عُكس: `liveEntryFor` تتخطّى المعكوس، فنداءان لا يكتبان
     * عكسين.
     */
    /**
     * ورقةُ الإيراد التي تُقيَّد فيها هذه البيعة — بحسب الباب الذي دخلت منه.
     *
     * ═══ ولمَ في الدفتر لا في تقريرٍ وحده ═══
     *
     * «كم باع موقعي؟» كان يُجاب من `orders.channel` في شاشة الطلبات
     * والمواسم، ولا يبلغ الدفترَ حرفٌ منه: بيعةُ الصندوق وبيعةُ الموقع
     * تُقيَّدان في 4100 نفسِه. فقائمةُ الدخل وميزانُ المراجعة وشجرةُ
     * الحسابات تقول رقمًا واحدًا — ومن يسأل محاسبَه «ما نصيبُ المتجر
     * الإلكترونيّ من إيرادي؟» لا يجد في دفتره جوابًا.
     *
     * ═══ وما لا قناةَ له يبقى حيث كان ═══
     *
     * طلباتُ ما قبل العمود قناتُها فارغة، والصندوقُ يكتب `pos`. وكلاهما
     * إلى 4100 كما كان — فلا يتبدّل موضعُ شيءٍ إلّا ما جاء من الموقع.
     */
    private static function salesAccount(Order $order): string
    {
        return (string) $order->channel === SalesChannel::WEBSITE ? 'sales_website' : 'sales';
    }

    /**
     * ونقضُ القيد لا يسأل هذا السؤال — `Ledger::reverse` تبني سطورَها من
     * القيد المُرحَّل نفسِه، فتردّ كلَّ مبلغٍ إلى الورقة التي خرج منها. ولو
     * حُسبت الورقةُ من جديد لَنقض تصحيحُ طلبٍ قديم في ورقةٍ لم يُقيَّد فيها.
     */
    public static function unpostSale(Order $order, ?int $userId = null, ?string $reason = null, bool $cancelling = false): void
    {
        /*
         * وطلبٌ سُمّي عن بنوده العاديّة خصمٌ أو تصحيحٌ (`BilledOrderCancel::cuts`): قيدُ البيعة يُعكس بما بقي منه — الأصلُ ناقصًا
         * قيدَ الإشعار — فقيدُ الإشعار حيٌّ لا يُمسّ، وقيدُ الإلغاء يساوي إشعارَ الإلغاء المطبوع (الباقي)، وصافي الإيراد صفر.
         */
        // والعكسُ الجزئيّ للإلغاء وحده: كلُّ مسارٍ آخر (تصحيح الفاتورة) يعكس ثمّ يعيد الترحيل، فلا يحمل عكسًا جزئيًّا
        $cuts = $cancelling ? BilledOrderCancel::cuts($order) : null;
        self::liveEntriesFor($order)->each(
            fn (JournalEntry $e) => $cuts !== null && $e->source === self::SALE
                ? self::reverseSaleBy($e, $cuts, $userId, $reason)
                : Ledger::reverse($e, null, $userId, $reason)
        );

        // وما قُيّد لبنود البوتيك يومَ البيع ولم تحمله ورقةٌ بعدُ يُعكس معها — وما حملته ورقةٌ يبقى (إشعارُ المرتجع يُنقصه)
        BoutiqueSaleAccrual::releaseOrder($order, $userId, $reason);
    }

    /** العكسُ الجزئيّ لقيد البيعة عند الإلغاء — ورفضُ الدفتر له يصير رسالةً واضحةً للمستخدم لا استثناءَ دفترٍ */
    private static function reverseSaleBy(JournalEntry $entry, array $cuts, ?int $userId, ?string $reason): ?JournalEntry
    {
        try {
            return Ledger::reversePartly($entry, $cuts, $userId, $reason);
        } catch (\App\Exceptions\LedgerRefused $e) {
            throw new \RuntimeException(__('تعذّر إلغاء الطلب: :why — راجع التسوية مع المحاسب قبل الإلغاء.', ['why' => $e->getMessage()]));
        }
    }

    /**
     * بيعةُ الموقع بالبطاقة — مالُها عند Paymob لا في البنك.
     *
     * الموقعُ لا يقبل البطاقةَ إلّا عبر Paymob، ولا يُكتب طلبُها حتّى يصل
     * إشعارُ الدفع (`PaymobController::settle`). وPaymob لا تحوّل المالَ يومَه:
     * تجمعه أيّامًا وتحوّله ناقصًا رسومَها. وكانت البيعةُ تُدين البنكَ
     * بإجماليّها يومَ البيع، ثمّ تأتي التسويةُ (`PaymobSettlements::record`)
     * فتُدينه بصافيها ثانيةً من «Paymob تحت التسوية»: المالُ نفسُه يدخل البنك
     * مرّتين، وتُستنزف التسويةُ تحصيلاتِ روابطٍ لم تُسوَّ، والرسومُ لا تُقيَّد.
     * فبيعةُ الموقع بالبطاقة تُدين حسابَ التسوية (1360) كتحصيل الرابط، والتسويةُ
     * تنقلها إلى البنك بالصافي والرسوم.
     */
    private static function paidThroughPaymob(Order $order): bool
    {
        return (string) $order->channel === SalesChannel::WEBSITE
            && (string) $order->payment_method === PaymentMethods::CARD;
    }

    /**
     * أين يُدان مالُ بيعةِ موقعٍ بالبطاقة.
     *
     * حسابُ التسوية — إلّا بيعةً رُحّلت قبل هذا إلى البنك ثمّ أُعيد ترحيلُها
     * بعد تصحيح (`OrderCorrection`): تعود إلى حيث رُحّلت أوّلَ مرّة. فالتصحيحُ
     * لا ينقل مالًا قديمًا من البنك إلى التسوية بصمت؛ ذاك قرارٌ لصاحب المتجر.
     *
     * وإعادةُ الترحيل تسأل Paymob نفسَها: طلبُ موقعٍ دُفع عند التسليم ثمّ
     * صُحّحت وسيلتُه إلى «بطاقة» (جهازُ الشبكة عند الباب) لا نيّةَ دفعٍ
     * مدفوعةً له — مالُه في البنك كبطاقة الصندوق، لا عند Paymob ولا في الدرج.
     * وأوّلُ ترحيلٍ لا يسأل: يقع قبل أن تُربط النيّةُ بطلبها
     * (`PaymobController::settle`)، والموقعُ لا يكتب طلبَ بطاقةٍ بلا إشعارها.
     */
    private static function paymobDebit(Order $order): Account|string
    {
        $first = JournalEntry::where('business_id', $order->business_id)
            ->where('sourceable_type', Order::class)
            ->where('sourceable_id', $order->id)
            ->where('source', self::SALE)
            ->whereNull('reverses_id')
            ->orderBy('id')->with('lines.account')->first();

        if ($first && ! StorePaymentIntent::where('business_id', $order->business_id)
            ->where('order_id', $order->id)->where('status', StorePaymentIntent::PAID)->exists()) {
            return Bank::leaf((int) $order->business_id, $order->bank_account_id) ?? 'bank';
        }

        $took = $first?->lines
            ->first(fn ($l) => (float) $l->debit > 0 && $l->account?->system_key !== 'receivable')?->account;

        if (! $took || $took->system_key === 'paymob_clearing') {
            return 'paymob_clearing';
        }

        return $took->isPostable() ? $took : (Bank::leaf((int) $order->business_id, $order->bank_account_id) ?? 'bank');
    }

    /**
     * أمالُ هذا الطلب عند Paymob؟ — مدينُ بيعته الأولى «Paymob تحت التسوية».
     *
     * يسأله ردُّ الفرق بالبطاقة (`OrderCorrection::refund`): Paymob تردّ للزبون
     * من رصيدها وتُنقص به تحويلَها القادم، فالردُّ يخرج من التسوية لا من البنك.
     */
    public static function heldByPaymob(Order $order): bool
    {
        return JournalEntry::where('business_id', $order->business_id)
            ->where('sourceable_type', Order::class)
            ->where('sourceable_id', $order->id)
            ->where('source', self::SALE)
            ->whereNull('reverses_id')
            ->orderBy('id')->first()
            ?->lines()->where('debit', '>', 0)
            ->whereHas('account', fn ($q) => $q->where('system_key', 'paymob_clearing'))->exists() ?? false;
    }

    /**
     * تكلفة البضاعة المباعة في هذه الفاتورة.
     *
     * بالقاعدة نفسها التي تحتسب بها التقارير: اللقطةُ أوّلًا وبطاقةُ المنتج
     * لما بيع قبل وجودها، وتكلفةُ الإضافات معها. وقاعدتان لرقمٍ واحد تعنيان
     * دفترًا يخالف تقريره.
     *
     * ═══ والبطاقاتُ لا تُقرأ كلُّها ═══
     *
     * كانت تسحب تكلفةَ **كلّ** صنفٍ في المتجر عند كلّ بيعة — وهي لا تحتاج
     * إلا ما نقصته لقطتُه. فمتجرٌ بعشرة آلاف صنفٍ يحمل عشرة آلاف صفٍّ إلى
     * الذاكرة ليقرأ منها صفًّا واحدًا، والكاشيرُ واقفٌ ينتظر. وهو الطريق
     * المعتاد: كلُّ فاتورةٍ تمرّ من هنا.
     *
     * والأكثرُ منه: اللقطةُ تكفي في كلّ بيعةٍ عاديّة، فلا حاجة إلى استعلامٍ
     * أصلًا. ولا تُطلب البطاقاتُ إلا حين ينقص بندًا ثمنُ تكلفته — بيعةٌ
     * وقعت قبل أن يُلتقط العمود.
     *
     * @see Demo::reportSummary
     */
    public static function costOf(Order $order): float
    {
        $order->loadMissing('items.addons');

        /*
         * ═══ وصفرٌ مقصودٌ ليس صفرًا منسيًّا ═══
         *
         * السقوطُ إلى تكلفة البطاقة وُضع لطلباتٍ قديمة لم تُكتب لقطتُها —
         * فبندٌ بصفرٍ يُقرأ «لم تُسجَّل» لا «لا تكلفة له».
         *
         * وبضاعةُ البوتيك تنقض ذلك: هي أمانةٌ لم يدفع المحلُّ ثمنَها، فصفرُها
         * حقيقةٌ لا نقصان. ولو سقطت إلى بطاقتها لَكُتب لها قيدُ تكلفةٍ ثمّ
         * كُتب ثمنُها ثانيةً مصروفًا يومَ التسوية — فيُقرأ الربحُ أقلَّ ممّا
         * هو بكلّ قطعةٍ تُباع، والميزانُ متوازنٌ لا يشي بشيء.
         *
         * فما له بوتيكٌ لا يُسأل عن بطاقته — انظر `Boutiques::CONSIGNED_COST`.
         */
        /*
         * ورأيٌ واحد يُقرأ مرّتين: هنا لجلب البطاقات، وفي الحلقة لاستعمالها.
         * وشرطان متطابقان يُكتبان مرّتين يفترقان يومًا — فيُجلب ما لا يُستعمل،
         * أو — وهو الأسوأ — يُستعمل ما لم يُجلب فيُقرأ صفرًا بلا أن يُخطئ شيء.
         */
        $fallsBackToCard = fn ($i) => (float) $i->cost <= 0 && $i->boutique_id === null;

        $missing = $order->items
            ->filter($fallsBackToCard)
            ->pluck('product_id')->filter()->unique()->values()->all();

        $cards = $missing
            ? Product::where('business_id', $order->business_id)
                ->whereIn('id', $missing)->pluck('cost', 'id')
            : collect();

        $cost = 0.0;

        foreach ($order->items as $item) {
            $unit = (float) $item->cost;
            if ($fallsBackToCard($item)) {
                $unit = (float) ($cards[$item->product_id] ?? 0);
            }
            $cost += $unit * (int) $item->quantity;

            foreach ($item->addons as $addon) {
                $cost += (float) $addon->cost * (int) $addon->quantity;
            }
        }

        return $cost;
    }

    /* ------------------------------ المصروف ------------------------------ */

    public static function prepaidOn(int $businessId): bool
    {
        return AccountingPolicies::on($businessId, self::PREPAID_KEY);
    }

    /** مصروفٌ مدفوعٌ لأشهرٍ — فيُقيَّد أصلًا ويُحرَّر؟ */
    public static function isPrepaid(Expense $expense): bool
    {
        return (int) $expense->prepaid_months >= 2;
    }

    /**
     * جدولُ التحرير: المبلغُ على الأشهر من شهر الصرف، والأخيرُ يأخذ فرقَ التقريب فيُجمع المبلغُ كاملًا.
     * idempotent — الفريدُ (مصروف، شهر) يمنع التكرار.
     */
    public static function schedulePrepaid(Expense $expense): void
    {
        $n = (int) $expense->prepaid_months;
        $total = round((float) $expense->amount, 3);
        $start = Carbon::parse($expense->spent_at ?? now())->startOfMonth();
        $each = round($total / $n, 3);

        for ($i = 0; $i < $n; $i++) {
            $amount = $i === $n - 1 ? round($total - $each * ($n - 1), 3) : $each;
            \App\Models\ExpensePrepaidRelease::firstOrCreate(
                ['expense_id' => $expense->id, 'month' => $start->copy()->addMonthsNoOverflow($i)->toDateString()],
                ['business_id' => $expense->business_id, 'amount' => $amount],
            );
        }
    }

    /**
     * يحرّر ما حلّ من الأشهر: مصروفٌ مدين، «مدفوعة مقدّمًا» دائن — بتاريخ أوّل الشهر، أو اليومَ إن أُقفل.
     *
     * ولا يحرّر إلّا ما أصلُه قيدٌ حيّ: مصروفٌ حُذف أو استُعيد (فصار مصروفًا عاديًّا) تُمحى حصصُه
     * غيرُ المحرَّرة ولا يُكتب لها شيء. ويعكسه حذفُ المصروف (`unpostExpense`) كلَّه.
     *
     * @return int عددُ الحصص المحرَّرة
     */
    public static function releasePrepaid(Expense $expense, ?Carbon $upTo = null): int
    {
        $upTo = ($upTo ?? now())->copy()->startOfMonth();
        $rows = \App\Models\ExpensePrepaidRelease::where('expense_id', $expense->id)->whereNull('journal_entry_id')->orderBy('month')->get();
        if ($rows->isEmpty()) {
            return 0;
        }

        $live = self::hasPrepaidEntry($expense) && ! $expense->trashed();
        if (! $live) {
            \App\Models\ExpensePrepaidRelease::whereIn('id', $rows->pluck('id'))->delete();

            return 0;
        }

        $done = 0;
        foreach ($rows as $row) {
            if ($row->month->gt($upTo)) {
                break;
            }
            DB::transaction(function () use ($row, $expense, &$done) {
                $locked = \App\Models\ExpensePrepaidRelease::whereKey($row->id)->lockForUpdate()->first();
                if (! $locked || $locked->journal_entry_id !== null) {
                    return;
                }
                $entry = Ledger::post(
                    $expense->business_id,
                    BooksPeriod::fit(__('تحرير مصروف مقدّم: ').$expense->type.' '.$row->month->format('Y-m')),
                    [
                        ['account' => self::expenseAccount($expense->type, $expense->business_id), 'debit' => (float) $locked->amount, 'memo' => $expense->description],
                        ['account' => 'prepaid_expenses', 'credit' => (float) $locked->amount],
                    ],
                    BooksPeriod::openOr($expense->business_id, $row->month->copy()),
                    self::EXPENSE_RELEASE,
                    ExpenseScope::journalBranch($expense),
                    null,
                    $expense,
                );
                $locked->update(['journal_entry_id' => $entry->id]);
                $done++;
            });
        }

        return $done;
    }

    /** هل طلب هذا المتجر الاعترافَ بالمصروف المستحقّ قبل سداده؟ (سياسة `expense_accrual`) */
    public static function accrualOn(int $businessId): bool
    {
        return AccountingPolicies::on($businessId, self::ACCRUAL_KEY);
    }

    /** قيدُ استحقاقٍ حيٌّ لهذا المصروف؟ — يُسدَّد منه لا من نقدٍ جديد */
    public static function hasAccrual(Expense $expense): bool
    {
        return JournalEntry::where('sourceable_type', $expense::class)->where('sourceable_id', $expense->id)
            ->where('source', self::EXPENSE_ACCRUAL)->whereNull('reversed_at')->whereNull('reverses_id')->exists();
    }

    /**
     * مصروفٌ غيرُ مدفوع يُقيَّد يومَ استحقاقه: مدينٌ مصروفُه، دائنٌ «مصروفات مستحقّة».
     *
     * فيقع في شهره لا في شهر سداده. وسدادُه لاحقًا يُطفئ الدائن (`recordExpense`)
     * ولا يكتب مصروفًا ثانيًا. وبلا المفتاح لا يُستدعى، فكلُّ شيءٍ كما كان.
     */
    public static function accrueExpense(Expense $expense, ?int $userId = null): void
    {
        $amount = round((float) $expense->amount, 3);
        if ($amount <= 0 || self::hasAccrual($expense) || self::hasEntry($expense) || self::postedElsewhere($expense)) {
            return;
        }

        Ledger::post(
            $expense->business_id,
            __('مصروف مستحق: ').$expense->type,
            [
                ['account' => self::expenseAccount($expense->type, $expense->business_id), 'debit' => $amount, 'memo' => $expense->description],
                ['account' => 'accrued_expenses', 'credit' => $amount],
            ],
            Carbon::parse($expense->spent_at ?? now()),
            self::EXPENSE_ACCRUAL,
            ExpenseScope::journalBranch($expense),
            $userId,
            $expense,
        );
    }

    /**
     * قيدُ المصروف — يوم خروج المال لا يوم تسجيل الورقة.
     *
     * فاتورةٌ سُجّلت اليوم وتُدفع بعد أسبوع ليست نقدًا خرج من الدرج، ولذلك
     * يُنادى هذا عند السداد لا عند التسجيل.
     *
     * و`$at` لقيدٍ يُعاد بعد عكسه: الاستعادةُ وتغييرُ النطاق يكتبانه بتاريخ
     * ما يقابله لا بتاريخ المصروف — انظر `BooksPeriod`. ومعه كاتبُه وسببُه
     * (`$userId` و`$note`): القيدُ المعاد تصحيحٌ، ومن يقرؤه يسأل مَن ولماذا.
     */
    public static function recordExpense(Expense $expense, ?Carbon $at = null, ?int $userId = null, ?string $note = null): void
    {
        /*
         * ومصروفٌ قيدُه في مكانٍ آخر لا يُكتب له قيدٌ ثانٍ.
         *
         * الحذفُ القديم كان يُخفي مصروفَ شاشة المالية وصفَّ هالك المخزون ولا
         * يعكس قيدَيهما، فإذا استُعيد أحدهما لم يجد هذا قيدًا على المصروف
         * فكتب واحدًا — والمالُ نفسُه يخرج مرّتين في الدفتر.
         */
        $settlesAccrual = self::hasAccrual($expense);
        // ولا يُقيَّد مقدَّمًا إلّا في السداد العاديّ: استعادةُ مصروفٍ محذوف (`$at`) تُعيده مصروفًا عاديًّا
        $prepaid = $at === null && self::isPrepaid($expense) && ! $settlesAccrual && BoutiqueReturns::sheetOf($expense) === null;
        if (self::hasPaymentEntry($expense) || self::postedElsewhere($expense)) {
            return;
        }

        // وورقةُ بوتيكٍ خُفّض مستحقُّها بمرتجعٍ أو خصمٍ يُسدَّد صافيها، وما أُلغي تحصيلُه منها موقوف — انظر `BoutiqueHolds::payNow`
        $amount = BoutiqueReturns::sheetOf($expense) !== null
            ? BoutiqueHolds::payNow($expense)
            : round((float) $expense->amount, 3);
        if ($amount <= 0) {
            return;
        }

        /*
         * وورقةُ بوتيكٍ قُيّدت يومَ صدورها كُتب مصروفُها هناك ودَينُها في 2160
         * (`Boutiques::write`). فسدادُها يُطفئ الدَّين ولا يكتب المصروفَ ثانيةً —
         * وإلّا خُصمت حصّةُ البوتيك من الربح مرّتين. ويُكتب بيوم خروج المال:
         * `spent_at` يبقى يومَ الورقة، والبنكُ لا ينقص في الماضي.
         */
        $accrued = Boutiques::accrued($expense);

        Ledger::post(
            $expense->business_id,
            BooksPeriod::fit($accrued ? __('سداد تسوية بوتيك: ').$expense->reference : __('مصروف: ').$expense->type, $note),
            [
                ['account' => $accrued ? 'boutique_payable' : ($settlesAccrual ? 'accrued_expenses' : ($prepaid ? 'prepaid_expenses' : self::expenseAccount($expense->type, $expense->business_id))), 'debit' => $amount, 'memo' => $expense->description],
                ['account' => self::payingLeaf($expense), 'credit' => $amount],
            ],
            $at ?? ($accrued || $settlesAccrual ? now() : Carbon::parse($expense->spent_at ?? now())),
            self::EXPENSE,
            // فرعُ المصروف المباشر — والموزَّعُ قيدٌ واحد للنشاط لا قيدٌ لكلّ فرع
            ExpenseScope::journalBranch($expense),
            $userId,
            $expense,
        );

        // مدفوعٌ مقدّمًا: يُجدوَل ويُحرَّر ما حلّ من أشهره الآن، والباقي شهريًّا (`expenses:release-prepaid`)
        if ($prepaid) {
            self::schedulePrepaid($expense);
            self::releasePrepaid($expense->fresh());
        }
    }

    /**
     * وحذفُ المصروف كإلغاء البيعة: عكسٌ لا محو — القاعدة واحدة في الدفتر.
     *
     * و`$at` تاريخُ العكس المحاسبيّ إن اختير صراحةً (`BooksPeriod::resolve`)،
     * وإلّا فيومُه كما كان.
     */
    public static function unpostExpense(Expense $expense, ?int $userId = null, ?string $reason = null, ?Carbon $at = null): void
    {
        self::liveEntriesFor($expense)->each(
            fn (JournalEntry $e) => Ledger::reverse($e, $at, $userId, $reason)
        );
    }

    /** تاريخُ قيد المصروف الحيّ — ما يُصحَّح فعلًا، وقد يخالف `spent_at` بعد استعادة */
    public static function expenseEntryDate(Expense $expense): ?Carbon
    {
        $date = self::liveEntriesFor($expense)->min('entry_date');

        return $date ? Carbon::parse($date) : null;
    }

    /**
     * تاريخُ آخر عكسٍ لقيد هذا المصروف — أي يومُ حذفه في الدفتر.
     *
     * والاستعادةُ تُعيد القيدَ بهذا التاريخ: العكسُ وإعادتُه يتقابلان في
     * فترةٍ واحدة، ويبقى القيدُ الأصليّ في شهره كما كان.
     */
    public static function lastExpenseReversalDate(Expense $expense): ?Carbon
    {
        $date = JournalEntry::where('sourceable_type', $expense::class)
            ->where('sourceable_id', $expense->id)
            ->whereNotNull('reverses_id')
            ->orderByDesc('id')
            ->value('entry_date');

        return $date ? Carbon::parse($date) : null;
    }

    /**
     * هل كُتب لهذا المصروف قيدٌ قطّ — حيًّا أو معكوسًا؟ وهو دليلٌ لا يُمحى.
     *
     * وقيدُ مصروف شاشة المالية على حركته (`recordMovement`): محوُ المصروف
     * يمحو الحركةَ معه، ويبقى قيدُها يشير إلى لا شيء.
     */
    public static function expenseHasHistory(Expense $expense): bool
    {
        return JournalEntry::where('sourceable_type', $expense::class)
            ->where('sourceable_id', $expense->id)
            ->exists()
            || ($expense->transaction_id && Transaction::withTrashed()->whereKey($expense->transaction_id)
                ->whereNotNull('journal_entry_id')->exists())
            // وصفُّ الهالك يعرض قيدًا على حركة المخزون — هو وجهُه في المصروفات
            || $expense->method === StockLosses::EXPENSE_METHOD;
    }

    /**
     * هل قيدُ هذا المصروف يُكتب في مكانٍ آخر — حركةُ مالية أو هالكُ مخزون؟
     *
     * فلا يُبنى قيدُه من نوعه ووسيلته هنا: «قيد داخلي» ليست وسيلةً يعرفها
     * `payingAccount` فيقع على الصندوق، وقيدُ الحركة حيٌّ أصلًا.
     */
    public static function postedElsewhere(Expense $expense): bool
    {
        // ومصروفُ الراتب قيدُه قيدُ المسيرة (اعتمادًا وصرفًا) — لا قيدَ ثانيَ له من هنا
        return $expense->payroll_key !== null || $expense->method === StockLosses::EXPENSE_METHOD || self::movementEntryIsLive($expense);
    }

    /** هل قيدُ الحركة التي وُلد منها المصروفُ حيّ؟ فهو قيدُه، وإن خلا المصروفُ من قيد */
    public static function movementEntryIsLive(Expense $expense): bool
    {
        if (! $expense->transaction_id) {
            return false;
        }

        $entryId = Transaction::withTrashed()->whereKey($expense->transaction_id)->value('journal_entry_id');

        return $entryId !== null && JournalEntry::whereKey($entryId)->whereNull('reversed_at')->exists();
    }

    /**
     * ما تكتبه استعادةُ هذا المصروف في الدفتر، وبأيّ تاريخٍ يُقاس — أو لا شيء.
     *
     * يُكتب قيدٌ حين يكون مدفوعًا ولا قيدَ حيًّا له في أيّ مكان: لا عليه، ولا
     * على حركته، ولا على المخزون. وتاريخُه يومُ عكسه إن عُكس (`deletion`)،
     * وإلّا فتاريخُ صرفه: مصروفٌ لم يُقيَّد قطّ يدخل الدفترَ أوّلَ مرّة.
     *
     * وما لا يُكتب له شيءٌ لا يُسأل عن فترته: السؤالُ عن تاريخِ قيدٍ لن يُكتب
     * يطلب سببًا لا يُحفظ في أيّ مكان.
     *
     * @return array{at: Carbon, deletion: bool}|null
     */
    public static function restorePosting(Expense $expense): ?array
    {
        if (! $expense->isPaid() || self::hasEntry($expense) || self::postedElsewhere($expense)) {
            return null;
        }

        $reversal = self::lastExpenseReversalDate($expense);

        return ['at' => $reversal ?? Carbon::parse($expense->spent_at ?? now()), 'deletion' => $reversal !== null];
    }

    /**
     * مصروفٌ محذوفٌ ما زال محسوبًا في الدفتر — بقيّةُ حذفٍ قديم.
     *
     * الحذفُ قبل أن يصير يعكس القيد، والحذفُ القديم لمصروف شاشة المالية
     * ولهالك المخزون: يُخفي الصفَّ ويُبقي قيدَه حيًّا. فتقرأ الشاشةُ صفرًا
     * والدفترُ مبلغًا. ولا يُصحَّح من تلقاء نفسه — أيُّ عكسٍ تلقائيّ قيدٌ في
     * شهرٍ لم يختره أحد. يُعرض، واستعادتُه تُعيد الصفَّ إلى ما في الدفتر بلا
     * قيدٍ جديد (`restorePosting`).
     */
    public static function stillCounts(Expense $expense): bool
    {
        return self::hasEntry($expense) || self::movementEntryIsLive($expense)
            || ($expense->method === StockLosses::EXPENSE_METHOD && self::lastExpenseReversalDate($expense) === null);
    }

    /**
     * دليلُ الاسم إلى الحساب — لمن لم يختر حسابًا لنوعه.
     *
     * قائمةٌ في الكود لا تكفي وحدها: النوع يكتبه التاجر بيده، ومن كتب
     * «كهرباء» بدل «كهرباء وماء» يسقط منها. فهذه للأنواع الافتراضية التي
     * يبدأ بها كلّ متجر، والاختيار المحفوظ على النوع يسبقها.
     *
     * والرواتب ليست منها عمدًا: مسيرةُ الرواتب تُرحّل إلى «الرواتب والأجور»
     * بنفسها، فربطُ نوعٍ مكتوبٍ باليد بالحساب نفسه يجعل راتبًا واحدًا
     * يُقيَّد مرّتين. ومن كتبه هنا يريد مصروفًا نقديًّا لا مسيرة.
     */
    public const TYPE_ACCOUNTS = [
        'إيجار' => 'rent',
        'كهرباء وماء' => 'utilities',
        'تسويق' => 'marketing',
        'صيانة' => 'maintenance',
        'نقل وتوصيل' => 'transport',
        'مواد خام' => 'direct_purchases',
    ];

    /**
     * الحسابات التي يجوز للتاجر أن يربط نوع مصروفٍ بها — ولا شيء سواها.
     *
     * قائمةٌ مغلقة لا شجرةٌ مفتوحة: من يربط مصروفًا بحساب «الصندوق» أو
     * «إيراد المبيعات» يقلب قيدَه رأسًا على عقب، والدفتر يتوازن ويكذب.
     * والرواتب ليست منها — مسيرةُ الرواتب تُرحّل بنفسها.
     *
     * والاسم يُقرأ من الشجرة الافتراضية لا يُكتب هنا مرّتين.
     */
    public const EXPENSE_ACCOUNTS = [
        'rent', 'utilities', 'marketing', 'maintenance',
        'transport', 'direct_purchases', 'other_expenses',
    ];

    /**
     * خياراتُ الحساب كما تُعرض في الشاشة — مفتاحٌ واسمٌ عربيّ.
     *
     * @return list<array{key: string, label: string}>
     */
    public static function expenseAccountOptions(): array
    {
        $names = [];

        foreach (Ledger::DEFAULT_CHART as [, , , , , $children]) {
            foreach ($children as [, $name, , , $key]) {
                $names[$key] = $name;
            }
        }

        return array_map(
            fn (string $key) => ['key' => $key, 'label' => __($names[$key] ?? $key)],
            self::EXPENSE_ACCOUNTS,
        );
    }

    /**
     * حسابُ المصروف — اختيارُ التاجر أوّلًا، ثمّ اسمُ النوع، ثمّ «أخرى».
     *
     * كان يقرأ الاسم وحده ويطابقه بسطرٍ واحد، فيسقط كلّ ما عدا الإيجار في
     * «مصروفات أخرى»: دفترٌ يعرف أنّ المال خرج ولا يعرف من أيّ باب.
     *
     * والمعرّف يصل ليُسأل جدولُ الأنواع عن اختيار صاحبه — ونوعٌ لا يُعرف
     * صاحبُه يُقرأ باسمه وحده، فلا يسقط الترحيل لأجل معرّفٍ غائب.
     */
    public static function expenseAccount(?string $type, ?int $businessId = null): string
    {
        $name = trim((string) $type);

        if ($businessId !== null && $name !== '') {
            $chosen = ExpenseType::where('business_id', $businessId)
                ->where('name', $name)->value('account_key');

            if (in_array($chosen, self::EXPENSE_ACCOUNTS, true)) {
                return $chosen;
            }
        }

        return self::TYPE_ACCOUNTS[$name] ?? 'other_expenses';
    }

    public const BANK_CHOICE_KEY = 'outflow_bank_choice';

    public static function bankChoiceOn(int $businessId): bool
    {
        return AccountingPolicies::on($businessId, self::BANK_CHOICE_KEY);
    }

    /**
     * من أين خرج مالُ هذا المصروف — البنكُ الذي سمّاه صاحبُه إن سمّى.
     *
     * فارغٌ = ما كان: `payingAccount` (البنكُ الأساسيّ أو الصندوق). ومسمًّى حُذف حسابُه لا يُحوَّل
     * إلى الأساسيّ بصمت: يُرفض الترحيل برسالة، فلا يُخصم بنكٌ لم يخرج منه المال.
     *
     * @return Account|string
     */
    public static function payingLeaf(Expense $expense)
    {
        if (! $expense->bank_account_id || ! PaymentMethods::isBank($expense->method)) {
            return self::payingAccount($expense->method);
        }

        $row = \App\Models\BankAccount::where('business_id', $expense->business_id)->whereKey($expense->bank_account_id)->first();
        if (! $row) {
            throw new \RuntimeException(__('الحساب البنكي الذي خرج منه هذا المصروف لم يعد موجودًا — لا يُرحَّل إلى بنكٍ آخر بصمت. أعد تسمية الحساب أو راجع المحاسب.'));
        }

        return Bank::leaf((int) $expense->business_id, $row->id)
            ?? throw new \RuntimeException(__('البنك المختار بلا حسابٍ في الدفتر — لا يُرحَّل إلى بنكٍ آخر بصمت. راجع حسابات البنوك.'));
    }

    /** من أين خرج المال — والافتراض الصندوق. والأسماءُ من `PaymentMethods::isBank` */
    public static function payingAccount(?string $method): string
    {
        return PaymentMethods::isBank($method) ? 'bank' : 'cash';
    }

    /* ============================ الحركة المالية ============================ */

    /** الصندوق والبنك — الوجهتان الوحيدتان اللتان يُسأل عنهما التاجر */
    public const CASH = 'cash';

    public const BANK = 'bank';

    /**
     * وصفة كل حركة يدوية.
     *
     * `debit` و`credit` إمّا مفتاحٌ نظاميّ في الشجرة، وإمّا `'@side'` أي
     * «الجهة التي اختارها التاجر» — الصندوق أو البنك — وإمّا `'@expense'` أي
     * «حساب نوع المصروف» (انظر `expenseAccount`).
     *
     * `direction` اتّجاه المال كما يُكتب في `transactions.type`: «دخل» لِما
     * يدخل، و«مصروف» لِما يخرج، و«تحويل» لِما لا يدخل ولا يخرج بل ينتقل.
     *
     * `asks` سؤال الشاشة عن الجهة — و`null` يعني أنّ النوع نفسه يحدّدها.
     *
     * والتاجر لا يُسأل عن مدينٍ ودائن. يُسأل: **ماذا حدث؟** — والوصفة تترجم
     * جوابه إلى قيدٍ صحيح، فلا يعرف عن الحسابات شيئًا ويصحّ دفترُه.
     */
    public const MOVEMENTS = [
        'expense' => [
            'label' => 'مصروف',
            'hint' => 'مالٌ خرج مقابل شيءٍ للمتجر — إيجار، كهرباء، صيانة',
            'direction' => 'مصروف',
            'asks' => 'من أين خرج المال؟',
            'debit' => '@expense',
            'credit' => '@side',
        ],
        'other_income' => [
            'label' => 'دخل آخر (غير المبيعات)',
            'hint' => 'مالٌ دخل من غير البيع — تعويض، إيجار محلٍّ تملكه، فرق عملة',
            'direction' => 'دخل',
            'asks' => 'أين دخل المال؟',
            'debit' => '@side',
            'credit' => 'other_income',
        ],
        'owner_deposit' => [
            'label' => 'إيداع نقدي من المالك',
            'hint' => 'مالٌ وضعه المالك في المتجر — ليس بيعًا ولا دخلًا',
            'direction' => 'دخل',
            'asks' => 'أين وُضع المال؟',
            'debit' => '@side',
            'credit' => 'capital',
        ],
        'owner_withdrawal' => [
            'label' => 'سحب مال للمالك',
            'hint' => 'مالٌ أخذه المالك لنفسه — لا يُنقص ربح المتجر',
            'direction' => 'مصروف',
            'asks' => 'من أين أُخذ المال؟',
            'debit' => 'drawings',
            'credit' => '@side',
        ],
        'cash_to_bank' => [
            'label' => 'تحويل من الصندوق إلى البنك',
            'hint' => 'المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح',
            'direction' => 'تحويل',
            'asks' => null,
            'debit' => 'bank',
            'credit' => 'cash',
        ],
        'bank_to_cash' => [
            'label' => 'تحويل من البنك إلى الصندوق',
            'hint' => 'المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح',
            'direction' => 'تحويل',
            'asks' => null,
            'debit' => 'cash',
            'credit' => 'bank',
        ],
    ];

    /**
     * حركاتٌ يكتبها النظام عن مستنداتها — لا تُسجَّل من شاشة المالية.
     *
     * البيع تكتبه نقطة البيع. وتسجيلُه يدويًّا يعني الحدث مرّتين في الدفتر.
     */
    public const AUTOMATIC = [
        Transaction::SALE => 'مبيعات نقطة البيع',
        // والموقعُ يُسمّى باسمه: «مبيعات» واحدةٌ تجمع البابين لا تقول أيّهما يبيع
        Transaction::WEB_SALE => 'مبيعات الموقع الإلكتروني',
        // ما بقي على فاتورةٍ مدفوعة ثمّ حُصِّل — من تفاصيل الطلب (`OrderCorrection::collectBalance`)
        Transaction::ORDER_BALANCE => 'تحصيل متبقّي فاتورة',
        // تحصيلُ فاتورةِ عميلٍ لا طلبَ وراءها — يومَ القبض (`CollectionRows`)
        Transaction::CUSTOMER_COLLECTION => 'تحصيل فاتورة عميل',
        Transaction::SUPPLIER_PAYMENT => 'سداد سند مورّد',
        // وما نقص منها فرُدّ للعميل بيد الموظّف — لا استردادَ آليًّا
        Transaction::ORDER_REFUND => 'ردّ فرق فاتورة',
        // ومالُ البوتيكات — من مستنداتها (`BoutiqueMovements::cash`)
        Transaction::BOUTIQUE_SHEET => 'سداد ورقة بوتيك',
        Transaction::BOUTIQUE_PIECES => 'سداد قطع بوتيك',
        Transaction::BOUTIQUE_REFUND => 'استرداد رصيد من بوتيك',
        Transaction::BOUTIQUE_CLAIM => 'تحصيل مطالبة من بوتيك',
        Transaction::BOUTIQUE_HELD => 'سداد معلّق لبوتيك',
    ];

    /**
     * الوسيلة تتبع الجهة.
     *
     * كشف المطابقة البنكيّ يُبنى من الوسيلة لا من الحساب، فحركةٌ بنكية
     * بوسيلة «نقدي» تغيب عنه — ويظهر سطر البنك بلا ما يقابله فيُقرأ فرقًا.
     */
    public static function methodFor(string $side): string
    {
        return $side === self::BANK ? 'تحويل بنكي' : 'نقدي';
    }

    /** الوسيلة → الجهة: ما ليس نقدًا مرّ بالبنك */
    public static function sideForMethod(?string $method): string
    {
        return ($method ?? 'نقدي') === 'نقدي' ? self::CASH : self::BANK;
    }

    /** أنواع الحركة التي تُسجَّل يدويًّا — والبيع ليس منها */
    public static function manualKinds(): array
    {
        return array_keys(self::MOVEMENTS);
    }

    /**
     * ما تعرضه الشاشة: النوع وسؤاله وشرحه — بلا حسابٍ ولا طرف.
     *
     * الوصفة المحاسبية تبقى هنا ولا تُرسل: الواجهة التي تعرف الحسابات تُغري
     * بأن تختار منها، وأوّلُ اختيارٍ يكسر القاعدة التي بُني عليها هذا الباب.
     *
     * @return list<array{value: string, label: string, hint: string, asks: string|null, direction: string}>
     */
    public static function movementOptions(): array
    {
        $out = [];

        foreach (self::MOVEMENTS as $key => $m) {
            $out[] = [
                'value' => $key,
                'label' => __($m['label']),
                'hint' => __($m['hint']),
                'asks' => $m['asks'] ? __($m['asks']) : null,
                'direction' => $m['direction'],
            ];
        }

        return $out;
    }

    /** اسم النوع كما يُقرأ — والقديم الذي لا نوع له يبقى «حركة» */
    public static function label(?string $kind): string
    {
        if (isset(self::MOVEMENTS[$kind])) {
            return __(self::MOVEMENTS[$kind]['label']);
        }

        return isset(self::AUTOMATIC[$kind]) ? __(self::AUTOMATIC[$kind]) : __('حركة');
    }

    /**
     * حركةٌ يدوية من شاشة المالية: صفٌّ في الحركة وقيدٌ في الدفتر معًا.
     *
     * وكان الباب القديم يكتب الصفّ ولا يكتب القيد — أي حركةً ماليةً لا
     * يقابلها شيءٌ في دفتر الأستاذ، وهو بالضبط ما تمنعه المحاسبة المزدوجة.
     *
     * `$data`: kind, amount, side (cash|bank)، واختياريًّا description،
     * occurred_at، branch_id، client_uuid، expense_type.
     *
     * @throws \RuntimeException إن اختلّ الترحيل — والمعاملة كلّها تسقط معه
     */
    public static function recordMovement(int $businessId, array $data, ?int $userId = null, ?string $employee = null): Transaction
    {
        $kind = $data['kind'] ?? '';
        $recipe = self::MOVEMENTS[$kind] ?? throw new \RuntimeException(__('نوع حركةٍ غير معروف'));

        $amount = round((float) ($data['amount'] ?? 0), 3);

        // حركةٌ بصفر لا تعني شيئًا: صفٌّ في الدفتر لا يغيّر رصيدًا ولا يُصحَّح
        if ($amount < 0.001) {
            throw new \RuntimeException(__('المبلغ يجب أن يكون أكبر من صفر'));
        }

        $side = $recipe['asks'] === null ? null : ($data['side'] ?? self::CASH);
        $occurredAt = ! empty($data['occurred_at']) ? Carbon::parse($data['occurred_at']) : now();

        // الوسيلة تتبع الجهة، والتحويل يُنسب إلى البنك: هو طرفُه المُطابَق
        $method = self::methodFor($side ?? self::BANK);

        $description = trim((string) ($data['description'] ?? '')) ?: self::label($kind);

        /*
         * والشجرة تُستدرك قبل الترحيل.
         *
         * متجرٌ بُنيت شجرتُه قبل أن يدخلها «مسحوبات المالك» لا حساب له، فأوّلُ
         * سحبٍ يُسجّله صاحبُه يُردّ بـ«حسابٌ غير موجود في الشجرة: drawings» —
         * رسالةٌ لا يفهمها من سجّل، وليست خطأه.
         */
        Ledger::ensureSystemAccounts($businessId);

        /*
         * بصمةُ ما أُرسل — للمصروف وحدَه: معرّفٌ يعود ببصمةٍ أخرى عمليّةٌ أخرى فيُردّ، وببصمته نفسِها إعادةٌ تُردّ بلا كتابة.
         * وبقيّةُ الأنواع (إيداع، سحب، تحويل…) تبقى كما كانت: معرّفُها يردّ الأولى بلا بصمةٍ ولا وسم.
         */
        $fingerprint = $kind === 'expense' && ! empty($data['client_uuid'])
            ? self::movementFingerprint($businessId, $kind, $amount, $side, $description, $data, $userId)
            : null;

        /*
         * `Contention::attemptOr`: الكتابةُ في نقطة حفظٍ فيرجع انتهاكُ الفهرس وحدَه ولا تموت المعاملةُ المحيطة على PostgreSQL،
         * ثمّ يُسأل `$collided` بعد الرجوع — فما حولها حيّ.
         */
        return Contention::attemptOr(
            fn () => self::writeMovement($businessId, $kind, $recipe, $amount, $side, $occurredAt, $method, $description, $data, $userId, $employee, $fingerprint),
            function (\Illuminate\Database\UniqueConstraintViolationException $e) use ($fingerprint, $businessId, $data) {
                $earlier = $fingerprint === null ? null : self::expenseOf($businessId, (string) $data['client_uuid']);

                if ($earlier === null || $earlier->transaction === null) {
                    throw $e;
                }

                return self::replayedMovement($earlier->transaction, $fingerprint, $earlier);
            },
        );
    }

    /** @param  array<string, mixed>  $data */
    private static function movementFingerprint(int $businessId, string $kind, float $amount, ?string $side, string $description, array $data, ?int $userId): string
    {
        return hash('sha256', json_encode([
            'business' => $businessId, 'kind' => $kind, 'amount' => Baisa::of($amount), 'side' => $side,
            'description' => $description, 'expense_type' => trim((string) ($data['expense_type'] ?? '')),
            'occurred_at' => trim((string) ($data['occurred_at'] ?? '')), 'branch' => $data['branch_id'] ?? null, 'user' => $userId,
        ], JSON_UNESCAPED_UNICODE));
    }

    /** مصروفُ هذا المعرّف في هذا المتجر — ولو حُذف (حذفُه يعني أنّ الطلب نُفِّذ) */
    private static function expenseOf(int $businessId, string $key): ?Expense
    {
        return Expense::withTrashed()->where('business_id', $businessId)->where('request_key', $key)->first();
    }

    /** ردُّ الإعادة: الحركةُ المكتوبةُ موسومةً `replayed` — أو رفضٌ إن اختلفت البصمة */
    private static function replayedMovement(Transaction $existing, string $fingerprint, ?Expense $expense): Transaction
    {
        $expense ??= Expense::withTrashed()->where('transaction_id', $existing->id)->first();

        if ($existing->kind !== 'expense'
            || ($expense?->request_fingerprint !== null && $expense !== null && ! hash_equals($expense->request_fingerprint, $fingerprint))) {
            throw new \RuntimeException(__('معرّف هذه الحركة استُعمل لحركةٍ بتفاصيل أخرى — لم يُكتب شيء. افتح النموذج من جديد.'));
        }

        $existing->replayed = true;

        return $existing;
    }

    private static function writeMovement(
        int $businessId, string $kind, array $recipe, float $amount, ?string $side, Carbon $occurredAt,
        string $method, string $description, array $data, ?int $userId, ?string $employee, ?string $fingerprint,
    ): Transaction {
        return DB::transaction(function () use (
            $businessId, $kind, $recipe, $amount, $side, $occurredAt, $method,
            $description, $data, $userId, $employee, $fingerprint
        ) {
            /*
             * التكرار يُمنع بالمعرّف الذي يولّده المتصفّح.
             *
             * ضغطتان على «حفظ»، أو إعادةُ إرسالٍ بعد انقطاع، تكتبان الحركة
             * مرّتين — والمال لا يخرج مرّتين. والفحص داخل المعاملة لا قبلها:
             * طلبان متزامنان يمرّان من فحصٍ خارجها كلاهما.
             */
            /*
             * المتجرُ قبل أوّل كتابة: الحركةُ تُدرَج (قفلُ مشاركةٍ على المتجر) ثمّ يطلب `Ledger::post` قفلَه
             * كاملًا — حركتان في اللحظة نفسها تسقط إحداهما (40P01). ومرجعا TRX وEXP يُحسبان تحته.
             */
            Business::whereKey($businessId)->lockForUpdate()->first();

            if (! empty($data['client_uuid'])) {
                $existing = Transaction::where('business_id', $businessId)
                    ->where('client_uuid', $data['client_uuid'])->lockForUpdate()->first();

                if ($existing) {
                    return self::replayedExpenseOrRefuse($existing, $fingerprint);
                }
            }

            // ومصروفٌ من هذا الباب كمصروف شاشته: قد يغطّي سندات مورّدين سُجّلت — تحت القفل وبعد سؤال الإعادة (`SupplierBillOverlap`)
            $acknowledged = $kind === 'expense'
                ? SupplierBillOverlap::clearExpense($businessId, trim((string) ($data['expense_type'] ?? '')), $amount, $occurredAt,
                    $userId ? User::find($userId) : null, $data['overlap'] ?? null)
                : null;

            $transaction = Transaction::create([
                'business_id' => $businessId,
                'branch_id' => $data['branch_id'] ?? null,
                'reference' => Transaction::nextReference($businessId),
                'client_uuid' => $data['client_uuid'] ?? null,
                'description' => $description,
                'method' => $method,
                'type' => $recipe['direction'],
                'kind' => $kind,
                'amount' => $amount,
                'employee_name' => $employee,
                'occurred_at' => $occurredAt,
            ]);

            /*
             * المصروف اليدويّ يظهر في شاشة المصروفات أيضًا.
             *
             * وإلا صار للمصروف بابان: ما يُسجَّل هنا لا يُرى هناك، والتاجر
             * يقرأ «مصروفات الشهر» ناقصةً بلا أن يقول شيءٌ لماذا.
             */
            if ($kind === 'expense') {
                self::expenseFor($transaction, $data, $employee, $fingerprint, $acknowledged);
            }

            self::postMovement($transaction, $recipe, $side, $userId, $data['expense_type'] ?? null);

            return $transaction->fresh();
        });
    }

    /**
     * ترحيل حركةٍ إلى دفتر الأستاذ وربطُها بقيدها.
     *
     * ولا تُرحَّل مرّتين: الحركة التي تحمل قيدًا مرحَّلًا تُترك كما هي.
     */
    private static function postMovement(
        Transaction $transaction,
        array $recipe,
        ?string $side,
        ?int $userId,
        ?string $expenseType = null,
    ): void {
        if ($transaction->journal_entry_id && JournalEntry::whereKey($transaction->journal_entry_id)->exists()) {
            return;
        }

        /*
         * و«@expense» يُحلّ بـ`expenseAccount` نفسها التي تقرأ منها شاشةُ
         * المصروفات: المصروفُ الواحد لا يقع في حسابين لأنّه دخل من بابين.
         */
        $resolve = fn (string $key) => match ($key) {
            '@side' => $side ?? self::CASH,
            '@expense' => self::expenseAccount($expenseType, $transaction->business_id),
            default => $key,
        };

        $entry = Ledger::post(
            $transaction->business_id,
            $transaction->description,
            [
                ['account' => $resolve($recipe['debit']), 'debit' => (float) $transaction->amount],
                ['account' => $resolve($recipe['credit']), 'credit' => (float) $transaction->amount],
            ],
            Carbon::parse($transaction->occurred_at),
            mb_substr(self::label($transaction->kind), 0, 30),
            $transaction->branch_id,
            $userId,
            $transaction,
        );

        $transaction->update(['journal_entry_id' => $entry->id]);
    }

    /**
     * معرّفٌ وُجدت به حركةٌ في المتجر وطلبُه الآن مصروف: إعادةٌ بالبصمة نفسِها تُردّ، وبغيرها أو لحركةٍ ليست مصروفًا تُرفض.
     * (ومن ليس طلبُه مصروفًا يمرّ من الباب الأعلى كما كان.)
     */
    private static function replayedExpenseOrRefuse(Transaction $existing, ?string $fingerprint): Transaction
    {
        if ($fingerprint === null) {
            return $existing;
        }

        return self::replayedMovement($existing, $fingerprint, null);
    }

    /** صفّ المصروف المقابل لحركةٍ من شاشة المالية */
    private static function expenseFor(Transaction $transaction, array $data, ?string $employee, ?string $fingerprint = null, ?array $acknowledged = null): void
    {
        $expense = Expense::create([
            'overlap_ack' => $acknowledged,
            'business_id' => $transaction->business_id,
            'reference' => self::nextExpenseReference($transaction->business_id),
            'type' => trim((string) ($data['expense_type'] ?? '')) ?: __('مصروف عام'),
            'description' => $transaction->description,
            'amount' => $transaction->amount,
            'method' => $transaction->method,
            'employee_name' => $employee,
            'spent_at' => Carbon::parse($transaction->occurred_at)->toDateString(),
            'transaction_id' => $transaction->id,
            // مفتاحُ المحاولة وبصمتُها على المصروف نفسِه: فهرسُه الفريد (متجر، مفتاح) خطُّ الدفاع الأخير — وللمصروف وحدَه
            'request_key' => $fingerprint === null ? null : $data['client_uuid'],
            'request_fingerprint' => $fingerprint,
            /*
             * وفرعُ الحركة فرعُ المصروف.
             *
             * كان يُنسى هنا: الحركةُ وقيدُها يحملان الفرع والمصروفُ بلا فرع، فيقع
             * إيجارُ فرع صحار على النشاط كلِّه في تقرير صافي الربح.
             */
            'branch_id' => $transaction->branch_id,
        ]);

        if ($acknowledged !== null) {
            SupplierBillOverlap::log('المصروف '.$expense->reference, $acknowledged, $expense);
        }
    }

    /**
     * مرجعُ المصروف التالي — بالصيغة نفسها التي تكتبها شاشة المصروفات.
     *
     * وصفٌّ بلا مرجعٍ يظهر هناك بخانةٍ فارغة، فيُقرأ ناقصًا ولا يُبحث عنه.
     */
    private static function nextExpenseReference(int $businessId): string
    {
        // والمحذوفُ يُعدّ — انظر `ExpenseController::nextReference`
        $last = Expense::withTrashed()->where('business_id', $businessId)->whereNotNull('reference')
            ->orderByDesc('id')->value('reference');

        return 'EXP-'.(($last && preg_match('/(\d+)$/', $last, $m)) ? ((int) $m[1] + 1) : 1001);
    }

    /* ------------------------------ أدوات ------------------------------ */

    /**
     * قيودُ المستند الحيّة — ما لم يُعكس منها، ولا العكسُ نفسه.
     *
     * والعكسُ يُستثنى صراحةً: هو معلَّقٌ بالمستند نفسه (يحمل `sourceable`
     * الأصل ليُقرأ تاريخُه من مكانٍ واحد)، فلو عُدّ حيًّا لعكسه نداءٌ ثانٍ
     * فعاد الرصيد إلى ما قبل الإلغاء.
     *
     * ومعلنةٌ لأنّ غيرَ هذا الصنف يسأل السؤال نفسه — `Bank::syncOpening`
     * تسأله عن قيد الرصيد الافتتاحيّ. وسؤالٌ واحدٌ له قارئان يفترقان يوم
     * يُبدَّل أحدهما، فيبقى قيدٌ معكوسٌ محسوبًا حيًّا عند أحدهما دون الآخر.
     *
     * وبترتيب الرقم: من يعكسها (`unpostSale` وأخواتها) يعكسها بالترتيب الذي
     * تُقرأ به، فيأخذ كلُّ عكسٍ رقمَه من التسلسل بترتيب أصله. وبلا ترتيبٍ
     * تعيد PostgreSQL الصفوفَ بترتيب تخزينها، فيتبدّل رقما عكسَي المبيعات
     * والتكلفة بين مرّةٍ وأخرى والمبالغُ هي هي.
     */
    public static function liveEntriesFor($model)
    {
        return JournalEntry::where('sourceable_type', $model::class)
            ->where('sourceable_id', $model->id)
            ->whereNull('reversed_at')
            ->whereNull('reverses_id')
            // قيودُ حصص البوتيك يومَ البيع لكلّ بندٍ دورةُ حياةٍ مستقلّة (`BoutiqueSaleAccrual`): لا يعكسها عكسُ البيعة كلِّها ولا تمنع إعادةَ ترحيلها
            ->when($model instanceof Order, fn ($q) => $q->where('source', '<>', BoutiqueSaleAccrual::SOURCE))
            ->orderBy('id')
            ->get();
    }

    /**
     * هل للمستند قيدٌ حيّ؟
     *
     * ولا يُسأل عن أيّ قيد: بيعةٌ أُلغيت لها قيدان — أصلٌ معكوس وعكسُه —
     * فلو كان وجودُهما مانعًا لما استطاع أمرُ الاستدراك ولا التصحيح أن
     * يُرحّل من جديد، وبقيت البيعة المصحَّحة خارج الدفتر إلى الأبد.
     */
    private static function hasEntry($model): bool
    {
        return self::liveEntriesFor($model)->isNotEmpty();
    }

    /** قيدُ دفعٍ حيٌّ مدينُه «مدفوعة مقدّمًا» — وحدَه ما يجوز التحريرُ منه */
    private static function hasPrepaidEntry(Expense $expense): bool
    {
        $ids = self::liveEntriesFor($expense)->whereNotIn('source', [self::EXPENSE_ACCRUAL, self::EXPENSE_RELEASE])->pluck('id');
        if ($ids->isEmpty()) {
            return false;
        }

        return \App\Models\JournalLine::whereIn('journal_entry_id', $ids)->where('debit', '>', 0)
            ->whereHas('account', fn ($q) => $q->where('system_key', 'prepaid_expenses'))->exists();
    }

    /** قيدُ دفعٍ حيّ للمصروف — لا قيدُ استحقاقه (`accrueExpense`)، فهذا ليس خروجَ مال */
    private static function hasPaymentEntry(Expense $expense): bool
    {
        return self::liveEntriesFor($expense)->whereNotIn('source', [self::EXPENSE_ACCRUAL, self::EXPENSE_RELEASE])->isNotEmpty();
    }
}
