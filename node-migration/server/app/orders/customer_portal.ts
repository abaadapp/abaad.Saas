/**
 * C8 — «بوابة عملاء RIBBON» من جهة العميل: Store\RibbonPortalController خلف RibbonPortalGate، على نطاقها وحده.
 * الدخولُ برقم الهاتف وجهازٌ يُذكر بكعكةٍ (rb_my) معمّاةٍ بمفتاح Laravel. والصفحتان (index وpaper) عند C9 ‏(website/front/door.ts)، والورقتان (sheet وpdf) عند C15 ‏(pdf/portal.ts).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { LaravelRequest } from '../core/validation/index.js'
import { sniffMime } from '../core/validation/mime.js'
import { str } from '../core/validation/php.js'
import { env } from '../console/ctx.js'
import { diskPath, storage } from '../console/support/files.js'
import { appNow } from '../reports/context.js'
import { his } from '../reports/php.js'
import { searchTerm } from '../reports/lists.js'
import { sql } from '../reports/sql.js'
import { randomToken, stampLive } from '../settings/activity.js'
import { scalar } from '../settings/rows.js'
import { sendError } from '../settings/http.js'
import { appKey, db, laravelBase } from '../t4/env.js'
import { decryptLaravelCookie, encryptLaravelCookie } from '../t4/laravel_cookie.js'
import { csrfOk } from '../t4/session_write.js'
import { phpInt, phpJson } from '../t5/php.js'
import { C } from './constants.js'
import { queryOf, row, text, type Reading } from './support/ctx.js'
import * as Portal from './support/portal.js'
import { Account, PAGE, say, type Lang } from './support/portal_account.js'
import { forCustomer } from './support/register.js'
import { availableIn, hit, tooMany } from './support/throttle.js'
import { Redirect } from '../website/front/runtime/ext.js'
import { answer } from '../website/front/serve.js'
import { close, open, type Visit as Web } from '../website/front/session.js'
import { throttle, tooMany as tooManyRequests } from '../website/throttle.js'

const COOKIE = 'rb_my'
type Visit = {
  ctx: HttpContext
  bid: number
  request: LaravelRequest
  cookies: Record<string, string>
  touched: () => void
}
const production = (): boolean => env('APP_ENV') === 'production'
const secure = (v: Visit): boolean => v.ctx.request.secure() || production()
const cookieName = (v: Visit): string => (secure(v) ? '__Host-' : '') + COOKIE
function readToken(v: Visit, name: string): string | null {
  const value = decryptLaravelCookie(name, v.cookies[name], appKey)
  return value !== null && /^[a-f0-9]{64}$/.test(value) ? value : null
}
/** كعكةُ الجهاز: تسعون يومًا، أو محوُها */
function remember(v: Visit, value: string | null): void {
  const name = cookieName(v)
  const until = value === null ? 1 : Math.floor(Date.now() / 1000) + 90 * 86400
  const age = Math.max(0, until - Math.floor(Date.now() / 1000))
  const parts = [
    `${name}=${encryptLaravelCookie(name, value ?? '', appKey)}`,
    `expires=${new Date(until * 1000).toUTCString()}`,
    `Max-Age=${age}`,
    `path=${secure(v) ? '/' : '/my'}`,
    ...(secure(v) ? ['secure'] : []),
    'httponly',
    'samesite=lax',
  ]
  v.ctx.response.append('Set-Cookie', parts.join('; '))
}
const deviceOf = (v: Visit): Promise<Portal.Device | null> =>
  Portal.device(v.bid, [readToken(v, cookieName(v)), readToken(v, COOKIE)], v.touched)
function langOf(v: Visit, customer: Record<string, any> | null): Lang {
  const picked = decryptLaravelCookie('rb_my_lang', v.cookies.rb_my_lang, appKey)
  const known = [picked, customer?.language].find((x) => x === 'ar' || x === 'en')
  return (known as Lang | undefined) ?? 'ar'
}
const json = (v: Visit, body: unknown, status = 200) =>
  v.ctx.response.status(status).header('content-type', 'application/json').send(phpJson(body))

