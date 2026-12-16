<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** ما أرسله مديرُ المنصّة من فاتورةٍ بعينها عبر واتساب أبعاد — بحاله الحقيقيّة لا المفترضة */
class PlatformInvoiceSend extends Model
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
