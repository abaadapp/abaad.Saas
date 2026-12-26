/** C15 — محرّكُ الخادم الواحد، والرسمُ بلا طلب. لا يعرف Adonis: تستعمله المهامُّ والأوامر كما تستعمله المسارات */
import { db, laravelBase } from '../t4/env.js'
import './generated/models.js'
import { User } from './generated/classes/User.js'
import { PdfEngine } from './engine/engine.js'
import { mergePdf } from './engine/merge.js'
import { setEngine } from './native/pdf.js'
import { s } from './runtime/core.js'
import { ctx, withCtx, type Ctx } from './runtime/ctx.js'
import { View } from './runtime/facades.js'
import { Req } from './runtime/request.js'

let engine: PdfEngine | null = null
export const pdfEngine = () =>
  (engine ??= new PdfEngine({
    parallel: Number(process.env.ABAAD_PDF_PARALLEL ?? 2),
    queue: Number(process.env.ABAAD_PDF_QUEUE ?? 20),
    // متصفّحٌ لا يُطبع به يُغلق فتعود ذاكرتُه؛ والورقةُ التالية تدفع إقلاعَه (0 = يبقى)
    idleMs: Number(process.env.ABAAD_PDF_IDLE_MS ?? 0),
    // خادمٌ بغيغابايت واحد: 150 (docs/PDF-CUTOVER.md §الذاكرة)
    part: Number(process.env.ABAAD_PDF_PART ?? 500),
    nice: Number(process.env.ABAAD_PDF_NICE ?? 0),
    args: process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : [],
  }))
setEngine((job) => pdfEngine().render(job), mergePdf)

/**
 * ورقةٌ بلا طلبٍ (رسالةُ واتساب، أرشيف، حفظُ عقد): يعيد بايتاتِها. ‎run‎ يعيد ردًّا كما تعيده أفعالُ Laravel:
 *   const { PdfController } = await import('../pdf/generated/classes/PdfController.js')
 *   const bytes = await drawOffline({ locale: 'ar' }, async () => Pdf.a4(await PdfController.customerInvoiceHtml(bid, await CustomerInvoice.query().findOrFail(id)), 'invoice'))
 */
export async function drawOffline(c: { locale: string; userId?: number | null; db?: Ctx['db'] }, run: () => Promise<any>): Promise<Buffer> {
  return withCtx({ db: c.db ?? db, locale: c.locale, baseUrl: laravelBase, console: true, request: new Req() }, async () => {
    if (c.userId) ctx().user = await User.query().find(c.userId)
    let body = (await run()).getContent()
    if (body instanceof View) body = await body.render()
    return Buffer.isBuffer(body) ? body : Buffer.from(s(body))
  })
}
/** عند إيقاف الخادم: يُغلق المتصفّحُ إن كان شُغّل (start/shutdown.ts) */
export const stopEngine = async (): Promise<void> => { await engine?.stop() }
