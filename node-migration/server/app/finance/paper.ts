/** C7 — ورقةُ البيع وراء حركةٍ ماليّة: FinanceController::paper. الورقةُ نفسُها من أصناف C15 المولَّدة (PdfController::saleHtml) */
import { db, laravelBase } from '../t4/env.js'
import { Abort, routeUrl, type Reply } from '../settings/http.js'
import '../pdf/generated/models.js'
import { Order } from '../pdf/generated/classes/Order.js'
import { PdfController } from '../pdf/generated/classes/PdfController.js'
import { User } from '../pdf/generated/classes/User.js'
import { fromJs, s } from '../pdf/runtime/core.js'
import { ctx, withCtx } from '../pdf/runtime/ctx.js'
import { Req } from '../pdf/runtime/request.js'
import { R } from '../pdf/runtime/index.js'
import { findOrFail, id, type F } from './core.js'

export async function paper(f: F): Promise<Reply> {
  const { x, bid, c } = f
  const t = await findOrFail(f, 'Transaction', id(f))
  const order = t.order_id === null ? null : await x.one('select id, number from orders where business_id = $1 and id = $2 limit 1', [bid, t.order_id])
  if (!order) throw new Abort(404)
  const { request, route, params } = c.http
  const req = new Req(fromJs(request.qs()), {}, request.url(), request.ip(), params, route?.name ?? null, request.headers())
  // أوّلُ عرضٍ للورقة يكتب رمزَ رابطها العامّ، فيُسمع كما يُسمع غيرُه لختم المتجر
  const out = await withCtx({ db: heard(f), locale: c.locale, baseUrl: laravelBase, request: req, session: new Map(Object.entries(c.session).map(([k, v]) => [k, fromJs(v)])) } as any, async () => {
    ctx().user = await User.query().find(f.uid)
    const sheet = await PdfController.saleHtml(bid, await Order.query().where('business_id', bid).whereKey(order.id).with('items').first())
    return { html: s(R.at(sheet, 'html')), size: s(R.at(sheet, 'paper')) }
  })
  return { json: { ...out, number: order.number, url: routeUrl('admin.orders.pdf', { number: order.number }) } }
}
/** المجمّعُ نفسُه، ومعه مستمعُ الكتابة (‎DB::listen‎) */
function heard(f: F): any {
  const on = (to: any) => (q: any, ...more: any[]) => {
    if (/^\s*(insert|update|delete)\b/i.test(typeof q === 'string' ? q : q.text)) f.c.wrote = true
    return to.query(q, ...more)
  }
  return {
    query: on(db),
    connect: async () => {
      const client = await db.connect()
      return { query: on(client), release: () => client.release() }
    },
  }
}
