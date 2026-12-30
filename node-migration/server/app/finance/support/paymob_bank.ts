/**
 * صافي تسوية Paymob وسطرُ كشف البنك. التحويلُ يصل مجمّعًا، فلا يُبحث في الكشف عن مبلغ كلّ بيعةٍ ببطاقة، بل عن صافي التسوية (وخصمٌ مباشرٌ صافيه سالب).
 * المطابقةُ لا تكتب قيدًا، والفرقُ يُعرض بمبلغه ولا يُسوّى من تلقاء نفسه.
 */
import { num, type Ctx, type Row } from '../../console/ctx.js'
import { round3 } from '../../t3/money.js'

/** بيعاتُ الموقع التي يحمل Paymob مالَها: ليست حركاتِ بنك. SQL على `transactions` */
export const NOT_PAYMOB = `not (kind in ('web_sale', 'order_refund') and method = 'بطاقة' and order_id in (select i.order_id from store_payment_intents i where i.business_id = $1 and i.status = 'paid' and i.order_id is not null))`

/** ما يُبحث عنه في كشف هذا الحساب: مرحَّلةٌ صافيها ليس صفرًا؛ وما بلا حسابٍ مسمّى للرئيسيّ */
export const expected = (x: Ctx, bid: number, accountId: number | null, primary: boolean): Promise<Row[]> =>
  x.q(`select id, reference, net as amount, settled_on as date from paymob_settlements where business_id = $1 and status = 'posted' and net <> 0 and (bank_account_id = $2${primary || accountId === null ? ' or bank_account_id is null' : ''}) order by id`, [bid, accountId])

export type Line = { state: 'matched' | 'differs' | 'absent'; date: string | null; amount: number | null; difference: number }
/** لكلّ تسوية: سطرُها، أو سطرٌ بمرجعها ومبلغٍ آخر، أو «لم يظهر» حين يغطّي الكشفُ يومَها. وغيابُ الكشف لا يُقال عنه شيء */
export async function matches(x: Ctx, bid: number, settlements: Row[]): Promise<Map<number, Line>> {
  const out = new Map<number, Line>(), lines = await x.q('select * from bank_statement_lines where business_id = $1 order by date, id', [bid])
  if (!lines.length) return out
  const until = String(lines.at(-1)!.date), mine = new Map(lines.filter((l) => l.paymob_settlement_id !== null).map((l) => [Number(l.paymob_settlement_id), l]))
  for (const s of settlements) {
    if (s.status !== 'posted' || num(s.net) === 0) continue
    const l = mine.get(Number(s.id)), say = (state: Line['state'], r: Row | null) => out.set(Number(s.id), { state, date: r?.date ?? null, amount: r ? num(r.amount) : null, difference: r ? round3(num(r.amount) - num(s.net)) : 0 })
    if (l) { say('matched', l); continue }
    const same = s.reference ? lines.find((r) => r.transaction_id === null && r.paymob_settlement_id === null && String(r.reference ?? '').trim() === String(s.reference).trim() && num(r.amount) >= 0 === num(s.net) >= 0) : undefined
    if (same) say('differs', same)
    else if (String(s.settled_on).slice(0, 10) <= until) say('absent', null)
  }
  return out
}
