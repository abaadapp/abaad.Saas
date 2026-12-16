<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Invoice extends Model
{
    protected $guarded = [];

    protected $casts = ['issued_at' => 'date', 'amount' => 'decimal:3', 'paper' => 'array', 'share_expires_at' => 'datetime', 'share_revoked_at' => 'datetime'];

    protected $hidden = ['share_token_hash', 'share_token_enc'];

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }
}
