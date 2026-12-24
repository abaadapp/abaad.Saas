/** C11 — ما ينقص دفترَ C3 لهذا القسم: Ledger::reverse. والباقي (post، account، bankLeaf، assertOpen) منه */
import { fit, post, type Line } from '../../console/support/ledger.js'
import { now, parse, stamp, type DateTime } from '../../console/clock.js'
import { num } from '../../console/ctx.js'
import type { Row, Tx } from '../ctx.js'

export const INVOICE = 'App\\Models\\SupplierInvoice'
export const NOTE = 'App\\Models\\GoodsReceiptNote'
export const ORDER = 'App\\Models\\PurchaseOrder'
export const EXPENSE = 'App\\Models\\Expense'
const TABLES: Record<string, string> = { [INVOICE]: 'supplier_invoices', [NOTE]: 'goods_receipt_notes', [ORDER]: 'purchase_orders', [EXPENSE]: 'expenses' }

/** قيدٌ يقلب أطرافَ الأصل؛ null إن عُكس من قبل أو لم يكن له سطران */
export async function reverse(x: Tx, entryId: number, date: DateTime | null, userId: number | null, reason: string | null): Promise<Row | null> {
  return x.tx(async () => {
    const original = await x.one('select * from journal_entries where id = $1 for update', [entryId])
    if (!original || original.reversed_at !== null) return null
    const lines: Line[] = []
    for (const l of await x.q('select * from journal_lines where journal_entry_id = $1 order by id', [entryId])) {
      const account = await x.one('select * from accounts where id = $1', [l.account_id])
      lines.push({ account: account!, debit: num(l.credit), credit: num(l.debit), memo: l.memo })
    }
    if (lines.length < 2) return null
    const tail = reason && reason !== '0' ? ' — ' + reason : ''
    // المستندُ الذي حُذف لا يُحمل على العكس (`$original->sourceable` يصير null)
    const table = TABLES[original.sourceable_type ?? '']
    const doc = table ? await x.one(`select id, business_id from ${table} where id = $1${table === 'expenses' ? ' and deleted_at is null' : ''}`, [original.sourceable_id]) : null
    const reversal = await post(x, {
      bid: Number(original.business_id),
      description: fit(fit(x.__('عكس: ') + original.description, Math.max(0, 255 - [...tail].length)) + tail),
      lines,
      date: date ?? now(),
      source: fit(x.__('عكس ') + original.source, 30),
      branchId: original.branch_id,
      userId,
      from: doc && { type: original.sourceable_type, id: Number(doc.id), business_id: Number(doc.business_id) },
      unwinding: true,
    })
    await x.q('update journal_entries set reverses_id = $2, updated_at = $3 where id = $1', [reversal.id, original.id, stamp()])
    await x.q('update journal_entries set reversed_at = $2, updated_at = $2 where id = $1', [original.id, stamp()])
    return reversal
  })
}
export { parse }
