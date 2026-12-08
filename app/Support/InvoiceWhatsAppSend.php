<?php

namespace App\Support;

use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\WhatsAppMessage;

/**
 * هل يُرسَل هذا الفاتورةُ على واتساب الآن؟ ولماذا لا إن لم يُرسَل.
 *
 * سؤالٌ يُقرأ ولا يكتب: الشاشةُ تعرضه قبل الضغط، والمتحكّمُ يُعيده قبل أن يُكتب
 * أيُّ صفّ. والجوابُ من الأبواب القائمة نفسِها — `blockReason` للمنصّة والباقة،
 * و`resolve` للوصلة بوضع المتجر الفعليّ (أبعاد أو رقمه)، والقالبُ من `resolve`
 * في النطاق نفسِه — لا مصدرَ ثانٍ يفترق.
 *
 * والقالبُ هنا يُشترط **معتمَدًا معلومًا**: الحالُ الفارغ (لم نسأل ميتا) يكفي
 * رسائلَ الأحداث الآليّة لكنّه لا يكفي زرًّا يضغطه إنسانٌ ويُصدَّق جوابُه.
 */
final class InvoiceWhatsAppSend
{
    /** نافذةُ التكرار — ضغطةٌ ثانية خلالها على رسالةٍ مُدرَجةٍ أو خرجت تُعيد الأولى */
    public const WINDOW_MINUTES = 10;

    /** حالاتُ ما أُدرج فخرج — الفاشلةُ والمتخطّاةُ خارجَها فتُعاد */
    private const LIVE = [WhatsAppStatus::QUEUED, WhatsAppStatus::SENT, WhatsAppStatus::DELIVERED, WhatsAppStatus::READ];

    /** أسبابُ الامتناع بما يُفعل بها — ولكلٍّ منها بابُ إصلاحه */
    public const REASONS = [
        'switch_off' => 'الإرسال الآلي للفواتير غير مفعّل بعد — شارك الرابط يدويًا.',
        'not_issued' => 'الفاتورة لم تُصدَر بعد — تُرسَل بعد إصدارها.',
        'cancelled' => 'الفاتورة ملغاة — لا تُرسَل.',
        'no_recipient' => 'لا رقم واتساب لهذا العميل — أضِفه في بطاقته.',
        'invalid_phone' => 'رقم العميل غير صالح لواتساب — راجِعه في بطاقته.',
        'no_template' => 'قالبُ «إرسال الفاتورة» غير معتمَدٍ عند واتساب بعد — الإرسال التلقائيّ غير متاح الآن.',
        'no_link' => 'تعذّر تجهيز رابط الفاتورة الآمن — حاول لاحقًا.',
    ];

    /** رمزُ سبب الامتناع، أو null إن جاز الإرسال */
    public static function unavailable(CustomerInvoice $invoice): ?string
    {
        // المفتاحُ العامّ أوّلًا: مطفأٌ حتى يوافق المالك صراحةً — ولو اعتُمد القالب عند ميتا
        if (! config('whatsapp.invoice_send_enabled', false)) {
            return 'switch_off';
        }

        if ($invoice->status === CustomerInvoice::CANCELLED) {
            return 'cancelled';
        }

        if ($invoice->status !== CustomerInvoice::ISSUED) {
            return 'not_issued';
        }

        $business = Business::find($invoice->business_id);

        if (! $business) {
            return WhatsAppStatus::SKIP_NO_CONNECTION;
        }

        if (($code = WhatsAppFeature::blockReason($business)) !== null) {
            return $code;
        }

        $connection = WhatsAppConnections::resolve($business);

        if ($connection === null) {
            return WhatsAppConnections::whyNone($business);
        }

        $template = WhatsAppTemplates::resolve($business, WhatsAppEvent::INVOICE_SEND, WhatsAppFeature::effectiveMode($business));

        if ($template === null || $template->meta_status !== WhatsAppTemplates::APPROVED) {
            return 'no_template';
        }

        $customer = $invoice->customer;
        $raw = trim((string) ($customer?->contact_phone ?: $customer?->phone));

        if ($raw === '') {
            return 'no_recipient';
        }

        return WhatsAppPhone::normalize($raw) === null ? 'invalid_phone' : null;
    }

    /** نصُّ السبب بالعربيّة — من هنا أوّلًا ثمّ من أسباب السجلّ القائمة */
    public static function reason(?string $code): ?string
    {
        if ($code === null) {
            return null;
        }

        return __(self::REASONS[$code] ?? WhatsAppStatus::reason($code) ?? 'الإرسال التلقائيّ غير متاح الآن.');
    }

    /**
     * رسالةٌ لهذه الفاتورة لا تُكرَّر: مُدرَجةٌ لم تخرج (مهما طال انتظارُها — العاملُ قد يتأخّر)،
     * أو خرجت في النافذة. فالمُدرَجةُ العالقةُ تُخرجها الوظيفةُ يومًا، ورسالةٌ ثانيةٌ تُدرَج فوقها
     * تصير فاتورتين للزبون.
     */
    public static function recent(CustomerInvoice $invoice): ?WhatsAppMessage
    {
        return WhatsAppMessage::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)
            ->where('event_type', WhatsAppEvent::INVOICE_SEND)
            ->where(fn ($q) => $q->where('status', WhatsAppStatus::QUEUED)
                ->orWhere(fn ($q) => $q->whereIn('status', self::LIVE)
                    ->where('created_at', '>=', now()->subMinutes(self::WINDOW_MINUTES))))
            ->latest('id')->first();
    }

    /**
     * آخرُ إرسالٍ للفاتورة من السجلّ — حالُه كما كُتبت، لا كما نتمنّى.
     *
     * @return array{status: string, label: string, at: ?string, reason: ?string}|null
     */
    public static function last(CustomerInvoice $invoice): ?array
    {
        $m = WhatsAppMessage::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)
            ->where('event_type', WhatsAppEvent::INVOICE_SEND)
            ->latest('id')->first(['id', 'status', 'error_code', 'created_at']);

        return $m === null ? null : [
            'status' => (string) $m->status,
            'label' => WhatsAppStatus::label((string) $m->status),
            'at' => $m->created_at?->format('Y-m-d H:i'),
            // سببُ ما لم يخرج بنصّه إن عرفناه — ورمزُ ميتا الرقميُّ لا نصَّ له عندنا فيُكتفى بالحال
            'reason' => $m->error_code !== null && (isset(self::REASONS[$m->error_code]) || WhatsAppStatus::reason($m->error_code) !== null)
                ? self::reason($m->error_code) : null,
        ];
    }

    /**
     * ما تقرؤه الشاشة — جاهزٌ أم لا ولماذا، وآخرُ إرسال.
     *
     * @return array{available: bool, reason: ?string, last: ?array}
     */
    public static function panel(CustomerInvoice $invoice): array
    {
        $code = self::unavailable($invoice);

        return ['available' => $code === null, 'reason' => self::reason($code), 'last' => self::last($invoice)];
    }
}
