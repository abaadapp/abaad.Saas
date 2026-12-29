<?php

namespace App\Models;

use App\Support\Sectors;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    /**
     * رمزُ الباقة الأساسيّة — ثابتٌ لا يغيّره اسمُها.
     *
     * والتسجيلُ الذاتيّ يقرؤه وحده (`Signup::plan`): الاسمُ يُعدَّل من شاشة
     * الباقات، والرمزُ لا يكتبه إلّا الترحيلُ والبذور.
     */
    public const CODE_BASIC = 'basic';

    /**
     * ورمزُ باقة المؤسسات — يكتبه ترحيلُها حين تُعرف بلا لبس.
     *
     * ولا يفتح شيئًا وحده: القدرةُ تُقرأ من `capabilities` لا من الرمز
     * (`PlanFeatures::allowedBy`). يقرؤه الترحيلُ ليعرف أيَّ صفٍّ يمنحه قدراتِ
     * المؤسسات ونصَّها، فلا يُمنح بالاسم ولا بالسعر.
     */
    public const CODE_ENTERPRISE = 'enterprise';

    /** باقةُ قطاع التجارة الإلكترونيّة — أساسيّةٌ مثلُها، بسعرها ومزاياها هي (`EcommerceOffer`) */
    public const CODE_ECOMMERCE = 'ecommerce_basic';

    /** الباقاتُ الأساسيّة: نقطةُ البيع فيها تُشترى ولا تُشمل */
    public const BASIC_CODES = [self::CODE_BASIC, self::CODE_ECOMMERCE];

    protected $guarded = [];

    public function isBasic(): bool
    {
        return in_array($this->code, self::BASIC_CODES, true);
    }

    /** ما يُعرض للاشتراك الجديد — والموقوفةُ يبقى عليها مشتركوها */
    public function scopeOffered($query)
    {
        return $query->where('for_new_subscriptions', true);
    }

    /**
     * أسعارُ دوراتٍ ثلاث — ونصفُ السنة بلا سعرٍ خاصٍّ ستّةُ أشهرٍ بسعر الشهر، كما كان دائمًا.
     *
     * @return array{monthly: float, semiannual: float, yearly: float}
     */
    public static function cyclePrices(mixed $monthly, mixed $semiannual, mixed $yearly): array
    {
        return [
            'monthly' => (float) $monthly,
            'semiannual' => $semiannual === null ? round((float) $monthly * 6, 3) : (float) $semiannual,
            'yearly' => (float) $yearly,
        ];
    }

    /**
     * اسمُ الباقة بلغة الورقة — الإنجليزيّ إن وُجد، وإلّا العربيّ.
     *
     * يُقرأ عند إصدار ورقةٍ جديدة فقط؛ ما صدر قبلُ يحمل اسمه في لقطته ولا يتبدّل.
     */
    public function nameIn(string $language): string
    {
        $en = trim((string) $this->name_en);

        return $language === 'en' && $en !== '' ? $en : (string) $this->name;
    }

    protected $casts = ['features' => 'array', 'capabilities' => 'array', 'is_popular' => 'boolean', 'monthly_price' => 'decimal:3', 'semiannual_price' => 'decimal:3', 'yearly_price' => 'decimal:3', 'for_new_subscriptions' => 'boolean', 'for_combined' => 'boolean'];

    /**
     * قطاعُ الباقة يُختم عند إنشائها ولا يتبدّل وعليها شركات.
     *
     * باقةٌ تُنقل إلى قطاعٍ آخر تأخذ معها شركاتٍ من غير قطاعها — فتصير
     * باقةُ الشركة من قطاعٍ ليس قطاعها بلا أن يمسّ أحدٌ الشركة.
     */
    protected static function booted(): void
    {
        static::creating(function (Plan $plan) {
            if (blank($plan->sector_id)) {
                $plan->sector_id = Sectors::retail()->id;
            }
        });

        static::updating(function (Plan $plan) {
            if ($plan->isDirty('sector_id') && $plan->businesses()->exists()) {
                throw new \DomainException(__('على هذه الباقة شركات — لا تُنقل إلى قطاعٍ آخر.'));
            }
        });
    }

    public function sector(): BelongsTo
    {
        return $this->belongsTo(Sector::class);
    }

    public function businesses(): HasMany
    {
        return $this->hasMany(Business::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }
}
