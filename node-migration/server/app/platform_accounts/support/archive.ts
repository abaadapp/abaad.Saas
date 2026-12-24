/**
 * C12 ← C15 — ورقُ المنصّة: أصنافُ C15 المولَّدة (SubscriptionFile، SignupDocuments، PlatformPaper) تُنادى في سياقها. لا نقلَ هنا.
 * الأرشفةُ بعد الإيداع كما في Laravel: فشلُها لا يُسقط السداد، ويُقال في السجلّ، وتُعاد من زرّها.
 */
import { laravelBase } from '../../t4/env.js'
import { type P, type Row } from './ctx.js'
import { sampleSnapshot } from './sample.js'

/** الأصنافُ ثقيلة: تُحمَّل عند أوّل ورقةٍ لا عند الإقلاع */
async function paper<T>(x: P, work: (c: { [k: string]: any }) => Promise<T>, locale = x.locale): Promise<T> {
  await import('../../pdf/draw.js')
  const [{ withCtx, ctx }, { Req }, core, { User }, { Invoice }, { SubscriptionFile }, { SignupDocuments }, { SignupRequestDocument }, { PlatformPaper }] = await Promise.all([
    import('../../pdf/runtime/ctx.js'), import('../../pdf/runtime/request.js'), import('../../pdf/runtime/core.js'), import('../../pdf/generated/classes/User.js'), import('../../pdf/generated/classes/Invoice.js'),
    import('../../pdf/generated/classes/SubscriptionFile.js'), import('../../pdf/generated/classes/SignupDocuments.js'), import('../../pdf/generated/classes/SignupRequestDocument.js'), import('../../pdf/generated/classes/PlatformPaper.js'),
  ])
  return withCtx({ db: x.own, tx: x.inTx, locale, baseUrl: laravelBase, request: new Req() }, async () => {
    if (x.user) ctx().user = await User.query().find(x.user.id)
    return work({ core, Invoice, SubscriptionFile, SignupDocuments, SignupRequestDocument, PlatformPaper })
  })
}
/** SubscriptionFile::archiveInvoice */
export async function archiveInvoice(x: P, invoiceId: any): Promise<boolean> {
  const i = await x.find('invoices', invoiceId)
  if (i === null || i.status !== 'مدفوعة') return false
  try {
    await paper(x, async (c) => c.SubscriptionFile.invoicePdf(await c.Invoice.query().find(i.id)))
    return true
  } catch (e: any) { x.note('error', 'final invoice archive failed', { invoice: i.number, error: e?.message ?? String(e) }); return false }
}
/** SignupDocuments::archive — تكتب حالَها بنفسها (archived أو failed) */
export async function archiveDocument(x: P, docId: any): Promise<Row> {
  await paper(x, async (c) => c.SignupDocuments.archive(await c.SignupRequestDocument.query().find(docId)))
  return (await x.find('signup_request_documents', docId))!
}
/** PlatformPaper::html — لقطةٌ ووصفُها */
export const paperHtml = (x: P, snapshot: any, about: Row): Promise<string> => paper(x, async (c) => String(await c.PlatformPaper.html(c.core.fromJs(snapshot), c.core.fromJs(about))))
/** ورقةُ فاتورةٍ صدرت — أو null لما صدر قبل الورق الجديد */
export const invoiceHtml = (x: P, invoice: Row): Promise<string | null> => paper(x, async (c) => {
  const made = await c.PlatformPaper.forInvoice(await c.Invoice.query().find(invoice.id))
  return made === null ? null : String(await c.PlatformPaper.html(c.core.at(made, 0), c.core.at(made, 1)))
})
/** PlatformPaper::sample — معاينةُ التصميم قبل حفظه */
export async function sampleHtml(x: P, override: Row): Promise<string> {
  const { snapshot, about } = await sampleSnapshot(x, override)
  return paper(x, async (c) => String(await c.PlatformPaper.html(c.core.fromJs(snapshot), c.core.fromJs(about))), about.language)
}
