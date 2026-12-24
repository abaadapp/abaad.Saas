<?php

namespace App\Support;

use PDOException;
use Throwable;
use WeakMap;

/**
 * نصُّ الرفض الذي يُعرض — وخطأُ القاعدة ليس رفضًا.
 *
 * متحكّماتُنا ترفض بـ`RuntimeException` نصُّها كُتب ليُقرأ، فتلتقطه وتعرضه. لكنّ `QueryException`
 * ترث `PDOException` وهذه ترث `RuntimeException`: فمبلغٌ يفيض عن عموده أو رقمان تصادما كان
 * يُلتقط بالقوس نفسِه، ويُعرض على الموظّف نصُّ SQL بقيمه ومضيفِ القاعدة ومنفذها واسمها —
 * ولا يُقيَّد في السجلّ شيء لأنّ أحدًا ظنّه رفضًا.
 *
 * فمن يعرض نصَّ استثناءٍ واسعٍ (`RuntimeException` أو `Throwable`) يسأل هنا: رفضُنا يُقال كما هو،
 * وعطبُ القاعدة يُقال «أعد المحاولة» ويُقيَّد كاملًا ليُصلَح. ويحرسه
 * `ADatabaseErrorNeverReachesAScreenTest`.
 */
final class Refusal
{
    /** @var WeakMap<Throwable, true>|null */
    private static ?WeakMap $reported = null;

    public static function message(Throwable $e): string
    {
        if (! self::isDatabase($e)) {
            return $e->getMessage();
        }

        // يُسأل عن الاستثناء الواحد مرّتين (الحقلُ والتنبيه) ويُقيَّد مرّة
        self::$reported ??= new WeakMap;
        if (! isset(self::$reported[$e])) {
            self::$reported[$e] = true;
            report($e);
        }

        return __('تعذّر إتمام العمليّة الآن — أعد المحاولة، وإن تكرّر ذلك فتواصل مع الدعم.');
    }

    /** خطأُ قاعدةٍ — هو نفسُه، أو ملفوفًا في غيره بنصّه */
    private static function isDatabase(Throwable $e): bool
    {
        for ($at = $e; $at !== null; $at = $at->getPrevious()) {
            if ($at instanceof PDOException && ($at === $e || str_contains($e->getMessage(), $at->getMessage()))) {
                return true;
            }
        }

        return false;
    }
}
