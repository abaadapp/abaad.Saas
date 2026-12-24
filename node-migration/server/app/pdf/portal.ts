/**
 * C15 — ورقتا «بوّابة عملاء RIBBON» ‎(/my/paper/{kind}/{id}/sheet|pdf)‎ خلف بوّابتها: مجموعةُ web، ثمّ العدّاد، ثمّ RibbonPortalGate.
 * الحالةُ والعدّادُ من C8 (orders/support)؛ وجلسةُ الجهاز وصاحبُ الورقة يقرؤهما فعلُ المتحكّم المولَّد نفسُه (Access::session، Paper::find).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { localeFor } from '../controllers/t4_controller.js'
import { errorPageHtml } from '../core/error_page.js'
import { C } from '../orders/constants.js'
import { portalOn } from '../orders/support/portal.js'
import { throttled } from '../orders/support/throttle.js'
import { queryOf } from '../reports/http.js'
import { Abort } from '../reports/php.js'
import { randomToken } from '../settings/activity.js'
import { appKey } from '../t4/env.js'
import { decryptLaravelCookie } from '../t4/laravel_cookie.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { refreshCookies, touchAndAge } from '../t4/session_write.js'
import { wantsJson } from './http.js'
import { paper } from './papers.js'

const COOKIES = ['__Host-rb_my', 'rb_my', 'rb_my_lang']
const refuse = (http: HttpContext, status: number, message = '') =>
  wantsJson(http)
    ? http.response.status(status).header('content-type', 'application/json').send(JSON.stringify({ message }))
    : http.response.status(status).header('content-type', 'text/html; charset=UTF-8').send(errorPageHtml(status, message || null))

export const portalPaper = (name: 'my.paper.sheet' | 'my.paper.pdf') => async (http: HttpContext) => {
  const a = await resolveLaravelAuth(http.request.header('cookie'))
  if (a.sid) {
    const f = a.session._flash ?? {}
    const url = `${http.request.protocol()}://${http.request.host()}${http.request.url(true)}`
    await touchAndAge(a.sid, (f.old ?? []).length > 0 || (f.new ?? []).length > 0, http.request.ajax() ? null : { url, route: name })
    refreshCookies(http, a.cookies)
  }
  // العدّادُ يسبق البوّابة (ترتيبُ أولويّات Laravel) فلا يحمل ردُّه ترويساتِها
  const wait = await throttled('ribbon-portal-paper', a.user ? String(a.user.id) : `${C.PORTAL.HOST}|${http.request.ip()}`, 120)
  if (wait !== null) {
    http.response.header('Retry-After', String(wait))
    return refuse(http, 429, wantsJson(http) ? 'Too Many Attempts.' : '')
  }
  const bid = C.PORTAL.BUSINESS
  if (!(await portalOn(bid))) return refuse(http, 404)
  const nonce = randomToken(24)
  const cookies = Object.fromEntries(COOKIES.map((n) => [n, decryptLaravelCookie(n, a.cookies[n], appKey)]).filter(([, v]) => v !== null))
  try {
    await paper(
      http,
      {
        user: a.user, session: a.session, query: queryOf(http), cookies,
        attributes: { portal_business: bid, portal_nonce: nonce },
        c: { bid: Number(a.user?.business_id ?? 0), locale: await localeFor(a.user, a.session) },
      },
      name
    )
  } catch (e) {
    if (!(e instanceof Abort)) throw e
    refuse(http, e.status, e.message)
  }
  // RibbonPortalGate بعد الردّ: ترويساتُه فوق ترويسات الورقة، وسياستُها إن لم تكتب الورقةُ سياستَها
  http.response.header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet').header('Cache-Control', 'no-store, private, max-age=0').header('Pragma', 'no-cache')
  if (!http.response.getHeader('Content-Security-Policy'))
    http.response.header('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'self'`)
}
