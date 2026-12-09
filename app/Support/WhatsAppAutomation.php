<?php

namespace App\Support;

use App\Jobs\SendWhatsAppMessage;
use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoicePreparation;
use App\Models\CustomerPaymentLink;
use App\Models\Order;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppMessage;
use App\Models\WhatsAppOrderSession;
use App\Models\WhatsAppTemplateMapping;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;

/**
 * القرار كلّه هنا — لا في متحكّم ولا في شاشة.
 *
 * تسع عشرة إجابةً تسبق كلّ رسالة: هل واتساب مفعَّل في المنصّة؟ في المتجر؟
 * هل هذا الحدث مُطفأ؟ من أيّ رقمٍ يُرسل؟ أهناك وصلةٌ صالحة؟ أهناك قالب؟
 * أهناك رقم زبون؟ أبقيت حصّة؟ أسبق أن أُرسلت؟
 *
 * ولو وُزّعت هذه على مواضع الاستدعاء لَافترقت: المتحكّم الذي يُضاف غدًا
 * يتذكّر ستًّا وينسى ثلاثًا، فيرسل ما لا يجوز أو يمتنع عمّا يجوز. وهذا صنفٌ
 * من العطب لا يظهر في اختبار: كلّ مسارٍ وحده يبدو سليمًا.
 *
 * ولا يُرسل من هنا شيء: يُكتب صفٌّ ويُدفع إلى الطابور. البيعُ لا ينتظر ميتا،
 * والزبون واقفٌ عند الصندوق.
 */
