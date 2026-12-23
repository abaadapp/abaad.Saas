/** C6 — ‎StockLedger::move‎ بمصدرٍ مسمّى (المستند، ومعرّفه، والحدث) وتكلفةِ الوحدة ساعتَها. الرفُّ نفسُه من مكتبة T5 */
import * as T5 from '../t5/stock.js'
import { num, round3, type Books } from './kit.js'

export type Source = { type: string; id: number; event: string }
/** مكتبةُ T5 تكتب باتّصال pg */
const pgOf = (x: Books): any => ({ query: async (sql: string, values?: unknown[]) => { const { rows, count } = await x.exec(sql, values as any[]); return { rows, rowCount: count } } })
export const lockShelves = (x: Books, bid: number, ids: unknown[]): Promise<void> => T5.lockShelves(pgOf(x), bid, ids as number[])
export const ensureAllocated = (x: Books, bid: number, productId: number, quantity: number): Promise<void> => T5.ensureAllocated(pgOf(x), bid, productId, quantity)

export async function move(x: Books, o: { bid: number; branchId: number | null; deltas: Map<number, number>; type: string; employee: string | null; note: string | null; source: Source }): Promise<void> {
  const ids = [...o.deltas].filter(([, d]) => d !== 0).map(([id]) => id).sort((a, b) => a - b)
  if (!ids.length) return
  const products = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [o.bid, ids])).map((p) => [p.id, p]))
  for (const id of ids) {
    const p = products.get(id), delta = o.deltas.get(id)!
    if (!p || !(p.tracks_stock ?? true)) continue
    await ensureAllocated(x, o.bid, id, p.quantity)
    await x.q(`update products set quantity = quantity + $2, updated_at = ${T5.STAMP} where id = $1`, [id, delta])
    await T5.adjust(pgOf(x), o.bid, o.branchId, id, delta)
    await x.insert('inventory_movements', {
      business_id: o.bid, branch_id: o.branchId, product_id: id, product_name: p.name, sku: p.sku, type: o.type, quantity: (delta > 0 ? '+' : '') + delta,
      employee_name: o.employee, note: o.note, source_type: o.source.type, source_id: o.source.id, source_event: o.source.event, unit_cost: round3(num(p.cost)),
    })
  }
}
