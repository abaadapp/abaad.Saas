<?php

namespace App\Support\Platform;

use App\Jobs\SendPlatformInvoiceWhatsApp;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\PlatformInvoiceSend;
use App\Models\SignupRequest;
use App\Models\User;
use App\Support\Activity;
use App\Support\Billing;
use App\Support\CrmWhatsApp;
use App\Support\MetaWhatsAppClient;
use App\Support\Refusal;
use App\Support\WhatsAppMedia;
use App\Support\WhatsAppPhone;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * إرسالُ فاتورةٍ **يختارها المدير** للعميل من رقم أبعاد — لأيّ شركة: من طلب تسجيلٍ كانت أو قائمةً قبله.
 *
 * ═══ بلا قالب Meta — قرارُ المالك النهائيّ ═══
 *
 * داخلَ نافذة المحادثة (كتب العميلُ لرقم أبعاد خلال 24 ساعة) تخرج رسالةٌ حرّة: ملفُّ PDF أو رابط. وخارجَها لا يخرج
 * شيءٌ آليًّا ولا يُقرأ قالبٌ ولا يُطلب: يُقال السببُ ويُعرض التحميلُ ونسخُ الرابط وفتحُ المحادثة — و**المشاركةُ
 * اليدويّةُ لا تُكتب إرسالًا**. ولا شيءَ يُرسَل بلا ضغطة مدير، ولا يُخصم من رصيد واتساب أيّ تاجر: الخطُّ خطُّ أبعاد.
 *
 * ═══ وما يُرسَل ═══
 *
 * `invoice` ملفُّ الفاتورة المختارة · `contract` الاتفاقيةُ أو الملحقُ **المرتبطُ بها** · `file` ملفُّها الكامل ·
 * `link` الرابطُ الآمنُ **للفاتورة النهائيّة نفسِها** (لا رابطُ الوثيقة المبدئيّة).
 */
final class InvoiceSends
{
    public const INVOICE = 'invoice';

    public const CONTRACT = 'contract';

    public const FILE = 'file';

    public const LINK = 'link';

    public const KINDS = [self::INVOICE, self::CONTRACT, self::FILE, self::LINK];

    private const DEDUPE_SECONDS = 120;

    private const IN_FLIGHT = ['queued', 'sent', 'delivered', 'read'];

    private const CAPTIONS = [
        self::INVOICE => ['ar' => 'فاتورتكم رقم {{1}} من أبعاد.', 'en' => 'Your Abaad invoice {{1}}.'],
        self::CONTRACT => ['ar' => 'نسخة اتفاقيتكم الموقّعة مع أبعاد ({{1}}).', 'en' => 'Your signed agreement with Abaad ({{1}}).'],
        self::FILE => ['ar' => 'ملفّ اشتراككم الكامل مع أبعاد — الفاتورة {{1}} والاتفاقية.', 'en' => 'Your full Abaad subscription file — invoice {{1}} and the agreement.'],
        self::LINK => ['ar' => 'فاتورتكم رقم {{1}} من أبعاد: {{2}}', 'en' => 'Your Abaad invoice {{1}}: {{2}}'],
    ];

    /** رقمُ العميل المطبَّع — من ملفّ شركته */
    public static function phone(Business $business): ?string
    {
        return WhatsAppPhone::normalize((string) $business->phone);
    }

    /** محادثةُ هذه الشركة على خطّ أبعاد — من طلب تسجيلها، أو من تحويلها، أو برقمها */
    public static function lead(Business $business): ?CrmLead
    {
        $viaRequest = SignupRequest::where(fn ($q) => $q->where('business_id', $business->id)->orWhere('converts_business_id', $business->id))->whereNotNull('crm_lead_id')->latest('id')->value('crm_lead_id');
        $phone = self::phone($business);

        return ($viaRequest ? CrmLead::find($viaRequest) : null)
            ?? CrmLead::where('converted_business_id', $business->id)->latest('id')->first()
            ?? ($phone ? CrmLead::where('phone', $phone)->latest('id')->first() : null);
    }

    public static function windowOpen(Business $business): bool
    {
        $lead = self::lead($business);

        return $lead !== null && CrmWhatsApp::windowOpen($lead);
    }

