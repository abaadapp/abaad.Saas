/**
 * C6 — البوتيك على فواتير العملاء. سياساتُه كلُّها (`boutique_invoice_dues`، `boutique_invoice_pieces`، `boutique_agreed_price`) غيرُ متاحةٍ في سجلّ main،
 * فلا يُكتب سطرُ بوتيكٍ على فاتورة. متجرٌ فيه سطرٌ من قبلُ لا يُمسّ هنا: يُردّ 501 داخل المعاملة فلا يبقى أثر.
 */
import { NotPorted, type Books } from './kit.js'

export async function assertNoBoutique(x: Books, invoiceIds: number[]): Promise<void> {
  const held = await x.one(
    `select 1 from boutique_invoice_lines where customer_invoice_id = any($1)
     union all select 1 from order_items i join customer_invoice_orders c on c.order_id = i.order_id where c.customer_invoice_id = any($1) and i.boutique_policy is not null
     union all select 1 from boutique_component_dues d join customer_invoice_orders c on c.order_id = d.order_id where c.customer_invoice_id = any($1) and d.waits = true limit 1`, [invoiceIds])
  if (held) throw new NotPorted('BoutiqueInvoiceDues (قطعُ بوتيكٍ على الفاتورة)')
}
