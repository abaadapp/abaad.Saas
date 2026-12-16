<?php

namespace App\Support\Agreements;

use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\PlatformDocument;
use App\Models\PlatformDocumentTemplate;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Activity;
use App\Support\Addons\Catalog;
use App\Support\Billing;
use App\Support\Contention;
use App\Support\PlanFeatures;
use App\Support\PlatformDocuments;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupRequests;
use App\Support\Tenancy;
use DomainException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

/**
 * اتفاقيةُ الاشتراك والخدمات الموحّدة — يوقّعها العميلُ **مرّةً** عن الباقة وكلِّ خدمةٍ اختارها.
 *
 * ═══ لا نظامَ توقيعٍ ثانٍ ═══
 *
 * تُركَّب هنا من لقطة الوثيقة المبدئيّة (`SignupRequestDocument.snapshot`) ثمّ تُصدَر عبر محرّك المستندات
 * القائم (`PlatformDocuments::issueComposed` ثمّ `sign` و`hash` و`intact` و`archive`): الرابطُ والتوقيعُ والبصمةُ
 * والورقةُ المؤرشفةُ هي نفسُها. وهذا الصنفُ لا يوقّع ولا يخزّن توقيعًا.
 *
 * ═══ أيُّ خدماتٍ تدخل ═══
 *
 * ما تمنحه اللقطةُ المجمَّدةُ فعلًا — مزايا الاتفاق المحلول (`quote.features`: ما في الباقة وما اشتُري إضافةً)
 * وأسطرُ الإضافات (`quote.lines` بقدرتها أو رمزها) — مقاطَعًا مع رموز الخدمات التي لها قالبُ شروط. والشروطُ
 * العامّةُ (`general`) دائمًا. وشروطُ خدمةٍ ليست في الاشتراك **لا تظهر**. وقدرةٌ بلا قالبِ شروطٍ لا تُسمَّى
 * خدمةً هنا (تبقى في قسم المزايا كما في الوثيقة).
 *
 * ═══ واتفاقيةٌ واحدةٌ حيّةٌ لكلّ وثيقة ═══
 *
 * يُقفل صفُّ الطلب، وتُرَدّ الكتابةُ المصطدمةُ بفهرس (`signup_document_id`, `kind`) الجزئيّ بنقطة حفظٍ
 * (`Contention`) فتعيد ما سبق. ولا تُصدَر إلا من شروطٍ **معتمدةٍ قانونيًّا بإصدارها الحاليّ** — لا اتفاقٌ ملزمٌ
 * بمسوّدة.
 *
 * ═══ والتغييرُ بعد الإصدار ═══
 *
 * وثيقةٌ مبدئيّةٌ جديدةٌ قبل التوقيع تُلغي رابطَ الاتفاقية السابقة (`supersede`) وتلزم اتفاقيةٌ جديدة. والموقَّعةُ لا
 * تُعدَّل ولا تُلغى أبدًا: ما بعدها ملحقٌ (`addendum`) يشير إليها.
 */
final class UnifiedAgreement
{
    /** إصدارُ نصّ الإقرار — يُحفظ مع التوقيع، فمن غيّر النصَّ غدًا لا يغيّر ما وقّع عليه أحدٌ اليوم */
    public const CONSENT_VERSION = 'v1';

    /** إعدادُ المنصّة: يشترط اتفاقيةً موقّعةً قبل إنشاء شركةٍ مدفوعة (الأصل: مطفأ) */
    public const SETTING = 'signup_agreement_required';

    /** رمزُ الخدمة لما لا قدرةَ له — يُقرأ من رمز الإضافة */
    private const GENERAL = PlatformDocumentTemplate::GENERAL;

    // ──────────────────────────────── ما تغطّيه ────────────────────────────────

    /** هل الإعدادُ مفتوح؟ — الأصلُ مطفأ فلا يتغيّر شيءٌ عند النشر */
    public static function required(): bool
    {
        return in_array((string) Tenancy::platform(self::SETTING, '0'), ['1', 'true', 'on'], true);
    }

    /**
     * رموزُ الخدمات التي تغطّيها الاتفاقية: `general` ثمّ ما تمنحه اللقطةُ ولها قالبُ شروط.
     *
     * @return list<string>
     */
    public static function services(array $snapshot): array
    {
        $quote = (array) ($snapshot['quote'] ?? []);
        $granted = [];

        foreach ((array) ($quote['features'] ?? []) as $f) {
            if (is_array($f) && filled($f['key'] ?? null)) {
                $granted[] = (string) $f['key'];
            }
        }
        // أسطرُ الإضافات: القدرةُ التي تفتحها، وإلّا رمزُ الإضافة نفسُه (كالتكامل عبر API بلا بابٍ في النظام)
        foreach ((array) ($quote['lines'] ?? []) as $line) {
            if (is_array($line) && ($line['type'] ?? null) === 'addon') {
                $granted[] = (string) (filled($line['capability'] ?? null) ? $line['capability'] : ($line['code'] ?? ''));
            }
        }

        return self::withTerms($granted);
    }

    /**
     * الخدماتُ التي لها **شروطٌ خاصّة لازمة** — المجموعاتُ السبع مع الشروط العامّة (الثمانيةُ المعتمدة).
     *
     * ما في هذه القائمة ودخل الاشتراكَ لا تُصدَر له اتفاقيةٌ ملزمةٌ بلا قالبِ شروطه المعتمد: حذفُ القالب أو
     * فقدُه **يمنع** الإصدار ويقول السبب، ولا يُسقط شروطَ الخدمة بصمت. وما ليس فيها (التسويق، الولاء، المخزون،
     * التقارير…) تغطّيه الشروطُ العامّة وحدَها — إلّا أن يكتب له مديرُ المنصّة قالبًا خاصًّا فيدخل هو أيضًا.
     */
    public const SPECIAL_TERMS = [
        Catalog::POS, 'website', Catalog::WA_BUSINESS_APP, Catalog::WA_API, Catalog::INSTAGRAM, Catalog::GIFT_ORDERS, 'api_integrations',
    ];

    /** أتلزم هذه الخدمةَ شروطٌ خاصّة — أم تغطّيها العامّة؟ */
    public static function needsSpecialTerms(string $code): bool
    {
        return in_array($code, self::SPECIAL_TERMS, true)
            || PlatformDocumentTemplate::serviceTerms()->where('service_code', $code)->exists();
    }

    /**
     * يُبقي من الرموز ما تلزمه شروطٌ خاصّة — `general` أوّلًا ثمّ بترتيب القوالب (`section_sort`)، ثمّ ما لزمته
     * شروطٌ ولا قالبَ له (يبقى في القائمة ليُمنع به الإصدار — `termsBlockers` — لا ليُسقَط).
     *
     * @param  list<string>  $codes
     * @return list<string>
     */
    private static function withTerms(array $codes): array
    {
        $codes = array_values(array_unique(array_filter($codes, fn ($c) => $c !== '' && $c !== self::GENERAL)));
        $known = $codes === [] ? [] : PlatformDocumentTemplate::serviceTerms()->whereIn('service_code', $codes)
            ->orderBy('section_sort')->orderBy('id')->pluck('service_code')->all();
        $orphans = array_values(array_diff(array_intersect($codes, self::SPECIAL_TERMS), $known));

        return [self::GENERAL, ...array_values($known), ...$orphans];
    }

