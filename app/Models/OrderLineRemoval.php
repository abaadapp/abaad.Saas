<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use RuntimeException;

/**
 * ‏سجلُّ بندٍ أُزيل من بيعة — يُكتب مرّةً ولا يُعدَّل ولا يُحذف.
 *
 * هو الشاهدُ الوحيد على الصفّ المحذوف (`order_items` أو `order_item_addons`)
 * وعلى ما مُحي معه بالتتابع، وعلى كلّ صفٍّ كان يشير إليه. فتعديلُه أو حذفُه
 * بالنموذج يُرفض. ويُمحى مع متجره وحده (`business_id` بالتتابع) كما يُمحى دفترُه.
 * انظر `App\Support\OrderLineRemovals`.
 */
class OrderLineRemoval extends Model
{
    public const LINE = 'line';

    public const ADDON = 'addon';

    public const REPLACE = 'replace';

    protected $guarded = [];

    protected $casts = [
        'snapshot' => 'array',
    ];

    protected static function booted(): void
    {
        static::updating(function () {
            throw new RuntimeException('An order line removal record is written once and never changed.');
        });

        static::deleting(function () {
            throw new RuntimeException('An order line removal record is never deleted on its own — it goes only with its shop.');
        });
    }

    public function order(): BelongsTo { return $this->belongsTo(Order::class); }

    public function edit(): BelongsTo { return $this->belongsTo(OrderEdit::class, 'order_edit_id'); }

    public function links(): HasMany { return $this->hasMany(OrderLineRemovalLink::class); }
}
