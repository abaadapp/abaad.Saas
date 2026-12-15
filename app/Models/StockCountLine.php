<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** سطرُ صنفٍ في جردٍ معتمد: المعدودُ ولقطةُ الدفتر لحظةَ إدخاله وسببُ فرقه */
class StockCountLine extends Model
{
    protected $guarded = [];

    protected $casts = ['entered_at' => 'datetime'];
}
