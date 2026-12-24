/**
 * T11 — صندوق محادثات واتساب (admin/whatsapp-inbox/*) — Laravel: App\Http\Controllers\Admin\WhatsAppInboxController.
 * المنقول: index وpoll وolder وopen وattachment، وحرّاس كلّ المسارات (may:view/may:reply وبوّابة الباقة وعزل المتجر)، وtake-over/close حين لا طلب آليّ للمتجر (404).
 * 501 (سببه في reports/T11-routes.md): الإرسال عبر الطابور (reply وfollow-up وresend-link وresend-paid) بعد اجتياز كلّ الحرّاس والتحقّق،
 *   والطلب الآليّ لمتجرٍ مأذون له (take-over/close).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, K, pocRoot } from '../t4/env.js'
import { resolveLaravelAuth } from '../t4/session.js'
import * as P from '../t4/permissions.js'
import { guard, localeFor, renderShell } from './t4_controller.js'
import * as ENT from '../t11/entitlements.js'
import { NotPorted as PlanNotPorted } from '../t3/sale.js'
import { tr } from '../t5/lang.js'
import { T5C } from '../t5/validate.js'
import { normalizeQueryString, paginateMeta, phpJson, resolvePage } from '../t5/php.js'
import * as I from '../t11/inbox.js'
import { NotPorted, numeralsToAscii, laravelTrim } from '../t11/php.js'
import { throttle } from '../t11/throttle.js'

export const notPorted = (ctx: HttpContext, why: string) => ctx.response.status(501).header('X-T11-Not-Ported', encodeURIComponent(why)).send('T11: not ported — ' + why)
export const jsonOut = (ctx: HttpContext, status: number, body: unknown, headers: Record<string, string | number> = {}) => {
  ctx.response.removeHeader('location')
  for (const [k, v] of Object.entries(headers)) ctx.response.header(k, String(v))
  return ctx.response.status(status).header('content-type', 'application/json').send(phpJson(body))
}
/** Request::expectsJson */
export function expectsJson(ctx: HttpContext): boolean {
  const accept = (ctx.request.header('accept') ?? '').split(',')[0].split(';')[0].trim().toLowerCase()
  const ajax = ctx.request.header('x-requested-with')?.toLowerCase() === 'xmlhttprequest'
  const any = accept === '' || accept === '*/*' || accept === '*'
  return /[\/+]json$/.test(accept) || (ajax && !ctx.request.header('x-pjax') && any)
}
const origin = (ctx: HttpContext) => `${ctx.request.protocol()}://${ctx.request.host()}`

/** مدخلات الاستعلام كما تصل المتحكّم: parse_str وTrimStrings وConvertEmptyStringsToNull وNumerals (مصدر المدخلات في GET هو الاستعلام نفسه) */
type Pairs = Array<[string, string | null]>
function queryPairs(ctx: HttpContext): Pairs | null {
  const out: Pairs = []
  const raw = ctx.request.url(true)
  const qs = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : ''
  for (const part of qs.split('&')) {
    if (part === '') continue
    const eq = part.indexOf('=')
    const dec = (x: string) => { try { return decodeURIComponent(x.replace(/\+/g, ' ')) } catch { return x } }
    const k = dec(eq < 0 ? part : part.slice(0, eq)).replace(/^ +/, '')
    if (k.includes('[')) return null
    const key = k.replace(/[. ]/g, '_')
    const t = laravelTrim(eq < 0 ? '' : dec(part.slice(eq + 1)))
    const lk = key.toLowerCase()
    const val = t === '' ? null : ['password', 'secret', 'token'].some((n) => lk.includes(n)) ? t : numeralsToAscii(t)
    const at = out.findIndex(([x]) => x === key)
    if (at >= 0) out[at][1] = val; else out.push([key, val])
  }
  return out
}

