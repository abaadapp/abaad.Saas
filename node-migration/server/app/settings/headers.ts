/**
 * C4 — ترويساتُ كلّ ردٍّ من السلسلة كما يكتبها Laravel: وسيطُ SecurityHeaders، وVary من وسيط Inertia، وCache-Control الذي تضعه Symfony، ونوعُ المحتوى.
 * تُكتب لحظةَ الإرسال لا قبلها: صفحةُ الخطأ ووسيطُ Inertia (‎303‎ و‎409‎ وVary) في الملفّات المشتركة يعملان بعد المعالج.
 */
import type { HttpContext } from '@adonisjs/core/http'

const HSTS = 'max-age=31536000; includeSubDomains'
/** ‎App\Http\Middleware\SecurityHeaders‎. وصفحةٌ سمّت من يؤطّرها (‎frame-ancestors‎) لا يُكتب لها X-Frame-Options، ولا يُمحى ما كتبته */
export function securityHeaders(secure: boolean, policy: string): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    ...(policy.includes('frame-ancestors') ? {} : { 'X-Frame-Options': 'SAMEORIGIN' }),
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...(secure ? { 'Strict-Transport-Security': HSTS } : {}),
  }
}

/**
 * ‎`inside`‎ أبلغ الطلبُ وسيطَ الأمان؟ مجموعةُ web تفحص رمز CSRF قبله، وLaravel يقدّم `auth` عليه بالأولويّة: فردُّ ‎419‎ وردُّ الزائر
 * (تحويلًا و‎401‎) يخرجان بلا هذه الترويسات، وما سواهما — والمنعُ والخطأُ منه — يحملها.
 * و‎429‎ يحملها هنا ولا يحملها في Laravel (‎`throttle`‎ يسبق الوسيط): فرقٌ في جهة الحماية، معلَّقٌ على قرار المالك (PROGRESS-C4 §7).
 */
export function sealHeaders(ctx: HttpContext, inside: () => boolean): void {
  const { response, request } = ctx
  const flush = response.writeHead.bind(response)
  response.writeHead = (status?: number) => {
    const has = (name: string) => String(response.getHeader(name) ?? '')
    const reload = has('x-inertia-location')
    const type = has('content-type')
    if (reload.startsWith('/'))
      response.header('X-Inertia-Location', `${request.protocol()}://${request.host()}${reload}`)
    // ‎url('/')‎ في Laravel بلا شرطةٍ أخيرة
    if (has('location'))
      response.header('Location', has('location').replace(/^(\w+:\/\/[^/]+)\/$/, '$1'))
    if (has('cache-control') === '') response.header('Cache-Control', 'no-cache, private')
    if (reload || has('location')) response.header('Content-Type', 'text/html; charset=utf-8')
    else if (/^application\/json\b/.test(type)) response.header('Content-Type', 'application/json')
    response.removeHeader('Vary')
    if (inside()) {
      if (!reload) response.header('Vary', 'X-Inertia')
      const policy = has('content-security-policy')
      for (const [name, value] of Object.entries(securityHeaders(request.secure(), policy)))
        response.header(name, value)
    }
    return flush(status)
  }
}
