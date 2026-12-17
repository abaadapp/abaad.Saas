<?php

namespace App\Models;

use App\Support\DocumentForms;
use Illuminate\Database\ConnectionInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * قالبُ مستندٍ لخدمةٍ من خدمات أبعاد — يكتبه مدير المنصّة.
 *
 * بنودُه `[{h, b}]`: عنوانُ البند ونصُّه. و`includes_plan` يضع في المستند
 * الباقةَ ودورتَها وسعرَها من باقات النظام، و`includes_amount` مبلغًا مقطوعًا
 * لخدمةٍ لا باقةَ لها (تخصيص موقع، تطبيق، أجهزة).
 *
 * و`form` نموذجٌ كاملٌ بحقوله وقوائمه وجداوله (انظر `DocumentForms`) — اتفاقياتُ
 * المالك كما صمّمها. وقالبُ النموذج لا بنودَ له: نصُّه في أقسامه.
 *
 * ═══ الإصدار منه ═══
 *
 * كلُّ قالبٍ محفوظٍ صالحٍ يُصدر منه مباشرةً (`issuable`) — لا اعتمادَ ولا نشرَ ولا
 * تفعيل. وما فيه خطأ (`problems`) لا يُصدر منه حتى يُصحَّح، ويُقال للمدير ما هو.
 *
 * وتعديلُ ما يصل إلى المستند (`content`: نصُّه ورسومُه وقاعدةُ مبلغه) إصدارٌ جديد
 * (`version`) يُحفظ في سجلّه (`versions`) ببصمته ومن حفظه ومتى، ويُصدر منه فورًا.
 * وما صدر قبله نسخةٌ في مستنده لا تتغيّر.
 *
 * و`active` و`approved_*` من زمن الاعتماد والنشر: باقيةٌ في الصفّ تاريخًا، لا
 * يقرؤها الإصدارُ ولا يكتبها الحفظ.
 */
class PlatformDocumentTemplate extends Model
{
    /** تاريخيّ: وسمٌ كتبته هجرةُ النماذج على العقد القائم قبل الاعتماد — لا يقرؤه الإصدار */
    public const LEGACY = 'legacy';

    /** المبلغُ هو رسومُ القالب — نصُّه يذكرها */
    public const AMOUNT_FIXED = 'fixed';

    /** المبلغُ يبدأ من رسوم القالب — «يبدأ من 60 ر.ع» */
    public const AMOUNT_MIN = 'min';

    protected $guarded = [];

    /**
     * شروطُ الخدمات (`service_code` غيرُ فارغ) تعيش في هذا الجدول وسجلّ إصداراته، لكنّها ليست «قوالبَ مستند»:
     * لا يُصدر منها مستندٌ مفرد ولا تُعرض في قوائمه ولا يعدّها أحدٌ في تلك القوائم. فالنطاقُ الافتراضيّ يُخرجها
     * من كلّ استعلامٍ قديم، وتُطلب صراحةً بـ`serviceTerms()`.
     */
    protected static function booted(): void
    {
        // والهجراتُ الأقدمُ تقرأ القوالبَ قبل أن يُضاف العمود — فلا نطاقَ حتى يوجد
        static::addGlobalScope('documents', function ($q) {
            if (self::hasServiceCode($q->getModel()->getConnection())) {
                $q->whereNull($q->getModel()->getTable().'.service_code');
            }
        });
    }

    /** @var array<string, true> اتّصالاتٌ ثبت أنّ فيها العمود — لكلّ قاعدةٍ على حدة */
    private static array $hasCode = [];

    /**
     * يُسأل الاتّصالُ الذي يجري عليه الاستعلامُ نفسُه — لا الافتراضيّ: قاعدةٌ ثانيةٌ (هدفُ استعادة نسخةٍ احتياطيّة
     * تُهاجَر خطوةً خطوة) قد لا يكون فيها العمودُ بعد، وإن وُجد في الأولى.
     */
    private static function hasServiceCode(ConnectionInterface $connection): bool
    {
        $key = $connection->getName().'|'.$connection->getDatabaseName();

        return isset(self::$hasCode[$key])
            || ($connection->getSchemaBuilder()->hasColumn('platform_document_templates', 'service_code') && (self::$hasCode[$key] = true));
    }

    /**
     * ما ثبت عن العمود يُنسى حين تبدأ هجرة — انظر `AppServiceProvider::boot`.
     *
     * الذاكرةُ تقول «العمودُ موجود» ما عاشت العمليّة. وعمليّةٌ واحدةٌ تقرأ القوالب ثمّ تعيد بناء القاعدة
     * (`migrate:fresh`، أو تراجعٌ عن الهجرة التي أضافته) تمرّ ثانيةً بالهجرات الأقدم وهي تقرأ القوالبَ قبل أن
     * يُضاف العمود — فيُكتب في استعلامها شرطٌ على عمودٍ لم يوجد بعد.
     */
    public static function forgetSchema(): void
    {
        self::$hasCode = [];
    }

    /** شروطُ الخدمات وحدها */
    public static function serviceTerms(): Builder
    {
        return static::withoutGlobalScope('documents')->whereNotNull('service_code');
    }

    /** شروطُ الخدمة: مسوّدةٌ لم يعتمدها قانونيٌّ بعد */
    public const LEGAL_DRAFT = 'draft';

    /** شروطُ الخدمة: اعتُمد **هذا الإصدارُ بنصّه** قانونيًّا */
    public const LEGAL_APPROVED = 'approved';

