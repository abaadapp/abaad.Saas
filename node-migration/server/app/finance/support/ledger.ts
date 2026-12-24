/** C7 — ما لم يُنقل من App\Support\Ledger: الأرصدةُ وميزانُ المراجعة. الترحيلُ والعكسُ من console/support */
import { num, type Row } from '../../console/ctx.js'
import { addDays, parse, type DateTime } from '../../console/clock.js'
import { ensureSystemAccounts, post, account } from '../../console/support/ledger.js'
import { round3 } from '../../t3/money.js'
import type { X } from '../core.js'

export const cut = (s: string, n: number) => [...s].slice(0, Math.max(0, n)).join('')
/** Books::liveEntriesFor */
export const liveEntriesFor = (x: X, type: string, id: number): Promise<Row[]> =>
  x.q(
    `select * from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reversed_at is null and reverses_id is null${type === 'App\\Models\\Order' ? ` and source <> 'حصة بوتيك يوم البيع'` : ''} order by id`,
    [type, id]
  )

const signed = (side: string, d: unknown, c: unknown) => (side === 'credit' ? -(num(d) - num(c)) : num(d) - num(c))
/** Account::balancesFor — رقمُ الحساب ← رصيدُه بجهته الطبيعيّة */
export async function balancesFor(x: X, accountIds: (number | null)[]): Promise<Map<number, number>> {
  const ids = [...new Set(accountIds.filter((i): i is number => i !== null))]
  if (!ids.length) return new Map()
  const rows = await x.q(
    `select a.id, a.normal_side, coalesce(sum(l.debit), 0) as d, coalesce(sum(l.credit), 0) as c from accounts a left join journal_lines l on l.account_id = a.id where a.id = any($1) group by a.id, a.normal_side`,
    [ids]
  )
  return new Map(rows.map((r) => [Number(r.id), round3(signed(r.normal_side, r.d, r.c))]))
}
/** Account::balance بلا تقريب، ثمّ round(…, 3) عند من يقرؤها كذلك */
export async function balanceOf(x: X, a: Row): Promise<number> {
  const r = (await x.one('select coalesce(sum(debit), 0) as d, coalesce(sum(credit), 0) as c from journal_lines where account_id = $1', [a.id]))!
  return signed(a.normal_side, r.d, r.c)
}
/** Ledger::balance */
export async function balance(x: X, bid: number, key: string, through: DateTime | null = null): Promise<number> {
  const a = await account(x, bid, key)
  if (!a) return 0
  const r = (await x.one(
    `select coalesce(sum(l.debit), 0) as d, coalesce(sum(l.credit), 0) as c from journal_lines l${through ? ' join journal_entries e on e.id = l.journal_entry_id' : ''} where l.account_id = $1${through ? ' and e.entry_date < $2' : ''}`,
    through ? [a.id, addDays(through, 1).toFormat('yyyy-MM-dd')] : [a.id]
  ))!
  return round3(signed(a.normal_side, r.d, r.c))
}

export type Trial = {
  accounts: { id: number; code: string; name: string; type: string; debit: number; credit: number; balance: number }[]
  total_debit: number
  total_credit: number
  balanced: boolean
}
/** Ledger::trialBalance — وحسابٌ كلُّ سطوره بعد التاريخ يسقط من القائمة كما في Laravel */
export async function trialBalance(x: X, bid: number, through: DateTime | null = null): Promise<Trial> {
  const rows = await x.q(
    `select a.id, a.code, a.name, a.type, a.normal_side, coalesce(sum(l.debit),0) as debit, coalesce(sum(l.credit),0) as credit
       from accounts a left join journal_lines l on l.account_id = a.id
       ${through ? 'left join journal_entries e on e.id = l.journal_entry_id' : ''}
      where a.business_id = $1 ${through ? 'and (e.id is null or e.entry_date < $2)' : ''}
      group by a.id, a.code, a.name, a.type, a.normal_side order by a.code asc`,
    through ? [bid, addDays(through, 1).toFormat('yyyy-MM-dd')] : [bid]
  )
  let d = 0
  let c = 0
  const accounts = rows.map((r) => {
    d += num(r.debit)
    c += num(r.credit)
    return {
      id: Number(r.id),
      code: r.code as string,
      name: r.name as string,
      type: r.type as string,
      debit: round3(num(r.debit)),
      credit: round3(num(r.credit)),
      balance: round3(signed(r.normal_side, r.debit, r.credit)),
    }
  })
  return { accounts, total_debit: round3(d), total_credit: round3(c), balanced: Math.abs(d - c) < 0.0005 }
}
export { reverse } from '../../console/support/ledger_reverse.js'
export { account, ensureSystemAccounts, parse, post }
/** أوّلُ رمزٍ حرّ: ‎1210 ثمّ 1210-1‎ */
export async function freeCode(x: X, bid: number, wanted: string): Promise<string> {
  let code = wanted
  for (let n = 1; await x.has('select 1 from accounts where business_id = $1 and code = $2 limit 1', [bid, code]); n++) code = `${wanted}-${n}`
  return code
}
