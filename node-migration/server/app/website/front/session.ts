/** C9 — جلسةُ زائرٍ بلا حساب: تُقرأ إن جاءت كعكتُها حيّة، وإلّا تُنشأ كما ينشئها StartSession (صفٌّ في sessions وكعكتان)، فيكملها Laravel أو Node سواء */
import { randomBytes } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import { appKey, db, K } from '../../t4/env.js'
import { decryptLaravelCookie, encryptLaravelCookie } from '../../t4/laravel_cookie.js'
import { resolveLaravelAuth } from '../../t4/session.js'
import { refreshCookies, seenFlash, touchAndAge } from '../../t4/session_write.js'

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const rand = (n: number) => { let o = ''; while (o.length < n) for (const b of randomBytes(n)) if (b < 248 && o.length < n) o += ABC[b % 62]; return o }
/** ‎name=value; expires; Max-Age; path; …‎ كما يكتبها CookieJar */
export function cookie(ctx: HttpContext, name: string, value: string, minutes: number, httpOnly: boolean): void {
  const a = K.SESSION_ATTRS
  const age = minutes * 60
  const parts = [`${name}=${encryptLaravelCookie(name, value, appKey)}`, ...(minutes ? [`expires=${new Date(Date.now() + age * 1000).toUTCString()}`, `Max-Age=${age}`] : []), `path=${a.path ?? '/'}`]
  if (a.domain) parts.push(`domain=${a.domain}`)
  if (a.secure ?? ctx.request.secure()) parts.push('secure')
  if (httpOnly) parts.push('httponly')
  if (a.same_site) parts.push(`samesite=${a.same_site}`)
  ctx.response.append('Set-Cookie', parts.join('; '))
}
/** كعكةٌ كتبها الفعلُ بخصائصها (بوّابةُ العملاء) */
export function cookieOf(ctx: HttpContext, c: { name: string; value: string; until: number; path: string; secure: boolean; httpOnly: boolean; sameSite: string | null }): void {
  const age = Math.max(0, c.until - Math.floor(Date.now() / 1000))
  ctx.response.append('Set-Cookie', [`${c.name}=${encryptLaravelCookie(c.name, c.value, appKey)}`, ...(c.until ? [`expires=${new Date(c.until * 1000).toUTCString()}`, `Max-Age=${age}`] : []), `path=${c.path}`, ...(c.secure ? ['secure'] : []), ...(c.httpOnly ? ['httponly'] : []), ...(c.sameSite ? [`samesite=${c.sameSite}`] : [])].join('; '))
}
/** ‎$request->cookie()‎: ما فكّه وسيطُ التعمية، وما لا يُفكّ null */
export const cookiesOf = (v: Visit): Record<string, string> => Object.fromEntries(Object.entries(v.cookies).map(([k, x]) => [k, decryptLaravelCookie(k, x, appKey)]).filter(([, x]) => x !== null)) as Record<string, string>
export type Visit = { user: any; session: Record<string, any>; sid: string; fresh: boolean; cookies: Record<string, string> }
export async function open(ctx: HttpContext): Promise<Visit> {
  const a = await resolveLaravelAuth(ctx.request.header('cookie'))
  // «تذكّرني» بلا جلسة: صفحةٌ عامّة لا تُدخل أحدًا، فيُعامَل زائرًا (docs/LARAVEL-DIFFERENCES)
  if (a.sid) return { user: a.via === 'remember' ? null : a.user, session: a.session, sid: a.sid, fresh: false, cookies: a.cookies }
  return { user: null, session: { _token: rand(40), _flash: { old: [], new: [] } }, sid: rand(40), fresh: true, cookies: a.cookies }
}
/** `token = false`: ردُّ 419 يخرج قبل أن يكتب ‎PreventRequestForgery‎ كعكتَه. آخرُ الطلب: ‎last_activity‎ و‎_previous‎ وتعميرُ الوميض، أو الصفُّ الجديد */
export async function close(ctx: HttpContext, v: Visit, previous: { url: string; route: string } | null, token = true): Promise<void> {
  if (!v.fresh) {
    await touchAndAge(v.sid, seenFlash(v.session), previous)
    const { 'XSRF-TOKEN': xsrf, ...rest } = v.cookies
    return refreshCookies(ctx, token && xsrf ? v.cookies : rest)
  }
  const payload = { ...v.session, ...(previous ? { _previous: previous } : {}) }
  await db.query('insert into sessions (id, user_id, ip_address, user_agent, payload, last_activity) values ($1, null, $2, $3, $4, $5) on conflict (id) do nothing', [
    v.sid, ctx.request.ip(), String(ctx.request.header('user-agent') ?? '').slice(0, 500), Buffer.from(JSON.stringify(payload)).toString('base64'), Math.floor(Date.now() / 1000),
  ])
  cookie(ctx, K.SESSION_COOKIE, v.sid, K.SESSION_LIFETIME_MIN, Boolean(K.SESSION_ATTRS.http_only))
  if (token) cookie(ctx, 'XSRF-TOKEN', v.session._token, K.SESSION_LIFETIME_MIN, false)
}
