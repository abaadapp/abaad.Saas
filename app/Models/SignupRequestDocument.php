<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** مستندُ اشتراكٍ مبدئيّ صادرٌ قبل إنشاء الشركة — لقطةٌ ثابتةٌ لا تُعدَّل */
class SignupRequestDocument extends Model
{
    protected $guarded = [];

    protected $hidden = ['token_hash', 'token_enc', 'pdf_path'];

    protected $casts = [
        'snapshot' => 'array',
        'is_current' => 'boolean',
        'total' => 'decimal:3',
        'issued_at' => 'datetime',
        'valid_until' => 'datetime',
        'token_expires_at' => 'datetime',
        'token_revoked_at' => 'datetime',
        'pdf_archived_at' => 'datetime',
    ];

    public function request(): BelongsTo
    {
        return $this->belongsTo(SignupRequest::class, 'signup_request_id');
    }

    public function sends(): HasMany
    {
        return $this->hasMany(SignupRequestSend::class, 'document_id');
    }
}
