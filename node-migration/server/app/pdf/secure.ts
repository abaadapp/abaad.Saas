/**
 * C15 — ترويساتُ الحماية على كلّ ردٍّ من مسارات الأوراق (App\Http\Middleware\SecurityHeaders)، رفضًا كان أو ملفًّا.
 * ما ردّه حارسُ الدخول قبلها يخرج في Laravel بلا ترويساتٍ منها، وهنا بها: فرقٌ مقصود (ج٤-٩).
 * القيمةُ التي كتبها المسارُ لنفسه (سياسةُ محتوى، منعُ تخزين) تبقى له.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { securityHeaders } from '../settings/headers.js'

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
  // ترويساتُ الأمان على كلّ ردٍّ بلا استثناء — قرارُ المالك (ج٤-٩)، بدالّة C4 نفسِها
  for (const [name, value] of Object.entries(securityHeaders(http.request.secure(), get('content-security-policy')))) r.header(name, value)
  // و‎Vary‎ من وسيط Inertia وحده: لا يبلغه 429 ولا 401 ولا تحويلُ الزائر إلى الدخول
  if (r.getStatus() === 429 || r.getStatus() === 401 || (turned && (/^(https?:\/\/[^/]+)?\/?(login)?$/.test(get('location')) || !http.request.header('cookie')))) return
  if (inertia && !get('vary')) r.header('Vary', 'X-Inertia')
}
