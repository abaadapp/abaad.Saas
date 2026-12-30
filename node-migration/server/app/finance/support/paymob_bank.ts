/**
 * صافي تسوية Paymob وسطرُ كشف البنك. التحويلُ يصل مجمّعًا، فلا يُبحث في الكشف عن مبلغ كلّ بيعةٍ ببطاقة، بل عن صافي التسوية (وخصمٌ مباشرٌ صافيه سالب).
 * المطابقةُ لا تكتب قيدًا، والفرقُ يُعرض بمبلغه ولا يُسوّى من تلقاء نفسه.
 */
import { num, type Ctx, type Row } from '../../console/ctx.js'
import { round3 } from '../../t3/money.js'

/** بيعاتُ الموقع التي يحمل Paymob مالَها: ليست حركاتِ بنك. SQL على `transactions` */
export const NOT_PAYMOB = `not (coalesce(kind, '') in ('web_sale', 'order_refund') and coalesce(method, '') = 'بطاقة' and order_id is not null and order_id in (select i.order_id from store_payment_intents i where i.business_id = $1 and i.status = 'paid' and i.order_id is not null))`

/** ما يُبحث عنه في كشف هذا الحساب: مرحَّلةٌ صافيها ليس صفرًا؛ وما بلا حسابٍ مسمّى للرئيسيّ */
export const expected = (x: Ctx, bid: number, accountId: number | null, primary: boolean): Promise<Row[]> =>
  x.q(`select id, reference, net as amount, settled_on as date from paymob_settlements where business_id = $1 and status = 'posted' and net <> 0 and (bank_account_id = $2${primary || accountId === null ? ' or bank_account_id is null' : ''}) order by id`, [bid, accountId])

export type Line = { state: 'matched' | 'differs' | 'absent'; date: string | null; amount: number | null; difference: number }
/** لكلّ تسوية: سطرُها، أو سطرٌ بمرجعها ومبلغٍ آخر، أو «لم يظهر» حين يغطّي كشفُ حسابها يومَها بطرفيه. وما خرج عن الكشف لا يُقال عنه شيء */
export async function matches(x: Ctx, bid: number, settlements: Row[]): Promise<Map<number, Line>> {
  const out = new Map<number, Line>(), all = await x.q('select * from bank_statement_lines where business_id = $1 order by date, id', [bid])
  if (!all.length) return out
  const primary = (await x.one('select id from bank_accounts where business_id = $1 and active = true and is_primary = true limit 1', [bid]))?.id ?? null
  const mine = new Map(all.filter((l) => l.paymob_settlement_id !== null && l.transaction_id === null && l.match_status === 'مطابق').map((l) => [Number(l.paymob_settlement_id), l]))
  for (const s of settlements) {
    if (s.status !== 'posted' || num(s.net) === 0) continue
    const say = (state: Line['state'], r: Row | null) => out.set(Number(s.id), { state, date: r?.date ?? null, amount: r ? num(r.amount) : null, difference: r ? round3(num(r.amount) - num(s.net)) : 0 })
    const l = mine.get(Number(s.id))
    if (l) { say('matched', l); continue }
    const account = s.bank_account_id ?? primary, lines = all.filter((r) => (r.bank_account_id ?? primary) === account), on = String(s.settled_on).slice(0, 10)
    const same = s.reference ? lines.find((r) => r.transaction_id === null && r.paymob_settlement_id === null && String(r.reference ?? '').trim() === String(s.reference).trim() && num(r.amount) >= 0 === num(s.net) >= 0) : undefined
    if (same) say('differs', same)
    else if (lines.length && on >= String(lines[0].date) && on <= String(lines.at(-1)!.date)) say('absent', null)
  }
  return out
}
