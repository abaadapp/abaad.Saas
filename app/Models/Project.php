<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * مشروعٌ لجهة — وعاءٌ عامّ يجمع ما كُتب تحته.
 *
 * توريدٌ لمقاول، أو عقدٌ سنويّ لمصنع، أو تركيبٌ في موقع: النوعُ نصٌّ حرّ.
 * ولا مالَ في صفّه: ما عُرض وفُوتر وحُصّل يُقرأ من أوراقه (`Projects::summary`).
 */
class Project extends Model
{
    public const ACTIVE = 'قيد التنفيذ';

    public const ON_HOLD = 'معلّق';

    public const DONE = 'مكتمل';

    public const CANCELLED = 'ملغى';

    public const STATUSES = [self::ACTIVE, self::ON_HOLD, self::DONE, self::CANCELLED];

    protected $guarded = [];

    protected $casts = [
        'starts_at' => 'date',
        'ends_at' => 'date',
        'budget' => 'decimal:3',
    ];

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function quotations(): HasMany
    {
        return $this->hasMany(Quotation::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(CustomerInvoice::class);
    }

    public function deliveryNotes(): HasMany
    {
        return $this->hasMany(DeliveryNote::class);
    }
}
