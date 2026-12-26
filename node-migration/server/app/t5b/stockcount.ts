/**
 * T5B — «الجرد المعتمد» (#392): InventoryController::stockCount وأبوابه الخمسة. كلّها تبدأ بـ`abort_unless(InvoiceStock::screenOpen(), 404)`.
 * السياسة تُشحن غير متاحة (AccountingPolicies::REGISTRY available=false) فالحالة المشحونة = 404 للستّة بعد حرّاس المجموعة وصلاحيّة المسار (may:stock.count).
 * الحالة المفتوحة (StockCounts::start/saveLines/approve/void وصفحة العدّ) غير منقولة — قرارُ المالك: لا تُفتح إلّا بتفعيلٍ بالكود (لا مفتاح قاعدة بيانات يفتحها)،
 * فلا يبلغها تاجر؛ وإن بلغها كودٌ مستقبلًا فالردّ 501 مسمّى بلا كتابة بدل تخمين.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { loadShop } from '../settings/business.js'
import { guard } from '../controllers/t4_controller.js'

const notPorted = (ctx: HttpContext, why: string) => ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent(why)).send('T5B: not ported — ' + why)
const jsonOut = (ctx: HttpContext, status: number, body: unknown) => (ctx.response.removeHeader('location'), ctx.response).status(status).header('content-type', 'application/json').send(JSON.stringify(body))
function expectsJson(ctx: HttpContext): boolean {
  const accept = (ctx.request.header('accept') ?? '').split(',')[0].split(';')[0].trim().toLowerCase()
  const ajax = ctx.request.header('x-requested-with')?.toLowerCase() === 'xmlhttprequest'
  const any = accept === '' || accept === '*/*' || accept === '*'
  return /[\/+]json$/.test(accept) || (ajax && !ctx.request.header('x-pjax') && any)
}

export async function stockCountRoute(ctx: HttpContext, routeName: string, write: boolean) {
  const json = expectsJson(ctx)
  let g: any
  try { g = await guard(ctx, routeName, write) } catch (err: any) {
    if (json && err?.status === 403) return jsonOut(ctx, 403, { message: String(err.message) })
    throw err
  }
  if ('stop' in g) {
    if (json && ctx.response.getStatus() === 302) {
      const to = String(ctx.response.getHeader('location') ?? '')
      if (new URL(to, 'http://x').pathname === '/') return jsonOut(ctx, 401, { message: 'Unauthenticated.' })
    }
    return g.stop
  }
  const shop = await loadShop(Number(g.user.business_id))
  // abort(404) لعميل JSON: {message:""} (APP_DEBUG=false في الإنتاج؛ مرجع التجربة يضيف exception/file/trace وتُسقَط من المقارنة)
  if (!shop?.stockScreenOpen) return json ? jsonOut(ctx, 404, { message: '' }) : ctx.response.abort('Not Found', 404)
  return notPorted(ctx, 'approved stock count (policy open in code): StockCounts not ported')
}