/** SecurityHeaders، وVary من وسيط Inertia: بعد CSRF وthrottle في الترتيب، فلا يحملها ردُّهما */
function secureHeaders(ctx: HttpContext): void {
  const { response } = ctx
  response.header('X-Content-Type-Options', 'nosniff')
  response.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.header('Vary', 'X-Inertia')
  if (!String(response.getHeader('content-security-policy') ?? '').includes('frame-ancestors'))
    response.header('X-Frame-Options', 'SAMEORIGIN')
  if (ctx.request.secure())
    response.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
}
/** مجموعةُ web بجلسةٍ ولو لزائر (C9)، ثمّ throttle، ثمّ RibbonPortalGate */
const behind =
  (name: string, max: number, worker: (v: Visit) => Promise<unknown>) =>
  async (ctx: HttpContext): Promise<unknown> => {
    const { request, response } = ctx
    const write = request.method() === 'POST'
    const url = `${request.protocol()}://${request.host()}${request.url(true)}`
    response.header('Cache-Control', 'no-cache, private')
    const web = await open(ctx)
    try {
      if (write && !csrfOk(ctx, web.session)) return sendError(ctx, 'ar', 419, 'CSRF token mismatch.')
      // throttle يسبق البوّابة (ترتيبُ أولويّات Laravel)، فلا يحمل ردُّه ترويساتِها
      const who = web.user ? String(web.user.id) : `${C.PORTAL.HOST}|${request.ip()}`
      const verdict = await throttle(who, `ribbon-portal-${name}`, max, 1)
      if (verdict.limited) return tooManyRequests(ctx, verdict, 'ar')
      response.header('X-RateLimit-Limit', String(verdict.limit))
      response.header('X-RateLimit-Remaining', String(verdict.remaining))
      const reply = await admitted(ctx, web, worker)
      secureHeaders(ctx)
      return reply
    } finally {
      await close(ctx, web, !write && !request.ajax() ? { url, route: ctx.route!.name! } : null)
      // كعكةُ XSRF يكتبها وسيطُ CSRF بعد أن يأذن
      const cookies = [response.getHeader('set-cookie') ?? []].flat().map(String)
      if (response.getStatus() === 419)
        response.header('set-cookie', cookies.filter((x) => !x.startsWith('XSRF-TOKEN=')))
    }
  }
