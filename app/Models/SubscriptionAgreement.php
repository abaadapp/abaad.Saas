<?php

namespace App\Models;

use App\Support\Agreements\Agreement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** اتفاقُ اشتراكٍ خاصٌّ بشركة — انظر App\Support\Agreements\Agreement */
class SubscriptionAgreement extends Model
{
    protected $guarded = [];

    protected $casts = [
        'features' => 'array',
        'limits' => 'array',
        'terms' => 'array',
        'version' => 'integer',
        'strict_integrations' => 'boolean',
        'plan_price' => 'decimal:3',
        'discount_value' => 'decimal:3',
        'setup_fee' => 'decimal:3',
        'agreed_total' => 'decimal:3',
        'renewal_price' => 'decimal:3',
    ];

    protected static function booted(): void
    {
        $flush = fn () => Agreement::flush();
        static::saved($flush);
        static::deleted($flush);
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(SubscriptionAgreementVersion::class, 'agreement_id')->orderByDesc('version');
    }

    public function referencePlan(): BelongsTo
    {
        return $this->belongsTo(Plan::class, 'reference_plan_id');
    }
}
