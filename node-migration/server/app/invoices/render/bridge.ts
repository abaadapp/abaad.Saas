/** C6 — يشغّل فعلًا مولَّدًا من متحكّم Laravel في سياق الطلب ويردّ جوابَه إلى الباب. اتّصالاتُه من المجمّع: لا يُنادى داخل ‎action()‎ */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { HttpContext } from '@adonisjs/core/http'
import type { LaravelRequest } from '../../core/validation/index.js'
import { env } from '../../console/ctx.js'
import type { Raw } from '../../orders/gate.js'
import { queryOf } from '../../orders/support/ctx.js'
import { conf } from '../../pdf/conf.js'
import '../../pdf/http.js'
import { views as theirs } from '../../pdf/generated/views/index.js'
import { fromJs, PhpError, s } from '../../pdf/runtime/core.js'
import { register } from '../../pdf/runtime/eloquent.js'
import { ctx, withCtx, type Ctx as Drawing } from '../../pdf/runtime/ctx.js'
import { HttpException, Response, View } from '../../pdf/runtime/facades.js'
import { Abort, type Ctx, type Reply } from '../../settings/http.js'
import { amendSession } from '../../settings/session.js'
import { permissionList } from '../../shell/permission_list.js'
import { db } from '../../t4/env.js'
import { all } from '../generated/models.js'
import { CustomerPaymentLink } from '../generated/classes/CustomerPaymentLink.js'
import { User } from '../generated/classes/User.js'
import { views } from '../generated/views/index.js'
import { released } from '../guided.js'
import { inside, QUIET, Refused, WRITES } from '../kit.js'
import { forInvoice } from '../links.js'
import { decrypt } from '../paymob_webhook.js'
import './events.js'
import { Input } from './request.js'
import { F, list, Page, Redirect, wires } from './runtime.js'

// نماذجُ C15 وقوالبُه سُجّلت بالاستيراد؛ ونماذجُنا (الأوسع) فوقها بالأسماء نفسها
for (const c of all) register(c)
Object.assign(theirs, views)
// ‎cast: encrypted‎ — مكتبةُ C15 تسأل السجلَّ عن كلّ صبٍّ لا تعرفه
register({ fqcn: 'encrypted', from: (v: any) => decrypt(String(v)) })
// ‎App\Casts\PermissionList‎ — بنقل C10 نفسِه: قائمةٌ رُمِّزت مرّتين في استعادةٍ قديمة تبقى قائمة
register({ fqcn: 'App\\Casts\\PermissionList', from: (v: any) => fromJs(permissionList(v)) })
const extra = JSON.parse(readFileSync(resolve(import.meta.dirname, '../generated/config.json'), 'utf8')), config = conf.config
// قيمُ البيئة تُقرأ وقتَ الطلب لا وقتَ التوليد (c6/transpile.php ‏$live)
const on = (key: string, fallback: string) => !['', '0', 'false', '(false)', 'empty', '(empty)', 'null', '(null)'].includes((env(key, fallback) ?? '').toLowerCase())
const live: Record<string, () => unknown> = {
  'whatsapp.api_version': () => env('META_WHATSAPP_API_VERSION') || env('META_GRAPH_API_VERSION', 'v26.0'),
  'whatsapp.messaging_account_param': () => on('WHATSAPP_MESSAGING_ACCOUNT_PARAM', 'true'),
  'whatsapp.invoice_send_enabled': () => on('WHATSAPP_INVOICE_SEND_ENABLED', 'false'),
  'whatsapp.queue': () => env('META_WHATSAPP_QUEUE', 'whatsapp'),
  'whatsapp.invoice_task_notices_businesses': () => fromJs((env('WHATSAPP_INVOICE_TASK_NOTICES_BUSINESSES', '5') ?? '').split(',')),
}
conf.config = (k) => (Object.hasOwn(live, k) ? live[k]() : Object.hasOwn(extra, k) ? fromJs(extra[k]) : config(k))

/** ‎PaymentLinks::forInvoice‎ من نقل links.ts، ورفضُه ‎RuntimeException‎ */
wires.link = async (invoice) => {
  const { door } = ctx().request as Input
  try {
    const link = await inside(door!, (ctx().request as Input).real, (a) => forInvoice(a, Number(invoice.getKey()), null, null, false))
    return list([await CustomerPaymentLink.query().find(Number(link.link.id))])
  } catch (e) {
    if (e instanceof Refused) throw new PhpError('RuntimeException', e.message)
    throw wrapped(e) // خطأُ قاعدةٍ من نقل links.ts يلتقطه ‎catch (RuntimeException)‎ كما في Laravel
  }
}
/** من يطلب: داخلٌ إلى متجره، أو زائرُ صفحةٍ عامّة */
export type Asker = { http: HttpContext; locale: string; session: Record<string, any>; user: number | null; cookies?: Record<string, string>; wrote: () => void }
/** أخطاءُ القاعدة كما يلفّها Laravel: ‎QueryException‎ من ‎RuntimeException‎ */
const wrapped = (e: any): never => {
  if (e instanceof PhpError || typeof e?.code !== 'string' || !/^[0-9A-Z]{5}$/.test(e.code)) throw e
  throw Object.assign(new PhpError('Illuminate\\Database\\QueryException', e.message), { code: e.code })
}
/** الطلبُ كما يقرؤه المولَّد: عنوانُه وترويساتُه ومعاملاتُ مساره */
export const inputOf = (http: HttpContext, request: LaravelRequest, cookies?: Record<string, string>): Input =>
  new Input(request, { url: http.request.url(), ip: http.request.ip(), params: http.params, route: http.route?.name ?? null, headers: http.request.headers(), cookies, query: queryOf(request) })
