<?php

namespace App\Support;

use App\Models\Business;
use Illuminate\Support\Facades\DB;

/**
 * رقمٌ متسلسلٌ داخل المتجر لمستندٍ لا يمسّ الضريبة — عرضُ سعرٍ أو مشروعٌ أو مذكّرةُ تسليم.
 *
 * تحت قفلٍ على صفّ المتجر، والأكبرُ عددًا لا الأحدثُ صفًّا — كما يقطع
 * `CustomerInvoices` أرقامَ فواتيره: نافذتان تكتبان في اللحظة نفسها لا تأخذان
 * رقمًا واحدًا، ورقمٌ شاذٌّ من نسخةٍ مستعادة لا يُسقط القراءة (القراءةُ في PHP).
 */
final class DocumentSequence
{
    /** @param  class-string<\Illuminate\Database\Eloquent\Model>  $model */
    public static function next(int $businessId, string $model, string $prefix, int $pad = 6): string
    {
        return DB::transaction(function () use ($businessId, $model, $prefix, $pad) {
            Business::whereKey($businessId)->lockForUpdate()->first();

            $highest = (int) $model::where('business_id', $businessId)
                ->where('number', 'like', $prefix.'%')
                ->get(['number'])
                ->map(fn ($r) => (int) substr((string) $r->number, strlen($prefix)))
                ->max();

            return $prefix.str_pad((string) ($highest + 1), $pad, '0', STR_PAD_LEFT);
        });
    }
}