    /**
     * ما يمنع هذا النوعَ لهذه الفاتورة — بلا رسمِ شيءٍ ولا نظرٍ إلى النافذة. `null` إن كان له ما يُرسَل.
     *
     * **الإرسالُ للعميل لما بعد تأكيد السداد:** كلُّ نوعٍ هنا — الفاتورةُ أو رابطُها أو اتفاقيّتُها أو ملفُّها — يُرسَل
     * عن فاتورةٍ نهائيّةٍ مدفوعة. وما قبل السداد (المعاينة والطباعة والتحميل ومشاركةُ الوثيقة المبدئيّة ورابطِ
     * التوقيع يدويًّا) له أبوابُه ولا يمرّ من هنا. يُسأل عند الصفّ، وتسأله مهمّةُ الطابور ثانيةً قبل أن تكلّم Meta.
     */
    public static function contentBlocker(Invoice $invoice, string $kind): ?string
    {
        if ($invoice->status === Billing::CANCELLED) {
            return __('الفاتورة ملغاة.');
        }
        if ($invoice->status !== Billing::PAID) {
            return __('الفاتورة :n لم تُسدَّد بعد — الإرسالُ للعميل بعد تأكيد السداد. قبلَه حمّل الملفَّ أو شارك الوثيقةَ المبدئيّة يدويًّا.', ['n' => $invoice->number]);
        }
        if ($kind === self::INVOICE) {
            return null;
        }
        if ($kind === self::LINK) {
            return PlatformPaper::shareBlocker($invoice);
        }
        $linked = SubscriptionFile::linked($invoice);
        if ($linked['agreement'] === null && $linked['own'] === []) {
            return __('لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.');
        }

        return null;
    }

    /** سببُ تعذّر الإرسال الآليّ الآن — أو null إن أمكن */
    public static function unavailable(Business $business, Invoice $invoice, string $kind): ?string
    {
        if (($why = self::contentBlocker($invoice, $kind)) !== null) {
            return $why;
        }
        if (self::phone($business) === null) {
            return __('رقمُ العميل غيرُ صالح.');
        }
        if (CrmWhatsApp::line() === null) {
            return __('رقم مبيعات أبعاد غير موصول — شارك الملفّ أو الرابط يدويًّا.');
        }
        if (! self::windowOpen($business)) {
            return __('نافذة محادثة واتساب مع العميل مغلقة (لم يكتب لرقم أبعاد خلال 24 ساعة) — شارك الملفّ أو الرابط يدويًّا.');
        }

        return null;
    }

    /**
     * يكتب صفَّ الإرسال ويصفّ مهمّتَه — ولا يكلّم Meta هنا.
     *
     * @return array{send: PlatformInvoiceSend, state: string, message: ?string}
     */
    public static function send(Business $business, Invoice $invoice, string $kind, User $by, string $language = 'ar'): array
    {
        if ((int) $invoice->business_id !== (int) $business->id) {
            throw new \DomainException(__('فاتورةٌ لمتجرٍ آخر.'));
        }
        $kind = in_array($kind, self::KINDS, true) ? $kind : self::INVOICE;
        $language = $language === 'en' ? 'en' : 'ar';
        $why = self::unavailable($business, $invoice, $kind);

        $row = DB::transaction(function () use ($business, $invoice, $kind, $by, $language, $why) {
            // الشركةُ تُقفل: ضغطتان معًا تتتابعان، والثانيةُ ترى الأولى
            Business::whereKey($business->id)->lockForUpdate()->first();
            if ($recent = self::recent($invoice, $kind)) {
                return $recent;
            }

            $row = PlatformInvoiceSend::create([
                'business_id' => $business->id, 'invoice_id' => $invoice->id, 'kind' => $kind, 'language' => $language,
                'phone' => self::phone($business) ?? '', 'status' => $why === null ? 'queued' : 'unavailable', 'error' => $why,
                'requested_by' => $by->id, 'requested_by_name' => $by->name,
            ]);
            Activity::log('created', 'طلب إرسال الفاتورة '.$invoice->number.' عبر واتساب ('.$kind.'): '.$row->status, [
                'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
            ]);
            if ($why === null) {
                SendPlatformInvoiceWhatsApp::dispatch($row->id);
            }

            return $row;
        });

        if ($row->wasRecentlyCreated === false) {
            return ['send' => $row, 'state' => $row->status, 'message' => __('أُرسلت قبل لحظات — لم تُكرَّر.')];
        }
        $row = $row->fresh();

        return ['send' => $row, 'state' => $row->status, 'message' => $row->error];
    }

