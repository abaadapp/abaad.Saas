<?php

namespace App\Casts;

use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;

/**
 * قائمةُ صلاحيات الموظّف (`users.permissions`): قائمةٌ، أو `null` = بصلاحيات دوره.
 *
 * ═══ ولمَ لا يكفي `array` ═══
 *
 * الاستعادةُ من نسخةٍ تُسلّم النموذجَ نصَّ العمود كما كان (`'["products"]'`)، و`array` يرمّزه ثانيةً:
 * فيعود نصًّا لا قائمة — ومن لا قائمةَ له يأخذ صلاحياتِ دوره كاملةً. فالمقيَّدُ يُفتح له ما أُغلق عليه.
 *
 * فيُفكّ هنا ما رُمِّز أكثرَ من مرّة، قراءةً وكتابة: النسخةُ تعود قائمة، ومن أصابته استعادةٌ سابقة
 * يُقرأ بقائمته بلا ترحيل، والنسخُ المأخوذة بعدها تصلح. وما لا يُفهم قائمةٌ فارغة: يُغلق ولا يفتح الدور.
 *
 * @implements CastsAttributes<array<array-key, mixed>|null, mixed>
 */
final class PermissionList implements CastsAttributes
{
    /** أكثرُ ما يُفكّ — كلُّ استعادةٍ قديمةٍ زادت طبقة */
    private const LAYERS = 20;

    public function get(Model $model, string $key, mixed $value, array $attributes): ?array
    {
        return self::read($value);
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        $list = self::read($value);

        return $list === null ? null : json_encode($list);
    }

    private static function read(mixed $value): ?array
    {
        for ($i = 0; is_string($value) && $i < self::LAYERS; $i++) {
            $value = json_decode($value, true);

            // `null` في JSON تعني «بلا قائمة»، والنصُّ الذي لا يُفكّ ليس كذلك
            if ($value === null && json_last_error() !== JSON_ERROR_NONE) {
                return [];
            }
        }

        return $value === null || is_array($value) ? $value : [];
    }
}
