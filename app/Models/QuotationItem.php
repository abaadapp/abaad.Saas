<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** بندُ عرض سعر — لقطةٌ لا إحالة: اسمٌ وثمنٌ ووحدةٌ ونسبةُ ضريبةٍ محفوظة */
class QuotationItem extends Model
{
    protected $guarded = [];

    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
