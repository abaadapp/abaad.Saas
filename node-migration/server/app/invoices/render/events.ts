/** C6 — أحداثُ النماذج (‎booted()‎) التي تكتبها الأفعالُ المولَّدة: مكتبةُ C15 ترفض حفظَ نموذجٍ له أحداثٌ لم تُنقل، فتُنقل هنا ثمّ يُؤذن له */
import { cachePrefix } from '../../console/ctx.js'
import { ctx } from '../../pdf/runtime/ctx.js'
import { R } from '../../pdf/runtime/index.js'
import { BoutiqueInvoiceLine } from '../generated/classes/BoutiqueInvoiceLine.js'
import { Business } from '../generated/classes/Business.js'
import { Customer } from '../generated/classes/Customer.js'
import { CustomerCreditNoteOrder } from '../generated/classes/CustomerCreditNoteOrder.js'
import { CustomerDebitNote } from '../generated/classes/CustomerDebitNote.js'
import { CustomerInvoice } from '../generated/classes/CustomerInvoice.js'
import { CustomerInvoiceRevision } from '../generated/classes/CustomerInvoiceRevision.js'
import { FinancialCorrection } from '../generated/classes/FinancialCorrection.js'
import { PlatformDocument } from '../generated/classes/PlatformDocument.js'
import { Setting } from '../generated/classes/Setting.js'
import { F, LogicException, RuntimeException } from './runtime.js'

type Hook = { updating?: (x: any) => void; saving?: (x: any) => void; saved?: (x: any) => Promise<void> }
function on(model: any, { updating, saving, saved }: Hook): void {
  const save = model.prototype.save
  model.eventsSafe = true
  model.prototype.save = async function (this: any): Promise<boolean> {
    saving?.(this)
    if (this.exists && this.isDirty()) updating?.(this)
    const done = await save.call(this)
    await saved?.(this)
    return done
  }
}
/** ‎PlatformDocument::SIGNED_KIND_MAY_CHANGE‎ */
const MAY_CHANGE = ['client_business_id', 'invoice_id', 'viewed_at', 'shared_via', 'shared_at', 'pdf_path', 'pdf_hash', 'updated_at']
/** ‎BoutiqueInvoiceLine::SNAPSHOT‎ */
const SNAPSHOT = ['business_id', 'boutique_id', 'boutique_name', 'customer_invoice_id', 'customer_invoice_item_id', 'product_id', 'name', 'quantity', 'unit_price', 'list_price', 'gross', 'discount', 'tax_rate', 'tax_inclusive', 'tax_amount', 'rule', 'base', 'rate', 'commission', 'net', 'issued_at', 'agreed_price', 'price_agreement_id', 'kind', 'piece_key', 'source', 'recipe_item_id', 'addon_id', 'parent_name', 'unit_quantity']
const never = (message: string) => (): never => {
  throw new LogicException(message)
}
on(CustomerInvoice, {
  updating: (x) => {
    if (x.getOriginal('status') === CustomerInvoice.DRAFT && R.int(x.getOriginal('loyalty_points')) > 0 && x.isDirty('customer_id'))
      throw new RuntimeException(F.__('على المسودّة نقاطُ ولاءٍ اختيرت من رصيد عميلها — لا يُغيَّر عميلُها. ألغِ المسودّة وأنشئ فاتورةً جديدة.'))
  },
})
on(Customer, { saved: async (x) => { if (R.t(R.prop(x, 'business_id'))) await ctx().db.query('delete from cache where key = $1', [`${cachePrefix()}customer-phone-review-ids:${R.prop(x, 'business_id')}`]) } })
on(CustomerInvoiceRevision, { updating: never('سجلُّ تعديل الفاتورة لا يُعدَّل — التعديلُ التالي سجلٌّ جديد.') })
on(CustomerDebitNote, { updating: never('الإشعار المدين لا يُعدَّل بعد صدوره — التصحيحُ مستندٌ جديد.') })
on(FinancialCorrection, {})
on(CustomerCreditNoteOrder, { updating: () => { throw new LogicException(F.__('تسميةُ طلب الإشعار سجلُّ تدقيق — لا تُعدَّل.')) } })
on(BoutiqueInvoiceLine, {
  updating: (x) => {
    if (Object.keys(x.dirty()).some((k) => SNAPSHOT.includes(k)) || (x.isDirty('accrued_on') && x.getRawOriginal('accrued_on') !== null)) throw new LogicException('لقطةُ مستحقّ البوتيك لا تُعدَّل بعد الإصدار.')
  },
})
on(Setting, {}) // ‎MarketingSettings::forget‎: ذاكرةُ العمليّة وحدها
on(PlatformDocument, {
  updating: (x) => {
    if (R.prop(x, 'kind') === null || x.getOriginal('status') !== PlatformDocument.SIGNED) return
    if (Object.keys(x.dirty()).some((k) => !MAY_CHANGE.includes(k))) throw new LogicException(F.__('الاتفاقية الموقّعة لا تُعدَّل ولا تُلغى — التغيير اللاحق بملحقٍ مستقل.'))
  },
})
on(Business, {
  saving: (x) => {
    if (!x.exists || x.isDirty('plan_id') || x.isDirty('sector_id')) throw new Error('C6: ‎Business‎ بباقةٍ أو قطاعٍ جديد لا يكتبه هذا القسم')
  },
})
