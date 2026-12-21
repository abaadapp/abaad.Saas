<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** تسويةُ شهرٍ لسندات الموردين — انظر `App\Support\SupplierSettlements` */
class SupplierSettlement extends Model
{
    protected $guarded = [];

    protected $casts = ['approved_at' => 'datetime', 'approved_total' => 'decimal:3'];

    public function invoices(): HasMany
    {
        return $this->hasMany(SupplierInvoice::class, 'settlement_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(SupplierSettlementPayment::class, 'settlement_id');
    }
}
