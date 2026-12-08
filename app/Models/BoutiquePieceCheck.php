<?php

namespace App\Models;

use App\Models\Concerns\KeepsBoutiqueHistory;
use Illuminate\Database\Eloquent\Model;

/**
 * حالُ قطعة بوتيكٍ منفردةٍ أُلغي طلبُها بعد أن خرجت إلى الزبون، قبل أن تحملها ورقة.
 *
 * كمّيّةٌ بلا مال — لا يقرؤه حسابٌ ولا ورقة. وما لم يُتحقَّق منه خارجَ الرفّ حتّى
 * يُستلم مرّةً واحدة (`BoutiqueReturns::receiveChecked`). وانظر `BoutiqueReturns::onCancelBeforeSheet`.
 */
class BoutiquePieceCheck extends Model
{
    use KeepsBoutiqueHistory;

    /** لم يُتحقَّق منها بعد — خارجَ الرفّ حتّى تُستلم */
    public const UNVERIFIED = 'unverified';

    /** استُلمت سليمةً — عادت إلى الرفّ */
    public const SELLABLE = 'sellable';

    public const DAMAGED = 'damaged';

    public const LOST = 'lost';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['condition_at' => 'datetime'];
    }
}