    /**
     * الإرسالُ الفعليّ — تستدعيه مهمّةُ الطابور.
     *
     * @return array{ok: bool, retryable: bool}
     */
    public static function deliver(PlatformInvoiceSend $row): array
    {
        $invoice = Invoice::find($row->invoice_id);
        $business = Business::find($row->business_id);
        // ما صلح عند الصفّ يُسأل ثانيةً: نافذةٌ أُغلقت أو خطٌّ انقطع بينهما
        $why = $invoice && $business ? self::unavailable($business, $invoice, $row->kind) : __('الفاتورةُ لم تعد موجودة.');
        if ($why !== null) {
            self::mark($row, 'unavailable', $why);

            return ['ok' => false, 'retryable' => false];
        }

        $line = CrmWhatsApp::line();
        $row->increment('attempts');
        $lang = $row->language === 'en' ? 'en' : 'ar';

        if ($row->kind === self::LINK) {
            $text = str_replace(['{{1}}', '{{2}}'], [$invoice->number, (string) PlatformPaper::shareUrl($invoice)], self::CAPTIONS[self::LINK][$lang]);

            return self::settle($row, MetaWhatsAppClient::sendText($line, $row->phone, $text));
        }

        try {
            $file = self::file($business, $invoice, $row->kind);
        } catch (\Throwable $e) {
            self::mark($row, 'failed', Refusal::message($e));

            return ['ok' => false, 'retryable' => false];
        }

        // الرفعُ يقرأ من القرص: نسخةٌ مؤقّتةٌ تُمحى بعده — والأصلُ في ملفّ الشركة لا يُمسّ
        $tmp = 'tmp/wa-invoice-'.$row->id.'-'.bin2hex(random_bytes(4)).'.pdf';
        Storage::disk('local')->put($tmp, $file['bytes']);
        try {
            $up = WhatsAppMedia::upload($line, 'local', $tmp, 'application/pdf', $file['name']);
        } finally {
            Storage::disk('local')->delete($tmp);
        }
        if (! ($up['ok'] ?? false)) {
            self::mark($row, 'failed', (string) ($up['message'] ?? $up['code'] ?? 'upload failed'));

            return ['ok' => false, 'retryable' => ($up['code'] ?? null) === 'network_error'];
        }

        $caption = str_replace('{{1}}', $file['number'], self::CAPTIONS[$row->kind][$lang]);

        return self::settle($row, MetaWhatsAppClient::sendMedia($line, $row->phone, 'document', $up['id'], $caption, $file['name']));
    }

    /**
     * بايتاتُ ما يُرسَل واسمُه ورقمُه.
     *
     * @return array{bytes: string, name: string, number: string}
     */
    public static function file(Business $business, Invoice $invoice, string $kind): array
    {
        if ($kind === self::CONTRACT) {
            $linked = SubscriptionFile::linked($invoice);
            $doc = $linked['own'][0] ?? $linked['agreement'] ?? throw new \DomainException(__('لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.'));

            return ['bytes' => SubscriptionFile::agreementPdf($doc), 'name' => 'agreement-'.$doc->number.'.pdf', 'number' => (string) $doc->number];
        }
        if ($kind === self::FILE) {
            $full = SubscriptionFile::full($business, true, $invoice);

            return ['bytes' => $full['bytes'], 'name' => $full['name'], 'number' => (string) $invoice->number];
        }

        return ['bytes' => SubscriptionFile::invoicePdf($invoice), 'name' => 'invoice-'.$invoice->number.'.pdf', 'number' => (string) $invoice->number];
    }

    /**
     * قبولُ Meta للطلب ليس تسليمًا: الصفُّ يبقى `queued` حتى يقول Meta غير ذلك.
     *
     * @param  array<string, mixed>  $r
     * @return array{ok: bool, retryable: bool}
     */
    private static function settle(PlatformInvoiceSend $row, array $r): array
    {
        if ($r['ok'] ?? false) {
            $row->update(['provider_message_id' => $r['id'], 'error' => null]);

            return ['ok' => true, 'retryable' => false];
        }
        $retryable = (bool) ($r['retryable'] ?? false);
        if (! $retryable) {
            self::mark($row, 'failed', (string) ($r['message'] ?? $r['code'] ?? 'failed'));
        } else {
            $row->update(['error' => mb_substr((string) ($r['message'] ?? $r['code'] ?? 'failed'), 0, 255)]);
        }

        return ['ok' => false, 'retryable' => $retryable];
    }