type Entered = { user: any; session: any; locale: string; business: any }
/**
 * حرّاس المجموعة بترتيب Laravel: auth → … → ability (may:view داخل guard) → plan (whatsapp) → may:view → may:reply؟ → [throttle] ثمّ الاتّجاه (available ⇒ 404).
 * يُحدَّث علَم «الصندوق متاح» أوّلًا من القاعدة (كان ثابتًا من الحكَم) ليحكم panel على الحالة الحيّة.
 */
async function enter(ctx: HttpContext, routeName: string, o: { reply?: boolean; json?: boolean; write?: boolean; throttle?: [number, string] } = {}): Promise<{ stop: any } | Entered> {
  const json = o.json ?? expectsJson(ctx)
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  // ThrottleRequests يلي Authenticate مباشرةً في أولويّة Laravel: قبل tenant وability وplan وmay (يُحتسب الطلب المرفوض صلاحيّةً أيضًا)
  if (o.throttle && auth.user) {
    const v = await throttle(auth.user.id, o.throttle[1], o.throttle[0], 1)
    if (v.limited) return { stop: tooMany(ctx, v) }
    ctx.response.header('X-RateLimit-Limit', String(v.limit)).header('X-RateLimit-Remaining', String(v.remaining))
  }
  const bid = auth.user?.business_id
  if (bid) {
    const b = (await db.query('select * from businesses where id = $1', [bid])).rows[0]
    try { (K.UNPORTED_BUSINESS_FLAGS[String(bid)] ??= { inboxAvailable: false, boutiquesHold: false }).inboxAvailable = await I.available(b) } catch (e) { if (e instanceof PlanNotPorted) return { stop: notPorted(ctx, e.message) }; throw e }
  }
  let g: any
  try { g = await guard(ctx, routeName, o.write ?? false) } catch (err: any) {
    if (json && err?.status === 403) return { stop: jsonOut(ctx, 403, { message: String(err.message) }) }
    throw err
  }
  if ('stop' in g) {
    if (json && ctx.response.getStatus() === 302) {
      const to = String(ctx.response.getHeader('location') ?? '')
      if (new URL(to, 'http://x').pathname === '/') return { stop: jsonOut(ctx, 401, { message: 'Unauthenticated.' }) }
      if (to.endsWith('/subscription-expired')) return { stop: jsonOut(ctx, 403, { ok: false, blocked: 'subscription_expired', message: ((T5C as any).ACCESS[await localeFor(null, {})] ?? (T5C as any).ACCESS.ar).subscription_expired }) }
    }
    // abort() الصادرة من guard (403/404 بصفحة HTML) تبقى كما هي لعميل HTML؛ ولعميل JSON تُترجَم إلى {message}
    return { stop: g.stop }
  }
  const { user, session } = g
  if (Object.hasOwn(session, 'impersonator_id')) return { stop: notPorted(ctx, 'support session') }
  const locale = await localeFor(user, session)
  const business = user.business
  // CheckPlanFeature: admin.whatsappInbox.* ⇒ whatsapp
  let allowed: boolean
  allowed = await ENT.allows(business, 'whatsapp')
  const deny = (msg: string) => (json ? jsonOut(ctx, 403, { message: msg }) : ctx.response.abort(msg, 403))
  if (!allowed) {
    const feature = tr(locale, 'إشعارات واتساب')
    const plan = business?.plan_id ? (await db.query('select name from plans where id = $1', [business.plan_id])).rows[0]?.name : null
    if (ENT.isAddons(business)) return { stop: deny(tr(locale, '«:feature» ليست ضمن اشتراكك. تواصل مع أبعاد لإضافتها.').replace(':feature', feature)) }
    return { stop: deny(tr(locale, '«:feature» ليست في باقة «:plan». رقِّ الباقة لفتحها.').replace(':feature', feature).replace(':plan', plan ?? tr(locale, 'الحالية'))) }
  }
  if (!P.may(user, K.INBOX_VIEW)) return { stop: deny(tr(locale, 'ليس لديك صلاحية لهذا الإجراء.')) }
  if (o.reply && !P.may(user, K.INBOX_REPLY)) return { stop: deny(tr(locale, 'ليس لديك صلاحية لهذا الإجراء.')) }
  return { user, session, locale, business }
}
/** ThrottleRequestsException: JSON لعميل JSON وإلّا صفحة 429 (الحالة والترويسات هي ما يُقارَن؛ جسم صفحة الخطأ إطارٌ لا بيانات) */
function tooMany(ctx: HttpContext, v: { limit: number; retryAfter: number }) {
  const reset = Math.floor(Date.now() / 1000) + v.retryAfter
  const h = { 'X-RateLimit-Limit': v.limit, 'X-RateLimit-Remaining': 0, 'Retry-After': v.retryAfter, 'X-RateLimit-Reset': reset, 'Cache-Control': 'no-cache, private' }
  if (expectsJson(ctx)) return jsonOut(ctx, 429, { message: 'Too Many Attempts.' }, h)
  for (const [k, x] of Object.entries(h)) ctx.response.header(k, String(x))
  return ctx.response.status(429).header('content-type', 'text/html; charset=utf-8').send('Too Many Attempts.')
}

