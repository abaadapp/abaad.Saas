<?php

namespace App\Models;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Models\Concerns\KeepsBoutiqueHistory;
use Illuminate\Database\Eloquent\Model;

/** تصنيفُ بوتيكٍ كما كان في لحظته — يُضاف ولا يُعدَّل ولا يُحذف (انظر `Boutique::refreshClassification`) */
class BoutiqueClassification extends Model
{
    use KeepsBoutiqueHistory;

    protected $guarded = [];

    protected static function booted(): void
    {
        static::updating(function (): void {
            throw new BoutiqueKeepsItsHistory(__('سجلُّ تصنيف البوتيك يُضاف إليه ولا يُعدَّل — صحّح بتصنيفٍ جديد بتاريخ سريانه.'));
        });
    }

    protected function casts(): array
    {
        return ['answers' => 'array', 'effective_from' => 'date:Y-m-d'];
    }
}
