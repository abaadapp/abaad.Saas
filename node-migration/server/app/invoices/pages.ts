/** C6 — ما يُشغَّل مولَّدًا من متحكّمات Laravel (generated/): صفحةُ الفاتورة ونموذجُها وحفظُها وتعديلُها، والمرفقات، والتجهيز، والهويّة، والتذكير */
import { PArr } from '../pdf/runtime/core.js'
import { shrink } from '../settings/images.js'
import { CustomerInvoiceController } from './generated/classes/CustomerInvoiceController.js'
import { FinancialCorrectionController } from './generated/classes/FinancialCorrectionController.js'
import { FinancialAttachmentController } from './generated/classes/FinancialAttachmentController.js'
import { reviews, switched, why } from '../finance/support/vat_returns.js'
import { db } from '../t4/env.js'
import { does } from './render/bridge.js'
import { F } from './render/runtime.js'

type Verb = 'show' | 'creditNoteShow' | 'debitNoteShow' | 'paymentShow' | 'edit' | 'update' | 'editPreview' | 'replace' | 'attach' | 'boutiquePieces' | 'remind' | 'sendWhatsApp' | 'savePreparation' | 'removePreparation' | 'activatePreparation' | 'issue' | 'cancel' | 'creditNote' | 'creditNoteOrder'
/** فعلٌ بمعرّفٍ من المسار، و`asks` لما يأخذ ‎$request‎ قبله */
const by = (method: Verb, param = 'id') => does(async (_, c) => (new CustomerInvoiceController()[method] as (id: any) => Promise<unknown>)(c.http.params[param]))
const asks = (method: Verb, param = 'id') => does(async (request, c) => (new CustomerInvoiceController()[method] as (request: any, id: any) => Promise<unknown>)(request, c.http.params[param]))

const page = by('show')
/** ومعها هل تُراجع ضريبةُ هذا المتجر، وهل مضت مهلتُها: للتنبيه قبل الضغط (finance/support/vat_returns.ts) */
export const show: typeof page = async (c, request) => {
  const reply = (await page(c, request)) as any
  if (!reply?.props?.invoice || !switched(c.bid)) return reply
  const one = async (sql: string, v?: any[]) => (await db.query(sql, v)).rows[0] ?? null, i = await one('select issued_at::text as on from customer_invoices where business_id = $1 and id = $2', [c.bid, c.http.params.id])
  return i && (await reviews({ one }, c.bid)) ? { ...reply, props: { ...reply.props, vatReview: { late: why({ basis: 'return', supplied: i.on, delivered: true }) === 'late' } } } : reply
}
export const creditNote = by('creditNoteShow', 'note'), debitNote = by('debitNoteShow', 'note'), receipt = by('paymentShow')
export const create = does((request) => new CustomerInvoiceController().create(request))
export const store = does((request) => {
  // ‎issue(…, ?array $stockDecision)‎: نوعٌ يفحصه PHP ولا يحمله المولَّد — نصٌّ فيه خطأُ خادمٍ والمعاملةُ تُعاد
  const input = request.input.bind(request)
  request.input = (k: any = null, d: any = null) => {
    const v = input(k, d)
    if (k === 'stock_decision' && v !== null && !(v instanceof PArr)) throw new TypeError('issue(): Argument #3 ($stockDecision) must be of type ?array')
    return v
  }
  return new CustomerInvoiceController().store(request)
})
export const preview = does((request) => new CustomerInvoiceController().preview(request))
export const edit = by('edit'), update = asks('update'), editPreview = asks('editPreview'), replace = asks('replace')
export const branding = does(async (request) => {
  // قبل أوّل كتابة: الشعارُ يُصغَّر بعد حفظ الإعدادات بلا معاملة، فإن غابت حزمةُ الصور (501) لم يُحفظ نصفُها
  if (request.file('logo')) await shrink(new Uint8Array(), 1)
  return new CustomerInvoiceController().branding(request)
})
export const attach = does(async (request, c) => {
  const out = await new CustomerInvoiceController().attach(request, c.http.params.id)
  // ‎foreach (null)‎ خطأٌ في PHP وصمتٌ في المولَّد: قاعدةُ «مطلوب» يحجبها جمعُ المصفوفتين (ج٦-١٠)
  if (request.file('attachments') === null) throw new TypeError('foreach() argument must be of type array|object, null given')
  return out
})
export const detach = does(async (_, c) => new CustomerInvoiceController().detach(c.http.params.id, c.http.params.attachment))
export const attachment = does(async (request, c) => {
  const out = await new FinancialAttachmentController().customerInvoice(c.http.params.id, c.http.params.attachment)
  // ملفٌّ يُبثّ لا نصَّ له، فيعدّه وسيطُ Inertia ردًّا فارغًا ويعيد الزائرَ حيث كان
  return request.header('x-inertia') ? F.back() : out
})
export const boutiquePieces = asks('boutiquePieces'), remind = by('remind'), sendWhatsApp = by('sendWhatsApp')
export const savePreparation = asks('savePreparation'), removePreparation = by('removePreparation'), activatePreparation = by('activatePreparation')

/** لمتجرٍ شغّل سياسةً محاسبيّة، أو في فاتورته قطعةُ بوتيك (`policied` في boutique.ts) */
const settles = (method: 'approve' | 'reject' | 'withdraw') => does(async (request, c) => new FinancialCorrectionController()[method](request, c.http.params.correction))
export const whole = { issue: by('issue'), cancel: asks('cancel'), creditNote: asks('creditNote'), creditNoteOrder: asks('creditNoteOrder', 'note'), approve: settles('approve'), reject: settles('reject'), withdraw: settles('withdraw') }
