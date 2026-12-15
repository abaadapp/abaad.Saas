<?php

namespace App\Support\Signup;

use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\Activity;
use App\Support\CrmWhatsApp;
use App\Support\MetaWhatsAppClient;
use App\Support\WhatsAppPhone;
use Illuminate\Support\Facades\DB;

/**
 * إرسالُ الوثيقة المبدئيّة من رقم أبعاد — لا من رقم تاجرٍ ولا من رقم المدير الشخصيّ.
 *
 * ═══ الخطّ ═══
 *
 * خطُّ مبيعات أبعاد (`CrmWhatsApp::line`) — الذي يخاطب العملاءَ المحتملين، ويتبع فصلَه عن رقم
 * الإشعارات وقيدَ مشاركته. وهو لا يُنشأ هنا ولا يُبدَّل.
 *
 * ═══ ولا ادّعاء ═══
 *
 * قبول Meta للطلب ليس وصولًا: تبقى الحالةُ `queued` ويُسجَّل معرّفُ الرسالة، ويرفعها إشعارُ
 * الحالة من Meta (`applyStatus`) إلى `sent` ثمّ `delivered` ثمّ `read` أو `failed`. وما لم يمكن
 * إرسالُه آليًّا يُسجَّل `unavailable` بسببه، ويُعرض رابطُ المشاركة اليدويّة.
 *
 * ═══ القالب ═══
 *
 * خارجَ نافذة المحادثة لا يُرسل إلّا قالبٌ معتمَدٌ عند Meta. ونصُّه أدناه — لا يُنشأ عند Meta بلا أمرٍ
 * صريحٍ من صاحب المنصّة (يُقدَّم بنصّه للاعتماد)، وقبل أن تقول Meta «APPROVED» لا تخرج رسالة.
 */
final class SignupQuoteWhatsApp
{
    public const TEMPLATE = 'abaad_signup_quote';

    /** @var array<string, string> */
    public const BODIES = [
        'ar' => "مرحبًا بك في منصة أبعاد.\n\nبناءً على طلبك، نرفق لك فاتورة الاشتراك التي تتضمن الباقة والمزايا والخدمات المتفق عليها: {{1}}\n\nيرجى مراجعة تفاصيل الفاتورة، ولأي استفسار يمكنك التواصل معنا.\n\nشكرًا لاختيارك أبعاد.",
        'en' => "Welcome to Abaad.\n\nAs requested, here is your subscription invoice with the agreed plan, features and services: {{1}}\n\nPlease review the details, and contact us for any question.\n\nThank you for choosing Abaad.",
    ];

    /** ضغطتان في هذه المدّة تُرسلان رسالةً واحدة */
    public const DEDUPE_SECONDS = 120;

    public const IN_FLIGHT = ['queued', 'sent', 'delivered', 'read'];

