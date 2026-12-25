<?php

namespace App\Jobs;

use App\Models\Business;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppMessage;
use App\Support\MetaWhatsAppClient;
use App\Support\Refusal;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppEvent;
use App\Support\WhatsAppFeature;
use App\Support\WhatsAppInvoicePdf;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppQuota;
use App\Support\WhatsAppStatus;
use App\Support\WhatsAppTemplates;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * الإرسال — بعيدًا عن الطلب الذي أطلقه.
 *
 * الكاشير لا ينتظر ميتا: نداءٌ يستغرق ثانيتين على شبكة متجرٍ بطيئة يعني
 * زبونًا يقف أمام شاشةٍ لا تتحرّك، ونداءٌ يفشل يعني بيعةً تُلغى لأنّ إشعارًا
 * لم يخرج. فالبيع يكتب صفًّا ويمضي، وهذا يعمل بعده.
 *
 * ولا يحمل الوظيفةُ نصًّا ولا رقمًا ولا رمزًا: تحمل معرّف صفٍّ وحده. جسمُ
 * الوظيفة يُكتب في جدول الطابور نصًّا مقروءًا، فما وُضع فيه خرج من الحماية.
 */
class SendWhatsAppMessage implements ShouldQueue
{
    use Queueable;

    /**
     * ثلاثٌ ثمّ يُترك.
     *
     * الإعادة تُفيد في انقطاعٍ أو حدّ معدّل، ولا تُفيد في رقمٍ خاطئ أو قالبٍ
     * غير معتمَد. وبلا حدٍّ تدور الوظيفة على خطأٍ دائمٍ إلى الأبد، تستهلك
     * الطابور وحدّ المعدّل معًا وتُخفي ما بعدها.
     */
    public $tries = 3;

    /** انتظارٌ متصاعد: دقيقة، ثمّ خمس، ثمّ خمس عشرة */
    public array $backoff = [60, 300, 900];

    /**
     * لا تُنفَّذ إلا بعد أن تُثبَّت المعاملة التي أنشأتها.
     *
     * بيعُ الصندوق يكتب الطلب وبنودَه ومخزونَه وقيدَه في معاملةٍ واحدة قد
     * تُلغى. ووظيفةٌ تبدأ داخلها قد تقرأ صفًّا يُمحى بعد لحظة — فتُرسل رسالةً
     * عن طلبٍ لا وجود له.
     */
    public function __construct(public int $messageId)
    {
        $this->afterCommit();
    }

