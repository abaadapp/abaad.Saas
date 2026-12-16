<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * مرفقُ ملفّ الشركة عند المنصّة — على القرص الخاصّ، ولا رابطَ عامًّا له.
 *
 * يُقرأ من `PlatformAttachmentController` وحدَه بعد التحقّق من دور المنصّة.
 */
class PlatformAttachment extends Model
{
    protected $guarded = [];

    protected $hidden = ['path'];

    protected $casts = ['size' => 'integer'];
}