    /** قالبُ شروطٍ لرمز، أو null */
    public static function template(string $code): ?PlatformDocumentTemplate
    {
        return PlatformDocumentTemplate::serviceTerms()->where('service_code', $code)->first();
    }

    // ──────────────────────────────── التركيب ────────────────────────────────

    /**
     * الأقسامُ مرتّبةً — نصًّا مجمَّدًا بلغة الوثيقة.
     *
     * مقدّمُ الخدمة، الشركةُ والموقّع، الباقة، الحدود، المزايا والخدمات، الملخّصُ الماليّ (أرقامُ اللقطة نفسُها
     * بلا إعادة حساب)، المدّةُ والتجديد، الشروطُ العامّة، شروطُ كلّ خدمةٍ مغطّاة، إقرارُ العميل. والتوقيعُ الواحد
     * في آخر الصفحة (يرسمه القالب).
     *
     * @return list<array<string, mixed>>
     */
    public static function compose(SignupRequestDocument $doc): array
    {
        $snap = (array) $doc->snapshot;
        $lang = SignupDocuments::languageOf($doc);

        return self::inLanguage($lang, function () use ($snap, $lang) {
            $q = (array) ($snap['quote'] ?? []);
            $sections = [
                self::providerSection((array) ($snap['provider'] ?? [])),
                self::customerSection((array) ($snap['customer'] ?? [])),
                self::planSection($q),
                self::limitsSection($q),
                self::featuresSection($q),
                self::financialSection($q),
                self::renewalSection($q),
            ];
            foreach (self::services($snap) as $code) {
                if ($t = self::template($code)) {
                    $sections[] = self::termsSection($t, $lang);
                }
            }
            $sections[] = ['key' => 'acknowledgement', 'type' => 'text', 'title' => __('إقرار العميل'), 'text' => self::consent($lang)];

            return array_values(array_filter($sections));
        });
    }

    /** نصُّ الإقرار بلغة الاتفاقية — صفحةُ التوقيع وورقتُه وما يُحفظ عند التوقيع */
    public static function consent(string $lang): string
    {
        return self::inLanguage($lang === 'en' ? 'en' : 'ar', fn () => __('أقرّ بأنني مخوَّلٌ بالتوقيع عن الشركة، وأنني قرأت هذه الاتفاقية كاملةً — الباقة والخدمات والأسعار والمدّة وكلّ الشروط — وأوافق عليها، وأن رسم توقيعي هنا وضغطي «إرسال التوقيع» توقيعٌ مني على هذه الاتفاقية.'));
    }

    /** مرّةً واحدةً بلغة الاتفاقية ثمّ تُعاد لغةُ الجلسة */
    private static function inLanguage(string $lang, callable $fn): mixed
    {
        $was = app()->getLocale();
        app()->setLocale($lang === 'en' ? 'en' : 'ar');
        try {
            return $fn();
        } finally {
            app()->setLocale($was);
        }
    }

    private static function money(mixed $v): string
    {
        return number_format((float) $v, 3, '.', '').' '.__('ر.ع');
    }

    /** @param  list<array{0:string,1:?string}>  $pairs */
    private static function kv(string $key, string $title, array $pairs): ?array
    {
        $rows = array_values(array_filter($pairs, fn ($p) => filled($p[1] ?? null)));

        return $rows === [] ? null : ['key' => $key, 'type' => 'kv', 'title' => $title, 'rows' => $rows];
    }

    private static function providerSection(array $p): ?array
    {
        return self::kv('provider', __('الطرف الأول · مزوّد الخدمة'), [
            [__('الاسم القانوني'), $p['legal_name'] ?? $p['name'] ?? null],
            [__('الاسم التجاري للمنصة'), $p['trade_name'] ?? null],
            [__('السجل التجاري'), $p['cr'] ?? null],
            [__('العنوان'), $p['address'] ?? null],
            [__('البريد الإلكتروني'), $p['email'] ?? null],
            [__('الهاتف'), $p['phone'] ?? null],
        ]);
    }

    private static function customerSection(array $c): ?array
    {
        return self::kv('customer', __('الطرف الثاني · العميل والموقّع المخوَّل'), [
            [__('اسم الشركة'), $c['company'] ?? null],
            [__('نوع النشاط'), $c['type'] ?? null],
            [__('المدينة'), $c['city'] ?? null],
            [__('العنوان'), $c['address'] ?? null],
            [__('المالك / الموقّع المخوَّل'), $c['owner'] ?? null],
            [__('الهاتف'), $c['phone'] ?? null],
            [__('البريد الإلكتروني'), $c['email'] ?? null],
        ]);
    }

    private static function planSection(array $q): ?array
    {
        $plan = (array) ($q['plan'] ?? []);
        $line = collect((array) ($q['lines'] ?? []))->firstWhere('type', 'plan');

        return self::kv('plan', __('الباقة'), [
            [__('الباقة'), $plan['name'] ?? null],
            [__('دورة الاشتراك'), isset($q['cycle']) ? __(Catalog::cycleLabel($q['cycle'])) : null],
            [__('سعر الباقة'), $line ? self::money($line['total']) : null],
        ]);
    }

    private static function limitsSection(array $q): ?array
    {
        $rows = [];
        foreach ((array) ($q['limits'] ?? []) as $l) {
            $rows[] = [(string) ($l['label'] ?? ''), ! empty($l['unlimited']) ? __('غير محدود') : (string) ($l['value'] ?? '')];
        }

        return self::kv('limits', __('الحدود'), $rows);
    }

    private static function featuresSection(array $q): ?array
    {
        $src = ['plan' => __('ضمن الباقة'), 'custom' => __('اتفاق مخصّص'), 'addon' => __('إضافة مدفوعة')];
        $rows = [];
        $seen = [];
        foreach ((array) ($q['features'] ?? []) as $f) {
            $k = ($f['key'] ?? '').'|'.($f['label'] ?? '');
            if (isset($seen[$k])) {
                continue;
            }
            $seen[$k] = true;
            $rows[] = [(string) ($f['label'] ?? $f['key'] ?? ''), $src[$f['source'] ?? ''] ?? (string) ($f['source'] ?? '')];
        }

        return self::kv('features', __('المزايا والخدمات المشمولة'), $rows);
    }

