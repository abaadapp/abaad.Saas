<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SignupRequestSend extends Model
{
    protected $guarded = [];

    protected $casts = [
        'attempts' => 'integer',
        'sent_at' => 'datetime',
        'delivered_at' => 'datetime',
        'read_at' => 'datetime',
        'failed_at' => 'datetime',
    ];
}
