/** C7 — ما تقرؤه المستحقّاتُ من دفتر البوتيكات. سياساتُ البوتيك المحاسبيّة غيرُ متاحةٍ في السجلّ (AccountingPolicies)، فصفوفُها لا تُكتب:
 *  إن وُجدت لمتجرٍ رُفض الطلبُ بالاسم (501) ولا يُعرض رقمٌ ناقص. */
import { num } from '../../console/ctx.js'
import { NotPorted } from '../../t3/sale.js'
import { round3 } from '../../t3/money.js'
import type { X } from '../core.js'

/** BoutiqueReturns::unpaidReductions — رقمُ المصروف ← ما نقص من ورقته غير المدفوعة */
export async function unpaidReductions(x: X, bid: number, only: number[] | null = null): Promise<Map<number, number>> {
  const rows = await x.q(
    `select s.expense_id as id,
        (select coalesce(sum(r.amount), 0) from boutique_returns r where r.boutique_settlement_id = s.id and r.status = 'reduced') as notes,
        (select coalesce(sum(v.amount), 0) from boutique_return_recoveries v where v.boutique_settlement_id = s.id and v.kind = 'offset') as offsets
       from boutique_settlements s join expenses e on e.id = s.expense_id and e.deleted_at is null
      where s.business_id = $1 and e.business_id = $1 and e.status is not null and e.status != 'مدفوع'${only ? ' and e.id = any($2)' : ''}`,
    only ? [bid, only] : [bid]
  )
  return new Map(rows.map((r) => [Number(r.id), round3(num(r.notes) + num(r.offsets))] as const).filter(([, v]) => v > 0))
}
/** معلّقاتُ الأوراق وحصصُ يوم البيع: لا صفَّ لها ما دامت سياساتُها غيرَ متاحة */
export async function assertNoAccruals(x: X, bid: number): Promise<void> {
  if (
    await x.has(
      `select 1 where exists (select 1 from boutique_sheet_holds where business_id = $1) or exists (select 1 from boutique_invoice_lines where business_id = $1)
         or exists (select 1 from order_items i join orders o on o.id = i.order_id where o.business_id = $1 and i.boutique_accrued is not null)`,
      [bid]
    )
  )
    throw new NotPorted('boutique invoice dues / holds (policies not available in the registry)')
}
/** BoutiqueInvoiceDues::syncPayment — لا أثرَ له إلّا على فاتورةٍ فيها بندُ بوتيك بسياسةٍ منتظِرة */
export async function assertNoWaiting(x: X, paymentId: number): Promise<void> {
  if (
    await x.has(
      `select 1 from customer_payment_allocations a where a.customer_payment_id = $1 and (
          exists (select 1 from boutique_invoice_lines l where l.customer_invoice_id = a.customer_invoice_id and l.voided_at is null)
          or exists (select 1 from customer_invoice_orders c join order_items i on i.order_id = c.order_id where c.customer_invoice_id = a.customer_invoice_id and i.boutique_policy is not null)
          or exists (select 1 from customer_invoice_orders c join boutique_component_dues d on d.order_id = c.order_id where c.customer_invoice_id = a.customer_invoice_id and d.waits = true)) limit 1`,
      [paymentId]
    )
  )
    throw new NotPorted('boutique dues waiting on this collection (policies not available in the registry)')
}
