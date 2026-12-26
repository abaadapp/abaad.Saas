<?php

namespace App\Support;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Crypt;

/**
 * كلمةُ مرورٍ وُلِّدت لموظّف — تمرّ إلى الشاشة مرّةً، ولا تُكتب في الجلسة مقروءة.
 *
 * تُومَض لتُعرض في الطلب التالي وحدَه، وصفُّ `sessions` غيرُ معمًّى: فكانت تبقى فيه نصًّا صريحًا
 * بين الطلبين. فتُعمَّى بمفتاح التطبيق عند الومض، وتُفتح عند العرض — والشاشةُ كما هي.
 *
 * ومن يومض كلمةً أو يقرؤها يمرّ من هنا — ويحرسه `AnIssuedPasswordIsNeverReadableInTheSessionTest`.
 */
final class IssuedPassword
{
    public const FLASH = 'issued_password';

    public static function flash(RedirectResponse $to, #[\SensitiveParameter] string $password): RedirectResponse
    {
        return $to->with(self::FLASH, Crypt::encryptString($password));
    }

    /** ما يُعرض الآن — وما لا يُفتح (مفتاحٌ تبدّل بين الطلبين) لا يُعرض: تُولَّد كلمةٌ أخرى */
    public static function open(mixed $sealed): ?string
    {
        if (! is_string($sealed)) {
            return null;
        }

        try {
            return Crypt::decryptString($sealed);
        } catch (DecryptException) {
            return null;
        }
    }
}
