<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** دفعةٌ من راتب سطرٍ في مسيرة — جزءٌ أو كلّ، بقيدها */
class PayrollPayment extends Model
{
    protected $guarded = [];

    protected $casts = ['amount' => 'decimal:3', 'paid_on' => 'date'];

    public function line(): BelongsTo
    {
        return $this->belongsTo(PayrollLine::class, 'payroll_line_id');
    }
}