async function admitted(ctx: HttpContext, web: Web, worker: (v: Visit) => Promise<unknown>) {
  const bid = C.PORTAL.BUSINESS
  if (!(await Portal.portalOn(bid))) return sendError(ctx, 'ar', 404, '')
  const nonce = randomToken(24)
  const headers: Record<string, string> = {
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
    'Cache-Control': 'no-store, private, max-age=0',
    'Pragma': 'no-cache',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'self'`,
  }
  for (const [k, value] of Object.entries(headers)) ctx.response.header(k, value)
  let wrote = false
  const request = await LaravelRequest.from(ctx, { locale: 'ar', db, base: laravelBase })
  try {
    return await worker({ ctx, bid, request, cookies: web.cookies, touched: () => (wrote = true) })
  } finally {
    // LiveStamp لصاحب الجلسة إن كان من موظّفي متجر؛ والزائرُ لا متجرَ له
    const staff = Number(web.user?.business_id ?? 0)
    if (wrote && staff) await stampLive(db, staff)
  }
}

const lastSale =
  (r: Reading) =>
  async (customer: number): Promise<string> => {
    const x = await row(r, sql`select max(r.sold_at) as at from ${forCustomer(r.bid, customer)}`)
    return x!.at ?? ''
  }
const reading = (v: Visit, lang: Lang): Reading => ({
  db,
  bid: v.bid,
  locale: lang,
  user: null,
  now: appNow(),
  cap: null,
  http: null as never,
})

// ───── حدودُ المحاولات (Access::LIMITS): للرقم من الجهاز، وللرقم في يومه، وللجهاز في ساعته ويومه، ولما لم يُعرف ─────
type Limit = keyof typeof C.PORTAL.LIMITS
const limiters = (v: Visit, phone: string): Record<Limit, string> => {
  const key = Portal.phoneHash(phone)
  const ip = v.ctx.request.ip()
  return {
    who: `ribbon-portal:w:${key}:${ip}`,
    day: `ribbon-portal:d:${key}`,
    ip: `ribbon-portal:ip:${ip}`,
    ipday: `ribbon-portal:id:${ip}`,
    miss: `ribbon-portal:m:${ip}`,
  }
}
async function blockedFor(keys: Record<Limit, string>): Promise<number> {
  let wait = 0
  for (const [name, key] of Object.entries(keys) as [Limit, string][])
    if (await tooMany(key, C.PORTAL.LIMITS[name][0])) wait = Math.max(wait, await availableIn(key))
  return wait
}
async function login(v: Visit): Promise<unknown> {
  const typed = [...str(v.request.input('phone') ?? '')].slice(0, 60).join('')
  const phone = Portal.normalize(typed)
  const lang = langOf(v, null)
  if (phone === null) return json(v, { message: say(lang, 'phoneShort') }, 422)
  const keys = limiters(v, phone)
  const wait = await blockedFor(keys)
  if (wait > 0)
    return json(v, { message: say(lang, 'tooMany', { n: Math.ceil(wait / 60) }), wait }, 429)
  for (const [name, key] of Object.entries(keys) as [Limit, string][])
    if (name !== 'miss') await hit(key, C.PORTAL.LIMITS[name][1])
  const customer = await Portal.holder(v.bid, phone, lastSale(reading(v, lang)))
  const link =
    customer === null || (await Portal.stopped(customer))
      ? null
      : await Portal.grant(customer, v.touched)
  if (link === null) {
    await hit(keys.miss, C.PORTAL.LIMITS.miss[1])
    return json(v, { message: say(lang, 'notFound', { shop: await Portal.shopName(v.bid) }) }, 422)
  }
  const before = await deviceOf(v)
  if (before) await Portal.closeDevice(before.id)
  remember(v, await Portal.openDevice(link))
  return json(v, { ok: true })
}
async function logout(v: Visit): Promise<unknown> {
  const device = await deviceOf(v)
  if (device) await Portal.closeDevice(device.id)
  remember(v, null)
  // التحويلُ بصفحته (Symfony RedirectResponse) من نقل C9، وسياسةُ البوّابة تسمّي ‎frame-ancestors‎ فلا تُكتب معها X-Frame-Options
  const out = new Redirect('', 303)
  out.headers.set('location', C.PORTAL.URL.replace(/^https/, v.ctx.request.protocol()))
  await answer(v.ctx, null, out)
  return void v.ctx.response.header('Cache-Control', 'no-store, private, max-age=0').removeHeader('X-Frame-Options')
}

const over = (v: Visit) => json(v, { over: true }, 401)
async function data(v: Visit): Promise<unknown> {
  const device = await deviceOf(v)
  if (!device) return over(v)
  const lang = langOf(v, device.customer)
  const account = new Account(reading(v, lang), device.customer, lang)
  const q = queryOf(v.request)
  const filter = { q: searchTerm(q), from: q.from, to: q.to }
  const page = await account.purchases(filter, phpInt(text(q, 'offset')), phpInt(text(q, 'limit')) || PAGE)
  return json(v, {
    ...page,
    updated: his(appNow()),
    ...(v.request.boolean('all')
      ? { summary: await account.summaryHtml(), points: await account.pointsHtml() }
      : {}),
  })
}
async function points(v: Visit): Promise<unknown> {
  const device = await deviceOf(v)
  if (!device) return over(v)
  const lang = langOf(v, device.customer)
  const account = new Account(reading(v, lang), device.customer, lang)
  const page = await account.points(phpInt(text(queryOf(v.request), 'offset')))
  return json(v, { rows: page.rows, more: page.more })
}
async function logo(v: Visit): Promise<unknown> {
  const saved = await scalar('select logo from businesses where id = $1', [v.bid])
  const own = typeof saved === 'string' && saved !== ''
  const file = own && existsSync(diskPath('public', saved)) ? diskPath('public', saved) : null
  const bytes = readFileSync(file ?? resolve(storage(), '../../public/brand/ribbon/logo.svg'))
  return v.ctx.response
    .header('content-type', file ? (sniffMime(bytes) ?? 'image/png') : 'image/svg+xml')
    .header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
    .header('Cache-Control', 'private, max-age=600')
    .removeHeader('Pragma')
    .send(bytes)
}

export default class CustomerPortalController {
  login = behind('login', 10, login)
  logout = behind('logout', 20, logout)
  data = behind('data', 240, data)
  points = behind('points', 120, points)
  logo = behind('logo', 120, logo)
}
