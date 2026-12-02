<?php

namespace App\Models\Concerns;

use App\Exceptions\BoutiqueKeepsItsHistory;

/**
 * صفٌّ ماليٌّ لبوتيك لا يُحذف حذفًا صلبًا من أيّ بابٍ يمرّ بالنموذج.
 *
 * ورقةُ التسوية، وقيدُ القطعة، والمرتجعُ والمطالبة، والاستلامُ عنها، والمقاصّة — كلُّها تاريخٌ
 * ماليّ: يُعكس بقيدٍ أو إشعار ولا يُمحى. ولا بابَ في التطبيق يحذفها اليوم؛ وهذا يمنع أن
 * يُفتح واحدٌ سهوًا. والحذفُ الجماعيّ (`query()->delete()`) يتخطّى أحداث النموذج، فيحرسه
 * `ABoutiqueWithAMoneyRecordIsStoppedNotDeletedTest::test_no_code_deletes_boutique_money_in_bulk`.
 */
trait KeepsBoutiqueHistory
{
    public static function bootKeepsBoutiqueHistory(): void
    {
        static::deleting(function (): void {
            throw new BoutiqueKeepsItsHistory(__('سجلٌّ ماليٌّ لبوتيك لا يُحذف — يُعكس بقيدٍ أو إشعار، ويبقى مقروءًا.'));
        });
    }
}
