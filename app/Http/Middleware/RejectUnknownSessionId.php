<?php

namespace App\Http\Middleware;

use App\Support\Session\MergingDatabaseSessionHandler;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * معرّفُ جلسةٍ في الكعكة لا صفَّ له لا يُعتمد: يُولَّد معرّفٌ جديد.
 *
 * Laravel يقبل كلَّ معرّفٍ صحيح الصيغة ويفتح به جلسةَ زائر، فكعكةُ جلسةٍ أُلغيت تُعيد صفًّا بالمعرّف نفسه.
 *
 * ولا يعمل إلّا مع `MergingDatabaseSessionHandler`، أي حين يُشغَّل `session.merge`. وهو مطفأ يمرّ الطلبُ كما هو.
 */
class RejectUnknownSessionId
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->hasSession()) {
            $session = $request->session();
            $handler = $session->getHandler();

            if ($handler instanceof MergingDatabaseSessionHandler
                && $request->cookies->get($session->getName()) === $session->getId()
                && $handler->wasFound($session->getId()) === false) {
                $session->migrate();
            }
        }

        return $next($request);
    }
}