    public function handle(): void
    {
        $message = WhatsAppMessage::find($this->messageId);

        /*
         * الحالة تُعاد قراءتها لا تُفترض.
         *
         * الوظيفة قد تُعاد بعد نجاحٍ سُجّل ثمّ انقطع الاتصال قبل أن يُعلَم
         * الطابور. فما خرج لا يخرج ثانية — والزبون لا يقرأ «طلبك جاهز»
         * مرّتين.
         */
        if (! $message || $message->status !== WhatsAppStatus::QUEUED) {
            return;
        }

        $business = Business::find($message->business_id);
        $connection = $message->whatsapp_connection_id
            ? WhatsAppConnection::find($message->whatsapp_connection_id)
            : null;

        if (! $business) {
            return;
        }

        /*
         * الوصلةُ تُعاد قراءتها وقتَ التنفيذ — لا تُصدَّق كما حُجزت.
         *
         * كانت تُعاد قراءتها إن انقطعت وحدها. فرسالةٌ حُجزت على رقم أبعاد ثمّ
         * أُغلق رقمُ أبعاد عن متجرها كانت تخرج منه بعد الإغلاق: الوصلةُ صالحةٌ
         * عند ميتا، والوظيفةُ لا تسأل أهي ما زالت **له**. ومحاولاتُ الطابور
         * الثلاث كلُّها تمرّ من هنا — فالإعادةُ لا تجد بابًا آخر.
         *
         * فالسؤالُ الآن «بأيّ وصلةٍ يُرسل هذا المتجر الآن؟» — وجوابُه من
         * `resolve` وحدها. ولا جوابَ يعني لا رسالة.
         *
         * ═══ ولا تعبر رسالةٌ من وضعٍ إلى وضع ═══
         *
         * رسالةٌ قُرّرت على رقم أبعاد — بقالبه وحصّته — لا تخرج من رقم المحلّ
         * إن ربطه بعدها، ولا العكس: تقف بسببها. وداخل الوضع نفسِه تُبدَّل
         * الوصلةُ بالحاليّة كما كانت تُبدَّل.
         */
        $current = WhatsAppConnections::resolve($business);

        if (! $current || $message->source_mode !== WhatsAppFeature::effectiveMode($business)) {
            $this->stop($message, WhatsAppStatus::SKIPPED, $current ? WhatsAppStatus::SKIP_NO_CONNECTION : WhatsAppConnections::whyNone($business));

            return;
        }

        if (! $connection || $connection->id !== $current->id) {
            $connection = $current;
            $message->whatsapp_connection_id = $connection->id;
        }

        /*
         * والرقمُ الذي تخرج منه يُكتب في صفّها — للقراءة لا للقرار.
         *
         * وصلةُ المحلّ صفٌّ واحدٌ يُحدَّث عند كلّ ربط ولو برقمٍ آخر، فمعرّفُ
         * الوصلة لا يقول أيَّ رقمٍ أرسل. و«محادثات واتساب» تعرض ما خرج من
         * الرقم الحاليّ وحدَه (`WhatsAppConversations`).
         */
        $message->sender_phone_number_id = $connection->phone_number_id;

        /*
         * الحجز قبل النداء — وهو الترتيب الوحيد الآمن.
         *
         * لو خُصمت الحصّة بعد قبول ميتا لَخرجت رسالتان متزامنتان من حدٍّ فيه
         * واحدة: كلتاهما تقرأ «بقيت واحدة» ثمّ تُرسل. فتُحجز أوّلًا ذرّةً
         * واحدة، ثمّ يُنادى — وما يرفضه المزوّد تُردّ حصّته أدناه.
         *
         * ورقم المحلّ الخاص لا يمرّ من هنا: الإرسال على حسابه لا على حسابنا.
         */
        $shared = $message->source_mode === WhatsAppMode::ABAAD_SHARED;

        /*
         * والحجزُ يقول من أيّ جيبٍ خرج: عطيّةُ الشهر أم الرصيدُ المشترى.
         *
         * ويُكتب في الصفّ لا يُحمل في متغيّرٍ وحده: `failed()` تقع في
         * عمليّةٍ أخرى بعد أن تنفد المحاولات، ولا شيء فيها إلّا معرّفُ
         * الرسالة. فلولا العمود لَردّت كلَّ ما تردّه إلى عدّاد الشهر —
         * فيربح من اشترى رسالةً مجّانيّةً ويخسر ما دفع.
         */
        /*
         * ═══ وحجزٌ قائمٌ يُستأنَف ولا يُكرَّر ═══
         *
         * أوّلُ سطرٍ في هذه الدالّة يحرس التكرار بالحالة: ما خرج لا يخرج
         * ثانية. ولا يحرس **ما حُجز ولم يخرج**: محاولةٌ سقطت باستثناءٍ بعد
         * الحجز — عطلُ قاعدةٍ لحظةَ الحفظ، أو خطأٌ في بناء المتغيّرات —
         * تترك الصفَّ «مُدرَجة» وقد نقص العدّاد. فتلتقطه المحاولةُ الثانية
         * وتحجز من جديد: **حصّتان لرسالةٍ واحدة**، أو ريالان.
         *
         * والعمودُ هو الذاكرة: `quota_consumed` مكتوبٌ في الصفّ لا محمولٌ
         * في متغيّر، فيعبر بين المحاولتين. و`quota_source` الفارغُ يُقرأ
         * «عطيّةَ الشهر» كما تقرؤه `release` — صفٌّ كُتب قبل أن يوجد
         * العمود لا يُحرم استئنافَه.
         */
        $source = match (true) {
            ! $shared => null,
            (bool) $message->quota_consumed => $message->quota_source ?: WhatsAppQuota::SOURCE_MONTHLY,
            default => WhatsAppQuota::reserve($business),
        };

        if ($shared && $source === null) {
            $this->stop($message, WhatsAppStatus::QUOTA_EXCEEDED, WhatsAppStatus::SKIP_QUOTA);

            return;
        }

        if ($shared) {
            $message->quota_consumed = true;
            $message->quota_source = $source;
            $message->save();
        }

        /*
         * ولكلِّ رسالةٍ مصدرُ متغيّراتها — ولا يُرسَل فراغٌ أبدًا.
         *
         * كان ما ليس طلبًا يُرسَل بـ`[اسم المحلّ, '']`، وميتا ترفض متغيّرًا
         * بلا قيمة — فتذكيرُ السداد يُردّ قبل أن يصل أحدًا ويُقيَّد `failed`.
         * والفاتورةُ تُقرأ من عمودها في الصفّ: انظر `WhatsAppAutomation`.
         */
        $order = $message->order;
        $invoice = $message->customerInvoice;

        $paid = $message->event_type === WhatsAppEvent::INVOICE_PAID;

        $variables = match (true) {
            // وقالبا الطلب الآليّ بمتغيّراتهما مكتوبةً مع الصفّ (`WhatsAppOrders::template`) — لا فراغَ فيها
            in_array($message->event_type, WhatsAppEvent::GUIDED_ORDER, true) => self::written($message),
            $order !== null => WhatsAppTemplates::variables($business, $order, $message->source_mode),
            // ومهمّةُ فاتورةٍ في لوحة التجهيز بقوالب الطلبات نفسِها (`WhatsAppAutomation::handlePreparation`)
            $invoice !== null && in_array($message->event_type, WhatsAppEvent::ORDER_STATUS_EVENTS, true) => WhatsAppTemplates::taskVariables($business, $invoice, $message->source_mode),
            // وما دُفع يُقرأ من الصفّ — كتبه الرابطُ يومَ دُفع (`handlePaidLink`)
            $invoice !== null && $paid => isset(($message->metadata ?? [])['amount'])
                ? WhatsAppTemplates::paidVariables($business, $invoice, (float) $message->metadata['amount'])
                : null,
            // وإرسالُ الفاتورة بيد التاجر: المحلّ والرقمُ والرابطُ الآمن — بلا رابطٍ لا يُرسَل
            $invoice !== null && $message->event_type === WhatsAppEvent::INVOICE_SEND => WhatsAppTemplates::invoiceSendVariables($business, $invoice),
            $invoice !== null => WhatsAppTemplates::invoiceVariables($business, $invoice),
            /*
             * ولا مصدرَ لها: لا تُرسَل نصفَ مملوءة.
             *
             * رسالةٌ بمتغيّرٍ فارغ تُردّ من ميتا وتستهلك محاولةً وحصّة، ثمّ
             * يقرأ التاجر «فشل» بلا سبب. والوقوفُ هنا يُسمّي السبب.
             */
            default => null,
        };

        if ($variables === null) {
            $this->stop($message, WhatsAppStatus::SKIPPED, WhatsAppStatus::SKIP_NO_SUBJECT);

            return;
        }

        /*
         * ونصُّ ما سيقرؤه الزبون يُكتب في الصفّ قبل النداء — لا في الطابور.
         *
         * صيغةُ BODY المعتمَدة بالمتغيّرات نفسِها التي تُرسَل الآن، فما يُعرض
         * في «محادثات واتساب» هو ما حاول النظامُ إرسالَه لا قالبُ اليوم. ولا
         * يمسّ ما يُرسَل: المتغيّراتُ تُقرأ ولا تُغيَّر. و`null` إن لم تُعرف
         * الصيغة — لا نصَّ مخترَعًا. ويُحفظ مع ما يليه من حفظٍ في كلّ مخرج.
         */
        // وإرسالُ الفاتورة اليدويّ لا يحفظ نصَّه: فيه رابطُها الآمن، ورابطٌ حاملُه يفتح الفاتورة لا يُترك في سجلّ الرسائل
        $message->body_snapshot = $message->event_type === WhatsAppEvent::INVOICE_SEND ? null : WhatsAppTemplates::snapshot(
            $message->source_mode === WhatsAppMode::BUSINESS_OWN ? WhatsAppMode::OWNER_BUSINESS : WhatsAppMode::OWNER_PLATFORM,
            $message->source_mode === WhatsAppMode::BUSINESS_OWN ? (int) $business->id : null,
            $message->template_name,
            (string) ($message->language_code ?: config('whatsapp.language', 'ar')),
            $variables,
        );

        /*
         * والفاتورةُ المدفوعةُ تخرج ملفًّا في رأس القالب — يُرفع قبل النداء.
         *
         * ورفعٌ تعذّر يُقرأ كنداءٍ رُدّ: تُردّ الحصّة، ويُعاد ما يُعاد،
         * ويُكتب سببُ ما لا يُعاد. فلا تخرج «وصلت دفعتُك» بلا فاتورتها.
         */
        $document = null;
        $result = null;

        if ($paid) {
            $upload = WhatsAppInvoicePdf::upload($connection, $invoice);

            if ($upload['ok']) {
                $document = $upload['document'];
            } else {
                $result = ['ok' => false, 'id' => null, 'code' => $upload['code'], 'message' => $upload['message'], 'retryable' => $upload['retryable']];
            }
        }

        $result ??= MetaWhatsAppClient::sendTemplate(
            $connection,
            (string) $message->recipient_phone,
            (string) $message->template_name,
            (string) ($message->language_code ?: config('whatsapp.language', 'ar')),
            $variables,
            $document,
        );

        if ($result['ok']) {
            $message->forceFill([
                'status' => WhatsAppStatus::SENT,
                'provider_message_id' => $result['id'],
                'sent_at' => now(),
                'error_code' => null,
                'error_message' => null,
            ])->save();

            return;
        }

        // لم تُقبل: تُردّ الحصّة إلى جيبها — لا يُحاسَب التاجر على رسالةٍ لم تخرج
        if ($shared) {
            WhatsAppQuota::release($business, $source);
            $message->quota_consumed = false;
            $message->quota_source = null;
        }

        $message->forceFill([
            'error_code' => $result['code'],
            'error_message' => $result['message'],
        ])->save();

        /*
         * ما يُعاد يبقى في الطابور بحاله «مُدرَجة».
         *
         * ولو قُيّد فشلًا الآن لَما التقطته المحاولة التالية: أوّل سطرٍ في
         * `handle` يخرج على كلّ حالٍ غير «مُدرَجة».
         */
        if ($result['retryable'] && $this->attempts() < $this->tries) {
            $this->release($this->backoff[$this->attempts() - 1] ?? 900);

            return;
        }

        $this->stop($message, WhatsAppStatus::FAILED, $result['code'], $result['message']);
    }

