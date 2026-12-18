<?php

namespace App\Support;

use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\Facades\Cache;

/**
 * «هل تغيّر شيءٌ في متجري منذ آخر مرّة؟» — ختمٌ رخيصٌ يسأله كلُّ تبويبٍ مفتوح.
 *
 * ═══ لمَ ═══
 *
 * صفحاتُ البطاقات تُستطلع كلَّ ١٥–٣٠ ثانية (`useLiveRefresh`). وإعادةُ حساب الصفحة
 * كلّها في كلّ دورة — لكلّ تبويبٍ ولكلّ تاجر — ضغطٌ على قاعدة البيانات لا يُغيّر رقمًا
 * في أغلب الدورات. فالتبويبُ يسأل هذا الختمَ أوّلًا (قراءتان من الكاش، بلا استعلام
 * بيانات)، ولا يعيد الحساب إلّا حين يتغيّر — أو حين تعبر الفترةُ حدَّها.
 *
 * ═══ ما يحرّكه: كلُّ كتابة، لا البيعُ وحده ═══
 *
 * لا قائمةَ بالجداول المؤثّرة تُنسى منها واحدة: كلُّ `insert`/`update`/`delete` في
 * طلبٍ يحرّك ختمَ متجر صاحبه — بيعٌ، تحصيلٌ، مصروفٌ، قيدٌ، تعديلُ مخزون، راتبٌ،
 * ومن Eloquent أو من استعلامٍ مباشر سواء. وما لا يمسّ رقمًا في بطاقة يُستثنى
 * بالاسم (`QUIET`): الجلساتُ والكاشُ والطوابيرُ ونبضاتُ الأجهزة والمحادثات —
 * وإلّا صارت نبضةُ جهاز نقطة البيع كلَّ ثوانٍ إعادةَ حسابٍ لكلّ تبويب.
 *
 * وما لا يُعرف متجرُه (طلبُ الموقع من زائر، ردُّ بوّابة الدفع، مهمّةٌ في الطابور)
 * يحرّك الختمَ العامّ إن مسّ بيعًا أو مالًا أو مخزونًا (`GLOBAL_LOUD`)، فتتحدّث كلُّ المتاجر مرّة — أسلمُ من أن يُنسى بيعُ موقعٍ.
 *
 * ═══ ولا أثرَ على الطلب نفسه ═══
 *
 * يُعلَّم المتجرُ «متغيّرًا» أثناء الطلب ويُكتب الختمُ مرّةً واحدة عند انتهائه
 * (`flush` في `terminating`) — لا كتابةَ كاشٍ لكلّ استعلام. والكتابةُ التي تُلغى
 * بالتراجع (rollback) تحرّكه أيضًا: تحديثٌ زائدٌ لا يضرّ، وتحديثٌ ناقصٌ يضرّ.
 *
 * والختمُ رقمٌ معتم لا يحمل بيانات: لا يقول ماذا تغيّر ولا كم.
 */
final class LiveStamp
{
    /** جداولُ لا تمسّ رقمًا في بطاقة — كتابتُها لا تحرّك الختم */
    public const QUIET = [
        'sessions', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs',
        'password_reset_tokens', 'password_recovery_challenges', 'password_recovery_otps', 'personal_access_tokens',
        'notification_states', 'dismissed_notifications',
        'pos_devices', 'pos_peripherals', 'print_jobs',
        'customer_portal_sessions',
        'support_conversations', 'support_messages', 'support_reads', 'support_attachments',
        'crm_reads', 'crm_messages', 'crm_notes', 'crm_tasks', 'crm_stage_events', 'crm_attachments', 'crm_ai_feedback', 'crm_website_inquiry_reads',
        'whatsapp_chat_reads', 'whatsapp_chat_messages', 'whatsapp_chat_attachments', 'whatsapp_chats',
        'whatsapp_inbound_messages', 'whatsapp_messages', 'whatsapp_contacts', 'whatsapp_order_sessions',
        'instagram_events',
    ];

    /**
     * وما لا يُعرف متجرُه (زائرُ المتجر الإلكترونيّ، ردُّ بوّابة الدفع، مهمّةُ الطابور، أمرُ
     * الجدولة) يحرّك الختمَ العامّ — فيتحدّث كلُّ تبويبٍ لكلّ تاجر. فلا يحرّكه إلّا ما يمسّ
     * رقمًا في بطاقة: البيعُ والتحصيلُ والقيدُ والمصروفُ والراتبُ والمخزون. وأوامرُ الجدولة
     * الدوريّة (حملاتُ واتساب كلَّ دقيقة، تحسينُ الصور، مزامنةُ القوالب) وكتاباتُ الزائر
     * العابرة لا تحرّكه — وإلّا صار الختمُ لا يُصفّي شيئًا.
     */
    public const GLOBAL_LOUD = [
        'orders', 'order_items', 'order_edits', 'store_payment_intents',
        'customer_invoices', 'customer_invoice_items', 'customer_invoice_orders',
        'customer_payments', 'customer_payment_allocations', 'customer_payment_links',
        'customer_credit_notes', 'customer_debit_notes', 'customers', 'point_transactions', 'coupon_redemptions',
        'transactions', 'journal_entries', 'journal_lines',
        'expenses', 'expense_prepaid_releases', 'payroll_runs', 'payroll_lines', 'payroll_payments',
        'branch_stocks', 'inventory_movements', 'stock_adjustments',
        'supplier_invoices', 'purchase_orders', 'boutique_settlements', 'boutique_invoice_lines', 'paymob_settlements',
    ];

