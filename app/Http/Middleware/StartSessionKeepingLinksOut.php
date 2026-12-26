<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Illuminate\Session\Middleware\StartSession;

/**
 * صفحةٌ عنوانُها سرٌّ لا تُكتب «صفحةً سابقة».
 *
 * يحفظ Laravel عنوانَ آخر صفحةٍ في الجلسة (`_previous.url`) ليعود إليها `back()`. وصفحاتُ الاستعادة
 * رمزُها في مسارها، فكان يبقى نصًّا صريحًا في صفّ `sessions` ما دام صالحًا — ومعه البريد.
 *
 * والكتابةُ تقع في `StartSession` نفسِه بعد كلّ الوسطاء، فلا يبلغها `KeepSecretsOutOfTheSession`.
 *
 * ومكانَها شاشةُ الدخول لا ما قبلها: المتصفّحُ يرسل `Referer` لصفحاتنا فيعود `back()` إلى النموذج نفسه،
 * ومن حجبه يجد بابًا يبدأ منه، لا صفحةً لا صلةَ لها.
 */
class StartSessionKeepingLinksOut extends StartSession
{
    protected function storeCurrentUrl(Request $request, $session)
    {
        parent::storeCurrentUrl($request, $session);

        if ($request->routeIs(...KeepSecretsOutOfTheSession::ROUTES) && $session->previousUrl() === $request->fullUrl()) {
            $session->setPreviousUrl(route('login'));
            $session->setPreviousRoute('login');
        }
    }
}
