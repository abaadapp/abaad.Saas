<?php

namespace App\Http\Middleware;

use App\Support\Session\MergingDatabaseSessionHandler;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * T4C (النسخة المعزولة فقط): معرّف جلسة يصل في الكعكة ولا صفّ له لا يُعتمد.
 *
 * Laravel يقبل أيّ معرّف صحيح الصيغة ويفتح به جلسة ضيف — فكعكةُ جلسةٍ أُبطلت
 * تُعيد إنشاء صفٍّ بالمعرّف نفسه. هنا يُولَّد معرّف جديد بدل ذلك.
 */
class RejectUnknownSessionId
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->hasSession()) {
            $session = $request->session();
            $handler = $session->getHandler();
            $cookieId = $request->cookies->get($session->getName());

            if ($handler instanceof MergingDatabaseSessionHandler
                && is_string($cookieId)
                && $session->getId() === $cookieId
                && $handler->wasFound($cookieId) === false) {
                $session->migrate(false);
            }
        }

        return $next($request);
    }
}
