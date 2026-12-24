/** C12 — BusinessAgreementController · SubscriptionFileController (بلا PDF) · UnifiedAgreementController · PlatformAttachmentController · تصميم ورق المنصّة */
import type { HttpContext } from '@adonisjs/core/http'
import * as AgreementRules from '../../core/validation/generated/super_admin_business_agreement_controller.js'
import * as AttachmentRules from '../../core/validation/generated/super_admin_platform_attachment_controller.js'
import * as FileRules from '../../core/validation/generated/super_admin_subscription_file_controller.js'
import * as PaperRules from '../../core/validation/generated/super_admin_platform_paper_controller.js'
import * as UnifiedRules from '../../core/validation/generated/super_admin_unified_agreement_controller.js'
import { ValidationException, UploadedFile } from '../../core/validation/index.js'
import { toJs } from '../../core/validation/php.js'
import { K } from '../constants.js'
import { back, platform, type Reply, type Req } from '../http.js'
import * as Archive from '../support/archive.js'
import * as Agreements from '../support/agreements.js'
import { DomainException, Forbidden, int, invalid, mbSub, NotFound, random, routeUrl, truthy, type P, type Row } from '../support/ctx.js'
import * as Design from '../support/design.js'
import * as Docs from '../support/documents.js'
import * as Editor from '../support/editor.js'
import * as Files from '../support/files.js'
import { reissueShare, revokeShare } from '../support/paper.js'
import * as Sends from '../support/sends.js'
const DOC = K.PlatformDocument

/** جوابُ JSON، وأسبابُ الرفض 422 تحت حقولها أو «_» */
export async function jsonGuard(work: () => Promise<unknown>): Promise<Reply> {
  try { return { json: await work() } } catch (e) {
    if (e instanceof ValidationException) return { status: 422, json: { message: e.message, errors: e.errors } }
    if (e instanceof DomainException) return { status: 422, json: { message: e.message, errors: { _: [e.message] } } }
    throw e
  }
}
async function agreementInput(r: Req) {
  const d = await r.validateSet(AgreementRules.input())
  return { features: d.features ?? {}, limits: d.limits ?? {}, ...(r.all.has('renewal_price') ? { renewal_price: toJs(r.input('renewal_price')) } : {}) }
}
/** ‎$request->integer('invoice')‎ من الاستعلام أو الجسم؛ ومعرّفٌ لا يخصّ الشركة 404 */
async function chosen(x: P, r: Req, shop: Row): Promise<Row | null> {
  const id = int(toJs(r.input('invoice'))), invoice = await Sends.pick(x, shop, id || null)
  if (id && invoice === null) throw new NotFound('')
  return invoice
}
const fileState = async (x: P, shop: Row, invoice: Row | null) => ({ file: await Sends.summary(x, shop, invoice), ...(await Sends.sendsState(x, shop, invoice)) })
async function shopInvoice(x: P, ctx: HttpContext): Promise<[Row, Row]> {
  const shop = await x.findOrFail('businesses', ctx.params.business), row = await Sends.pick(x, shop, ctx.params.invoice)
  if (!row) throw new NotFound('')
  return [shop, row]
}
const fresh = (x: P, i: Row) => x.find('invoices', i.id)

