<?php

namespace App\Support\Signup;

use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\User;
use App\Support\Activity;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Contention;
use App\Support\Pdf;
use App\Support\Platform\PlatformInvoiceDesign;
use App\Support\Platform\PlatformPaper;
use App\Support\PlatformBilling;
use App\Support\PlatformDocuments;
use App\Support\Refusal;
use DomainException;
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

    public const PDF_PENDING = 'pending';

    public const PDF_ARCHIVED = 'archived';

    public const PDF_FAILED = 'failed';

    /**
     * يصدر عرضًا مبدئيًّا — أو يعيد الحاليَّ إن لم يتغيّر شيء (ضغطتان لا تصدران وثيقتين).
     *
     * ═══ القراءةُ تحت القفل ═══
     *
     * المسوّدةُ تُقرأ والعرضُ يُحسب **بعد** قفل صفّ الطلب: فإصدارٌ يسابق حفظًا أو إصدارًا آخر لا يبني
     * وثيقتَه على مسوّدةٍ سبقها غيرُه إلى تعديلها. واصطدامُ رقم الوثيقة بين طلبَين يمرّ من `Contention`
     * (نقطةُ حفظٍ تُرَدّ وحدَها) ويُعاد حسابُ الرقم.
     *
     * ═══ والملفّ ═══
     *
     * يُؤرشف **بعد** إيداع المعاملة: رسمُ PDF بطيءٌ ولا يُمسك قفلَ الطلب، وفشلُه لا يُسقط وثيقةً صدرت —
     * لكنّه يُكتب عليها صراحةً (`pdf_status = failed`) ولا يُقال «مؤرشف» لملفٍّ لم يُكتب.
     */
    public static function issue(SignupRequest $request, User $by, ?string $reason = null): SignupRequestDocument
    {
        $request = SignupRequests::linkLead($request);

        $doc = null;
        for ($attempt = 0; $attempt < 5 && $doc === null; $attempt++) {
            $doc = Contention::attempt(fn () => self::issueUnderLock($request->id, $by, $reason));
        }
        if ($doc === null) {
            throw new DomainException(__('تعذّر إصدار رقمٍ للوثيقة — أعد المحاولة.'));
        }

        if ($doc->pdf_status !== self::PDF_ARCHIVED) {
            $doc = self::archive($doc);
        }

        return $doc;
    }

    private static function issueUnderLock(int $requestId, User $by, ?string $reason): SignupRequestDocument
    {
        $request = SignupRequest::whereKey($requestId)->lockForUpdate()->firstOrFail();
        $payload = (array) $request->payload;

        if (! in_array($request->status, [SignupRequests::DRAFT, SignupRequests::AWAITING_APPROVAL, SignupRequests::AWAITING_PAYMENT], true)
            || $request->payment_status !== 'unpaid') {
            throw new DomainException(__('لا تصدر وثيقةٌ لطلبٍ مغلق.'));
        }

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

        $current = $request->currentDocument();
        $inputs = SignupRequests::inputsHash($payload);

        // المدخلاتُ نفسُها والوثيقةُ قائمة: هي نفسُها — ولو تغيّر الكتالوج بعدها، فما صدر لا يُعاد تسعيرُه بصمت
        if ($current && $current->inputs_hash === $inputs && $request->document_status === 'issued' && blank($reason)) {
            return $current;
        }

        // أسماءُ البنود والحدود تُجمَّد في اللقطة — فتُكتب بلغة الورقة لا بلغة واجهة من أصدرها
        $language = self::language();
        $was = app()->getLocale();
        app()->setLocale($language);
        try {
            $quote = SignupQuote::build($payload);
        } catch (DomainException $e) {
            throw ValidationException::withMessages(['subscription.plan_id' => $e->getMessage()]);
        } finally {
            app()->setLocale($was);
        }

        $snapshot = self::snapshot($payload, $quote, ($current?->revision ?? 0) + 1, $language);
        $hash = hash('sha256', json_encode(self::comparable($snapshot), JSON_UNESCAPED_UNICODE));

        // ضغطتان بالسبب نفسِه: اللقطةُ نفسُها فالوثيقةُ نفسُها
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
        $days = max(1, (int) ($payload['document']['valid_days'] ?? PlatformBilling::validDays()));
        $doc = SignupRequestDocument::create([
            'signup_request_id' => $request->id,
            'number' => self::nextNumber(),
            'revision' => ($current?->revision ?? 0) + 1,
            'is_current' => true,
            'status' => 'issued',
            'snapshot' => $snapshot,
            'snapshot_hash' => $hash,
            'inputs_hash' => $inputs,
            'total' => $quote['total'],
            'pdf_status' => self::PDF_PENDING,
            'token_hash' => hash('sha256', $token),
            'token_enc' => Crypt::encryptString($token),
            'token_expires_at' => now()->addDays($days),
            'valid_until' => now()->addDays($days),
            'change_reason' => $current ? mb_substr(trim((string) $reason), 0, 255) : null,
            'issued_by' => $by->id,
            'issued_at' => now(),
        ]);

        // مراجعةٌ جديدةٌ اتفاقٌ جديد: الاعتمادُ السابق كان لغيرها فيسقط، ولا سدادَ ولا إنشاءَ قبل اعتمادها
        $request->update([
            'document_status' => 'issued',
            'approval_status' => 'pending', 'approved_at' => null, 'approved_document_id' => null, 'approved_by' => null,
            'total' => $quote['total'], 'renewal_amount' => $quote['renewal'],
            'status' => SignupRequests::AWAITING_APPROVAL,
        ]);

        // واتفاقيّةُ المراجعة السابقة غيرُ الموقّعة تموت معها: رابطُ توقيعها لا يُوقَّع به على ما لم يعد المعروض
        UnifiedAgreement::supersede($request);

        Activity::log('created', ($current ? 'أصدر مراجعةً جديدةً ' : 'أصدر وثيقةً مبدئيّةً ').$doc->number.' لطلب '.$request->company_name
            .($current ? ' — '.$reason : ''), ['business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request']);

        return $doc;
    }

    /**
     * يؤرشف ملفَّ الوثيقة كما صدر — أو يكتب عليها أنّه فشل ولماذا. يُعاد متى شاء المدير.
     *
     * الملفُّ على القرص الخاصّ (`local`) خارجَ الجذر العامّ، باسمٍ يحمل مرجعَ الطلب العشوائيّ؛ لا رابطَ
     * عامًّا له ولا `Storage::url`: يُخدم من المتحكّم بعد دور المنصّة، أو برمز الوثيقة الآمن.
     * وبصمتُه (`pdf_sha256`) تُحفظ معه: ملفٌّ تغيّر على القرص لا يُقدَّم على أنّه الأصل.
     */
    public static function archive(SignupRequestDocument $doc): SignupRequestDocument
    {
        if ($doc->pdf_status === self::PDF_ARCHIVED && self::archived($doc) !== null) {
            return $doc;
        }

        try {
            $bytes = (string) self::render($doc)->getContent();
            if (strncmp($bytes, '%PDF', 4) !== 0) {
                throw new \RuntimeException('المحرّك لم يُخرج ملفّ PDF');
            }
            $ref = SignupRequest::whereKey($doc->signup_request_id)->value('ref');
            $path = 'signup-requests/'.$ref.'/'.$doc->number.'-r'.$doc->revision.'.pdf';
            if (! Storage::disk('local')->put($path, $bytes) || Storage::disk('local')->size($path) !== strlen($bytes)) {
                throw new \RuntimeException('لم يُكتب الملفُّ على القرص كاملًا');
            }
            $doc->update([
                'pdf_path' => $path, 'pdf_status' => self::PDF_ARCHIVED, 'pdf_error' => null,
                'pdf_sha256' => hash('sha256', $bytes), 'pdf_archived_at' => now(),
            ]);
        } catch (\Throwable $e) {
            Log::error('signup document pdf archive failed', ['doc' => $doc->id, 'number' => $doc->number, 'error' => $e->getMessage()]);
            $doc->update(['pdf_status' => self::PDF_FAILED, 'pdf_error' => mb_substr(Refusal::message($e), 0, 255)]);
            Activity::log('updated', 'تعذّرت أرشفة ملفّ الوثيقة '.$doc->number.' — تُعاد من ملفّ الطلب', [
                'business_id' => null, 'subject_id' => $doc->signup_request_id, 'subject_type' => 'signup_request',
            ]);
        }

        return $doc->fresh();
    }

    /** بايتاتُ الملفّ المؤرشف — أو null إن لم يُؤرشف أو تغيّر على القرص (فلا يُقدَّم على أنّه الأصل) */
    public static function archived(SignupRequestDocument $doc): ?string
    {
        if ($doc->pdf_status !== self::PDF_ARCHIVED || ! $doc->pdf_path || ! Storage::disk('local')->exists($doc->pdf_path)) {
            return null;
        }
        $bytes = (string) Storage::disk('local')->get($doc->pdf_path);

        return $doc->pdf_sha256 !== null && hash_equals($doc->pdf_sha256, hash('sha256', $bytes)) ? $bytes : null;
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
    private static function snapshot(array $payload, array $quote, int $revision, string $language, ?array $design = null): array
    {
        $biz = (array) ($payload['business'] ?? []);
        $owner = (array) ($payload['owner'] ?? []);

        return [
            'revision' => $revision,
            // لغةُ الورقة تُثبَّت معها: إعدادُ المنصّة يتغيّر، وما صدر لا يتغيّر
            'language' => $language,
            'issued_at' => now()->toDateString(),
            'valid_until' => now()->addDays(max(1, (int) ($payload['document']['valid_days'] ?? PlatformBilling::validDays())))->toDateString(),
            'customer' => [
                'company' => $biz['name'] ?? null, 'type' => $biz['type'] ?? null, 'city' => $biz['city'] ?? null,
                'address' => $biz['address'] ?? null, 'owner' => $owner['name'] ?? null,
                'phone' => $owner['phone'] ?? null, 'email' => $owner['email'] ?? null,
            ] + array_filter(['company_en' => $biz['name_en'] ?? null, 'cr' => $biz['cr'] ?? null, 'vat_number' => $biz['vat_number'] ?? null]),
            'provider' => PlatformDocuments::provider(),
            'platform' => PlatformBilling::snapshot(),
            // تصميمُ الورقة يُجمَّد مع الوثيقة: تغييرُ التصميم لاحقًا لا يمسّ ما صدر (والأقدمُ بلا `paper` يبقى بقالبه)
            'paper' => ['version' => PlatformPaper::VERSION, 'design' => PlatformInvoiceDesign::snapshot($design)],
            'quote' => $quote,
            'custom' => (bool) ($payload['agreement']['custom'] ?? false),
            'notes' => $payload['document']['public_notes'] ?? null,
            // بنودُ الاتفاق كما ستُكتب للشركة — مصدرُ الحقيقة عند الإنشاء، لا الكتالوجُ يومَها
            'terms' => [
                'mode' => $quote['mode'], 'cycle' => $quote['cycle'], 'policy' => $quote['policy'],
                'plan' => $quote['plan'],
                'custom' => (bool) ($payload['agreement']['custom'] ?? false),
                'reason' => $payload['agreement']['reason'] ?? null,
                'strict_integrations' => true,
            ] + $quote['entitlements'],
        ];
    }

    /**
     * ما يُقارَن لمعرفة أتغيّر الاتفاق — دون تاريخ الإصدار ورقم المراجعة ولغة الورقة.
     *
     * واللغةُ خارجَه لأنّ بصماتِ ما صدر قبل هذا الحقل حُسبت بدونه: إدخالُه يجعل كلَّ وثيقةٍ قديمةٍ
     * «مختلفةً» عن نفسها فتُطلب لها مراجعةٌ بلا تغيير. وكذلك `paper` (تصميمُ الورقة): تغييرُ التصميم وحدَه
     * ليس تغييرَ اتفاق فلا يُلزم مراجعةً جديدة.
     */
    private static function comparable(array $snapshot): array
    {
        unset($snapshot['revision'], $snapshot['issued_at'], $snapshot['valid_until'], $snapshot['language'], $snapshot['paper']);

        return $snapshot;
    }

    /**
     * لغةُ ما يصدر **الآن** — إعدادُ المنصّة لا لغةُ واجهة من أصدرها.
     *
     * تُقرأ مرّةً واحدةً عند الإصدار وتُكتب في اللقطة (`language`)؛ وما صدر لا يقرؤها بعد ذلك.
     */
    public static function language(): string
    {
        // تصميمُ المنصّة هو المالك: إن لم تُضبط لغتُه تبعت إعدادَ «لغة وثيقة التسجيل» القديم
        return PlatformInvoiceDesign::language();
    }

    /**
     * لغةُ وثيقةٍ صدرت — من لقطتها لا من الإعداد اليوم.
     *
     * الورقةُ عقدٌ أُرسل للعميل: تغييرُ لغة المنصّة بعده لا يُعيد كتابتَه بلغةٍ أخرى، لا في المعاينة ولا
     * الرابط العامّ ولا PDF ولا إعادة الأرشفة ولا إعادة الإرسال.
     *
     * واللقطاتُ الأقدم من هذا الحقل لا تُعدَّل: لغتُها تُستنبط ممّا جُمِّد فيها (أسماءُ الحدود كُتبت
     * بلغةٍ ما يومَ صدرت)، والعربيّةُ إن لم يدلّ شيء — وهي لغةُ المنصّة الأصليّة.
     */
    public static function languageOf(SignupRequestDocument $doc): string
    {
        $snap = (array) $doc->snapshot;
        if (in_array($snap['language'] ?? null, ['ar', 'en'], true)) {
            return $snap['language'];
        }

        $labels = implode(' ', array_map(
            fn ($l) => (string) (is_array($l) ? ($l['label'] ?? '') : ''),
            (array) ($snap['quote']['limits'] ?? []),
        ));

        return trim($labels) !== '' && ! preg_match('/\p{Arabic}/u', $labels) ? 'en' : 'ar';
    }

    /** الورقةُ نصًّا — مرسومةً من لقطتها لا من الكتالوج اليوم، وبلغتها هي لا بلغة الجلسة ولا الإعداد */
    public static function html(SignupRequestDocument $doc, array $with = []): string
    {
        $snap = (array) $doc->snapshot;

        // لقطةٌ بتصميمها المجمَّد تُرسم بمحرّك الورق نفسِه؛ والأقدمُ تبقى بقالبها القديم حرفًا
        if ((int) ($snap['paper']['version'] ?? 0) >= PlatformPaper::VERSION) {
            return PlatformPaper::html($snap, self::paperDoc($doc), $with);
        }

        $was = app()->getLocale();
        app()->setLocale(self::languageOf($doc));
        try {
            return view('pdf.signup-quote', ['doc' => $doc, 'snap' => $doc->snapshot] + $with)->render();
        } finally {
            app()->setLocale($was);
        }
    }

    /**
     * ما تحتاجه الورقةُ من الوثيقة نفسِها — رقمُها وتواريخُها وحالُها ومرجعُ طلبها.
     *
     * @return array<string, mixed>
     */
    public static function paperDoc(SignupRequestDocument $doc): array
    {
        $snap = (array) $doc->snapshot;
        $request = $doc->request;
        $total = (float) ($snap['quote']['total'] ?? 0);
        $paid = $request?->payment_status === 'paid';

        return [
            'kind' => 'preliminary', 'number' => $doc->number, 'language' => self::languageOf($doc),
            'issued_at' => $snap['issued_at'] ?? null, 'due_at' => $snap['valid_until'] ?? null,
            'status' => $total <= 0 ? 'waived' : ($paid ? 'paid' : 'unpaid'),
            'paid' => $paid ? $total : 0.0, 'remaining' => $paid || $total <= 0 ? 0.0 : $total,
            'agreement_number' => $request?->getAttribute('agreement_number'),
            'request_ref' => $request?->ref,
        ];
    }

    /**
     * معاينةُ ما سيصدر لمسوّدةٍ لم تُحفظ — بلا كتابة صفٍّ ولا رقم.
     *
     * تبني العرضَ بلغة التصميم الحاليّة والتصميمِ الحاليّ (أو `$design` لم يُحفظ بعد)، وتُخرج لقطةً
     * بالشكل الذي يصدر به المستند فعلًا — فالمعاينةُ والإصدارُ يمرّان من `snapshot()` نفسِه.
     *
     * @param  array<string, mixed>  $payload
     *                                         ومعها الطلبُ (إن كانت المسوّدةُ محفوظةً) تحمل المعاينةُ مرجعَه ورقمَ المراجعة والرقمَ الذي سيصدر — فتطابق
     *                                         الورقةَ التي ستصدر حرفًا (الرقمُ يُقرأ ولا يُحجز: المحجوزُ يُحجز عند الإصدار وحدَه).
     * @param  array<string, mixed>|null  $design
     * @return array{html: string, quote: array<string, mixed>}
     */
    public static function preview(array $payload, ?array $design = null, ?SignupRequest $request = null): array
    {
        $language = $design['language'] ?? self::language();
        $language = $language === 'en' ? 'en' : 'ar';
        $was = app()->getLocale();
        app()->setLocale($language);
        try {
            $quote = SignupQuote::build($payload);
        } catch (DomainException $e) {
            throw ValidationException::withMessages(['subscription.plan_id' => $e->getMessage()]);
        } finally {
            app()->setLocale($was);
        }

        $snapshot = self::snapshot($payload, $quote, ($request?->currentDocument()?->revision ?? 0) + 1, $language, $design);
        $number = $request ? self::nextNumber() : __('معاينة');

        return [
            'quote' => $quote,
            'html' => PlatformPaper::html($snapshot, [
                'kind' => 'preliminary', 'number' => $number, 'language' => $language,
                'issued_at' => $snapshot['issued_at'], 'due_at' => $snapshot['valid_until'],
                'status' => (float) $quote['total'] <= 0 ? 'waived' : 'unpaid',
                'paid' => 0.0, 'remaining' => (float) $quote['total'],
                'agreement_number' => $request?->getAttribute('agreement_number'), 'request_ref' => $request?->ref,
            ]),
        ];
    }

    public static function render(SignupRequestDocument $doc)
    {
        return Pdf::a4(self::html($doc), 'quote-'.$doc->number);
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