    /** آخر محاولةٍ سقطت باستثناء — يُقيَّد الفشل ولا يُترك الصفّ «مُدرَجة» أبدًا */
    public function failed(\Throwable $e): void
    {
        $message = WhatsAppMessage::find($this->messageId);

        if (! $message || $message->status !== WhatsAppStatus::QUEUED) {
            return;
        }

        if ($message->source_mode === WhatsAppMode::ABAAD_SHARED && $message->quota_consumed) {
            $business = Business::find($message->business_id);
            if ($business) {
                WhatsAppQuota::release($business, $message->quota_source);
            }
        }

        $message->forceFill([
            'status' => WhatsAppStatus::FAILED,
            'quota_consumed' => false,
            'quota_source' => null,
            'failed_at' => now(),
            'error_code' => 'job_failed',
            // يراه التاجرُ في «صحّة واتساب» وسجلّه: عطبُ القاعدة يُقال «أعد المحاولة» لا نصُّه
            'error_message' => mb_substr(Refusal::message($e), 0, 500),
        ])->save();
    }

    /**
     * وقوفٌ نهائيّ — ولا يُترك في الجيب أثرُ حجزٍ لرسالةٍ لم تخرج.
     *
     * ═══ العطبُ الذي أغلقه هذا السطر ═══
     *
     * الحجزُ يقع **قبل** النداء — وهو الترتيب الوحيد الآمن. ثمّ يُقرأ مصدرُ
     * المتغيّرات، فإن كان الطلبُ أو الفاتورةُ قد مُحيا بين الإدراج والتنفيذ
     * وقفت الوظيفةُ بـ«لا موضوع لها». وكانت تقف بلا أن تردّ ما حجزت: يُنقص
     * عدّادُ الشهر، أو **تحترق رسالةٌ دُفع ثمنُها**، ولا تخرج رسالة.
     *
     * ولا يُكتشف: هذه الدالّة تكتب `quota_consumed = false`، فيُنكر الصفُّ
     * حجزًا وقع فعلًا. فلا مطابقةَ بين العدّاد والصفوف تجده.
     *
     * والردُّ هنا لا عند كلّ نداء: هي المخرجُ الوحيد الذي يُصفّر العمود،
     * فمن صفّرَه ردَّ ما يقابله. والمخرجُ الآخر — رفضُ المزوّد — يردّ حصّته
     * بنفسه ويُصفّر العمود قبل أن يصل إلى هنا، فلا يُردّ مرّتين.
     */
    private function stop(WhatsAppMessage $message, string $status, ?string $code, ?string $reason = null): void
    {
        if ($message->quota_consumed) {
            $business = Business::find($message->business_id);

            if ($business) {
                WhatsAppQuota::release($business, $message->quota_source);
            }
        }

        $message->forceFill([
            'status' => $status,
            'quota_consumed' => false,
            'quota_source' => null,
            'failed_at' => $status === WhatsAppStatus::FAILED ? now() : null,
            'error_code' => $code,
            'error_message' => $reason,
        ])->save();
    }

    /**
     * متغيّراتٌ كُتبت مع الصفّ — كاملةً، أو `null` إن نقص منها شيء.
     *
     * @return list<string>|null
     */
    private static function written(WhatsAppMessage $message): ?array
    {
        $variables = array_values((array) (($message->metadata ?? [])['variables'] ?? []));

        foreach ($variables as $value) {
            if (trim((string) $value) === '') {
                return null;
            }
        }

        return $variables === [] ? null : array_map('strval', $variables);
    }
}