export default class FilesController {
  previewAgreement(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const b = await x.findOrFail('businesses', ctx.params.id), input = await agreementInput(r); return jsonGuard(() => Editor.preview(x, b, input)) })
  }
  updateAgreement(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const b = await x.findOrFail('businesses', ctx.params.id), input = await agreementInput(r), meta = await r.validateSet(AgreementRules.update())
      return jsonGuard(async () => { await Editor.apply(x, b, input, meta.reason, x.user!, int(meta.version)); return { agreement: await Editor.state(x, (await x.find('businesses', b.id))!) } })
    })
  }

  // ───── الأرشيفُ وورقُ المنصّة (أصنافُ C15) ─────
  archiveInvoice(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const [shop, row] = await shopInvoice(x, ctx), ok = await Archive.archiveInvoice(x, row.id)
      return { status: ok ? 200 : 422, json: { ok, archive: await Sends.archiveState(x, row), message: ok ? x.__('حُفظت نسخةُ الفاتورة في ملفّ الشركة.') : x.__('تعذّر حفظُ نسخة الفاتورة — أعد المحاولة، والسببُ في سجلّ النظام.'), ...(await fileState(x, shop, row)) } }
    })
  }
  invoicePaper(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const invoice = await x.one('select * from invoices where number = $1 limit 1', [String(ctx.params.number)])
      if (!invoice) throw new NotFound('invoices')
      const html = await Archive.invoiceHtml(x, invoice)
      if (html === null) throw new NotFound('')
      return { json: { html, size: 'A4' } }
    })
  }
  designPreview(ctx: HttpContext) {
    return platform(ctx, async (x, r) => ({ json: { html: await Archive.sampleHtml(x, await r.validateSet(PaperRules.designPreview())), size: 'A4' } }))
  }

  // ───── ملفُّ الاشتراك ─────
  sendState(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const shop = await x.findOrFail('businesses', ctx.params.business); return { json: await fileState(x, shop, await chosen(x, r, shop)) } })
  }
  send(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const shop = await x.findOrFail('businesses', ctx.params.business), d = await r.validateSet(FileRules.send()), invoice = await chosen(x, r, shop)
      if (invoice === null) return { status: 422, json: { message: x.__('لا فاتورةَ لهذه الشركة.') } }
      const own = invoice.paper === null ? null : JSON.parse(invoice.paper)?.language, language = d.language ?? (truthy(own) ? own : 'ar'), made = []
      for (const kind of new Set(Object.values(d.kinds) as string[])) made.push(await Sends.send(x, shop, invoice, kind, x.user!, language))
      return { json: { made, ...(await fileState(x, shop, invoice)) } }
    })
  }
  revokeLink(ctx: HttpContext) {
    return platform(ctx, async (x) => { const [shop, i] = await shopInvoice(x, ctx), row = await revokeShare(x, i); return { json: { message: x.__('أُلغي رابطُ الفاتورة — لم يعد يفتحها.'), ...(await fileState(x, shop, row)) } } })
  }
  reissueLink(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const [shop, i] = await shopInvoice(x, ctx), days = (await r.validateSet(FileRules.reissueLink())).days ?? null
      try { await reissueShare(x, i, days === null ? null : int(days)) } catch (e) {
        if (e instanceof DomainException) return { status: 422, json: { message: e.message, ...(await fileState(x, shop, await fresh(x, i))) } }
        throw e
      }
      return { json: { message: x.__('صدر رابطٌ جديد — الرابط السابق لم يعد يعمل.'), ...(await fileState(x, shop, await fresh(x, i))) } }
    })
  }
  invoiceAddendum(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const [shop, i] = await shopInvoice(x, ctx)
      let doc: Agreements.Issued
      try { doc = await Agreements.invoiceAddendum(x, i, x.user!) } catch (e) { if (e instanceof DomainException) return { status: 422, json: { message: e.message } }; throw e }
      const status = Docs.stateOf(doc), sign_url = doc.plainToken ? Docs.signUrl(doc.plainToken) : doc.status === DOC.SENT ? await Agreements.reissueLink(x, doc) : null
      return { json: { number: doc.number, status, sign_url, show_url: routeUrl('super-admin.documents.show', { id: doc.id }), ...(await fileState(x, shop, await fresh(x, i))) } }
    })
  }

  // ───── الاتفاقيةُ الموحّدة ─────
  issueAgreement(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(UnifiedRules.issue()), signup = await x.findOrFail('signup_requests', ctx.params.id), doc = await Agreements.currentDocument(x, signup.id)
      if (!doc) throw invalid(x, { agreement: x.__('لم تصدر وثيقةٌ مبدئيّةٌ لهذا الطلب بعد.') })
      return issued(x, r, await orInvalid(x, () => Agreements.issue(x, doc, x.user!, d)), x.__('أُصدرت الاتفاقية الموحّدة — انسخ رابط التوقيع وأرسله للعميل'))
    })
  }
  agreementLink(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const id = /^\d{1,18}$/.test(String(ctx.params.id)) ? ctx.params.id : 0
      const a = await x.one('select * from platform_documents where signup_request_id = $1 and kind = $2 and status = $3 order by id desc limit 1', [id, DOC.KIND_AGREEMENT, DOC.SENT])
      if (!a || (await Agreements.cancelIfSuperseded(x, a))) throw invalid(x, { agreement: x.__('لا اتفاقيةَ قائمةً بانتظار التوقيع — أصدر اتفاقيةً جديدة.') })
      const url = await Agreements.reissueLink(x, a)
      if (r.expectsJson()) return { json: { sign_url: url, agreement: await Agreements.forRequest(x, await x.findOrFail('signup_requests', id)) } }
      return { back: true, flash: { agreement_link: url }, toast: { msg: x.__('جُدِّد الرابط — الرابط السابق لم يعد يعمل'), type: 'success' } }
    })
  }
  relink(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const doc = await x.findOrFail('platform_documents', ctx.params.id)
      if (doc.kind === null) throw new NotFound('platform_documents', doc.id)
      if (doc.status !== DOC.SENT || (await Agreements.cancelIfSuperseded(x, doc))) throw invalid(x, { agreement: x.__('لا اتفاقيةَ قائمةً بانتظار التوقيع — أصدر اتفاقيةً جديدة.') })
      return { back: true, flash: { agreement_link: await Agreements.reissueLink(x, doc) }, toast: { msg: x.__('جُدِّد الرابط — الرابط السابق لم يعد يعمل'), type: 'success' } }
    })
  }
  addendum(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(UnifiedRules.addendum()), shop = await x.findOrFail('businesses', ctx.params.business), ids = Object.values(d.order_ids ?? {}).map(int)
      const orders = await x.q(`select * from addon_orders where business_id = $1 and status in ('requested', 'invoiced')${ids.length ? ' and id = any($2)' : ''} order by id`, ids.length ? [shop.id, ids] : [shop.id])
      if (!orders.length) throw invalid(x, { agreement: x.__('لا طلبات إضافاتٍ للملحق.') })
      return issued(x, r, await orInvalid(x, () => Agreements.addendum(x, shop, orders, x.user!)), x.__('أُصدر الملحق — انسخ رابط التوقيع وأرسله للعميل'))
    })
  }

  // ───── المرفقات ─────
  attachToBusiness(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { await storeAttachment(x, r, await x.findOrFail('businesses', ctx.params.id), null); return back(x.__('أُرفق الملفّ.')) })
  }
  attachment(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const f = await x.findOrFail('platform_attachments', ctx.params.attachment), bytes = Files.read('local', f.path)
      if (!bytes) throw new NotFound('')
      return { file: bytes, type: Files.mimeOf(bytes) ?? 'application/octet-stream', name: f.name }
    })
  }
  deleteAttachment(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const f = await x.findOrFail('platform_attachments', ctx.params.attachment)
      if (f.kind !== null) throw new Forbidden('')
      Files.remove('local', f.path)
      await x.exec('delete from platform_attachments where id = $1', [f.id])
      await x.log('deleted', 'حذف المرفق «' + f.name + '»', { business_id: null, subject_id: f.business_id ?? f.signup_request_id, subject_type: f.business_id ? 'business' : 'signup_request' })
      return back(x.__('حُذف المرفق.'))
    })
  }

  // ───── تصميمُ ورق المنصّة ─────
  design(ctx: HttpContext) { return platform(ctx, async (x) => ({ json: await designShape(x) })) }
  saveDesign(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { await Design.saveDesign(x, await r.validateSet(PaperRules.saveDesign())); return truthy(ctx.request.header('x-inertia')) ? { back: true } : { json: await designShape(x) } })
  }
}
async function orInvalid<T>(x: P, work: () => Promise<T>): Promise<T> { try { return await work() } catch (e) { if (e instanceof DomainException) throw invalid(x, { agreement: e.message }); throw e } }
function issued(x: P, r: Req, doc: Agreements.Issued, msg: string): Reply {
  void x
  const url = doc.plainToken ? Docs.signUrl(doc.plainToken) : null
  return r.expectsJson() ? { status: url ? 201 : 200, json: { id: doc.id, number: doc.number, kind: doc.kind, status: Docs.stateOf(doc), sign_url: url, show_url: routeUrl('super-admin.documents.show', { id: doc.id }) } }
    : { back: true, flash: { agreement_link: url }, toast: { msg, type: 'success' } }
}
async function designShape(x: P) {
  const s = await Design.designSettings(x), legal = await Design.provider(x), b = await Design.billingSnapshot(x)
  return { design: { ...s, font: s.font_scale, logo: Design.logoData(b.logo), legal_name: truthy(legal.legal_name) ? legal.legal_name : b.app_name } }
}
/** PlatformAttachmentController::store — لملفّ شركةٍ أو لطلب تسجيل */
export async function storeAttachment(x: P, r: Req, business: Row | null, signup: Row | null): Promise<Row> {
  const d = await r.validateSet(AttachmentRules.store()), file = d.file as UploadedFile, bytes = file.bytes()
  const ext = (/\.([^.]*)$/.exec(file.name)?.[1] ?? '').toLowerCase(), path = `platform-attachments/${business ? 'b' + business.id : 'r' + signup!.id}/${random(40)}.${ext}`
  Files.put('local', path, Buffer.from(bytes))
  const row = await x.create('platform_attachments', {
    business_id: business?.id ?? null, signup_request_id: signup?.id ?? null, name: mbSub(file.name, 190), path, mime: file.mimeType(), size: file.size(), note: d.note ?? null, uploaded_by: x.user!.id, uploaded_by_name: x.user!.name,
  })
  await x.log('created', 'أرفق ملفًّا «' + row.name + '» ' + (business ? 'بملفّ الشركة ' + business.name : 'بطلب التسجيل ' + (signup!.company_name ?? '')), { business_id: null, subject_id: business?.id ?? signup!.id, subject_type: business ? 'business' : 'signup_request' })
  return row
}

