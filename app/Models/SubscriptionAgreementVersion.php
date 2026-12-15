<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** نسخةٌ سابقةٌ من اتفاق شركة — تُكتب ولا تُعدَّل (`AgreementEditor`) */
class SubscriptionAgreementVersion extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected $casts = ['state' => 'array', 'changes' => 'array', 'created_at' => 'datetime'];
}