    public static function mark(PlatformInvoiceSend $row, string $status, ?string $error = null): void
    {
        $row->update(['status' => $status, 'error' => $error !== null ? mb_substr($error, 0, 255) : null] + ($status === 'failed' ? ['failed_at' => now()] : []));
    }

    private static function recent(Invoice $invoice, string $kind): ?PlatformInvoiceSend
    {
        return PlatformInvoiceSend::where('invoice_id', $invoice->id)->where('kind', $kind)->whereIn('status', self::IN_FLIGHT)
            ->where('created_at', '>=', now()->subSeconds(self::DEDUPE_SECONDS))->latest('id')->first();
    }

    /**
     * ما تقوله Meta عن رسالةٍ خرجت — تُرفع الحالُ ولا تُنزَل.
     *
     * @param  array<string, mixed>  $status
     */
    public static function applyStatus(array $status): void
    {
        $id = (string) ($status['id'] ?? '');
        $state = (string) ($status['status'] ?? '');
        $rank = ['queued' => 0, 'sent' => 1, 'delivered' => 2, 'read' => 3];
        if ($id === '' || ! in_array($state, ['sent', 'delivered', 'read', 'failed'], true)) {
            return;
        }
        $row = PlatformInvoiceSend::where('provider_message_id', $id)->first();
        if (! $row) {
            return;
        }
        if ($state === 'failed') {
            $row->update(['status' => 'failed', 'failed_at' => now(), 'error' => mb_substr((string) (((array) ($status['errors'][0] ?? []))['title'] ?? 'failed'), 0, 255)]);
        } elseif (($rank[$state] ?? -1) > ($rank[$row->status] ?? -1)) {
            $row->update(['status' => $state, $state.'_at' => now()]);
        }
    }

    /**
     * ما تعرضه لوحةُ الإرسال للفاتورة المختارة.
     *
     * @return array<string, mixed>
     */
    public static function state(Business $business, ?Invoice $invoice): array
    {
        $phone = self::phone($business);
        $blocked = [];
        foreach (self::KINDS as $kind) {
            $blocked[$kind] = $invoice ? self::unavailable($business, $invoice, $kind) : __('لا فاتورةَ لهذه الشركة.');
        }

        // يُنشأ الرابطُ هنا إن لم يكن (للمدفوعة وحدَها) — فتُقرأ حالُه بعد ذلك لا قبله
        $link = $invoice ? PlatformPaper::shareUrl($invoice) : null;

        return [
            'line' => CrmWhatsApp::line() !== null,
            'window_open' => self::windowOpen($business),
            'blocked' => $blocked,
            // الإرسالُ للعميل لما بعد تأكيد السداد — الواجهةُ تُغلق زرَّه قبلَه، والخادمُ يرفضه على كلّ حال
            'paid' => $invoice?->status === Billing::PAID,
            // ما يصلح للمشاركة اليدويّة ولو أُغلقت النافذة: الملفُّ يُحمَّل والرابطُ يُنسخ
            'has' => $invoice ? array_map(fn (string $k) => self::contentBlocker($invoice, $k) === null, array_combine(self::KINDS, self::KINDS)) : [],
            'chat_url' => $phone ? 'https://wa.me/'.$phone : null,
            'link_url' => $link,
            'link' => $invoice ? [
                'state' => PlatformPaper::shareState($invoice),
                'expires_at' => $link ? $invoice->share_expires_at?->format('Y-m-d') : null,
                'days' => PlatformPaper::linkDays(),
            ] : null,
            'sends' => PlatformInvoiceSend::where('business_id', $business->id)->latest('id')->limit(12)->get()
                ->map(fn (PlatformInvoiceSend $s) => [
                    'id' => $s->id, 'kind' => $s->kind, 'status' => $s->status, 'error' => $s->error,
                    'invoice' => Invoice::whereKey($s->invoice_id)->value('number'),
                    'at' => $s->created_at?->format('Y-m-d H:i'),
                ])->all(),
        ];
    }
}
