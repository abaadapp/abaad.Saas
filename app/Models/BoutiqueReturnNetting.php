<?php

namespace App\Models;

use App\Models\Concerns\KeepsBoutiqueHistory;
use Illuminate\Database\Eloquent\Model;

/**
 * قطعةُ بوتيكٍ منفردة رُدّت بإشعار إرجاعٍ قبل أن تحملها ورقة — تُخصم من ورقتها القادمة.
 *
 * ليست مرتجعًا بعد الورقة (`BoutiqueReturn`): لا ورقةَ صدرت بها فتُنقَص، ولا مطالبةَ ولا قيد.
 * البندُ كما بِيع، وهذا الصفُّ ما رُدّ منه — تطرحه الحاسبةُ الموحّدة من البند في الكشف والورقة
 * والتقرير والسجلّ (`BoutiqueMoney::netted`)، وتختمه الورقةُ التي تحمل البندَ مرّةً واحدة.
 */
class BoutiqueReturnNetting extends Model
{
    use KeepsBoutiqueHistory;

    /** رُدّت ولم تحمل بندَها ورقةٌ بعد — تنتظر الخصم */
    public const NETTING = 'netting';

    /** حملت الورقةُ بندَها فخُصمت منها — `boutique_settlement_id` ورقتُها */
    public const NETTED = 'netted';

    /** ما تطرحه الحاسبة — قبل الورقة وبعدها سواء */
    public const COUNTED = [self::NETTING, self::NETTED];

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'gross' => 'decimal:3',
            'rate' => 'decimal:2',
            'unit_price' => 'decimal:3',
        ];
    }
}
