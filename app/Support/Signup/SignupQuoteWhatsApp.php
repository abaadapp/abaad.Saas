<?php

namespace App\Support\Signup;

use App\Jobs\SendSignupQuoteWhatsApp;
use App\Models\CrmLead;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\Activity;
use App\Support\CrmWhatsApp;
use App\Support\MetaWhatsAppClient;
use App\Support\WhatsAppMedia;
use App\Support\WhatsAppPhone;
use Illuminate\Support\Facades\Cache;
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
 * ═══ خارجَ المعاملة ═══
 *
 * طلبُ Meta لا يُرسَل داخل معاملة القاعدة: معاملةٌ تُرَدّ بعد أن خرجت الرسالةُ تُضيّع سجلَّها فتخرج ثانيةً.
 * فالمعاملةُ القصيرة تكتب صفَّ الإرسال `queued` وتُودَع، ثمّ تُرسل مهمّةُ الطابور
 * (`SendSignupQuoteWhatsApp`، بعد الإيداع) وتكتب المعرّفَ. وإشعارُ حالةٍ يسبق كتابةَ المعرّف يُحفظ لحظاتٍ
 * ويُطبَّق حين يُكتب (`remember` / `replay`).
 *
 * ═══ الرابطُ والملفّ ═══
 *
 * `link`: رسالةٌ برابط الوثيقة الآمن. `pdf`: ملفُّ PDF المؤرشف نفسُه مرفقًا. وداخلَ نافذة المحادثة (كتب
 * العميلُ لرقم المبيعات في آخر 24 ساعة) يخرجان رسالةً حرّة؛ وخارجَها لا يخرج إلّا قالبٌ معتمَد.
 *
 * ═══ القالب ═══
 *
 * خارجَ نافذة المحادثة لا يُرسل إلّا قالبٌ معتمَدٌ عند Meta. ونصُّه أدناه — لا يُنشأ عند Meta بلا أمرٍ
 * صريحٍ من صاحب المنصّة (يُقدَّم بنصّه للاعتماد)، وقبل أن تقول Meta «APPROVED» لا تخرج رسالة.
 */
final class SignupQuoteWhatsApp
{
    public const TEMPLATE = 'abaad_signup_quote';

    /** قالبُ الملفّ: ترويسةُ مستندٍ ونصٌّ بلا رابط */
    public const TEMPLATE_PDF = 'abaad_signup_quote_pdf';

    public const LINK = 'link';

    public const PDF = 'pdf';

    /** @var array<string, string> */
    public const BODIES = [
        'ar' => "مرحبًا بك في منصة أبعاد.\n\nبناءً على طلبك، نرفق لك فاتورة الاشتراك التي تتضمن الباقة والمزايا والخدمات المتفق عليها: {{1}}\n\nيرجى مراجعة تفاصيل الفاتورة، ولأي استفسار يمكنك التواصل معنا.\n\nشكرًا لاختيارك أبعاد.",
        'en' => "Welcome to Abaad.\n\nAs requested, here is your subscription invoice with the agreed plan, features and services: {{1}}\n\nPlease review the details, and contact us for any question.\n\nThank you for choosing Abaad.",
    ];

    /** @var array<string, string> */
    public const PDF_BODIES = [
        'ar' => "مرحبًا بك في منصة أبعاد.\n\nبناءً على طلبك، نرفق لك فاتورة الاشتراك رقم {{1}} التي تتضمن الباقة والمزايا والخدمات المتفق عليها.\n\nيرجى مراجعة تفاصيل الفاتورة، ولأي استفسار يمكنك التواصل معنا.\n\nشكرًا لاختيارك أبعاد.",
        'en' => "Welcome to Abaad.\n\nAs requested, attached is your subscription invoice {{1}} with the agreed plan, features and services.\n\nPlease review the details, and contact us for any question.\n\nThank you for choosing Abaad.",
    ];

    /** ضغطتان في هذه المدّة تُرسلان رسالةً واحدة */
    public const DEDUPE_SECONDS = 120;

    public const IN_FLIGHT = ['queued', 'sent', 'delivered', 'read'];