    /** رمزُ الشروط العامّة — وما سواه رمزُ قدرةٍ أو إضافة */
    public const GENERAL = 'general';

    /** وسمُ المسوّدة في النصّ — لا يُعتمد نصٌّ ما زال يحمله (يحذفه المراجعُ القانونيّ أولًا) */
    public const DRAFT_MARKERS = ['[مسوّدة', '[DRAFT'];

    protected $casts = [
        'terms' => 'array',
        'terms_en' => 'array',
        'legal_approved_at' => 'datetime',
        'legal_approved_version' => 'integer',
        'section_sort' => 'integer',
        'form' => 'array',
        'default_amount' => 'decimal:3',
        'includes_plan' => 'boolean',
        'includes_amount' => 'boolean',
        'active' => 'boolean',
        'approved_at' => 'datetime',
        'version' => 'integer',
    ];

    public function documents(): HasMany
    {
        return $this->hasMany(PlatformDocument::class, 'template_id');
    }

    /** سجلُّ إصداراته — الأحدثُ أوّلًا */
    public function versions(): HasMany
    {
        return $this->hasMany(PlatformDocumentTemplateVersion::class, 'template_id')->orderByDesc('version');
    }

    /**
     * يكتب الإصدارَ الحاليّ في سجلّه — مرّةً لكلّ رقم، فلا يُكتب فوق إصدارٍ حُفظ.
     */
    public function recordVersion(?User $by): PlatformDocumentTemplateVersion
    {
        return PlatformDocumentTemplateVersion::firstOrCreate(
            ['template_id' => $this->id, 'version' => $this->version],
            ['content' => $this->content(), 'content_hash' => $this->contentHash(), 'saved_by' => $by?->id, 'saved_by_name' => $by?->name],
        );
    }

    /** ما يُعتمد — كلُّ ما يصل إلى المستند من القالب، بلا اسمه الداخليّ ولا تفعيله */
    public function content(): array
    {
        $own = $this->service_code === null ? [] : [
            // شروطُ الخدمة: النصُّ الإنجليزيّ جزءٌ مما يُعتمد — أما ترتيبُها فليس نصًّا
            'service_code' => $this->service_code,
            'terms_en' => array_values($this->terms_en ?? []),
        ];

        return $own + [
            'service' => $this->service,
            'title' => $this->title,
            'title_en' => $this->title_en,
            'terms' => array_values($this->terms ?? []),
            'form' => $this->form ?: null,
            'includes_plan' => (bool) $this->includes_plan,
            'includes_amount' => (bool) $this->includes_amount,
            'default_amount' => $this->default_amount === null ? null : number_format((float) $this->default_amount, 3, '.', ''),
            'default_amount_label' => $this->default_amount_label,
            'amount_rule' => $this->amount_rule,
        ];
    }

    public function contentHash(): string
    {
        return hash('sha256', json_encode($this->content(), JSON_UNESCAPED_UNICODE));
    }

    /** هل هذا القالبُ شروطَ خدمةٍ للاتفاقية الموحّدة (لا قالبَ مستندٍ يُصدر منه)؟ */
    public function isServiceTerms(): bool
    {
        return $this->service_code !== null;
    }

    /** أُعتمد قانونيًّا **هذا الإصدارُ بهذا النصّ**؟ — تعديلٌ بعده يُسقطه */
    public function legallyApproved(): bool
    {
        return $this->legal_status === self::LEGAL_APPROVED
            && (int) $this->legal_approved_version === (int) $this->version
            && $this->legal_approved_hash !== null
            && hash_equals($this->legal_approved_hash, $this->contentHash());
    }

    /** هل ما زال في النصّ وسمُ المسوّدة؟ */
    public function hasDraftMarker(): bool
    {
        $text = json_encode([$this->terms, $this->terms_en, $this->title, $this->title_en], JSON_UNESCAPED_UNICODE);
        foreach (self::DRAFT_MARKERS as $marker) {
            if (str_contains($text, $marker)) {
                return true;
            }
        }

        return false;
    }

    /** تاريخيّ: أكان ما في القالب هو ما اعتُمد زمنَ الاعتماد؟ — يقرؤه سجلُّ الإصدارات ساعةَ أُنشئ */
    public function approved(): bool
    {
        return $this->approved_hash !== null && hash_equals($this->approved_hash, $this->contentHash());
    }

    /** يُصدر منه الآن: محفوظٌ وصالح — لا شرطَ غيرُه */
    public function issuable(): bool
    {
        return $this->problems() === [];
    }

    /**
     * ما يمنع الإصدارَ منه الآن — بعباراتٍ يقرؤها المدير فيصحّحها من شاشة القوالب.
     *
     * @return list<string>
     */
    public function problems(): array
    {
        $out = $this->form ? DocumentForms::problems(DocumentForms::normalize($this->form)) : [];
        if (! $this->form && array_filter($this->terms ?? [], fn ($t) => trim((string) ($t['b'] ?? '')) !== '') === []) {
            $out[] = __('القالب بلا بنود.');
        }
        if ($this->needsFee() && $this->default_amount === null) {
            $out[] = __('اكتب رسوم القالب — نصّه يذكرها.');
        }

        return $out;
    }

    /** نصٌّ يذكر رسومه، أو قاعدةُ مبلغٍ تحتاجها: بلا رقمٍ وعدٌ بمبلغٍ لا يُعرف */
    public function needsFee(): bool
    {
        return ($this->includes_amount && $this->amount_rule !== null)
            || array_intersect(['fee', 'fee_short'], DocumentForms::tokens($this->form ?: null)) !== [];
    }
}
