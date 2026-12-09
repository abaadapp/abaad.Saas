<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    /**
     * التحقق من دور المستخدم. الاستخدام: ->middleware('role:super_admin')
     * أو role:admin,manager. مدير المنصة (super_admin) يُسمح له بكل شيء.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user) {
            return redirect()->route('login');
        }
        if ($user->role === 'super_admin' || in_array($user->role, $roles, true)) {
            return $next($request);
        }

        /*
         * وموظّفُ مبيعات المنصّة سُحب دورُه والصفحةُ مفتوحة: لا يبقى خلف المنع ما كان يراه.
         *
         * طلبُ Inertia المرفوض بـ٤٠٣ يُعرض نافذةً فوق الصفحة القديمة، وتحتها
         * العملاءُ والمحادثاتُ التي لم يعد له أن يراها. فيُفتح البابُ من الخادم
         * فتحًا كاملًا (`Inertia::location`) فيرى صفحةَ المنع وحدها — كما يفعل
         * `useLiveRefresh` عند ٤٠٣. والطلبُ الكاتبُ يُعاد إلى صفحته لا إلى بابه.
         * محصورٌ في أبواب CRM (`role:platform_sales`) — غيرُها على حاله.
         */
        if (in_array('platform_sales', $roles, true) && $request->header('X-Inertia')) {
            return Inertia::location($request->isMethod('GET') ? $request->fullUrl() : url()->previous());
        }

        abort(403, __('ليس لديك صلاحية الوصول إلى هذه الصفحة.'));
    }
}