    /**
     * القالبان كما يُقدَّمان إلى Meta — **مُعدّان لا مُقدَّمان**: لا يُنشأ شيءٌ عند Meta من هنا.
     *
     * @return list<array<string, mixed>>
     */
    public static function templates(): array
    {
        $out = [];
        foreach (['ar', 'en'] as $lang) {
            $out[] = [
                'name' => self::TEMPLATE, 'language' => $lang, 'category' => 'UTILITY',
                'components' => [['type' => 'BODY', 'text' => self::BODIES[$lang], 'example' => ['body_text' => [['https://abaadapp.om/q/EXAMPLE']]]]],
            ];
            $out[] = [
                'name' => self::TEMPLATE_PDF, 'language' => $lang, 'category' => 'UTILITY',
                'components' => [
                    ['type' => 'HEADER', 'format' => 'DOCUMENT'],
                    ['type' => 'BODY', 'text' => self::PDF_BODIES[$lang], 'example' => ['body_text' => [['QT-P-0001']]]],
                ],
            ];
        }

        return $out;
    }

    /**
     * يكتب صفَّ الإرسال ويصفّ مهمّتَه — ولا يكلّم Meta هنا.
     *
     * @return array{send: SignupRequestSend, state: string, manual_url: ?string, message: ?string}
     */
    public static function send(SignupRequestDocument $doc, User $by, string $language = 'ar', string $kind = self::LINK): array
    {
        $request = $doc->request;
        $kind = $kind === self::PDF ? self::PDF : self::LINK;
        $phone = WhatsAppPhone::normalize((string) ($doc->snapshot['customer']['phone'] ?? $request->phone));
        $url = SignupDocuments::url($doc);

        $language = $language === 'en' ? 'en' : 'ar';
        $manual = $url !== null && $phone !== null
            ? 'https://wa.me/'.$phone.'?text='.rawurlencode(str_replace('{{1}}', $url, self::BODIES[$language]))
            : null;

        // ضغطةٌ ثانيةٌ بعد لحظات: لا قراءةَ قالبٍ ولا إرسال — الأولى هي الرسالة
        if ($recent = self::recent($doc, $kind)) {
            return ['send' => $recent, 'state' => $recent->status, 'manual_url' => $manual, 'message' => __('أُرسلت قبل لحظات — لم تُكرَّر.')];
        }

        $why = self::unavailable($doc, $phone, $url, $language, $kind);

        $row = DB::transaction(function () use ($doc, $request, $phone, $by, $why, $kind, $language) {
            // الطلبُ نفسُه يُقفل: ضغطتان معًا تتتابعان لا تتزاحمان
            SignupRequest::whereKey($request->id)->lockForUpdate()->first();

            if ($recent = self::recent($doc, $kind)) {
                return $recent;
            }

            $row = SignupRequestSend::create([
                'signup_request_id' => $request->id, 'document_id' => $doc->id, 'kind' => $kind,
                'phone' => $phone ?? '', 'status' => $why === null ? 'queued' : 'unavailable',
                'error' => $why, 'requested_by' => $by->id,
                'idempotency_key' => hash('sha256', $doc->id.'|'.$kind.'|'.($phone ?? '').'|'.microtime(true).'|'.random_int(1, PHP_INT_MAX)),
            ]);
            SignupRequest::whereKey($request->id)->update(['send_status' => $row->status]);

            Activity::log('created', 'طلب إرسال وثيقة '.$doc->number.' عبر واتساب ('.($kind === self::PDF ? 'ملفّ' : 'رابط').'): '.$row->status, [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            if ($why === null) {
                // بعد الإيداع وحدَه: مهمّةٌ تقرأ صفًّا لم يُودَع لا تجده، وصفٌّ رُدّ لا تُرسَل رسالتُه
                SendSignupQuoteWhatsApp::dispatch($row->id, $language);
            }

            return $row;
        });

        if ($row->wasRecentlyCreated === false) {
            return ['send' => $row, 'state' => $row->status, 'manual_url' => $manual, 'message' => __('أُرسلت قبل لحظات — لم تُكرَّر.')];
        }

        $row = $row->fresh();

        return ['send' => $row, 'state' => $row->status, 'manual_url' => $manual, 'message' => $row->error];
    }

    /**
     * الإرسالُ الفعليّ — تستدعيه مهمّةُ الطابور، خارجَ أيّ معاملة.
     *
     * @return array{ok: bool, retryable: bool}
     */
    public static function deliver(SignupRequestSend $row, string $language): array
    {
        $doc = SignupRequestDocument::find($row->document_id);
        $language = $language === 'en' ? 'en' : 'ar';

        // ما صلح عند الصفّ يُسأل ثانيةً: وثيقةٌ استُبدلت أو خطٌّ انقطع بينهما
        $url = $doc ? SignupDocuments::url($doc) : null;
        $why = $doc ? self::unavailable($doc, $row->phone ?: null, $url, $language, $row->kind) : __('الوثيقةُ لم تعد موجودة.');
        if ($why !== null) {
            self::mark($row, 'unavailable', $why);

            return ['ok' => false, 'retryable' => false];
        }

        $line = CrmWhatsApp::line();
        $free = self::windowOpen($doc);
        $row->increment('attempts');

        if ($row->kind === self::PDF) {
            $up = WhatsAppMedia::upload($line, 'local', (string) $doc->pdf_path, 'application/pdf', $doc->number.'.pdf');
            if (! ($up['ok'] ?? false)) {
                self::mark($row, 'failed', (string) ($up['message'] ?? $up['code'] ?? 'upload failed'));

                return ['ok' => false, 'retryable' => ($up['code'] ?? null) === 'network_error'];
            }
            $r = $free
                ? MetaWhatsAppClient::sendMedia($line, $row->phone, 'document', $up['id'], str_replace('{{1}}', $doc->number, self::PDF_BODIES[$language]), $doc->number.'.pdf')
                : MetaWhatsAppClient::sendTemplate($line, $row->phone, self::TEMPLATE_PDF, $language, [$doc->number], ['id' => $up['id'], 'filename' => $doc->number.'.pdf']);
        } else {
            $r = $free
                ? MetaWhatsAppClient::sendText($line, $row->phone, str_replace('{{1}}', $url, self::BODIES[$language]))
                : MetaWhatsAppClient::sendTemplate($line, $row->phone, self::TEMPLATE, $language, [$url]);
        }

        if ($r['ok'] ?? false) {
            // وصلَ Meta الطلبُ لا العميلَ: تبقى queued حتى يقول Meta غير ذلك
            $row->update(['provider_message_id' => $r['id'], 'error' => null]);
            self::replay((string) $r['id']);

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

    /** يكتب حالَ الإرسال النهائيّة وسببَها — ويرفعها إلى الطلب إن كان آخرَ إرسالٍ له */
    public static function mark(SignupRequestSend $row, string $status, ?string $error = null): void
    {
        $row->update(['status' => $status, 'error' => $error !== null ? mb_substr($error, 0, 255) : null] + ($status === 'failed' ? ['failed_at' => now()] : []));
        self::lift($row);
    }

    private static function lift(SignupRequestSend $row): void
    {
        // آخرُ إرسالٍ للطلب هو ما يُعرض في قائمته
        $latest = SignupRequestSend::where('signup_request_id', $row->signup_request_id)->latest('id')->first();
        if ($latest && $latest->id === $row->id) {
            SignupRequest::whereKey($row->signup_request_id)->update(['send_status' => $row->fresh()->status]);
        }
    }

    private static function recent(SignupRequestDocument $doc, string $kind): ?SignupRequestSend
    {
        return SignupRequestSend::where('document_id', $doc->id)->where('kind', $kind)->whereIn('status', self::IN_FLIGHT)
            ->where('created_at', '>=', now()->subSeconds(self::DEDUPE_SECONDS))->latest('id')->first();
    }

    /** أنافذةُ المحادثة مع صاحب الوثيقة مفتوحة؟ — كتب لرقم المبيعات في آخر 24 ساعة */
    public static function windowOpen(SignupRequestDocument $doc): bool
    {
        $leadId = SignupRequest::whereKey($doc->signup_request_id)->value('crm_lead_id');
        $lead = $leadId ? CrmLead::find($leadId) : null;

        return $lead !== null && CrmWhatsApp::windowOpen($lead);
    }

    /** سببُ تعذّر الإرسال الآليّ — أو null إن أمكن */
    public static function unavailable(SignupRequestDocument $doc, ?string $phone, ?string $url, string $language, string $kind = self::LINK): ?string
    {
        if (! $doc->is_current || $url === null) {
            return __('هذه الوثيقةُ لم تعد المعتمدة أو رابطُها مُلغى — أصدر رابطًا جديدًا.');
        }
        if ($phone === null) {
            return __('رقمُ العميل غيرُ صالح.');
        }
        if ($kind === self::PDF && SignupDocuments::archived($doc) === null) {
            return __('ملفُّ الوثيقة لم يُؤرشف — أعد أرشفته من ملفّ الطلب ثمّ أرسله، أو أرسل الرابط.');
        }

        $line = CrmWhatsApp::line();
        if ($line === null) {
            return __('رقم مبيعات أبعاد غير موصول — شارك الرابط يدويًّا.');
        }

        // داخلَ نافذة المحادثة تخرج رسالةٌ حرّة — لا قالبَ يلزم
        if (self::windowOpen($doc)) {
            return null;
        }

        $template = $kind === self::PDF ? self::TEMPLATE_PDF : self::TEMPLATE;
        $status = self::templateStatus($line, $language, $template);
        if ($status !== 'APPROVED') {
            return __('قالب Meta «:t» لم يُعتمد بعد (:s) — شارك الرابط يدويًّا.', ['t' => $template, 's' => $status ?? 'غير معروف']);
        }

        return null;
    }

    /** حالُ القالب عند Meta بلغة الإرسال — null إن لم يُقرأ أو لم يوجد */
    public static function templateStatus(WhatsAppConnection $line, string $language, string $template = self::TEMPLATE): ?string
    {
        $read = MetaWhatsAppClient::templateRows($line);
        if (! ($read['ok'] ?? false)) {
            return null;
        }

        foreach ($read['rows'] as $row) {
            if (($row['name'] ?? null) === $template && str_starts_with((string) ($row['language'] ?? ''), $language)) {
                return strtoupper((string) ($row['status'] ?? ''));
            }
        }

        return null;
    }

    private static function statusKey(string $id): string
    {
        return 'signup-quote-status:'.hash('sha256', $id);
    }

    /**
     * إشعارُ حالةٍ من Meta — يرفع حالةَ الإرسال ولا يُنزلها.
     *
     * ═══ الإشعارُ قبل المعرّف ═══
     *
     * قد يصل إشعارُ «sent» قبل أن تكتب المهمّةُ معرّفَ الرسالة على صفّها. فإن لم يوجد صفٌّ بالمعرّف وثمّة
     * إرسالٌ خرج للتوّ ينتظر معرّفَه، يُحفظ الإشعارُ دقائقَ ويُطبَّق حين يُكتب المعرّف (`replay`) — لا يضيع.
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
            $waiting = SignupRequestSend::where('status', 'queued')->whereNull('provider_message_id')
                ->where('created_at', '>=', now()->subMinutes(10))->exists();
            if ($waiting) {
                $held = (array) Cache::get(self::statusKey($id), []);
                $held[] = ['id' => $id, 'status' => $state, 'errors' => $status['errors'] ?? null];
                Cache::put(self::statusKey($id), $held, now()->addMinutes(10));
            }

            return;
        }

        $stamp = ['sent' => 'sent_at', 'delivered' => 'delivered_at', 'read' => 'read_at', 'failed' => 'failed_at'][$state];
        if ($state === 'failed') {
            $row->update(['status' => 'failed', 'failed_at' => now(), 'error' => mb_substr((string) (((array) ($status['errors'][0] ?? []))['title'] ?? 'failed'), 0, 255)]);
        } elseif (($rank[$state] ?? -1) > ($rank[$row->status] ?? -1)) {
            $row->update(['status' => $state, $stamp => now()]);
        } else {
            return;
        }

        self::lift($row);
    }

    /** يطبّق ما حُفظ من إشعاراتٍ سبقت كتابةَ المعرّف */
    public static function replay(string $id): void
    {
        foreach ((array) Cache::pull(self::statusKey($id), []) as $status) {
            self::applyStatus((array) $status);
        }
    }
}
