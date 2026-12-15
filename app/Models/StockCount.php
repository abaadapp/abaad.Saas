<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** رأسُ جردٍ معتمدٍ لفرع — انظر `App\Support\StockCounts` */
class StockCount extends Model
{
    public const COUNTING = 'counting';

    public const APPROVED = 'approved';

    public const VOID = 'void';

    protected $guarded = [];

    protected $casts = [
        'started_at' => 'datetime',
        'approved_at' => 'datetime',
        'activated_at' => 'datetime',
        'retired_at' => 'datetime',
    ];

    public function lines(): HasMany
    {
        return $this->hasMany(StockCountLine::class);
    }
}