    private const PREFIX = 'live-stamp:';

    /** @var array<int, true> متاجرُ كتبت في هذا الطلب — `0` لما لا يُعرف متجرُه */
    private static array $dirty = [];

    private static bool $flushing = false;

    /** مستمعُ `DB::listen` — يعلّم المتجرَ متغيّرًا إن كانت كتابةً في جدولٍ غير هادئ */
    public static function observe(QueryExecuted $query): void
    {
        if (self::$flushing) {
            return;
        }

        $table = self::writtenTable($query->sql);
        if ($table === null || in_array($table, self::QUIET, true)) {
            return;
        }

        $bid = self::businessId();
        if ($bid === 0 && ! in_array($table, self::GLOBAL_LOUD, true)) {
            return;
        }

        // ويُكتب الختمُ عند انتهاء الطلب أو الأمر (`terminating`) أو المهمّة (`Queue::after`) — انظر `AppServiceProvider`
        self::$dirty[$bid] = true;
    }

    /** اسمُ الجدول المكتوب فيه — أو `null` لقراءة */
    public static function writtenTable(string $sql): ?string
    {
        if (preg_match('/^\s*(?:insert\s+(?:or\s+\w+\s+)?into|update|delete\s+from)\s+[`"\[]?(\w+)/i', $sql, $m)) {
            return strtolower($m[1]);
        }

        return null;
    }

    /** يكتب ختمَ كلِّ متجرٍ كتب في هذا الطلب — مرّةً واحدة */
    public static function flush(): void
    {
        if (self::$dirty === []) {
            return;
        }

        $dirty = array_keys(self::$dirty);
        self::$dirty = [];
        self::$flushing = true;

        try {
            $value = self::fresh();
            foreach ($dirty as $bid) {
                Cache::forever(self::PREFIX.$bid, $value);
            }
        } catch (\Throwable $e) {
            // كاشٌ معطّل لا يُسقط طلبًا كتب بنجاح — يبقى التحديثُ الدوريُّ الآمن كلَّ بضع دقائق
            report($e);
        } finally {
            self::$flushing = false;
        }
    }

    /** يحرّك ختمَ متجرٍ صراحةً */
    public static function touch(int $businessId): void
    {
        self::$dirty[$businessId] = true;
        self::flush();
    }

    /** ختمُ متجرٍ كما يقرؤه التبويب: ختمُه وختمُ ما لا يُعرف متجرُه */
    public static function current(int $businessId): string
    {
        try {
            $values = Cache::many([self::PREFIX.$businessId, self::PREFIX.'0']);
        } catch (\Throwable) {
            return '0.0';
        }

        return ($values[self::PREFIX.$businessId] ?? '0').'.'.($values[self::PREFIX.'0'] ?? '0');
    }

    /**
     * هل كُتب في هذا المتجر شيءٌ لم يبلغ ختمَه بعد؟
     *
     * الختمُ يُكتب عند انتهاء الطلب، فما يُحفظ بمفتاحه في أثناء طلبٍ كتب لتوّه يُحفظ بختمٍ
     * قديم. من يحفظ بالختم يسأل هنا أوّلًا، فإن كان في الطريق كتابةٌ حسب من جديد ولم يحفظ.
     */
    public static function pending(int $businessId): bool
    {
        return isset(self::$dirty[$businessId]) || isset(self::$dirty[0]);
    }

    /** ما يُرسل مع كلّ صفحة ونبضة: الختمُ ووقتُ الخادم (لآخر تحديث، ولفرق الساعة) */
    public static function payload(int $businessId): array
    {
        return [
            'v' => self::current($businessId),
            'at' => now()->format('H:i:s'),
            'now' => now()->toIso8601String(),
            // منتصفُ الليل التالي بتوقيت المتجر: حدُّ «اليوم» لصفحةٍ لا فترةَ لها (المتأخّرُ، عملاءُ الشهر، تاريخُ اليوم)
            'midnight' => now()->addDay()->startOfDay()->toIso8601String(),
        ];
    }

    private static function businessId(): int
    {
        try {
            return (int) (auth()->user()?->business_id ?? 0);
        } catch (\Throwable) {
            return 0;
        }
    }

    /** قيمةٌ تتغيّر في كلّ كتابة — وقتٌ بالميكروثانية وذيلٌ عشوائيّ لكتابتين في اللحظة نفسها */
    private static function fresh(): string
    {
        return str_replace('.', '', sprintf('%.6F', microtime(true))).random_int(100, 999);
    }

    /** للاختبارات */
    public static function reset(): void
    {
        self::$dirty = [];
        self::$flushing = false;
    }
}
