<?php

namespace Tests\Support;

/**
 * المفاتيحُ التي اعتُمدت وأُتيحت في الكود — مصدرٌ واحد لكلّ حارسٍ يسأل «ما المتاح؟».
 *
 * ملفٌّ لكلّ مفتاحٍ في `tests/fixtures/approved-policy-availability/<key>` يضيفه طلبُ إتاحة ذلك المفتاح وحدَه
 * مع قلب `available` في السجلّ، ولا يمسّ طلبٌ ملفَّ غيره: فتُدمج طلباتُ الإتاحة بأيّ ترتيبٍ بلا تعارض،
 * ويبقى الحارسُ أخضرَ بعد كلٍّ منها، ويحمرّ إن أُتيح مفتاحٌ بلا ملفّه أو بقي ملفٌّ بلا إتاحة.
 *
 * وجودُ الملفّ لا يُتيح شيئًا ولا يشغّل شيئًا: هو سجلُّ اعتمادٍ تُقارَن به الإتاحة، لا مصدرُها.
 */
final class ApprovedPolicyAvailability
{
    public const DIRECTORY = 'tests/fixtures/approved-policy-availability';

    /** @return list<string> مرتّبةً */
    public static function keys(): array
    {
        $keys = [];
        foreach (glob(base_path(self::DIRECTORY).'/*') ?: [] as $path) {
            $name = basename($path);
            if (is_file($path) && $name !== '.gitkeep') {
                $keys[] = $name;
            }
        }
        sort($keys);

        return $keys;
    }
}
