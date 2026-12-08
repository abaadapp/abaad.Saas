<?php

namespace App\Models;

use App\Models\Concerns\KeepsBoutiqueHistory;
use Illuminate\Database\Eloquent\Model;

/**
 * إنهاءُ اتّفاقٍ على سعر — أوّلُ يومٍ لا يسري فيه، بمرجعه. سطرٌ يُضاف ولا يُعدَّل ولا يُحذف.
 */
class BoutiquePriceAgreementEnding extends Model
{
    use KeepsBoutiqueHistory;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['effective_on' => 'date'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new \LogicException('إنهاء الاتفاق لا يُعدَّل.'));
    }
}