    /**
     * الملخّصُ الماليّ — **أرقامُ اللقطة نفسُها**: أسطرُها ومجموعُها وخصمُها وضريبتُها وإجماليُّها.
     *
     * ويُحمل معه `figures` كما هي في اللقطة (نصوصًا بأرقامها) فيُقارَن بها ما يُعرض، ولا يُعاد حسابُ شيء.
     */
    private static function financialSection(array $q): array
    {
        $rows = [];
        foreach ((array) ($q['lines'] ?? []) as $l) {
            $rows[] = [(string) ($l['name'] ?? ''), (string) ($l['quantity'] ?? 1), self::money($l['unit'] ?? 0), self::money($l['total'] ?? 0)];
        }
        $foot = [];
        $hasDiscount = (float) ($q['discount']['amount'] ?? 0) > 0;
        $tax = (array) ($q['tax'] ?? []);
        if ($hasDiscount || ! empty($tax['applicable'])) {
            $foot[] = [__('المجموع'), self::money($q['subtotal'] ?? 0)];
        }
        if (! empty($tax['applicable'])) {
            $foot[] = [__('الضريبة').' ('.($tax['rate'] ?? 0).'%)', self::money($tax['amount'] ?? 0)];
        }
        $foot[] = [__('الإجمالي المستحق'), self::money($q['total'] ?? 0)];

        return [
            'key' => 'financial', 'type' => 'table', 'title' => __('الملخّص المالي'),
            'head' => [__('البند'), __('الكمية'), __('سعر الوحدة'), __('الإجمالي')],
            'rows' => $rows, 'foot' => $foot,
            'figures' => [
                'lines' => array_map(fn ($l) => ['name' => $l['name'] ?? null, 'quantity' => $l['quantity'] ?? null, 'unit' => $l['unit'] ?? null, 'total' => $l['total'] ?? null], (array) ($q['lines'] ?? [])),
                'subtotal' => $q['subtotal'] ?? null, 'discount' => $q['discount'] ?? null, 'tax' => $q['tax'] ?? null,
                'total' => $q['total'] ?? null, 'renewal' => $q['renewal'] ?? null,
                'setup' => $q['renewal_breakdown']['one_time'] ?? null,
            ],
        ];
    }

    private static function renewalSection(array $q): ?array
    {
        $rb = $q['renewal_breakdown'] ?? null;
        $pairs = [
            [__('دورة الاشتراك'), isset($q['cycle']) ? __(Catalog::cycleLabel($q['cycle'])) : null],
            [__('بداية الاشتراك'), __('من تاريخ سداد رسوم الدورة الأولى وتفعيلها — لا يبدأ بالتوقيع وحده')],
            [__('التجديد'), __('لا يتجدد الاشتراك تلقائيًّا ولا يُخصم شيءٌ دون سداد؛ يُمدَّد بسداد رسوم الدورة الجديدة')],
        ];
        if (is_array($rb)) {
            $pairs[] = [__('مبلغ التجديد القادم'), self::money($rb['total'] ?? $q['renewal'] ?? 0)];
            foreach ((array) ($rb['addons'] ?? []) as $a) {
                $pairs[] = [__('تجديد').' '.($a['name'] ?? ''), self::money($a['amount'] ?? 0)];
            }
            // بندٌ ماليٌّ مخصّصٌ يتكرّر مع الدورة — مبلغٌ فقط لا يفتح خدمةً
            foreach ((array) ($rb['custom'] ?? []) as $c) {
                $pairs[] = [__('تجديد').' '.($c['name'] ?? ''), self::money($c['amount'] ?? 0)];
            }
            if ((float) ($rb['one_time'] ?? 0) > 0) {
                $pairs[] = [__('رسوم التأسيس (مرّة واحدة)'), self::money($rb['one_time'])];
            }
        }

        return self::kv('term', __('المدة والتجديد'), $pairs);
    }

    private static function termsSection(PlatformDocumentTemplate $t, string $lang): array
    {
        $items = $lang === 'en' ? ($t->terms_en ?? []) : ($t->terms ?? []);

        return [
            'key' => 'terms:'.$t->service_code, 'type' => 'terms', 'code' => $t->service_code,
            'title' => $lang === 'en' ? ($t->title_en ?: $t->title) : $t->title,
            'items' => array_values(array_map(fn ($i) => ['h' => (string) ($i['h'] ?? ''), 'b' => (string) ($i['b'] ?? '')], $items)),
        ];
    }

    /**
     * رمزُ الخدمة ← قالبُها وإصدارُه وبصمةُ نصّه — يُجمَّد في الاتفاقية يومَ الإصدار.
     *
     * @param  list<string>  $codes
     */
    private static function termsVersions(array $codes): array
    {
        $out = [];
        foreach ($codes as $code) {
            if ($t = self::template($code)) {
                $out[$code] = ['template_id' => $t->id, 'version' => (int) $t->version, 'hash' => $t->contentHash()];
            }
        }

        return $out;
    }

    // ──────────────────────────────── المنع ────────────────────────────────

    /**
     * ما يمنع إصدارَ اتفاقيةٍ ملزمة — بعباراتٍ تُقرأ.
     *
     * @return list<string>
     */
    public static function blockers(SignupRequestDocument $doc): array
    {
        $out = [];
        $request = $doc->request;
        if (! $doc->is_current || $doc->status !== 'issued' || ($request && $request->document_status !== 'issued')) {
            $out[] = __('الوثيقة المبدئية ليست الحالية المطابقة للاتفاق — أصدر نسخةً محدَّثةً أوّلًا.');
        }

        $lang = SignupDocuments::languageOf($doc);

        return [...$out, ...self::termsBlockers(self::services((array) $doc->snapshot), $lang)];
    }

    /**
     * شروطٌ ناقصةٌ أو غيرُ معتمدةٍ قانونيًّا بإصدارها الحاليّ.
     *
     * @param  list<string>  $codes
     * @return list<string>
     */
    private static function termsBlockers(array $codes, string $lang): array
    {
        $out = [];
        foreach ($codes as $code) {
            $t = self::template($code);
            if (! $t) {
                $out[] = __('الخدمة «:c» تلزمها شروطٌ خاصّة ولا قالبَ شروطٍ لها — لا تُصدَر اتفاقيةٌ ملزمة قبل إضافته واعتماده.', ['c' => $code]);
            } elseif (! $t->legallyApproved()) {
                $out[] = __('شروط «:t» (:c) غير معتمدةٍ قانونيًّا للإصدار :v — لا تُصدَر اتفاقيةٌ ملزمة.', ['t' => $t->title, 'c' => $code, 'v' => $t->version]);
            } elseif ($lang === 'en' && array_filter($t->terms_en ?? [], fn ($i) => trim((string) ($i['b'] ?? '')) !== '') === []) {
                $out[] = __('لا نصَّ إنجليزيًّا لشروط «:t» (:c).', ['t' => $t->title, 'c' => $code]);
            }
        }

        return $out;
    }

    // ──────────────────────────────── الإصدار ────────────────────────────────

    /**
     * يُصدر الاتفاقيةَ للوثيقة المبدئيّة — أو يعيد القائمةَ لها (ضغطتان لا تُصدران اثنتين).
     *
     * والرمزُ الصريحُ يُرى مرّةً: على المستند المُعاد `plainToken` عند الإصدار الجديد فقط، وإلّا null
     * فيُطلب رابطٌ جديد (`reissueLink`).
     *
     * @param  array{name?:?string, phone?:?string, email?:?string}  $signatory
     */
    public static function issue(SignupRequestDocument $doc, User $by, array $signatory = []): PlatformDocument
    {
        $out = null;
        for ($attempt = 0; $attempt < 3 && $out === null; $attempt++) {
            $out = Contention::attempt(fn () => self::issueUnderLock((int) $doc->signup_request_id, (int) $doc->id, $by, $signatory));
            // اصطدم بفهرس الاتفاقية الحيّة: سبقه غيرُه — يعيد ما كتبه
            $out ??= self::live((int) $doc->id);
        }
        if ($out === null) {
            throw new DomainException(__('تعذّر إصدار الاتفاقية — أعد المحاولة.'));
        }

        return $out;
    }

