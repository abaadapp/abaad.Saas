<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use RuntimeException;

/**
 * ‏صفٌّ كان يشير إلى بندٍ أُزيل — جدولُه وعمودُه ورقمُه. يُكتب مرّةً مع سجلّه.
 */
class OrderLineRemovalLink extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected static function booted(): void
    {
        static::updating(function () {
            throw new RuntimeException('An order line removal link is written once and never changed.');
        });

        static::deleting(function () {
            throw new RuntimeException('An order line removal link is never deleted on its own.');
        });
    }

    public function removal(): BelongsTo { return $this->belongsTo(OrderLineRemoval::class, 'order_line_removal_id'); }
}
