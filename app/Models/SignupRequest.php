<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** طلبُ تسجيلٍ قبل وجود الشركة — انظر App\Support\Signup\SignupRequests */
class SignupRequest extends Model
{
    protected $guarded = [];

    protected $casts = [
        'payload' => 'array',
        'total' => 'decimal:3',
        'renewal_amount' => 'decimal:3',
        'paid_amount' => 'decimal:3',
        'approved_at' => 'datetime',
        'paid_at' => 'datetime',
        'completed_at' => 'datetime',
        'cancelled_at' => 'datetime',
        'settled_at' => 'datetime',
        'overpaid_amount' => 'decimal:3',
        'settlement_amount' => 'decimal:3',
    ];

    public function documents(): HasMany
    {
        return $this->hasMany(SignupRequestDocument::class)->orderByDesc('revision');
    }

    public function currentDocument(): ?SignupRequestDocument
    {
        return $this->documents()->where('is_current', true)->first();
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(CrmLead::class, 'crm_lead_id');
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }
}
