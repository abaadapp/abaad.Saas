<?php

namespace App\Models;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Support\Activity;
use App\Support\BoutiqueHistory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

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
