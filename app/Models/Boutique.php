<?php

namespace App\Models;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Support\Activity;
use App\Support\BoutiqueHistory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * بوتيكٌ يبيع تحت سقف المحلّ — ويأخذ المحلُّ نسبةً ممّا باع.
 *
 * ليس متجرًا في أبعاد ولا فرعًا: هو صاحبُ أصنافٍ قائمة. وأصنافُه تُباع
 * وتُخصم وتدخل التقارير كأصناف المحلّ — ويُنسب بيعُها إليه.
 */
class Boutique extends Model
{
    protected $guarded = [];

    /**
     * ولا يُحذف بوتيكٌ له سجلٌّ ماليّ من أيّ باب — لا من شاشته وحدها.
     *
     * حذفُ صفّه يمحو أوراقَ تسويته بالمفتاح (`cascadeOnDelete`) — انظر `BoutiqueHistory`.
     * والشاشةُ تسأل قبله لتقول السبب (`BoutiqueController::destroy`)؛ وهذا لكلّ بابٍ غيرها.
     */
    protected static function booted(): void
    {
        // والتصنيفُ يُحسب عند كلّ حفظ: ما كُتب يدويًّا في عموده يُمحى. (عمودُ `presentation` القديمُ لا يقرؤه المحرّك بعد: العرضُ من التصنيف)
        static::saving(fn (Boutique $boutique) => $boutique->refreshClassification());

        /*
         * وكلُّ تغيّرٍ في الإجابات أو التصنيف يُضاف إلى سجلّه (`boutique_classifications`) — صفٌّ جديدٌ بلقطة الإجابات وسببه وتاريخ سريانه.
         * وبوتيكٌ لم تُكتب له إجابةٌ قطّ لا صفَّ له: غيرُ مصنَّف كما هو، بلا أيّ أثرٍ جديد.
         */
        static::created(fn (Boutique $boutique) => $boutique->appendClassification());
        static::updated(function (Boutique $boutique): void {
            if (array_intersect(array_merge(self::CLASSIFICATION_FIELDS, ['accrual_class']), array_keys($boutique->getChanges())) !== []) {
                $boutique->appendClassification();
            }
        });

        static::deleting(function (Boutique $boutique): void {
            if ($why = BoutiqueHistory::refusal($boutique)) {
                throw new BoutiqueKeepsItsHistory($why);
            }
        });

        /*
         * والأرشفةُ وإعادةُ التفعيل تُقرآن في السجلّ — من أيّ بابٍ وقعتا.
         *
         * «نشط» وحده يتغيّر، ولا يمسّ مستحقًّا ولا ورقةً ولا قيدًا (`BoutiqueHistory`).
         */
        static::updated(function (Boutique $boutique): void {
            if ($boutique->wasChanged('active')) {
                Activity::log('updated', ($boutique->active ? 'أُعيد تفعيل البوتيك ' : 'أُرشف البوتيك (أُوقف) ').$boutique->name.' — سجلُّه وماله كما هما', [
                    'business_id' => $boutique->business_id, 'subject_id' => $boutique->id, 'subject_type' => 'boutique',
                ]);
            }
        });
    }

    /** تصنيفُ الاعتراف — محسوبٌ من الإجابات، لا يُكتب يدويًّا */
    public const CLASS_AGENT = 'agent';

    public const CLASS_PRINCIPAL = 'principal';

    public const CLASS_UNCLASSIFIED = 'unclassified';

    public const YES = 'yes';

    public const NO = 'no';

    /** ما يُسأل عنه المالكُ — الفراغُ «لا أعرف» */
    public const ANSWERS = ['accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q4', 'accrual_q5', 'accrual_q6', 'accrual_q7', 'accrual_q8'];

    /** وما يُخزَّن معها ولا يغيّر التصنيف (Q7 وQ8 وتسجيلُ الضريبة) أو يُشترط له (مرجعُ العقد، واعتمادُ المرخّص للأصيل) */
    public const CLASSIFICATION_FIELDS = ['contract_ref', 'accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q4', 'accrual_q5', 'accrual_q6', 'accrual_q7', 'accrual_q8', 'tax_registration_no', 'tax_registered_on', 'accrual_signoff_ref'];

