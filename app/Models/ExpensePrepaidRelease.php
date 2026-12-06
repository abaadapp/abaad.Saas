<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** حصّةُ شهرٍ من مصروفٍ دُفع مقدّمًا: تُحرَّر من «مصروفات مدفوعة مقدّمًا» إلى مصروفها في شهرها */
class ExpensePrepaidRelease extends Model
{
    protected $guarded = [];

    protected $casts = ['month' => 'date', 'amount' => 'decimal:3'];

    public function expense(): BelongsTo
    {
        return $this->belongsTo(Expense::class)->withTrashed();
    }
}
