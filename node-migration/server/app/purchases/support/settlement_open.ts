/** C11 — SupplierSettlements::openFor: تسويةُ شهر السند المفتوحة، أو تكميليّةٌ تُفتح له */
import { K } from '../constants.js'
import { Refused, type Row, type Tx } from '../ctx.js'

export async function openFor(x: Tx, invoice: Row): Promise<Row> {
  const month = String(invoice.issued_at).slice(0, 7)
  for (let attempt = 0; attempt < 3; attempt++) {
    const latest = await x.one('select * from supplier_settlements where business_id = $1 and month = $2 order by sequence desc limit 1 for update', [x.bid, month])
    if (latest && latest.status === K.SETTLEMENTS.OPEN) return latest
    try {
      return await x.tx(() =>
        x.insert('supplier_settlements', { business_id: x.bid, month, sequence: latest ? Number(latest.sequence) + 1 : 1, status: K.SETTLEMENTS.OPEN })
      )
    } catch (e) {
      if ((e as { code?: string }).code !== '23505') throw e // Contention::attempt: سبقنا إليها غيرُنا
    }
  }
  throw new Refused(x.__('تعذّر فتح تسوية هذا الشهر — أعد المحاولة.'))
}