export const notFound = (ctx: HttpContext, json: boolean) => (json ? jsonOut(ctx, 404, { message: '' }) : ctx.response.abort('', 404))
/** WhatsAppInboxController::business() — الصندوق مفتوحٌ لهذا المتجر وإلّا 404 */
async function openBusiness(ctx: HttpContext, e: Entered, json: boolean): Promise<{ stop: any } | { b: any }> {
  try { if (!(await I.available(e.business))) return { stop: notFound(ctx, json) } } catch (err) { if (err instanceof PlanNotPorted) return { stop: notPorted(ctx, err.message) }; throw err }
  return { b: e.business }
}
const wrap = async (ctx: HttpContext, fn: () => Promise<any>) => {
  try { return await fn() } catch (e) {
    if (e instanceof NotPorted || e instanceof PlanNotPorted) return notPorted(ctx, (e as Error).message)
    throw e
  }
}
const idOf = (s: string): number | null => (/^[0-9]+$/.test(s) && s.length <= 18 ? Number(s) : null)

export default class T11InboxController {
  /** GET /admin/whatsapp-inbox */
  async index(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.whatsappInbox.index')
      if ('stop' in e) return e.stop
      const ob = await openBusiness(ctx, e, expectsJson(ctx))
      if ('stop' in ob) return ob.stop
      const { b } = ob
      const pairs = queryPairs(ctx)
      if (pairs === null) {
        // Laravel: (string) $request->query('q'|'c') على مصفوفةٍ ⇒ ErrorException «Array to string conversion» ⇒ 500 (يُوثَّق في LARAVEL-DIFFERENCES). غيرُهما من المفاتيح المحاصَرة يُهمَل في Laravel، ولم يُنقل تطبيعُ الاستعلام لها بعدُ ⇒ 501 موثَّق
        const rawQs = ctx.request.url(true).split('?')[1] ?? ''
        const arrKeys = rawQs.split('&').map((x) => { try { return decodeURIComponent(x.split('=')[0].replace(/\+/g, ' ')).replace(/^ +/, '') } catch { return x } }).filter((k) => k.includes('['))
        if (arrKeys.some((k) => /^(q|c)(\[|$)/.test(k))) return ctx.response.status(500).send(expectsJson(ctx) ? { message: 'Server Error' } : 'Server Error')
        return notPorted(ctx, 'bracketed query keys (parse_str arrays)')
      }
      const get = (k: string) => pairs.find(([x]) => x === k)?.[1] ?? undefined
      const user = e.user, locale = e.locale
      const q = get('q') ?? ''
      const filter = get('f') === 'unread' ? 'unread' : null
      const pageNo = resolvePage(get('page'))
      const pg = await I.page(b, user, q, filter, pageNo, locale, origin(ctx))
      let thread: any = null
      const chatId = get('c') ?? ''
      const cid = /^[0-9]+$/.test(chatId) ? idOf(chatId) : null
      const chat = cid !== null ? await I.findChat(Number(b.id), cid) : null
      const org = origin(ctx)
      if (chat) {
        await I.markRead(chat, user)
        const chk = await I.check(chat, locale)
        const t = await I.thread(chat, null, locale, org)
        if (I.guidedOrdersAllowed(Number(b.id))) throw new NotPorted('WhatsAppOrders::forChat (guided orders enabled for this shop)')
        thread = {
          ...(await I.contact(chat, user, org)), ...t, blocked: chk.reason, template: chk.template,
          log_url: P.allows(user, 'marketing') ? `${org}/admin/marketing/whatsapp/log?q=${encodeURIComponent(String(chat.customer_phone))}` : null,
          order: null,
        }
      } else if (chatId !== '' && /^[0-9]+$/.test(chatId) && cid === null) throw new NotPorted('chat id beyond int64')
      const nav = pairs.filter(([k]) => k !== 'page')
      const meta = paginateMeta(pg.total, pg.per, pg.pageNo, pg.items.length, ctx.request.completeUrl(false), pairs)
      const props = {
        chats: pg.items,
        pagination: { current_page: meta.current_page, last_page: meta.last_page, prev_page_url: meta.prev_page_url, next_page_url: meta.next_page_url },
        params: { q, c: thread ? String(thread.id) : null, f: filter ?? 'all' },
        thread,
        canReply: P.may(user, K.INBOX_REPLY),
        line: await I.line(b, locale),
        readiness: await I.readiness(b, locale),
        mayManage: ['admin', 'manager'].includes(user.role),
        unread: await I.unreadTotal(user),
        unreadChats: await I.unreadChats(Number(b.id), user),
        stamp: await I.stamp(Number(b.id)),
        files: { max: I.C.MEDIA.MAX_FILES, max_kb: I.C.MEDIA.MAX_KB, accept: '.' + I.C.MEDIA.EXTENSIONS.join(',.') },
      }
      void nav
      const planFeatures = await ENT.featureMap(user.business)
      const raw = ctx.request.url(true)
      const qs = raw.includes('?') ? normalizeQueryString(raw.slice(raw.indexOf('?'))) : ''
      if (qs === null) return notPorted(ctx, 'bracketed query keys (parse_str arrays)')
      const pathOnly = ctx.request.url(false)
      ;(ctx.request as any).url = (withQs?: boolean) => (withQs && qs ? pathOnly + '?' + qs : pathOnly)
      return renderShell(ctx, user, e.session, 'Admin/WhatsAppInbox/Index', props, null, planFeatures)
    })
  }

  /** GET /admin/whatsapp-inbox/poll — throttle:60,1,whatsapp-inbox-poll */
  async poll(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.whatsappInbox.poll', { throttle: [60, 'whatsapp-inbox-poll'] })
      if ('stop' in e) return e.stop
      const ob = await openBusiness(ctx, e, expectsJson(ctx))
      if ('stop' in ob) return ob.stop
      const b = ob.b
      return jsonOut(ctx, 200, { stamp: await I.stamp(Number(b.id)), unread: await I.unreadTotal(e.user), can_reply: P.may(e.user, K.INBOX_REPLY) })
    })
  }

  /** GET /admin/whatsapp-inbox/:chat/older */
  async older(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.whatsappInbox.older')
      if ('stop' in e) return e.stop
      const json = expectsJson(ctx)
      const ob = await openBusiness(ctx, e, json)
      if ('stop' in ob) return ob.stop
      const id = idOf(ctx.params.chat)
      const found = id === null ? null : await I.findChat(Number(ob.b.id), id)
      if (!found) return notFound(ctx, json)
      const pairs = queryPairs(ctx)
      if (pairs === null) return notPorted(ctx, 'bracketed query keys')
      const before = pairs.find(([k]) => k === 'before')?.[1] ?? null
      const beforeId = before !== null && /^[0-9]+$/.test(before) ? idOf(before) : null
      if (before !== null && /^[0-9]+$/.test(before) && beforeId === null) return notPorted(ctx, 'before beyond int64')
      return jsonOut(ctx, 200, await I.thread(found, beforeId, e.locale, origin(ctx)))
    })
  }

  /** GET /admin/whatsapp-inbox/from/:message */
  async open(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.whatsappInbox.open')
      if ('stop' in e) return e.stop
      const ob = await openBusiness(ctx, e, expectsJson(ctx))
      if ('stop' in ob) return ob.stop
      const id = idOf(ctx.params.message)
      const chat = id === null ? null : await I.openFromNotice(ob.b, id, e.locale)
      if (!chat) return notFound(ctx, expectsJson(ctx))
      return ctx.response.redirect().status(302).toPath(`${origin(ctx)}/admin/whatsapp-inbox?c=${chat.id}`)
    })
  }

  /** GET /admin/whatsapp-inbox/attachments/:attachment */
  async attachment(ctx: HttpContext) {
    return wrap(ctx, async () => {
      const e = await enter(ctx, 'admin.whatsappInbox.attachment')
      if ('stop' in e) return e.stop
      const ob = await openBusiness(ctx, e, expectsJson(ctx))
      if ('stop' in ob) return ob.stop
      const id = idOf(ctx.params.attachment)
      const att = id === null ? null : await I.attachmentOf(Number(ob.b.id), id)
      if (att && att.disk !== 'local') return notPorted(ctx, 'attachment on a non-local disk')
      const root = process.env.ABAAD_LARAVEL_STORAGE ?? resolve(pocRoot, 'laravel-ref/storage/app/private')
      const file = att ? resolve(root, String(att.path)) : null
      if (!att || !file || !file.startsWith(root + '/') || !existsSync(file)) return notFound(ctx, expectsJson(ctx))
      const mime = String(att.mime ?? '').split(';')[0].trim().toLowerCase()
      ctx.response.header('X-Content-Type-Options', 'nosniff')
      if (Object.hasOwn(I.C.MEDIA.INBOUND_KINDS, mime)) ctx.response.header('Content-Type', mime)
      else ctx.response.removeHeader('content-type')
      return ctx.response.attachment(file, String(att.name), 'attachment')
    })
  }

  /** POST …/:chat/(reply|follow-up|order/*) — الحرّاس والتحقّق منقولة؛ الإرسال عبر الطابور 501 */
  async send(ctx: HttpContext) {
    const name = String(ctx.route?.name ?? '')
    return wrap(ctx, async () => {
      const lim: Record<string, [number, string]> = { 'admin.whatsappInbox.reply': [30, 'whatsapp-inbox-reply'], 'admin.whatsappInbox.followUp': [10, 'whatsapp-inbox-follow-up'], 'admin.whatsappInbox.order.resendLink': [10, 'whatsapp-order-resend'], 'admin.whatsappInbox.order.resendPaid': [10, 'whatsapp-order-resend'] }
      const e = await enter(ctx, name, { reply: true, write: true, throttle: lim[name] })
      if ('stop' in e) return e.stop
      const ob = await openBusiness(ctx, e, expectsJson(ctx))
      if ('stop' in ob) return ob.stop
      const id = idOf(ctx.params.chat)
      const found = id === null ? null : await I.findChat(Number(ob.b.id), id)
      if (!found) return notFound(ctx, expectsJson(ctx))
      if (/order\./.test(name)) {
        if (!I.guidedOrdersAllowed(Number(found.business_id))) return notFound(ctx, expectsJson(ctx))
        return notPorted(ctx, 'guided orders (WhatsAppOrders::handoff/close/resend*)')
      }
      return notPorted(ctx, 'sends through the queue (SendWhatsAppMessage job): the jobs-row equivalence is not provable, the queue stays owned by Laravel')
    })
  }
}
