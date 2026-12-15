<?php

namespace App\Support\Signup;

use App\Models\Setting;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\User;
use App\Support\Activity;
use App\Support\Pdf;
use App\Support\PlatformDocuments;
use App\Support\Tenancy;
use DomainException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * الوثيقةُ المبدئيّة — عرضُ اشتراكٍ مفصَّلٌ يصدر قبل أن توجد الشركة.
 *
 * ═══ ما هي ═══
 *
 * مستندٌ مستقلٌّ عن `invoices`: لا يُحسب إيرادًا ولا يأخذ رقمَ فاتورة (QT-P لا INV-P)، ولا يُسمّى
 * «فاتورةً ضريبية». يصدر بلقطةٍ ثابتةٍ لا تتغيّر بتغيّر الكتالوج، ويُؤرشف معه ملفُّ PDF كما صدر. وعند
 * إنشاء الشركة يصير فاتورةً رسميّةً واحدةً (`SignupRequests::create`) تحمل رقمَ وثيقتها.
 *
 * ═══ والتعديلُ بعد الإصدار ═══
 *
 * لا تُعدَّل وثيقةٌ صادرة: إصدارٌ جديدٌ بسببٍ مكتوب يُنشئ مراجعةً، والقديمةُ تبقى محفوظةً
 * «مستبدَلة» ورابطُها يُلغى. والمعتمدةُ واحدةٌ فقط (`is_current`).
 */
final class SignupDocuments
{
    public const LINK_DAYS = 30;

    /**
     * يصدر عرضًا مبدئيًّا — أو يعيد الحاليَّ إن لم يتغيّر شيء (ضغطتان لا تصدران وثيقتين).
     */
    public static function issue(SignupRequest $request, User $by, ?string $reason = null): SignupRequestDocument
    {
        $request = SignupRequests::linkLead($request);
        $payload = (array) $request->payload;

        $problems = [];
        foreach (['business.name' => ['business', 'name'], 'owner.name' => ['owner', 'name']] as $field => [$a, $b]) {
            if (blank($payload[$a][$b] ?? null)) {
                $problems[$field] = __('هذا الحقل مطلوبٌ لإصدار الوثيقة.');
            }
        }
        if (($payload['subscription']['mode'] ?? null) !== 'paid') {
            $problems['subscription.mode'] = __('الوثيقةُ المبدئيّة للاشتراك المدفوع — التجربةُ والمنحةُ بلا فاتورة.');
        }
        if ($problems) {
            throw ValidationException::withMessages($problems);
        }

        try {
            $quote = SignupQuote::build($payload);
        } catch (DomainException $e) {
            throw ValidationException::withMessages(['subscription.plan_id' => $e->getMessage()]);
        }

        for ($attempt = 0; $attempt < 3; $attempt++) {
            try {
                return DB::transaction(function () use ($request, $by, $reason, $payload, $quote) {
                    $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

                    if (! in_array($request->status, [SignupRequests::DRAFT, SignupRequests::AWAITING_APPROVAL, SignupRequests::AWAITING_PAYMENT], true)
                        || $request->payment_status === 'paid') {
                        throw new DomainException(__('لا تصدر وثيقةٌ لطلبٍ مغلق.'));
                    }

                    $current = $request->currentDocument();
                    $snapshot = self::snapshot($request, $payload, $quote, ($current?->revision ?? 0) + 1);
                    $hash = hash('sha256', json_encode(self::comparable($snapshot), JSON_UNESCAPED_UNICODE));

                    // لم يتغيّر شيء منذ الوثيقة الحاليّة: هي نفسُها
                    if ($current && $current->snapshot_hash === $hash && $request->document_status === 'issued') {
                        return $current;
                    }
                    if ($current && mb_strlen(trim((string) $reason)) < 5) {
                        throw ValidationException::withMessages(['reason' => __('اكتب سبب التعديل — الوثيقةُ الأولى لا تُعدَّل بصمت.')]);
                    }

                    if ($current) {
                        $current->update(['is_current' => false, 'status' => 'superseded', 'token_revoked_at' => now()]);
                    }

                    $token = Str::random(48);
                    $days = max(1, (int) ($payload['document']['valid_days'] ?? self::LINK_DAYS));
                    $doc = SignupRequestDocument::create([
                        'signup_request_id' => $request->id,
                        'number' => self::nextNumber(),
                        'revision' => ($current?->revision ?? 0) + 1,
                        'is_current' => true,
                        'status' => 'issued',
                        'snapshot' => $snapshot,
                        'snapshot_hash' => $hash,
                        'total' => $quote['total'],
                        'token_hash' => hash('sha256', $token),
                        'token_enc' => Crypt::encryptString($token),
                        'token_expires_at' => now()->addDays($days),
                        'valid_until' => now()->addDays($days),
                        'change_reason' => $current ? mb_substr(trim((string) $reason), 0, 255) : null,
                        'issued_by' => $by->id,
                        'issued_at' => now(),
                    ]);

                    // ويُؤرشف PDF كما صدر — فشلُ المحرّك لا يُسقط الإصدار: اللقطةُ هي الأصل وتُرسم عند الطلب
                    try {
                        $path = 'signup-requests/'.$request->ref.'/'.$doc->number.'-r'.$doc->revision.'.pdf';
                        Storage::disk('local')->put($path, (string) self::render($doc)->getContent());
                        $doc->update(['pdf_path' => $path]);
                    } catch (\Throwable $e) {
                        Log::warning('signup document pdf archive failed', ['doc' => $doc->id, 'error' => $e->getMessage()]);
                    }

                    $request->update([
                        'document_status' => 'issued',
                        'total' => $quote['total'], 'renewal_amount' => $quote['renewal'],
                        'status' => $request->status === SignupRequests::DRAFT ? SignupRequests::AWAITING_APPROVAL : $request->status,
                    ]);

                    Activity::log('created', ($current ? 'أصدر مراجعةً جديدةً ' : 'أصدر وثيقةً مبدئيّةً ').$doc->number.' لطلب '.$request->company_name
                        .($current ? ' — '.$reason : ''), ['business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request']);

                    return $doc;
                });
            } catch (UniqueConstraintViolationException) {
                continue; // رقمٌ سبقنا إليه طلبٌ آخر — نعيد الحساب
            }
        }

        throw new DomainException(__('تعذّر إصدار رقمٍ للوثيقة — أعد المحاولة.'));
    }

