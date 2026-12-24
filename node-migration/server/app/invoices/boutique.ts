/**
 * C6 — البوتيك والولاء على فواتير العملاء خلف سياساتٍ محاسبيّة غيرِ متاحةٍ في سجلّ main. البابُ المنقولُ بيد أُثبت لمتجرٍ لم يشغّل منها شيئًا؛
 * ومتجرٌ شغّل سياسةً، أو في فاتورته قطعةُ بوتيك، يُخدم بفعل Laravel المولَّد كاملًا (‎policied‎) لا بـ501.
 */
import { db } from '../t4/env.js'
import type { Ctx, Reply } from '../settings/http.js'
import type { LaravelRequest } from '../core/validation/index.js'
import type { Raw } from '../orders/gate.js'
import { NotPorted, type Books } from './kit.js'

/** يُرمى داخل المعاملة قبل أيّ أثر، فتُعاد وتُخدم بالمولَّد */
export class NeedsWhole extends NotPorted {}

export const holdsBoutique = async (x: Books, invoiceIds: number[]): Promise<boolean> =>
  !!(await x.one(
    `select 1 from boutique_invoice_lines where customer_invoice_id = any($1)
     union all select 1 from order_items i join customer_invoice_orders c on c.order_id = i.order_id where c.customer_invoice_id = any($1) and i.boutique_policy is not null
     union all select 1 from boutique_component_dues d join customer_invoice_orders c on c.order_id = d.order_id where c.customer_invoice_id = any($1) and d.waits = true limit 1`, [invoiceIds]))
export async function assertNoBoutique(x: Books, invoiceIds: number[]): Promise<void> {
  if (await holdsBoutique(x, invoiceIds)) throw new NeedsWhole('BoutiqueInvoiceDues (قطعُ بوتيكٍ على الفاتورة)')
}

type Worker = (c: Ctx, request: LaravelRequest) => Promise<Reply | Raw>
/** `boutique_line_rounding` وحدها متاحةٌ اليوم، ولا تمسّ فاتورةَ عميل */
const ruled = async (bid: number): Promise<boolean> =>
  (await db.query("select 1 from settings where business_id = $1 and key like 'accounting\\_policy.%' and key <> 'accounting_policy.boutique_line_rounding' and value is not null limit 1", [bid])).rows.length > 0
export const policied =
  (hand: Worker, whole: Worker): Worker =>
  async (c, request) => {
    if (await ruled(c.bid)) return whole(c, request)
    try {
      return await hand(c, request)
    } catch (e) {
      if (e instanceof NeedsWhole) return whole(c, request)
      throw e
    }
  }
