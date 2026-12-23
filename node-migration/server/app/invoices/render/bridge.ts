/** C6 — يشغّل فعلَ قراءةٍ مولَّدًا من متحكّم Laravel في سياق الطلب، ويردّ صفحتَه أو ورقتَه إلى باب المتجر. القارئاتُ من المجمّع: لا يُنادى داخل ‎action()‎ */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Raw } from '../../orders/gate.js'
import type { LaravelRequest } from '../../core/validation/index.js'
import { queryOf } from '../../orders/support/ctx.js'
import { conf } from '../../pdf/conf.js'
import '../../pdf/http.js'
import { views as theirs } from '../../pdf/generated/views/index.js'
import { fromJs, PhpError } from '../../pdf/runtime/core.js'
import { register } from '../../pdf/runtime/eloquent.js'
import { ctx, withCtx, type Ctx as Drawing } from '../../pdf/runtime/ctx.js'
import { HttpException } from '../../pdf/runtime/facades.js'
import { Req } from '../../pdf/runtime/request.js'
import { Abort, type Ctx, type Reply } from '../../settings/http.js'
import { db } from '../../t4/env.js'
import { all } from '../generated/models.js'
import { User } from '../generated/classes/User.js'
import { views } from '../generated/views/index.js'
import { decrypt } from '../paymob_webhook.js'
import { F, Page } from './runtime.js'

// نماذجُ C15 وقوالبُه سُجّلت بالاستيراد؛ ونماذجُنا (الأوسع) فوقها بالأسماء نفسها
for (const c of all) register(c)
Object.assign(theirs, views)
// ‎cast: encrypted‎ — مكتبةُ C15 تسأل السجلَّ عن كلّ صبٍّ لا تعرفه
register({ fqcn: 'encrypted', from: (v: any) => decrypt(String(v)) })
const extra = JSON.parse(readFileSync(resolve(import.meta.dirname, '../generated/config.json'), 'utf8')), config = conf.config
conf.config = (k) => (Object.hasOwn(extra, k) ? fromJs(extra[k]) : config(k))

/** سياقُ الرسم لطلب متجر */
export async function drawing<A>(c: Ctx, request: LaravelRequest, work: () => Promise<A>): Promise<A> {
  const http = c.http
  const watch = (on: { query: (...a: any[]) => any }) => (q: any, ...r: any[]) => {
    if (/^\s*(insert|update|delete)\b/i.test(typeof q === 'string' ? q : q.text)) c.wrote = true
    return on.query(q, ...r)
  }
  const spy = { query: watch(db as any), connect: async () => { const client = await db.connect(); return { query: watch(client as any), release: () => client.release() } } }
  const req = new Req(fromJs(queryOf(request)), {}, http.request.url(), http.request.ip(), http.params, http.route?.name ?? null, http.request.headers())
  const paint: Drawing = { db: spy as any, locale: c.locale, baseUrl: `${http.request.protocol()}://${http.request.host()}`, request: req, session: new Map(Object.entries(c.session).map(([k, v]) => [k, fromJs(v)])) }
  try {
    return await withCtx(paint, async () => {
      ctx().user = paint.user = await User.query().find(c.user.id)
      return work()
    })
  } catch (e) {
    if (e instanceof HttpException) throw new Abort(e.status, e.message)
    if (e instanceof PhpError && e.kind.endsWith('ModelNotFoundException')) throw new Abort(404)
    throw e
  }
}
/** صفحةُ Inertia يرسمها فعلٌ مولَّد */
export const page =
  (work: (request: LaravelRequest, c: Ctx) => Promise<unknown>) =>
  (c: Ctx, request: LaravelRequest): Promise<Reply | Raw> =>
    drawing(c, request, async () => {
      const out = await work(request, c)
      if (!(out instanceof Page)) throw new Error('فعلٌ لم يردّ صفحة')
      return { page: out.component, props: JSON.parse(F.json_encode(out.props)) }
    })