    /** QT-P-0001 — من أعلى رقمٍ قائم لا من العدد */
    public static function nextNumber(): string
    {
        $last = SignupRequestDocument::where('number', 'like', 'QT-P-%')
            ->orderByRaw('LENGTH(number) DESC, number DESC')->value('number');

        return 'QT-P-'.str_pad((string) (($last ? (int) substr($last, 5) : 0) + 1), 4, '0', STR_PAD_LEFT);
    }

    /**
     * اللقطةُ الثابتة — كلُّ ما تحتاجه الورقةُ كما كان يومَ الإصدار.
     *
     * ولا ملاحظاتٍ داخليّةً فيها ولا كلمةَ مرورٍ ولا رمزًا: ما ليس هنا لا يخرج من الورقة.
     *
     * @return array<string, mixed>
     */
    private static function snapshot(SignupRequest $request, array $payload, array $quote, int $revision): array
    {
        $biz = (array) ($payload['business'] ?? []);
        $owner = (array) ($payload['owner'] ?? []);
        $settings = Setting::whereNull('business_id')->whereIn('key', ['app_name', 'platform_logo', 'invoice_payment_methods'])->pluck('value', 'key');

        return [
            'revision' => $revision,
            'issued_at' => now()->toDateString(),
            'valid_until' => now()->addDays(max(1, (int) ($payload['document']['valid_days'] ?? self::LINK_DAYS)))->toDateString(),
            'customer' => [
                'company' => $biz['name'] ?? null, 'type' => $biz['type'] ?? null, 'city' => $biz['city'] ?? null,
                'address' => $biz['address'] ?? null, 'owner' => $owner['name'] ?? null,
                'phone' => $owner['phone'] ?? null, 'email' => $owner['email'] ?? null,
            ],
            'provider' => PlatformDocuments::provider(),
            'platform' => [
                'app_name' => trim((string) $settings->get('app_name')) ?: __('أبعاد'),
                'logo' => $settings->get('platform_logo') ?: null,
                'payment_methods' => $settings->get('invoice_payment_methods') ?: null,
            ],
            'quote' => $quote,
            'custom' => (bool) ($payload['agreement']['custom'] ?? false),
            'notes' => $payload['document']['public_notes'] ?? null,
        ];
    }

    /** ما يُقارَن لمعرفة أتغيّر الاتفاق — دون تاريخ الإصدار ورقم المراجعة */
    private static function comparable(array $snapshot): array
    {
        unset($snapshot['revision'], $snapshot['issued_at'], $snapshot['valid_until']);

        return $snapshot;
    }

    /** الورقةُ مرسومةً من لقطتها — لا من الكتالوج اليوم */
    public static function render(SignupRequestDocument $doc)
    {
        $html = view('pdf.signup-quote', ['doc' => $doc, 'snap' => $doc->snapshot])->render();

        return Pdf::a4($html, 'quote-'.$doc->number);
    }

    /** الرابطُ الآمنُ للعميل — بلا حساب. يُعاد عرضُه من الرمز المشفَّر لا من القاعدة نصًّا */
    public static function url(SignupRequestDocument $doc): ?string
    {
        if (! self::open($doc)) {
            return null;
        }

        return route('signup-quote.show', ['token' => Crypt::decryptString($doc->token_enc)]);
    }

    public static function open(SignupRequestDocument $doc): bool
    {
        return $doc->token_revoked_at === null && $doc->token_expires_at->isFuture() && $doc->status === 'issued';
    }

    /** يُلغى الرابط ويُصدَر غيرُه — الوثيقةُ نفسُها لا تتغيّر */
    public static function reissueLink(SignupRequestDocument $doc, ?int $days = null): SignupRequestDocument
    {
        return DB::transaction(function () use ($doc, $days) {
            $doc = SignupRequestDocument::whereKey($doc->id)->lockForUpdate()->firstOrFail();
            if ($doc->status !== 'issued') {
                throw new DomainException(__('هذه المراجعةُ لم تعد المعتمدة.'));
            }
            $token = Str::random(48);
            $doc->update([
                'token_hash' => hash('sha256', $token), 'token_enc' => Crypt::encryptString($token),
                'token_expires_at' => now()->addDays($days ?? self::LINK_DAYS), 'token_revoked_at' => null,
            ]);

            return $doc->fresh();
        });
    }

    public static function revokeLink(SignupRequestDocument $doc): SignupRequestDocument
    {
        $doc->update(['token_revoked_at' => now()]);

        return $doc->fresh();
    }

    /** يجد الوثيقةَ برمزها — مجزَّأً، بمقارنةٍ ثابتة الزمن عبر الفهرس الفريد، وبلا كشفٍ لسبب الرفض */
    public static function find(string $token): ?SignupRequestDocument
    {
        if (strlen($token) !== 48 || ! ctype_alnum($token)) {
            return null;
        }

        $doc = SignupRequestDocument::where('token_hash', hash('sha256', $token))->first();

        return $doc && self::open($doc) ? $doc : null;
    }
}
