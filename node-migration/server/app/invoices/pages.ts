/** C6 — ما يُشغَّل مولَّدًا من متحكّمات Laravel (generated/): صفحةُ الفاتورة ونموذجُها وحفظُها وتعديلُها، والمرفقات، والتجهيز، والهويّة، والتذكير */
import { PArr } from '../pdf/runtime/core.js'
import { shrink } from '../settings/images.js'
import { CustomerInvoiceController } from './generated/classes/CustomerInvoiceController.js'
import { FinancialCorrectionController } from './generated/classes/FinancialCorrectionController.js'
import { FinancialAttachmentController } from './generated/classes/FinancialAttachmentController.js'
import { does } from './render/bridge.js'
import { F } from './render/runtime.js'

type Verb = 'show' | 'creditNoteShow' | 'debitNoteShow' | 'paymentShow' | 'edit' | 'update' | 'editPreview' | 'replace' | 'attach' | 'boutiquePieces' | 'remind' | 'sendWhatsApp' | 'savePreparation' | 'removePreparation' | 'activatePreparation' | 'issue' | 'cancel' | 'creditNote' | 'creditNoteOrder'
/** فعلٌ بمعرّفٍ من المسار، و`asks` لما يأخذ ‎$request‎ قبله */
const by = (method: Verb, param = 'id') => does(async (_, c) => (new CustomerInvoiceController()[method] as (id: any) => Promise<unknown>)(c.http.params[param]))
const asks = (method: Verb, param = 'id') => does(async (request, c) => (new CustomerInvoiceController()[method] as (request: any, id: any) => Promise<unknown>)(request, c.http.params[param]))

export const show = by('show'), creditNote = by('creditNoteShow', 'note'), debitNote = by('debitNoteShow', 'note'), receipt = by('paymentShow')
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