    private static function issueUnderLock(int $requestId, int $docId, User $by, array $signatory): PlatformDocument
    {
        $request = SignupRequest::whereKey($requestId)->lockForUpdate()->firstOrFail();
        $doc = SignupRequestDocument::whereKey($docId)->firstOrFail();

        if ($existing = self::live($doc->id)) {
            return $existing;
        }
        if ($blockers = self::blockers($doc->setRelation('request', $request))) {
            throw ValidationException::withMessages(['agreement' => $blockers]);
        }

        $snap = (array) $doc->snapshot;
        $c = (array) ($snap['customer'] ?? []);
        $lang = SignupDocuments::languageOf($doc);
        $sections = self::compose($doc);
        $codes = self::services($snap);

        [$agreement, $token] = PlatformDocuments::issueComposed($by, [
            'kind' => PlatformDocument::KIND_AGREEMENT,
            'title' => self::inLanguage('ar', fn () => __('اتفاقية اشتراك وخدمات')),
            'title_en' => 'Subscription & Services Agreement',
            'language' => $lang,
            'composed' => $sections,
            'terms' => self::flatTerms($sections),
            'provider' => (array) ($snap['provider'] ?? []) + ['name' => '', 'legal_name' => '', 'trade_name' => '', 'cr' => '', 'address' => '', 'email' => '', 'phone' => '', 'website' => ''],
            'client' => [
                'name' => trim((string) ($signatory['name'] ?? '')) ?: (string) ($c['owner'] ?? ''),
                'biz' => (string) ($c['company'] ?? ''),
                'phone' => (string) (($signatory['phone'] ?? null) ?: ($c['phone'] ?? '')),
                'email' => (string) (($signatory['email'] ?? null) ?: ($c['email'] ?? '')),
                'addr' => (string) ($c['address'] ?? ''),
            ],
            'terms_versions' => self::termsVersions($codes),
            'source_hash' => $doc->snapshot_hash,
            'signup_request_id' => $request->id,
            'signup_document_id' => $doc->id,
            'amount' => $snap['quote']['total'] ?? null,
            'amount_label' => self::inLanguage($lang, fn () => __('الإجمالي المستحق')),
            'days' => PlatformDocuments::DEFAULT_DAYS * 2,
        ]);
        $agreement->plainToken = $token;

        Activity::log('created', 'ركّب اتفاقيةً موحّدةً '.$agreement->number.' من الوثيقة '.$doc->number.' — خدمات: '.implode('، ', $codes), [
            'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
        ]);

        return $agreement;
    }

    /** الاتفاقيةُ الحيّةُ (غيرُ الملغاة) لوثيقةٍ مبدئيّة */
    private static function live(int $signupDocumentId): ?PlatformDocument
    {
        return PlatformDocument::where('signup_document_id', $signupDocumentId)->where('kind', PlatformDocument::KIND_AGREEMENT)
            ->where('status', '<>', PlatformDocument::CANCELLED)->first();
    }

    /** بنودُ الشروط وحدها مسطّحةً — لقائمة المستندات القديمة وبصمتها */
    private static function flatTerms(array $sections): array
    {
        $out = [];
        foreach ($sections as $s) {
            if (($s['type'] ?? null) === 'terms') {
                foreach ($s['items'] as $i) {
                    $out[] = $i;
                }
            }
        }

        return $out;
    }

    /** رابطٌ جديدٌ — والقديمُ يموت. يعيد الرابطَ الصريح مرّةً */
    public static function reissueLink(PlatformDocument $agreement): string
    {
        return route('documents.sign', PlatformDocuments::reissueToken($agreement));
    }

    // ──────────────────────────────── الإلغاء عند التغيير ────────────────────────────────

