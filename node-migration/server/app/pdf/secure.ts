/**
 * C15 — ترويساتُ الحماية على كلّ ردٍّ من مسارات الأوراق (App\Http\Middleware\SecurityHeaders)، رفضًا كان أو ملفًّا.
 * ما ردّه حارسُ الدخول قبلها (تحويلُ من لا جلسةَ له) يخرج في Laravel بلا ترويساتٍ منها، وكذلك هنا.
 * القيمةُ التي كتبها المسارُ لنفسه (سياسةُ محتوى، منعُ تخزين) تبقى له.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { resolveLaravelAuth } from '../t4/session.js'

type Run = (http: HttpContext) => Promise<unknown>
export const secured =
  (run: Run, inertia = true): Run =>
  async (http) => {
    try {
      return await run(http)
    } finally {
      await stamp(http, inertia)
    }
  }
async function stamp(http: HttpContext, inertia: boolean) {
  const r = http.response, get = (k: string) => String(r.getHeader(k) ?? '')
  const turned = r.getStatus() >= 300 && r.getStatus() < 400
  // Symfony: ما لم يُكتب «no-cache, private»، وما كُتب بلا public ولا private يُزاد عليه private
  const cache = get('cache-control')
  if (!cache) r.header('cache-control', 'no-cache, private')
  else if (!/\b(?:public|private|s-maxage)\b/.test(cache)) r.header('cache-control', `${cache}, private`)
  if (turned) r.header('content-type', 'text/html; charset=utf-8')
  if (r.getStatus() === 429) return // العدّادُ يسبق ترويسات الحماية في ترتيب Laravel
  // تحويلُ من لا دخولَ له يخرج من حارس الدخول قبلها
  if (turned && !(await resolveLaravelAuth(http.request.header('cookie'))).user) return
  r.header('X-Content-Type-Options', 'nosniff').header('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (!get('content-security-policy').includes('frame-ancestors')) r.header('X-Frame-Options', 'SAMEORIGIN')
  if (http.request.secure()) r.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  if (inertia && !get('vary')) r.header('Vary', 'X-Inertia')
}
