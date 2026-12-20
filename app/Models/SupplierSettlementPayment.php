<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** دفعةٌ واحدة على تسوية — تتوزّع على سنداتها بسطورٍ لكلٍّ منها قيدُه */
class SupplierSettlementPayment extends Model
{
    protected $guarded = [];

    protected $casts = ['paid_at' => 'date', 'amount' => 'decimal:3', 'reversed_at' => 'datetime'];

    public function settlement(): BelongsTo
    {
        return $this->belongsTo(SupplierSettlement::class, 'settlement_id');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(SupplierSettlementPaymentLine::class, 'payment_id');
    }
}
