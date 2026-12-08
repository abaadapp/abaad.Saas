<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** صفُّ نسبةٍ في جدول الحماية الاجتماعية يكتبه المحاسب — فرعٌ وجهةٌ ونسبةٌ وسقفٌ وسريان */
class SocialProtectionRate extends Model
{
    protected $guarded = [];

    protected $casts = [
        'rate_percent' => 'decimal:3',
        'ceiling' => 'decimal:3',
        'effective_from' => 'date',
        'effective_to' => 'date',
    ];
}