class WhatsAppAutomation
{
    /**
     * حدثٌ وقع على طلب — يُقرَّر ويُقيَّد.
     *
     * ولا يرفع استثناءً أبدًا. مصدرُ ندائه حفظُ طلبٍ أو بيعةٌ عند الصندوق،
     * وخطأٌ في إشعارٍ لا يجوز أن يُسقط بيعة. فما لا يُفهَم يُبتلع ويُبلَّغ
     * عنه في السجلّ.
     */
    public static function handle(Order $order, string $event): ?WhatsAppMessage
    {
        try {
            return self::decide($order, $event);
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    private static function decide(Order $order, string $event): ?WhatsAppMessage
    {
        if (! in_array($event, WhatsAppEvent::ALL, true)) {
            return null;
        }

        $business = Business::find($order->business_id);

        if (! $business) {
            return null;
        }

        // RIBBON لا يخرج منه إلا أحداث سعود الأربعة، ولو بقي إعدادٌ قديمٌ مشعَلًا.
        if (! WhatsAppEvent::allowedForBusiness((int) $business->id, $event)) {
            return null;
        }

        /*
         * ما يُمنع قبل أن يُكتب له صفّ.
         *
         * متجرٌ لم يفعّل واتساب أصلًا لا يُكتب له سجلٌّ عند كلّ حالةِ طلب:
         * ألفُ صفٍّ في الشهر تقول جميعًا «مُطفأ» ليست سجلًّا — هي ضجيجٌ يُخفي
         * الأسباب التي تُقرأ.
         */
        if (WhatsAppFeature::blockReason($business) !== null) {
            return null;
        }

        $mode = WhatsAppFeature::effectiveMode($business);
        $dedupe = self::dedupeKey($business->id, $order->id, $event);

        // الحدث مُطفأ في إعدادات المتجر — قرارُ التاجر، لا يُقيَّد عطلًا
        if (! self::eventEnabled($business->id, $event)) {
            return null;
        }

        $phone = WhatsAppRecipient::forOrder($order);
        $connection = WhatsAppConnections::resolve($business);
        $template = WhatsAppTemplates::resolve($business, $event, $mode, $order->customer?->language);

        $base = [
            'business_id' => $business->id,
            'order_id' => $order->id,
            'customer_id' => $order->customer_id,
            'whatsapp_connection_id' => $connection?->id,
            // الرقمُ الذي ستخرج منه — للقراءة في «محادثات واتساب» لا للقرار
            'sender_phone_number_id' => $connection?->phone_number_id,
            'source_mode' => $mode,
            'event_type' => $event,
            'direction' => 'outbound',
            'recipient_phone' => $phone,
            'template_name' => $template?->template_name,
            // وبلغة الزبون إن اعتُمد القالبُ بها — انظر `languageFor`
            'language_code' => $template?->languageFor($order->customer?->language),
            'dedupe_key' => $dedupe,
        ];

        // ما يُقيَّد ممتنعًا: له سببٌ يُقرأ، ولا يستهلك حصّة
        $skip = match (true) {
            $phone === null => WhatsAppStatus::SKIP_NO_RECIPIENT,
            $connection === null => WhatsAppConnections::whyNone($business),
            $template === null => WhatsAppStatus::SKIP_NO_TEMPLATE,
            default => null,
        };

        if ($skip !== null) {
            return self::record($base + [
                'status' => WhatsAppStatus::SKIPPED,
                'error_code' => $skip,
                'quota_consumed' => false,
            ]);
        }

        $message = self::record($base + [
            'status' => WhatsAppStatus::QUEUED,
            'quota_consumed' => false,
            'queued_at' => now(),
        ]);

        // صفٌّ موجودٌ سلفًا: الحدث نفسه وصل مرّتين — لا يُدفع إلى الطابور ثانيةً
        if ($message === null) {
            return null;
        }

        SendWhatsAppMessage::dispatch($message->id)->onQueue((string) config('whatsapp.queue', 'whatsapp'));

        return $message;
    }

    /**
     * تذكيرُ سدادِ فاتورةٍ — بالمسار نفسه لا بمسارٍ ثانٍ.
     *
     * ولم يُبنَ موصلٌ آخر للمزوّد: الحصّةُ والاتصالُ والقوالبُ وطابورُ الإرسال
     * وسجلُّ الرسائل كلُّها هي هي. والمختلفُ أنّ المرسَل إليه عميلُ فاتورةٍ لا
     * زبونُ طلب، فالطلبُ فارغٌ في الصفّ — وعمودُه يقبل الفراغ أصلًا.
     *
     * ومفتاحُ منع التكرار المتجرُ والفاتورةُ والحدث: فاتورةٌ تأخّرت شهرًا لا
     * تُرسِل ثلاثين تذكيرًا. والتاجرُ الذي يريد إلحاحًا يضغط الزرّ بيده.
     */
    public static function handleInvoice(CustomerInvoice $invoice, string $event): ?WhatsAppMessage
    {
        try {
            return self::decideInvoice($invoice, $event);
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    /**
     * إرسالُ فاتورةٍ بضغطة التاجر — بالمسار نفسِه وبسجلّه، لا بمسارٍ ثانٍ.
     *
     * ما يُقرَّر قبل أيّ صفّ: `InvoiceWhatsAppSend::unavailable` — فما لا يجوز لا يُكتب
     * «لم تُرسَل» في السجلّ بل يُقال للتاجر لماذا. وما يجوز يُكتب مرّةً: تحت قفلٍ،
     * وبمفتاحٍ مرقَّمٍ بعدد محاولات هذه الفاتورة — فالضغطةُ المكرّرةُ ترى رسالةً
     * مُدرَجةً أو خرجت قبل دقائق فتعيدها ولا تُنشئ ثانية، وفاتورةٌ فشل إرسالُها
     * تُعاد بمفتاحٍ جديد لا يصطدم بالفاشل.
     *
     * @return array{state: string, message: ?WhatsAppMessage, code: ?string} الحال: queued | duplicate | unavailable | busy | failed
     */
    public static function sendInvoiceNow(CustomerInvoice $invoice): array
    {
        $code = InvoiceWhatsAppSend::unavailable($invoice);

        if ($code !== null) {
            return ['state' => 'unavailable', 'message' => null, 'code' => $code];
        }

        $lock = Cache::lock('wa-inv-send:'.$invoice->business_id.':'.$invoice->id, 15);

        try {
            if (! $lock->block(5)) {
                return ['state' => 'busy', 'message' => null, 'code' => null];
            }
        } catch (LockTimeoutException) {
            return ['state' => 'busy', 'message' => null, 'code' => null];
        }

        try {
            $recent = InvoiceWhatsAppSend::recent($invoice);

            if ($recent !== null) {
                return ['state' => 'duplicate', 'message' => $recent, 'code' => null];
            }

            $attempt = WhatsAppMessage::where('business_id', $invoice->business_id)
                ->where('customer_invoice_id', $invoice->id)
                ->where('event_type', WhatsAppEvent::INVOICE_SEND)->count() + 1;

            $message = self::decideInvoice(
                $invoice,
                WhatsAppEvent::INVOICE_SEND,
                'inv:'.$invoice->business_id.':'.$invoice->id.':'.WhatsAppEvent::INVOICE_SEND.':'.$attempt,
            );

            return $message !== null && $message->status === WhatsAppStatus::QUEUED
                ? ['state' => 'queued', 'message' => $message, 'code' => null]
                : ['state' => 'failed', 'message' => $message, 'code' => $message?->error_code];
        } catch (\Throwable $e) {
            report($e);

            return ['state' => 'failed', 'message' => null, 'code' => null];
        } finally {
            $lock->release();
        }
    }

    /**
     * فاتورةٌ دُفعت برابط دفع — تُرسَل إلى من دفعها، ملفًّا مرفقًا.
     *
     * Paymob لا تُعيد العميلَ إلى صفحتنا بعد الدفع من رابط (QuickLink بلا
     * عنوان عودة)، فيبقى على صفحة نجاحها ولا ورقةَ في يده. فتصله فاتورتُه
     * على واتساب لحظةَ يثبت الدفع — بالطريق نفسه الذي تخرج به تذكيراتُ السداد.
     *
     * ومفتاحُ التكرار الرابطُ لا الفاتورة: فاتورةٌ دُفعت على رابطين يُقال
     * لصاحبها عن كلّ دفعة، وإشعارُ Paymob المكرَّر للرابط نفسِه رسالةٌ واحدة.
     * والرابطُ بلا فاتورة رصيدٌ للعميل لا ورقةَ له — فلا يُرسَل شيء.
     */
    public static function handlePaidLink(CustomerPaymentLink $link): ?WhatsAppMessage
    {
        try {
            $invoice = $link->customer_invoice_id === null ? null
                : CustomerInvoice::where('business_id', $link->business_id)->find($link->customer_invoice_id);

            if ($invoice === null) {
                return null;
            }

            return self::decideInvoice(
                $invoice,
                WhatsAppEvent::INVOICE_PAID,
                'link:'.$link->business_id.':'.$link->id.':'.WhatsAppEvent::INVOICE_PAID,
                ['payment_link_id' => (int) $link->id, 'amount' => (float) $link->amount],
            );
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    /**
     * @param  string|null  $dedupe  مفتاحُ التكرار إن لم يكن الفاتورةَ والحدث
     * @param  array<string, mixed>  $metadata  ما يحتاجه المُرسِل ولا عمودَ له
     */
    private static function decideInvoice(CustomerInvoice $invoice, string $event, ?string $dedupe = null, array $metadata = []): ?WhatsAppMessage
    {
        if (! in_array($event, [WhatsAppEvent::INVOICE_DUE_SOON, WhatsAppEvent::INVOICE_OVERDUE, WhatsAppEvent::INVOICE_PAID, WhatsAppEvent::INVOICE_SEND], true)) {
            return null;
        }

        // والإرسالُ بيد التاجر لا يمرّ من مفاتيح الأحداث ولا من ملفّ RIBBON: ضغطةُ إنسان لا دورةٌ تلقائيّة
        $manual = in_array($event, WhatsAppEvent::MANUAL, true);

        $business = Business::find($invoice->business_id);

        if (! $business || WhatsAppFeature::blockReason($business) !== null) {
            return null;
        }

        // ملف RIBBON لا يتضمن رسائل الفواتير مهما بقيت مفاتيحها القديمة في القاعدة.
        if (! $manual && ! WhatsAppEvent::allowedForBusiness((int) $business->id, $event)) {
            return null;
        }

        if (! $manual && ! self::eventEnabled($business->id, $event)) {
            return null;
        }

        $mode = WhatsAppFeature::effectiveMode($business);
        $customer = $invoice->customer;
        $phone = WhatsAppPhone::normalize($customer?->contact_phone ?: $customer?->phone);
        $connection = WhatsAppConnections::resolve($business);
        $template = WhatsAppTemplates::resolve($business, $event, $mode);

        $base = [
            'business_id' => $business->id,
            'order_id' => null,
            /*
             * والورقةُ تُسمَّى في الصفّ لا تُستخرج من مفتاح التكرار.
             *
             * القالبُ نصُّه «رقم الفاتورة: {{2}}»، والمُرسِل يقرأ هذا العمود
             * ليملأه. وكان يُرسل فراغًا — وميتا ترفض متغيّرًا بلا قيمة.
             */
            'customer_invoice_id' => $invoice->id,
            'customer_id' => $invoice->customer_id,
            'whatsapp_connection_id' => $connection?->id,
            // الرقمُ الذي ستخرج منه — للقراءة في «محادثات واتساب» لا للقرار
            'sender_phone_number_id' => $connection?->phone_number_id,
            'source_mode' => $mode,
            'event_type' => $event,
            'direction' => 'outbound',
            'recipient_phone' => $phone,
            'template_name' => $template?->template_name,
            // وبلغة الزبون إن اعتُمد القالبُ بها — انظر `languageFor`
            'language_code' => $template?->languageFor($customer?->language),
            'dedupe_key' => $dedupe ?? 'inv:'.$business->id.':'.$invoice->id.':'.$event,
        ] + ($metadata === [] ? [] : ['metadata' => $metadata]);

        return self::enqueue($base, $phone, $connection, $template);
    }

    /**
     * مهمّةُ فاتورةٍ تحرّكت في لوحة التجهيز — رسالةُ حالها لزبونها، كطلب الموقع.
     *
     * ═══ لمَ هنا ═══
     *
     * لوحةُ التجهيز تحمل نوعين: طلباتُ الموقع (`orders`) ومهامُّ فواتير العملاء
     * (`customer_invoice_preparations`). الأولى تُعلَن من `OrderObserver`، والثانية
     * لا طلبَ لها فلا يسمعها أحد — فكان سعود يحرّك مهامَّه كلَّها ولا يصل زبونَه
     * شيء، ولا صفَّ في السجلّ يقول لماذا. فتُنادى من بابَي المهمّة نفسَيهما
     * (`CustomerInvoicePreparations::activate` و`move`) بعد تثبيت المعاملة.
     *
     * ═══ وبالقرار نفسِه ═══
     *
     * الحدثُ من الحال كما للطلب (`WhatsAppEvent::forBusinessTransition`)، وكلُّ
     * سؤالٍ قبل الرسالة هو هو: المتجرُ ومفتاحُ الحدث ورقمُ الزبون والوصلةُ والقالبُ
     * المعتمَد بلغة الزبون. والمرّةُ واحدة: المفتاحُ المهمّةُ والحدث — فمهمّةٌ رجعت
     * من «جاهز» ثمّ عادت إليه لا تُرسل ثانية.
     *
     * ═══ ولمن ═══
     *
     * للمتاجر المسمّاة في `whatsapp.invoice_task_notices_businesses` وحدها — تبدأ
     * بـRIBBON. فمتجرٌ آخر شغّل تجهيز الفواتير لا تتغيّر رسائلُه بلا قرار.
     *
     * ولا يرمي: لوحةُ التجهيز لا تسقط بسبب رسالة.
     */
    public static function handlePreparation(int $businessId, int $preparationId, ?string $from, string $to): ?WhatsAppMessage
    {
        try {
            return self::decidePreparation($businessId, $preparationId, $from, $to);
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    /** أتصل رسائلُ الحال مهامَّ فواتير هذا المتجر؟ */
    public static function preparationNotices(int $businessId): bool
    {
        return in_array($businessId, array_map('intval', (array) config('whatsapp.invoice_task_notices_businesses', [])), true);
    }

    private static function decidePreparation(int $businessId, int $preparationId, ?string $from, string $to): ?WhatsAppMessage
    {
        if ($from === $to || ! self::preparationNotices($businessId)) {
            return null;
        }

        $event = WhatsAppEvent::forBusinessTransition($businessId, $from, $to);
        $business = Business::find($businessId);

        if ($event === null || ! $business || ! WhatsAppEvent::allowedForBusiness($businessId, $event)) {
            return null;
        }

        $prep = CustomerInvoicePreparation::where('business_id', $businessId)->find($preparationId);
        $invoice = $prep ? CustomerInvoice::where('business_id', $businessId)->find($prep->customer_invoice_id) : null;

        if ($invoice === null) {
            return null;
        }

        // وطلبُ واتساب الآليّ يؤكّد دفعَه برسالته (`WhatsAppOrders::prepared`) — لا تأكيدان
        if ($event === WhatsAppEvent::ORDER_CONFIRMED
            && WhatsAppOrderSession::where('business_id', $businessId)->where('customer_invoice_id', $invoice->id)->exists()) {
            return null;
        }

        if (WhatsAppFeature::blockReason($business) !== null || ! self::eventEnabled($businessId, $event)) {
            return null;
        }

        $mode = WhatsAppFeature::effectiveMode($business);
        $customer = $invoice->customer;
        $phone = WhatsAppPhone::normalize($customer?->contact_phone ?: $customer?->phone);
        $connection = WhatsAppConnections::resolve($business);
        $template = WhatsAppTemplates::resolve($business, $event, $mode, $customer?->language);

        return self::enqueue([
            'business_id' => $businessId,
            'order_id' => null,
            // والورقةُ مسمّاةٌ في الصفّ: السجلُّ والمحادثةُ يقرآن رقمَها، والمُرسِلُ متغيّراتِه
            'customer_invoice_id' => $invoice->id,
            'customer_id' => $invoice->customer_id,
            'whatsapp_connection_id' => $connection?->id,
            'sender_phone_number_id' => $connection?->phone_number_id,
            'source_mode' => $mode,
            'event_type' => $event,
            'direction' => 'outbound',
            'recipient_phone' => $phone,
            'template_name' => $template?->template_name,
            'language_code' => $template?->languageFor($customer?->language),
            'dedupe_key' => 'prep:'.$businessId.':'.$prep->id.':'.$event,
            'metadata' => ['customer_invoice_preparation_id' => (int) $prep->id, 'status' => $to],
        ], $phone, $connection, $template);
    }

    /**
     * ما يُقيَّد ممتنعًا بسببه، أو يُكتب في الطابور ويُدفع إليه — مرّةً بمفتاحه.
     *
     * صفٌّ سبقه بالمفتاح نفسه يعني أنّ الحدث وصل مرّتين: لا صفٌّ ولا طابور.
     */
    private static function enqueue(array $base, ?string $phone, ?WhatsAppConnection $connection, ?WhatsAppTemplateMapping $template): ?WhatsAppMessage
    {
        $skip = match (true) {
            $phone === null => WhatsAppStatus::SKIP_NO_RECIPIENT,
            $connection === null => ($business = Business::find($base['business_id'])) !== null ? WhatsAppConnections::whyNone($business) : WhatsAppStatus::SKIP_NO_CONNECTION,
            $template === null => WhatsAppStatus::SKIP_NO_TEMPLATE,
            default => null,
        };

        if ($skip !== null) {
            return self::record($base + [
                'status' => WhatsAppStatus::SKIPPED,
                'error_code' => $skip,
                'quota_consumed' => false,
            ]);
        }

        $message = self::record($base + [
            'status' => WhatsAppStatus::QUEUED,
            'quota_consumed' => false,
            'queued_at' => now(),
        ]);

        if ($message === null) {
            return null;
        }

        SendWhatsAppMessage::dispatch($message->id)->onQueue((string) config('whatsapp.queue', 'whatsapp'));

        return $message;
    }

    /**
     * المفتاح الذي يمنع التكرار.
     *
     * المتجر والطلب والحدث — لا الوقت ولا رقم المحاولة. فطلبٌ نُقل إلى
     * «جاهز» ثمّ أُعيد إلى «قيد التجهيز» ثمّ أُعيد إلى «جاهز» يُرسل مرّةً
     * واحدة، وهو الصواب: الزبون لا يهمّه تردّد الموظّف.
     */
    public static function dedupeKey(int $businessId, int $orderId, string $event): string
    {
        return $businessId.':'.$orderId.':'.$event;
    }

    /**
     * الكتابة يحرسها الفهرس الفريد لا فحصٌ قبلها.
     *
     * `exists()` ثمّ `create()` يترك نافذةً يمرّ منها نداءان متزامنان —
     * ضغطتان على الزرّ، أو إعادةُ محاولةٍ من الطابور بينما الأولى تكتب.
     *
     * والاصطدامُ يُلتقط في نقطة حفظ: على PostgreSQL يُجهض أوّلُ أمرٍ يفشل
     * المعاملةَ كلَّها، فرسالةٌ مكرّرة كانت تُسقط تغييرَ حالة الطلب نفسِه —
     * لا الرسالةَ وحدها. انظر `Contention`.
     */
    private static function record(array $attributes): ?WhatsAppMessage
    {
        // ‏وفي نقطة حفظ: اصطدامٌ يُبتلع على PostgreSQL يُجهض المعاملة كلَّها
        return Contention::attempt(fn () => WhatsAppMessage::create($attributes));
    }

    /** هل فعّل التاجر هذا الحدث؟ — من مفاتيح `wa_on_*` القائمة */
    private static function eventEnabled(int $businessId, string $event): bool
    {
        $key = WhatsAppEvent::SETTING_KEYS[$event] ?? null;

        if ($key === null) {
            return false;
        }

        return (MarketingSettings::group($businessId, 'whatsapp')[$key] ?? '0') !== '0';
    }
}