/** سياقُ الفعل: المستخدمُ والجلسةُ والطلبُ وقاعدةٌ تسمع ما يُكتب */
export async function acting<A>(asker: Asker, request: LaravelRequest, work: (request: Input) => Promise<A>): Promise<A | Redirect | Response> {
  const { http } = asker
  const heard = (on: { query: (...a: any[]) => any }) => async (q: any, ...r: any[]) => {
    const out = await on.query(q, ...r).catch(wrapped), table = WRITES.exec(typeof q === 'string' ? q : q.text)?.[1]
    if (table && !QUIET.has(table)) asker.wrote()
    return out
  }
  const spy = { query: heard(db as any), connect: async () => { const client = await db.connect(); return { query: heard(client as any), release: () => client.release() } } }
  const input = inputOf(http, request, asker.cookies)
  const paint: Drawing = { db: spy as any, locale: asker.locale, baseUrl: `${http.request.protocol()}://${http.request.host()}`, request: input, session: new Map(Object.entries(asker.session).map(([k, v]) => [k, fromJs(v)])) }
  return released(() => withCtx(paint, async () => {
    if (asker.user !== null) ctx().user = paint.user = await User.query().find(asker.user)
    try {
      return await work(input)
    } catch (e: any) {
      // استثناءٌ يعرف جوابَه (‎ClosedPeriod::render‎)
      if (e instanceof PhpError && typeof (e as any).render === 'function') return (e as any).render(input) as Redirect | Response
      if (e instanceof HttpException) throw new Abort(e.status, e.message)
      if (e instanceof PhpError && e.kind.endsWith('ModelNotFoundException')) throw new Abort(404)
      if (e instanceof PhpError && e.kind.endsWith('AuthorizationException')) throw new Abort(403, e.message)
      throw e
    }
  }))
}
export async function raw(out: Response, render: (view: View) => Promise<string>): Promise<Raw> {
  const { body } = out
  return { raw: body instanceof View ? await render(body) : Buffer.isBuffer(body) ? body : s(body), type: s(out.headers.get('content-type') ?? 'text/html; charset=UTF-8'), status: out.status, headers: Object.fromEntries([...out.headers.h].filter(([k]) => k !== 'content-type').map(([k, v]) => [k, s(v)])) }
}
const CASHIER = 'pos_cashier_id'
/** فعلٌ في لوحة التاجر: صفحةٌ أو تحويلٌ أو ردٌّ بنصّه */
export const does =
  (work: (request: Input, c: Ctx) => Promise<unknown>) =>
  async (c: Ctx, request: LaravelRequest): Promise<Reply | Raw> => {
    const asker: Asker = { http: c.http, locale: c.locale, session: c.session, user: Number(c.user.id), wrote: () => (c.wrote = true) }
    return (await acting(asker, request, async (input) => {
      input.door = c
      const out = await work(input, c).finally(async () => {
        // ‎PosCashier::current()‎ ينسى موظّفَ الصندوق الذي حُذف: نسخةُ الطلب من الجلسة لا تبلغ صفَّها (نبّه إليها C8)
        if (c.session[CASHIER] && !ctx().session?.has(CASHIER)) await amendSession(c.sid, { forget: [CASHIER] })
      })
      if (out instanceof Page) return { page: out.component, props: JSON.parse(F.json_encode(out.props)) }
      if (out instanceof Response) return raw(out, (view) => view.render())
      if (out instanceof Redirect) return turned(out)
      throw new Error('فعلٌ لم يردّ جوابًا معروفًا')
    }).then((x) => (x instanceof Redirect ? turned(x) : x instanceof Response ? raw(x, (view) => view.render()) : x))) as Reply | Raw
  }
function turned({ to, flash: { toast, ...flash }, errors, input }: Redirect): Reply {
  if (to !== null) {
    if (errors) throw new Error('تحويلٌ إلى صفحةٍ بأخطاء: لا مثيل له في هذه الأفعال')
    return { to, toast, flash }
  }
  return { back: true, toast, flash, ...(errors && { errors }), ...(errors && !input && { input: false as const }) }
}
