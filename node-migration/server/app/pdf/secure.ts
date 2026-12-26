/**
 * C15 — ترويساتُ الحماية على كلّ ردٍّ من مسارات الأوراق (App\Http\Middleware\SecurityHeaders)، رفضًا كان أو ملفًّا.
 * ما ردّه حارسُ الدخول قبلها يخرج في Laravel بلا ترويساتٍ منها، وهنا بها: فرقٌ مقصود (ج٤-٩).
 * القيمةُ التي كتبها المسارُ لنفسه (سياسةُ محتوى، منعُ تخزين) تبقى له.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { securityHeaders } from '../settings/headers.js'

type Run = (http: HttpContext) => Promise<unknown>
export const secured =
  (run: Run): Run =>
  async (http) => {
    try {
      return await run(http)
    } finally {
      stamp(http)
    }
  }
/** ما مرّ بحارس لوحةٍ (t4 وt12) تختمه sealHeaders لحظةَ الإرسال: التحويلُ و401 وVary منها. وهذا لما لا حارسَ لوحةٍ له: الروابطُ العامّة وبوّابةُ العملاء */
function stamp(http: HttpContext) {
  const r = http.response, get = (k: string) => String(r.getHeader(k) ?? '')
  // Symfony: ما لم يُكتب «no-cache, private»
  if (!get('cache-control')) r.header('cache-control', 'no-cache, private')
  // ترويساتُ الأمان على كلّ ردٍّ بلا استثناء — قرارُ المالك (ج٤-٩)، بدالّة C4 نفسِها
  for (const [name, value] of Object.entries(securityHeaders(http.request.secure(), get('content-security-policy')))) r.header(name, value)
  // و‎Vary‎ من وسيط Inertia وحده: لا يبلغه 429
  if (r.getStatus() !== 429 && !get('vary')) r.header('Vary', 'X-Inertia')
}
