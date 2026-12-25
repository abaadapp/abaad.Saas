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
 * ترويساتُ الأمان على **كلّ ردٍّ بلا استثناء** — قرارُ المالك 2026-12-24، فرقٌ مقصودٌ عن Laravel (ج٤-٩): هناك يخرج بلا هذه الترويسات ما يسبق
 * وسيطَ الأمان: ‎419‎ (رمزُ CSRF)، وردُّ الزائر (تحويلًا و‎401‎)، و‎429‎ (‎throttle‎).
 * و‎`inside`‎ أبلغ الطلبُ ما بعدها؟ لـ‎Vary‎ وحدها: ليست حماية، فتُكتب حيث يكتبها Laravel.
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
    // ‎ResponseHeaderBag::computeCacheControlValue‎: الغائبُ «no-cache, private»، وما لم يُسمِّ نطاقَه يُزاد له «private»
    const cache = has('cache-control')
    if (cache === '') response.header('Cache-Control', 'no-cache, private')
    else if (!/(^|[\s,])(public|private|s-maxage)\b/.test(cache)) response.header('Cache-Control', `${cache}, private`)
    if (reload || has('location')) response.header('Content-Type', 'text/html; charset=utf-8')
    // ملفُّ JSON يُنزَّل (النسخةُ الاحتياطيّة) يحمل النوعَ الذي كتبه المتحكّم بترميزه
    else if (/^application\/json\b/.test(type) && !has('content-disposition').startsWith('attachment')) response.header('Content-Type', 'application/json')
    response.removeHeader('Vary')
    if (inside() && !reload) response.header('Vary', 'X-Inertia')
    const policy = has('content-security-policy')
    for (const [name, value] of Object.entries(securityHeaders(request.secure(), policy)))
      response.header(name, value)
    return flush(status)
  }
}