    /**
     * التصنيفُ من الإجابات — قاعدةُ اللجنة (أوّلُ انطباقٍ يحسم):
     *   1) لا مرجعَ عقد، أو أيُّ «لا أعرف» في Q1–Q6 ← غيرُ مصنَّف.
     *   2) Q1 لا (ليست أمانة)، Q2 لا (يبيع باسم البوتيك)، Q3 لا (لا يقبض المتجر)، Q6 لا (الخصمُ على البوتيك) ← غيرُ مصنَّف.
     *   3) Q4 نعم وQ5 نعم ← وكيل.
     *   4) Q4 لا وQ5 لا ← أصيلٌ **إن اعتمده مرخّصٌ بمرجعه** (`accrual_signoff_ref`)، وإلّا غيرُ مصنَّف.
     *   5) Q4 ≠ Q5 ← غيرُ مصنَّف.
     * وQ7 وQ8 تُخزَّنان ولا تغيّران شيئًا.
     */
    public function deriveClassification(): string
    {
        $a = fn (string $q): ?string => in_array($this->{$q}, [self::YES, self::NO], true) ? $this->{$q} : null;

        if (trim((string) $this->contract_ref) === '') {
            return self::CLASS_UNCLASSIFIED;
        }
        foreach (['accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q4', 'accrual_q5', 'accrual_q6'] as $q) {
            if ($a($q) === null) {
                return self::CLASS_UNCLASSIFIED;
            }
        }
        if ($a('accrual_q1') !== self::YES || $a('accrual_q2') !== self::YES || $a('accrual_q3') !== self::YES || $a('accrual_q6') !== self::YES) {
            return self::CLASS_UNCLASSIFIED;
        }
        if ($a('accrual_q4') === self::YES && $a('accrual_q5') === self::YES) {
            return self::CLASS_AGENT;
        }
        if ($a('accrual_q4') === self::NO && $a('accrual_q5') === self::NO && trim((string) $this->accrual_signoff_ref) !== '') {
            return self::CLASS_PRINCIPAL;
        }

        return self::CLASS_UNCLASSIFIED;
    }

    /** سببُ هذا التغيير وتاريخُ سريانه — يضعهما البابُ قبل الحفظ؛ يُكتبان في سجلّ التصنيف لا في الصفّ */
    public ?string $classificationReason = null;

    public ?string $classificationEffectiveFrom = null;

    /**
     * تصنيفُه النافذ في يومٍ بعينه — الأحدثُ سريانًا حتى ذلك اليوم، وإلّا غيرُ مصنَّف.
     *
     * بلا صفٍّ في سجلّه (لم تُكتب له إجابة) فهو غيرُ مصنَّف مهما كان عمودُه.
     */
    public function classAt(?Carbon $at = null): string
    {
        $row = BoutiqueClassification::where('boutique_id', $this->id)
            ->where('effective_from', '<=', ($at ?? now())->toDateString())
            ->orderByDesc('effective_from')->orderByDesc('id')->first(['accrual_class']);

        return $row?->accrual_class ?? self::CLASS_UNCLASSIFIED;
    }

    /**
     * يحفظ تعديلَ بوتيكٍ تحت قفل صفّه — الموضعُ الوحيد الذي يكتب إجاباتِ التصنيف من بابٍ (الشاشة).
     *
     * حفظان معًا يتتابعان: يقرأ الثاني ما كتبه الأوّل ويكتب فوقه، فيبقى في سجلّ التصنيف صفٌّ لكلٍّ منهما بترتيب الحفظ،
     * والأحدثُ هو النافذ وعمودُ التصنيف وإجاباتُه يوافقانه (لا كتابةَ ضائعة ولا مزيج).
     *
     * @param  array<string, mixed>  $data
     */
    public static function updateLocked(int $businessId, int $id, array $data, ?string $reason = null): self
    {
        return DB::transaction(function () use ($businessId, $id, $data, $reason) {
            $locked = self::where('business_id', $businessId)->lockForUpdate()->findOrFail($id);
            $locked->classificationReason = $reason;
            $locked->update($data);

            return $locked;
        });
    }

    /** يضيف صفًّا إلى سجلّ التصنيف بما هو الآن — ولا يكتب لبوتيكٍ لم تُكتب له إجابةٌ بعدُ ولا سجلَّ له */
    public function appendClassification(): void
    {
        $answers = $this->only(self::CLASSIFICATION_FIELDS);
        if ($this->accrual_class === self::CLASS_UNCLASSIFIED && array_filter($answers, fn ($v) => $v !== null && $v !== '') === [] && ! BoutiqueClassification::where('boutique_id', $this->id)->exists()) {
            return;
        }
        BoutiqueClassification::create([
            'business_id' => $this->business_id,
            'boutique_id' => $this->id,
            'accrual_class' => $this->accrual_class,
            'answers' => $answers,
            'contract_reference' => $this->contract_ref,
            'effective_from' => $this->classificationEffectiveFrom ?? now()->toDateString(),
            'reason' => $this->classificationReason,
            'created_by' => auth()->id(),
        ]);
    }

    /** يكتب التصنيفَ المحسوب — الموضعُ الوحيد الذي يكتب `accrual_class` */
    public function refreshClassification(): void
    {
        $this->accrual_class = $this->deriveClassification();
    }

    protected function casts(): array
    {
        return [
            'commission_rate' => 'decimal:2',
            'active' => 'boolean',
        ];
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    /** أصنافُه على الرفّ — والمحذوفُ حذفًا ناعمًا يسقط بنطاقه */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function settlements(): HasMany
    {
        return $this->hasMany(BoutiqueSettlement::class);
    }

    /** اسمُه بلغة القارئ — كما يُقرأ كلُّ اسمٍ في النظام */
    public function label(?string $locale = null): string
    {
        return ($locale ?? app()->getLocale()) === 'en'
            ? ($this->name_en ?: $this->name)
            : $this->name;
    }
}
