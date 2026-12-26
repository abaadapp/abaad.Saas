<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * سرٌّ كُتب في نموذجٍ لا يبقى في الجلسة.
 *
 * حين يُردّ نموذجٌ يحفظ Laravel مدخلاتِه في `_old_input` ليعيدها إلى الحقول. وصفُّ `sessions`
 * غيرُ معمًّى، فمفتاحُ بوّابةٍ أو كلمةُ مرورٍ مع حقلٍ خاطئ كانت تُكتب فيه نصًّا صريحًا.
 *
 * ولبابَي الكتابة قائمةٌ واحدة:
 *   - رفضُ التحقّق (`dontFlash` في `bootstrap/app.php`).
 *   - و`back()->withInput()` في متحكّماتنا — وهذه لا تسأل `dontFlash`: فنموذجُ شركةٍ رُدّ
 *     لباقتها كان يترك كلمةَ مرور مالكها في جلسة مدير المنصّة، ونموذجُ موظّفٍ رُدّ لاسمه كلمتَه.
 *
 * فيُحذف السرُّ هنا بعد الجواب وقبل أن تُحفظ الجلسة، أيًّا كان البابُ الذي كتبه. وشاشاتُنا
 * Inertia تحفظ ما كُتب في المتصفّح، فلا يضيع على من يصحّح.
 *
 * وحقلٌ سرّيٌّ جديدٌ يُضاف إلى القائمة — يحرسه `AGatewaySecretIsNeverLeftInTheSessionTest`.
 */
class KeepSecretsOutOfTheSession
{
    public const FIELDS = [
        'password', 'password_confirmation', 'current_password',
        'login_password', // كلمةُ مرور مالك متجرٍ يكتبها مديرُ المنصّة
        'token', // رمزُ استعادة كلمة المرور: ما زال صالحًا حين تُرفض الكلمةُ الجديدة
        'challenge', // ورمزُ محاولة الاستعادة كذلك
        'google_api_key',
        'secret_key', 'hmac_secret', 'api_key', // Paymob
        'access_token', 'app_secret', 'pin', // واتساب
    ];

    /** صفحاتٌ رمزُها في عنوانها — لا يُحفظ عنوانُها «صفحةً سابقة» (`StartSessionKeepingLinksOut`) */
    public const ROUTES = ['password.reset', 'recovery.verify', 'recovery.password'];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($request->hasSession() && is_array($old = $request->session()->get('_old_input'))) {
            $clean = self::without($old);
            if ($clean !== $old) {
                $request->session()->put('_old_input', $clean);
            }
        }

        return $response;
    }

    /**
     * @param  array<array-key, mixed>  $input
     * @return array<array-key, mixed>
     */
    private static function without(array $input): array
    {
        $out = [];
        foreach ($input as $key => $value) {
            if (! in_array($key, self::FIELDS, true)) {
                $out[$key] = is_array($value) ? self::without($value) : $value;
            }
        }

        return $out;
    }
}
