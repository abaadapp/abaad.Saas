<?php

namespace App\Models;

use App\Models\Concerns\KeepsBoutiqueHistory;
use Illuminate\Database\Eloquent\Model;

/** سدادُ ورقةِ بوتيكٍ قرأ ما عُلّق منها — وبغير صفّه تردّ قاعدةُ البيانات سدادَ ورقةٍ فيها بنودُ فواتير. انظر `BoutiqueHolds::paying` */
class BoutiqueSheetPayment extends Model
{
    use KeepsBoutiqueHistory;

    protected $guarded = [];
}