    /**
     * @return array{send: SignupRequestSend, state: string, manual_url: ?string, message: ?string}
     */
    public static function send(SignupRequestDocument $doc, User $by, string $language = 'ar'): array
    {
        $request = $doc->request;
        $phone = WhatsAppPhone::normalize((string) ($doc->snapshot['customer']['phone'] ?? $request->phone));
        $url = SignupDocuments::url($doc);

        $language = $language === 'en' ? 'en' : 'ar';
        $manual = $url !== null && $phone !== null
            ? 'https://wa.me/'.$phone.'?text='.rawurlencode(str_replace('{{1}}', $url, self::BODIES[$language]))
            : null;

        // ضغطةٌ ثانيةٌ بعد لحظات: لا قراءةَ قالبٍ ولا إرسال — الأولى هي الرسالة
        if ($recent = self::recent($doc)) {
            return ['send' => $recent, 'state' => $recent->status, 'manual_url' => $manual, 'message' => __('أُرسلت قبل لحظات — لم تُكرَّر.')];
        }

        $why = self::unavailable($doc, $phone, $url, $line, $language);

        return DB::transaction(function () use ($doc, $request, $phone, $by, $url, $line, $why, $manual, $language) {
            // الطلبُ نفسُه يُقفل: ضغطتان معًا تتتابعان لا تتزاحمان
            SignupRequest::whereKey($request->id)->lockForUpdate()->first();

            if ($recent = self::recent($doc)) {
                return ['send' => $recent, 'state' => $recent->status, 'manual_url' => $manual, 'message' => __('أُرسلت قبل لحظات — لم تُكرَّر.')];
            }

            $row = SignupRequestSend::create([
                'signup_request_id' => $request->id, 'document_id' => $doc->id,
                'phone' => $phone ?? '', 'status' => $why === null ? 'queued' : 'unavailable',
                'error' => $why, 'requested_by' => $by->id,
                'idempotency_key' => hash('sha256', $doc->id.'|'.($phone ?? '').'|'.microtime(true).'|'.random_int(1, PHP_INT_MAX)),
            ]);

            if ($why === null) {
                $r = MetaWhatsAppClient::sendTemplate($line, $phone, self::TEMPLATE, $language, [$url]);

                if ($r['ok']) {
                    // وصلَ Meta الطلبُ لا العميلَ: تبقى queued حتى يقول Meta غير ذلك
                    $row->update(['provider_message_id' => $r['id']]);
                } else {
                    $row->update(['status' => 'failed', 'error' => mb_substr((string) ($r['message'] ?? $r['code'] ?? 'failed'), 0, 255)]);
                }
            }

            $request->update(['send_status' => $row->fresh()->status]);

            Activity::log('created', 'إرسال وثيقة '.$doc->number.' عبر واتساب: '.$row->fresh()->status, [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            $row = $row->fresh();

            return ['send' => $row, 'state' => $row->status, 'manual_url' => $manual, 'message' => $row->error];
        });
    }

    private static function recent(SignupRequestDocument $doc): ?SignupRequestSend
    {
        return SignupRequestSend::where('document_id', $doc->id)->whereIn('status', self::IN_FLIGHT)
            ->where('created_at', '>=', now()->subSeconds(self::DEDUPE_SECONDS))->latest('id')->first();
    }

    /** سببُ تعذّر الإرسال الآليّ — أو null إن أمكن. `$line` تُملأ بالخطّ إن وُجد */
    private static function unavailable(SignupRequestDocument $doc, ?string $phone, ?string $url, ?WhatsAppConnection &$line, string $language): ?string
    {
        if (! $doc->is_current || $url === null) {
            return __('هذه الوثيقةُ لم تعد المعتمدة أو رابطُها مُلغى — أصدر رابطًا جديدًا.');
        }
        if ($phone === null) {
            return __('رقمُ العميل غيرُ صالح.');
        }

        $line = CrmWhatsApp::line();
        if ($line === null) {
            return __('رقم مبيعات أبعاد غير موصول — شارك الرابط يدويًّا.');
        }

        $status = self::templateStatus($line, $language);
        if ($status !== 'APPROVED') {
            return __('قالب Meta «:t» لم يُعتمد بعد (:s) — شارك الرابط يدويًّا.', ['t' => self::TEMPLATE, 's' => $status ?? 'غير معروف']);
        }

        return null;
    }

    /** حالُ القالب عند Meta بلغة الإرسال — null إن لم يُقرأ أو لم يوجد */
    public static function templateStatus(WhatsAppConnection $line, string $language): ?string
    {
        $read = MetaWhatsAppClient::templateRows($line);
        if (! ($read['ok'] ?? false)) {
            return null;
        }

        foreach ($read['rows'] as $row) {
            if (($row['name'] ?? null) === self::TEMPLATE && str_starts_with((string) ($row['language'] ?? ''), $language)) {
                return strtoupper((string) ($row['status'] ?? ''));
            }
        }

        return null;
    }

    /**
     * إشعارُ حالةٍ من Meta — يرفع حالةَ الإرسال ولا يُنزلها.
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

        $row = SignupRequestSend::where('provider_message_id', $id)->first();
        if (! $row) {
            return;
        }

        if ($state === 'failed') {
            $row->update(['status' => 'failed', 'error' => mb_substr((string) (((array) ($status['errors'][0] ?? []))['title'] ?? 'failed'), 0, 255)]);
        } elseif (($rank[$state] ?? -1) > ($rank[$row->status] ?? -1)) {
            $row->update(['status' => $state]);
        } else {
            return;
        }

        // آخرُ إرسالٍ للطلب هو ما يُعرض في قائمته
        $latest = SignupRequestSend::where('signup_request_id', $row->signup_request_id)->latest('id')->first();
        if ($latest && $latest->id === $row->id) {
            SignupRequest::whereKey($row->signup_request_id)->update(['send_status' => $row->fresh()->status]);
        }
    }
}
