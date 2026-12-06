<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** تسويةُ مكافأة نهاية الخدمة لموظف: ما دُفع، وما حُرِّر من المخصّص 2250، وما زاد فصار مصروفًا 5210 */
class EosbSettlement extends Model
{
    protected $guarded = [];

    protected $casts = ['amount' => 'decimal:3', 'released' => 'decimal:3', 'shortfall' => 'decimal:3', 'paid_on' => 'date'];

    public function employee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
