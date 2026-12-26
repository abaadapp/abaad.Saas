/** C10 — CookieJar وEncryptCookies: الكعكاتُ التي تُصفّ مع الردّ، معمّاةً بمفتاح Laravel وبخصائص config/session.php */
import type { HttpContext } from '@adonisjs/core/http'
import { appKey, K } from '../t4/env.js'
import { decryptLaravelCookie, encryptLaravelCookie, parseCookies } from '../t4/laravel_cookie.js'

const PAST = -2628000 * 60 // Cookie::forget: قبل خمس سنين
type Cookie = { name: string; value: string; seconds: number; httpOnly: boolean }
export class Cookies {
  private readonly raw: Record<string, string>
  private readonly queued = new Map<string, Cookie>()
  constructor(private readonly ctx: HttpContext) {
    this.raw = parseCookies(ctx.request.header('cookie'))
  }
  /** قيمةُ كعكةٍ وردت، أو null لما غاب أو لم يصحّ تعميته */
  get(name: string): string | null {
    return decryptLaravelCookie(name, this.raw[name], appKey)
  }
  queue(name: string, value: string, minutes: number, httpOnly = true): void {
    this.queued.set(name, { name, value, seconds: minutes * 60, httpOnly })
  }
  forget(name: string): void {
    this.queued.set(name, { name, value: '', seconds: PAST, httpOnly: true })
  }
  unqueue(name: string): void {
    this.queued.delete(name)
  }
  /** بترتيب Laravel: رمزُ CSRF، ثمّ الجلسة، ثمّ ما صُفّ */
  send(session: string, csrf: string | null): void {
    const life = K.SESSION_ATTRS.expire_on_close ? 0 : K.SESSION_LIFETIME_MIN * 60
    const out: Cookie[] = []
    if (csrf !== null) out.push({ name: 'XSRF-TOKEN', value: csrf, seconds: life, httpOnly: false })
    out.push({
      name: K.SESSION_COOKIE,
      value: session,
      seconds: life,
      httpOnly: Boolean(K.SESSION_ATTRS.http_only),
    })
    for (const c of [...out, ...this.queued.values()])
      this.ctx.response.append('Set-Cookie', this.header(c))
  }
  private header(c: Cookie): string {
    const a = K.SESSION_ATTRS
    const parts = [`${c.name}=${encryptLaravelCookie(c.name, c.value, appKey)}`]
    if (c.seconds)
      parts.push(
        `expires=${new Date(Date.now() + c.seconds * 1000).toUTCString()}`,
        `Max-Age=${Math.max(0, c.seconds)}`
      )
    parts.push(`path=${a.path ?? '/'}`)
    if (a.domain) parts.push(`domain=${a.domain}`)
    if (a.secure ?? this.ctx.request.secure()) parts.push('secure')
    if (c.httpOnly) parts.push('httponly')
    if (a.same_site) parts.push(`samesite=${a.same_site}`)
    return parts.join('; ')
  }
}
