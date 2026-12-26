/** C9 — مساراتُ اللوحة التي يخدمها متحكّمٌ مولَّد (حملاتُ واتساب، المعاينات): سلسلةُ التاجر عند C4 كما هي، والمتحكّمُ من front/generated، وردُّه إلى ردّها */
import { ValidationException as Invalid } from '../../core/validation/index.js'
import { Abort, type Ctx, type Handler, type Reply } from '../../settings/http.js'
import { row } from '../base.js'
import { toJs } from './runtime/core.js'
import { withCtx } from './runtime/ctx.js'
import { Page, Redirect, ValidationException } from './runtime/ext.js'
import { HttpException, Response, View } from './runtime/facades.js'
import { json_encode } from './runtime/lib.js'
import { answer, context, injected, reqOf } from './serve.js'
import { classOf } from './runtime/eloquent.js'
import { K } from '../constants.js'

/** كُتب الردُّ (صفحةُ HTML) على ctx.response: لا شيءَ يُرسَل بعده */
export class Sent extends Error {}
const QUIET = new Set(K.LiveStamp.QUIET as string[])
export const generated = (cls: string, method: string, params: string[] = []): Handler => async (c: Ctx, request) => {
  const http = c.http
  const req = await reqOf(http, request, http.route!.name!)
  const x = context(http, req, { locale: c.locale, user: await row('select * from users where id = $1', [c.user.id]), session: c.session })
  try {
    return await withCtx(x, async (): Promise<Reply> => {
      const r = await new (classOf(cls))()[method](...injected(cls, method, req, params.map((p) => http.params[p])))
      if (r instanceof Page) return { page: r.page, props: JSON.parse(json_encode(r.props)) }
      if (r instanceof Redirect) {
        const flash = Object.fromEntries([...r.flash].map(([k, v]) => [k, toJs(v)]))
        const errors = r.errors ? Object.fromEntries([...r.errors].map(([k, v]) => [String(k), [toJs(v)].flat()])) : undefined
        return r.isBack ? { back: true, flash, ...(errors ? { errors, ...(r.input ? {} : { input: false as const }) } : {}) } : { to: r.getTargetUrl(), flash }
      }
      if (r instanceof Response && !(r.body instanceof View)) return { json: JSON.parse(String(r.body)), status: r.status }
      await answer(http, null, r)
      throw new Sent()
    })
  } catch (e: any) {
    if (e instanceof ValidationException) throw new Invalid(e.bag.b, x.locale)
    if (e instanceof HttpException) throw new Abort(e.status, e.message)
    if (e?.kind === 'Illuminate\\Database\\Eloquent\\ModelNotFoundException') throw new Abort(404, 'Not Found')
    throw e
  } finally {
    if ([...x.wrote!].some((t) => !QUIET.has(t))) c.wrote = true
  }
}