    /**
     * يُلغي الاتفاقياتِ **غيرَ الموقَّعة** التي لم تعد تطابق الوثيقةَ الحاليّة للطلب — فيموت رابطُها.
     *
     * وتُنادى عند كلّ ما يُسقط الوثيقةَ: مراجعةٌ جديدة (`SignupDocuments::issueUnderLock`)، وتعديلُ المسوّدة
     * بعد الإصدار، وإلغاءُ الطلب. والموقَّعةُ لا تُمسّ هنا ولا في أيّ مكان.
     *
     * @return int ما أُلغي
     */
    public static function supersede(SignupRequest $request): int
    {
        $request = $request->fresh() ?? $request;
        $current = $request->currentDocument();
        $matches = $current !== null && $request->document_status === 'issued' && $request->status !== SignupRequests::CANCELLED;

        $stale = PlatformDocument::where('signup_request_id', $request->id)->where('kind', PlatformDocument::KIND_AGREEMENT)
            ->where('status', PlatformDocument::SENT)
            ->when($matches, fn ($q) => $q->where('signup_document_id', '<>', $current->id))
            ->pluck('id');
        if ($stale->isEmpty()) {
            return 0;
        }

        // بالاستعلام لا بالنموذج: لا يعبث به حارسُ الموقَّع، ويُشترط `sent` في الجملة نفسها فلا يُلغى موقَّعٌ سبق
        $n = PlatformDocument::whereIn('id', $stale)->where('status', PlatformDocument::SENT)->update([
            'status' => PlatformDocument::CANCELLED, 'cancelled_at' => now(),
            'cancel_reason' => 'superseded', 'updated_at' => now(),
        ]);
        if ($n > 0) {
            Activity::log('updated', 'أُلغيت الاتفاقية غير الموقّعة لطلب '.$request->company_name.' لتغيّر الوثيقة المبدئية — رابطها لم يعد يعمل', [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);
        }

        return $n;
    }

    /**
     * هل سقط أصلُ هذه الاتفاقيةِ (وثيقتُها المبدئيّة) قبل أن تُوقَّع؟ — فحصٌ عند فتح الرابط والتوقيع،
     * فرابطٌ لم يبلغه إلغاءٌ بقي حيًّا لا يُوقَّع.
     */
    public static function superseded(PlatformDocument $doc): bool
    {
        if ($doc->status === PlatformDocument::SIGNED) {
            return false;
        }
        if ($doc->kind === PlatformDocument::KIND_ADDENDUM) {
            return self::addendumStale($doc);
        }
        if ($doc->kind !== PlatformDocument::KIND_AGREEMENT || ! $doc->signup_document_id) {
            return false;
        }
        $source = SignupRequestDocument::with('request')->find($doc->signup_document_id);

        return $source === null || ! $source->is_current || $source->status !== 'issued'
            || $source->request?->document_status !== 'issued' || $source->request?->status === SignupRequests::CANCELLED
            || ($doc->source_hash !== null && $source->snapshot_hash !== $doc->source_hash);
    }

    /**
     * ملحقٌ لم يعد يطابق ما كُتب له: فاتورتُه أُلغيت، أو طلبٌ منه أُلغي، أو تغيّر سعرُه أو كمّيّتُه أو دورتُه.
     *
     * فلا يُوقَّع على عرضٍ تغيّر — يُلغى ويصدر غيرُه بالأرقام الجديدة.
     */
    private static function addendumStale(PlatformDocument $doc): bool
    {
        if ($doc->invoice_id) {
            $invoice = Invoice::find($doc->invoice_id);
            if ($invoice === null || $invoice->status === Billing::CANCELLED) {
                return true;
            }
        }
        $ids = array_map('intval', (array) $doc->order_ids);
        if ($ids === []) {
            // ملحقُ تغييرِ باقةٍ أو سعر: بصمتُه من فاتورته
            return $doc->invoice_id !== null && $doc->source_hash !== null
                && ! hash_equals((string) $doc->source_hash, self::invoiceHash(Invoice::find($doc->invoice_id)));
        }
        $orders = AddonOrder::whereIn('id', $ids)->orderBy('id')->get();

        return $orders->count() !== count($ids)
            || $orders->contains(fn (AddonOrder $o) => $o->status === 'cancelled')
            || ($doc->source_hash !== null && ! hash_equals((string) $doc->source_hash, self::ordersHash($orders->all())));
    }

    /** @param  list<AddonOrder>  $orders */
    private static function ordersHash(array $orders): string
    {
        usort($orders, fn ($a, $b) => $a->id <=> $b->id);

        return hash('sha256', json_encode(array_map(fn ($o) => [$o->id, (string) $o->amount, $o->cycle, (int) $o->quantity], $orders)));
    }

    private static function invoiceHash(?Invoice $invoice): string
    {
        return $invoice === null ? '' : hash('sha256', json_encode([
            $invoice->id, (string) $invoice->amount, (int) $invoice->plan_id, (array) ($invoice->paper['quote']['lines'] ?? []), $invoice->paper['quote']['cycle'] ?? null,
        ]));
    }

    /** يُلغي ما سقط أصلُه ويقول أسقط؟ — يُنادى من الرابط العامّ */
    public static function cancelIfSuperseded(PlatformDocument $doc): bool
    {
        if (! self::superseded($doc)) {
            return false;
        }
        PlatformDocument::whereKey($doc->id)->where('status', PlatformDocument::SENT)->update([
            'status' => PlatformDocument::CANCELLED, 'cancelled_at' => now(), 'cancel_reason' => 'superseded', 'updated_at' => now(),
        ]);
        $doc->refresh();

        return $doc->status === PlatformDocument::CANCELLED;
    }

    // ──────────────────────────────── الحارس والربط ────────────────────────────────

    /**
     * شرطُ إنشاء شركةٍ مدفوعة: اتفاقيةٌ موقَّعةٌ سليمةٌ مركَّبةٌ من الوثيقة المعتمدة نفسِها.
     *
     * مطفأٌ ما لم يُفتح الإعداد (`signup_agreement_required`). والتجربةُ والمنحةُ والمعفى (إجماليُّه صفر) خارجَه.
     */
    public static function assertSigned(SignupRequest $request, SignupRequestDocument $doc): void
    {
        if (! self::required() || (float) $doc->total <= 0) {
            return;
        }
        $signed = PlatformDocument::where('signup_document_id', $doc->id)->where('kind', PlatformDocument::KIND_AGREEMENT)
            ->where('status', PlatformDocument::SIGNED)->first();

        if (! $signed || ! PlatformDocuments::intact($signed) || $signed->source_hash === null
            || ! hash_equals((string) $signed->source_hash, (string) $doc->snapshot_hash)) {
            throw ValidationException::withMessages([
                'agreement' => __('لا تُنشأ الشركةُ قبل أن يوقّع العميلُ اتفاقية الاشتراك والخدمات المطابقة للوثيقة المعتمدة.'),
            ]);
        }
    }

    /** يربط اتفاقيات الطلب (وملاحقه) بالشركة الجديدة دون تكرار صفوف — فتظهر في ملفّها */
    public static function linkToCompany(SignupRequest $request, Business $business): int
    {
        return PlatformDocument::where('signup_request_id', $request->id)->whereNull('client_business_id')
            ->update(['client_business_id' => $business->id]);
    }

    /**
     * حالةُ اتفاقية الطلب — لشاشة الطلب وملفّ العميل المحتمل.
     *
     * والرابطُ الصريحُ لا يُخزَّن (الرمزُ مبصوم): يظهر `sign_url` مرّةً عند الإصدار أو تجديد الرابط فقط.
     *
     * @return array<string, mixed>
     */
    public static function forRequest(SignupRequest $request): array
    {
        $doc = PlatformDocument::where('signup_request_id', $request->id)->where('kind', PlatformDocument::KIND_AGREEMENT)
            ->where('status', '<>', PlatformDocument::CANCELLED)->latest('id')->first();
        $current = $request->currentDocument();

        $base = ['exists' => false, 'required' => self::required(), 'source_matches' => false, 'sign_url' => null];
        if (! $doc) {
            return $base + ['id' => null, 'number' => null, 'status' => 'none', 'signed_at' => null, 'signer_name' => null, 'signer_role' => null, 'intact' => null, 'pdf_url' => null, 'show_url' => null];
        }

        $signed = $doc->status === PlatformDocument::SIGNED;

        return [
            'exists' => true, 'required' => self::required(), 'id' => $doc->id, 'number' => $doc->number,
            'status' => $doc->state(),
            'signed_at' => $doc->signed_at?->toIso8601String(),
            'signer_name' => $signed ? ($doc->client['name'] ?? null) : null,
            'signer_role' => $signed ? $doc->signer_role : null,
            'intact' => $signed ? PlatformDocuments::intact($doc) : null,
            'source_matches' => $current !== null && $doc->source_hash !== null && hash_equals($doc->source_hash, (string) $current->snapshot_hash),
            'sign_url' => null,
            'pdf_url' => route('super-admin.documents.pdf', $doc->id),
            'show_url' => route('super-admin.documents.show', $doc->id),
            'expires_at' => $doc->expires_at?->toIso8601String(),
        ];
    }

    // ──────────────────────────────── الملحق ────────────────────────────────

    /**
     * ما يمنع إصدارَ ملحقٍ لهذه الطلبات.
     *
     * @param  list<AddonOrder>  $orders
     * @return list<string>
     */
    public static function addendumBlockers(Business $business, array $orders): array
    {
        if ($orders === []) {
            return [__('لا طلبات إضافاتٍ للملحق.')];
        }
        $out = [];
        foreach ($orders as $o) {
            if ((int) $o->business_id !== (int) $business->id) {
                $out[] = __('طلبٌ لشركةٍ أخرى.');
            } elseif (! in_array($o->status, ['requested', 'invoiced'], true)) {
                $out[] = __('الطلب :n ليس بانتظار الاعتماد أو السداد.', ['n' => $o->id]);
            }
        }
        $ids = collect($orders)->pluck('id')->map(fn ($i) => (int) $i)->sort()->values()->all();
        $covered = PlatformDocument::where('client_business_id', $business->id)->where('kind', PlatformDocument::KIND_ADDENDUM)
            ->where('status', '<>', PlatformDocument::CANCELLED)->get()
            ->first(fn (PlatformDocument $d) => array_intersect($ids, (array) $d->order_ids) !== [] && collect((array) $d->order_ids)->map(fn ($i) => (int) $i)->sort()->values()->all() !== $ids);
        if ($covered) {
            $out[] = __('بعض هذه الطلبات في ملحقٍ قائم: :n.', ['n' => $covered->number]);
        }

        $lang = self::addendumLanguage($business);
        $codes = self::withTerms(array_map(fn ($c) => (string) $c, self::orderCodes($orders)));

        return [...$out, ...self::termsBlockers(array_values(array_diff($codes, [self::GENERAL])), $lang)];
    }

    /** @param  list<AddonOrder>  $orders */
    private static function orderCodes(array $orders): array
    {
        return array_map(function (AddonOrder $o) {
            $a = $o->addon;

            return filled($a?->capability) ? $a->capability : (string) $a?->code;
        }, $orders);
    }

    private static function parentAgreement(Business $business): ?PlatformDocument
    {
        return PlatformDocument::where('client_business_id', $business->id)->where('kind', PlatformDocument::KIND_AGREEMENT)
            ->where('status', PlatformDocument::SIGNED)->latest('id')->first();
    }

    private static function addendumLanguage(Business $business): string
    {
        return self::parentAgreement($business)?->language ?? SignupDocuments::language();
    }

    /**
     * ملحقٌ واحدٌ لكلّ إضافاتٍ اشتُريت بعد قيام الحساب — يوقّعه العميل مرّةً. لا يُفعّل شيئًا:
     * التفعيلُ عند سداد الفاتورة كما كان (`AddonOrders::settle`).
     *
     * @param  list<AddonOrder>  $orders
     */
    public static function addendum(Business $business, array $orders, User $by): PlatformDocument
    {
        $ids = collect($orders)->pluck('id')->map(fn ($i) => (int) $i)->sort()->values()->all();

        $out = Contention::attempt(function () use ($business, $by, $ids) {
            Business::whereKey($business->id)->lockForUpdate()->firstOrFail();
            // الطلباتُ نفسُها: الملحقُ نفسُه (ضغطتان لا تُصدران اثنين)
            $same = PlatformDocument::where('client_business_id', $business->id)->where('kind', PlatformDocument::KIND_ADDENDUM)
                ->where('status', '<>', PlatformDocument::CANCELLED)->get()
                ->first(fn (PlatformDocument $d) => collect((array) $d->order_ids)->map(fn ($i) => (int) $i)->sort()->values()->all() === $ids);
            if ($same && ! self::cancelIfSuperseded($same)) {
                return $same;
            }

            $fresh = AddonOrder::with('addon')->whereIn('id', $ids)->get()->all();
            if ($blockers = self::addendumBlockers($business, $fresh)) {
                throw ValidationException::withMessages(['agreement' => $blockers]);
            }

            return self::issueAddendum($business, $fresh, $by);
        });

        return $out ?? throw new DomainException(__('تعذّر إصدار الملحق — أعد المحاولة.'));
    }

    /** @param  list<AddonOrder>  $orders */
    private static function issueAddendum(Business $business, array $orders, User $by): PlatformDocument
    {
        $parent = self::parentAgreement($business);
        $lang = self::addendumLanguage($business);
        $codes = array_values(array_diff(self::withTerms(self::orderCodes($orders)), [self::GENERAL]));

        $sections = self::inLanguage($lang, function () use ($orders, $codes, $parent, $lang, $business) {
            $rows = [];
            $sum = 0.0;
            foreach ($orders as $o) {
                $rows[] = [(string) ($lang === 'en' ? ($o->addon->name_en ?: $o->addon->name) : $o->addon->name), (string) $o->quantity,
                    self::money($o->unit_price), self::money($o->amount), __(Catalog::cycleLabel($o->cycle))];
                $sum += (float) $o->amount;
            }
            $sections = array_filter([
                self::kv('original', __('الاتفاقية الأصلية'), [
                    [__('رقم الاتفاقية الأصلية'), $parent?->number ?? __('لا اتفاقية موقّعة مسجّلة لهذه الشركة')],
                    [__('اسم الشركة'), $business->name],
                ]),
                ['key' => 'services', 'type' => 'table', 'title' => __('الخدمات الجديدة والأسعار'),
                    'head' => [__('الخدمة'), __('الكمية'), __('سعر الوحدة'), __('الإجمالي'), __('الدورة')],
                    'rows' => $rows, 'foot' => [[__('الإجمالي المستحق'), self::money($sum)]],
                    'figures' => ['total' => number_format($sum, 3, '.', ''), 'orders' => array_map(fn ($o) => ['id' => $o->id, 'unit' => (string) $o->unit_price, 'amount' => (string) $o->amount, 'cycle' => $o->cycle, 'quantity' => (int) $o->quantity], $orders)]],
                self::kv('effect', __('الأثر على التجديد'), [
                    [__('التفعيل'), __('تُفعَّل الخدمات الجديدة عند سداد فاتورتها فقط — لا يفعّلها التوقيع')],
                    [__('التجديد'), __('تتجدّد كل إضافةٍ بسعرها المبيَّن مع دورتها، ولا يتجدّد شيءٌ تلقائيًّا دون سداد')],
                    [__('الخصومات ورسوم التأسيس'), __('لا خصمَ ولا رسومَ تأسيسٍ في هذا الملحق غيرُ المبيَّن في الجدول')],
                ]),
            ]);
            foreach ($codes as $code) {
                if ($t = self::template($code)) {
                    $sections[] = self::termsSection($t, $lang);
                }
            }
            $sections[] = ['key' => 'acknowledgement', 'type' => 'text', 'title' => __('إقرار العميل'), 'text' => self::consent($lang)];

            return array_values($sections);
        });

        $provider = $parent?->provider ?: PlatformDocuments::provider();
        [$doc, $token] = PlatformDocuments::issueComposed($by, [
            'kind' => PlatformDocument::KIND_ADDENDUM,
            'title' => self::inLanguage('ar', fn () => __('ملحق اتفاقية اشتراك وخدمات')),
            'title_en' => 'Addendum to the Subscription & Services Agreement',
            'language' => $lang,
            'composed' => $sections,
            'terms' => self::flatTerms($sections),
            'provider' => $provider,
            'client' => ($parent?->client ?? []) + ['name' => (string) $business->owner_name, 'biz' => (string) $business->name, 'phone' => (string) $business->phone, 'email' => (string) $business->email],
            'terms_versions' => self::termsVersions($codes),
            'source_hash' => self::ordersHash($orders),
            'parent_document_id' => $parent?->id,
            'client_business_id' => $business->id,
            'signup_request_id' => $parent?->signup_request_id,
            'order_ids' => collect($orders)->pluck('id')->map(fn ($i) => (int) $i)->sort()->values()->all(),
            'amount' => number_format(collect($orders)->sum(fn ($o) => (float) $o->amount), 3, '.', ''),
            'amount_label' => self::inLanguage($lang, fn () => __('الإجمالي المستحق')),
        ]);
        $doc->plainToken = $token;

        // طلباتٌ على فاتورةٍ واحدةٍ هي كلُّ جديدها: الملحقُ ملحقُ تلك الفاتورة بعينها
        $invoiceIds = collect($orders)->pluck('invoice_id')->filter()->unique();
        if ($invoiceIds->count() === 1 && ($invoice = Invoice::find($invoiceIds->first()))
            && self::newOrders($invoice)->pluck('id')->sort()->values()->all() === collect($orders)->pluck('id')->sort()->values()->all()) {
            self::linkInvoice($invoice, $doc);
        }

        return $doc;
    }

    // ──────────────────────────────── العمليّةُ وفاتورتُها وملحقُها ────────────────────────────────

    /** يربط الفاتورةَ بالاتفاقية أو الملحق الذي يحكمها — من الجهتين، ولا يمسّ ما وُقِّع عليه */
    public static function linkInvoice(Invoice $invoice, PlatformDocument $doc): void
    {
        Invoice::whereKey($invoice->id)->update(['agreement_document_id' => $doc->id]);
        $invoice->agreement_document_id = $doc->id;
        if ($doc->invoice_id === null) {
            PlatformDocument::whereKey($doc->id)->whereNull('invoice_id')->update(['invoice_id' => $invoice->id]);
            $doc->setRawAttributes(['invoice_id' => $invoice->id] + $doc->getAttributes(), true);
        }
    }

    /** طلباتُ الإضافات **الجديدة** على فاتورةٍ (لا تجديداتُها) — غيرَ الملغاة */
    private static function newOrders(Invoice $invoice): Collection
    {
        return AddonOrder::with('addon')->where('invoice_id', $invoice->id)->where('kind', 'new')
            ->where('status', '<>', 'cancelled')->orderBy('id')->get();
    }

    /**
     * أتحتاج هذه الفاتورةُ موافقةً جديدةً من العميل (ملحقًا)؟
     *
     * نعم: خدماتٌ جديدةٌ تُشترى بعد قيام الحساب، وترقيةُ الباقة، وتجديدٌ بسعرٍ غيرِ سعر الدورة السابقة.
     * لا: فاتورةُ طلب التسجيل (اتفاقيتُها الأصليّةُ تحكمها)، وتجديدُ الباقة أو الإضافة بالسعر والشروط نفسِها،
     * وحزمُ الرسائل، وما مبلغُه صفر.
     */
    public static function consentNeeded(Invoice $invoice): bool
    {
        if ($invoice->signup_document_id || (float) $invoice->amount <= 0) {
            return false;
        }
        if ($invoice->kind === Billing::KIND_ADDON) {
            return self::newOrders($invoice)->isNotEmpty();
        }
        if (($invoice->kind ?? Billing::KIND_SUBSCRIPTION) !== Billing::KIND_SUBSCRIPTION) {
            return false;
        }
        $sub = Subscription::where('invoice_id', $invoice->id)->first();
        if ($sub === null) {
            return false;
        }
        if ($sub->from_plan_id !== null) {
            return true;
        }
        // تجديد: يُقارن بآخر دورةٍ مدفوعةٍ للباقة والدورة نفسِهما — السعرُ نفسُه لا يحتاج توقيعًا
        $previous = Subscription::where('business_id', $sub->business_id)->where('id', '<', $sub->id)
            ->where('plan_id', $sub->plan_id)->where('cycle', $sub->cycle)->where('payment_status', 'مدفوع')->latest('id')->first();

        return $previous !== null && abs((float) $previous->amount - (float) $sub->amount) > 0.0005;
    }

    /** ملحقُ هذه الفاتورة القائمُ (غيرُ الملغى) — إن وُجد */
    public static function addendumOf(Invoice $invoice): ?PlatformDocument
    {
        $doc = PlatformDocument::where('invoice_id', $invoice->id)->where('kind', PlatformDocument::KIND_ADDENDUM)
            ->where('status', '<>', PlatformDocument::CANCELLED)->latest('id')->first();
        if ($doc !== null) {
            return $doc;
        }
        // ملحقٌ صدر يدويًّا قبل الربط الصريح: يُعرَف بطلباته هي
        $ids = self::newOrders($invoice)->pluck('id')->sort()->values()->all();

        return $ids === [] ? null : PlatformDocument::where('client_business_id', $invoice->business_id)
            ->where('kind', PlatformDocument::KIND_ADDENDUM)->where('status', '<>', PlatformDocument::CANCELLED)->latest('id')->get()
            ->first(fn (PlatformDocument $d) => collect((array) $d->order_ids)->map(fn ($i) => (int) $i)->sort()->values()->all() === $ids);
    }

    /**
     * ما يمنع ملحقَ هذه الفاتورة.
     *
     * @return list<string>
     */
    public static function invoiceAddendumBlockers(Invoice $invoice): array
    {
        if (! self::consentNeeded($invoice)) {
            return [__('هذه الفاتورة لا تحتاج ملحقًا: لا خدمةَ جديدةً فيها ولا تغييرَ في الباقة أو السعر.')];
        }
        if ($invoice->status === Billing::CANCELLED) {
            return [__('الفاتورة ملغاة.')];
        }
        $business = Business::findOrFail($invoice->business_id);
        $orders = self::newOrders($invoice)->all();
        if ($orders !== []) {
            return self::addendumBlockers($business, $orders);
        }

        return self::termsBlockers(self::planChangeCodes($invoice), self::addendumLanguage($business));
    }

    /**
     * ملحقُ الفاتورة — واحدٌ لكلّ ما فيها، يوقّعه العميلُ مرّة. ضغطتان لا تُصدران اثنين.
     */
    public static function invoiceAddendum(Invoice $invoice, User $by): PlatformDocument
    {
        $business = Business::findOrFail($invoice->business_id);
        $orders = self::newOrders($invoice)->all();
        if ($orders !== []) {
            if (! self::consentNeeded($invoice) || $invoice->status === Billing::CANCELLED) {
                throw ValidationException::withMessages(['agreement' => self::invoiceAddendumBlockers($invoice)]);
            }
            $doc = self::addendum($business, $orders, $by);
            self::linkInvoice($invoice, $doc);

            return $doc;
        }

        $out = Contention::attempt(function () use ($invoice, $business, $by) {
            Business::whereKey($business->id)->lockForUpdate()->firstOrFail();
            $live = self::addendumOf($invoice);
            if ($live && ! self::cancelIfSuperseded($live)) {
                return $live;
            }
            if ($blockers = self::invoiceAddendumBlockers($invoice)) {
                throw ValidationException::withMessages(['agreement' => $blockers]);
            }

            return self::issuePlanChange($invoice, $business, $by);
        });

        return $out ?? throw new DomainException(__('تعذّر إصدار الملحق — أعد المحاولة.'));
    }

    /**
     * يجهّز الملحقَ تلقائيًّا عند إصدار الفاتورة — بلا خطأٍ يُسقط إصدارَها.
     *
     * يُجهَّز متى لزمت الموافقةُ (`consentNeeded`) وكان شرطُ التوقيع مفتوحًا أو للشركة اتفاقيةٌ موقّعةٌ يُلحَق بها.
     * الشركةُ القائمةُ بلا اتفاقيةٍ والشرطُ مطفأ: لا يُفرض عليها شيء. وما منعه مانعٌ (شروطٌ غيرُ معتمدة) لا يُصدَر
     * — ويُعرض المانعُ في ملفّ الشركة (`invoiceAddendumBlockers`).
     */
    public static function prepareAddendum(Invoice $invoice, ?User $by = null): ?PlatformDocument
    {
        try {
            $by ??= auth()->user();
            if (! $by instanceof User || ! self::consentNeeded($invoice)) {
                return null;
            }
            $business = Business::find($invoice->business_id);
            if ($business === null || (! self::required() && self::parentAgreement($business) === null)) {
                return null;
            }
            if (self::invoiceAddendumBlockers($invoice) !== []) {
                return null;
            }

            return self::invoiceAddendum($invoice, $by);
        } catch (\Throwable $e) {
            Log::warning('addendum not prepared', ['invoice' => $invoice->number, 'error' => $e->getMessage()]);

            return null;
        }
    }

    /**
     * شرطُ تسجيل سدادٍ يفعّل خدمةً جديدةً أو باقةً أخرى: ملحقٌ موقَّعٌ سليمٌ يطابق الفاتورةَ بعينها.
     *
     * مطفأٌ ما لم يُفتح الإعداد (`signup_agreement_required`) — فلا يتغيّر شيءٌ لأحدٍ قبل قرار المالك. والتجديدُ
     * بالسعر والشروط نفسِها خارجَه دائمًا، وكذلك ما مبلغُه صفر.
     */
    public static function assertInvoiceSigned(Invoice $invoice): void
    {
        if (! self::required() || ! self::consentNeeded($invoice)) {
            return;
        }
        $doc = self::addendumOf($invoice);
        $orders = self::newOrders($invoice)->all();
        $expected = $orders !== [] ? self::ordersHash($orders) : self::invoiceHash($invoice);

        if (! $doc || $doc->status !== PlatformDocument::SIGNED || ! PlatformDocuments::intact($doc)
            || $doc->source_hash === null || ! hash_equals((string) $doc->source_hash, $expected)) {
            throw new DomainException(__('لا يُسجَّل سدادُ الفاتورة :n قبل أن يوقّع العميلُ ملحقَ الاتفاقية المطابق لها — الخدماتُ الجديدة لا تُفعَّل بلا توقيعٍ وسداد.', ['n' => $invoice->number]));
        }
        if ((int) $invoice->agreement_document_id !== (int) $doc->id) {
            self::linkInvoice($invoice, $doc);
        }
    }

    /** يُلغي ملاحقَ الفاتورة التي لم تُوقَّع — عند إلغائها أو تغيّر ما فيها. والموقَّعُ لا يُمسّ */
    public static function supersedeForInvoice(Invoice $invoice, ?array $orderIds = null): int
    {
        $ids = PlatformDocument::where('kind', PlatformDocument::KIND_ADDENDUM)->where('status', PlatformDocument::SENT)
            ->where('client_business_id', $invoice->business_id)->get()
            ->filter(fn (PlatformDocument $d) => (int) $d->invoice_id === (int) $invoice->id
                || ($orderIds !== null && array_intersect(array_map('intval', (array) $d->order_ids), $orderIds) !== []))
            ->pluck('id');

        return $ids->isEmpty() ? 0 : PlatformDocument::whereIn('id', $ids)->where('status', PlatformDocument::SENT)->update([
            'status' => PlatformDocument::CANCELLED, 'cancelled_at' => now(), 'cancel_reason' => 'superseded', 'updated_at' => now(),
        ]);
    }

    /**
     * رموزُ الخدمات التي تفتحها الباقةُ الجديدة ولم تكن في السابقة — شروطُها الخاصّة تدخل ملحقَ الترقية.
     *
     * @return list<string>
     */
    private static function planChangeCodes(Invoice $invoice): array
    {
        $sub = Subscription::where('invoice_id', $invoice->id)->first();
        if ($sub === null || $sub->from_plan_id === null) {
            return [];
        }
        $to = Plan::find($sub->plan_id);
        $from = Plan::find($sub->from_plan_id);
        $gained = array_filter(Agreement::customizable(), fn (string $k) => PlanFeatures::allowedBy($to, $k) && ! PlanFeatures::allowedBy($from, $k));

        return array_values(array_diff(self::withTerms(array_values($gained)), [self::GENERAL]));
    }

    private static function issuePlanChange(Invoice $invoice, Business $business, User $by): PlatformDocument
    {
        $parent = self::parentAgreement($business);
        $lang = self::addendumLanguage($business);
        $codes = self::planChangeCodes($invoice);
        $lines = (array) ($invoice->paper['quote']['lines'] ?? []);
        $cycle = $invoice->paper['quote']['cycle'] ?? Subscription::where('invoice_id', $invoice->id)->value('cycle');

        $sections = self::inLanguage($lang, function () use ($invoice, $lines, $cycle, $codes, $parent, $lang, $business) {
            $rows = [];
            foreach ($lines as $l) {
                $rows[] = [(string) ($l['name'] ?? ''), (string) ($l['quantity'] ?? 1), self::money($l['unit'] ?? 0), self::money($l['total'] ?? 0), __(Catalog::cycleLabel($cycle))];
            }
            if ($rows === []) {
                $rows[] = [(string) $invoice->note, '1', self::money($invoice->amount), self::money($invoice->amount), __(Catalog::cycleLabel($cycle))];
            }
            $sections = array_filter([
                self::kv('original', __('الاتفاقية الأصلية'), [
                    [__('رقم الاتفاقية الأصلية'), $parent?->number ?? __('لا اتفاقية موقّعة مسجّلة لهذه الشركة')],
                    [__('اسم الشركة'), $business->name],
                    [__('رقم الفاتورة'), $invoice->number],
                ]),
                ['key' => 'services', 'type' => 'table', 'title' => __('التغيير في الباقة والأسعار'),
                    'head' => [__('البند'), __('الكمية'), __('سعر الوحدة'), __('الإجمالي'), __('الدورة')],
                    'rows' => $rows, 'foot' => [[__('الإجمالي المستحق'), self::money($invoice->amount)]],
                    'figures' => ['total' => number_format((float) $invoice->amount, 3, '.', ''), 'invoice' => $invoice->number]],
                self::kv('effect', __('الأثر على التجديد'), [
                    [__('السريان'), __('يسري التغيير عند سداد فاتورته فقط — لا يفعّله التوقيع')],
                    [__('التجديد'), __('يتجدّد الاشتراك بالسعر المبيَّن هنا مع دورته، ولا يتجدّد شيءٌ تلقائيًّا دون سداد')],
                ]),
            ]);
            foreach ($codes as $code) {
                if ($t = self::template($code)) {
                    $sections[] = self::termsSection($t, $lang);
                }
            }
            $sections[] = ['key' => 'acknowledgement', 'type' => 'text', 'title' => __('إقرار العميل'), 'text' => self::consent($lang)];

            return array_values($sections);
        });

        [$doc, $token] = PlatformDocuments::issueComposed($by, [
            'kind' => PlatformDocument::KIND_ADDENDUM,
            'title' => self::inLanguage('ar', fn () => __('ملحق اتفاقية اشتراك وخدمات')),
            'title_en' => 'Addendum to the Subscription & Services Agreement',
            'language' => $lang,
            'composed' => $sections,
            'terms' => self::flatTerms($sections),
            'provider' => $parent?->provider ?: PlatformDocuments::provider(),
            'client' => ($parent?->client ?? []) + ['name' => (string) $business->owner_name, 'biz' => (string) $business->name, 'phone' => (string) $business->phone, 'email' => (string) $business->email],
            'terms_versions' => self::termsVersions($codes),
            'source_hash' => self::invoiceHash($invoice),
            'parent_document_id' => $parent?->id,
            'client_business_id' => $business->id,
            'signup_request_id' => $parent?->signup_request_id,
            'amount' => number_format((float) $invoice->amount, 3, '.', ''),
            'amount_label' => self::inLanguage($lang, fn () => __('الإجمالي المستحق')),
        ]);
        $doc->plainToken = $token;
        self::linkInvoice($invoice, $doc);

        return $doc;
    }
}
