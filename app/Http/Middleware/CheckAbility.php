<?php

namespace App\Http\Middleware;

use App\Support\Permissions;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * يتحقق أن المستخدم يملك صلاحية القسم المستنتج من اسم المسار الحالي.
 */
class CheckAbility
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user) {
            return redirect()->route('login');
        }
        $name = $request->route()?->getName();

        // هيكل اللوحة لا أقسامها — انظر Permissions::SHELL
        if (Permissions::isShell($name)) {
            return $next($request);
        }

        // شاشةٌ يحرسها فعلٌ لا قسم — محادثاتُ واتساب (انظر `Permissions::ACTION_ROUTES`)
        if (($action = Permissions::routeAction($name)) !== null) {
            abort_unless($user->may($action), 403, __('ليس لديك صلاحية لهذا الإجراء.'));

            return $next($request);
        }

        /*
         * ومن دخل اللوحةَ بالمحادثات وحدها لا يبلغ قسمًا آخر فيها — ولو حمله
         * دورُه: الكاشيرُ يحمل «لوحة التحكم» ولا يدخلها (`entersBySections`).
         */
        if (str_starts_with((string) $name, 'admin.') && ! Permissions::entersBySections($user)) {
            abort(403, __('ليس لديك صلاحية الوصول إلى هذه الصفحة.'));
        }

        $section = Permissions::sectionFromRoute($name);
        if (! $user->allows($section)) {
            /*
             * ‏بيعةُ طابورٍ يرسلها من لا يملك البيع: تُردّ هنا قبل أيّ كتابة، ويبقى ردُّها في
             * سجلّ المراجعة (`TillTicket::FORGED` — `sender_not_allowed`). والجهازُ يُبقيها حتى
             * مستخدمٍ مخوّل (`outbox` — 403).
             */
            if ($name === 'pos.checkout' && $request->boolean('replay')) {
                \App\Support\Activity::log('status', 'رُفضت بيعة طابورٍ قبل أي كتابة (sender_not_allowed) — مرسلها لا يملك البيع، وبقيت على الجهاز — مفتاحها '.Str::limit((string) $request->input('client_uuid', '—'), 64, ''), [
                    'subject_type' => \App\Support\TillTicket::REVIEW_SUBJECT,
                ]);
            }
            abort(403, __('ليس لديك صلاحية للوصول إلى قسم «:section».', ['section' => $section]));
        }

        return $next($request);
    }
}
