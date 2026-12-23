/** C7 — ما لم يُنقل من App\Support\Ledger: العكسُ والأرصدة وميزانُ المراجعة. الترحيلُ نفسه من C3 (console/support/ledger.ts) */
import { num, type Row } from '../../console/ctx.js'
import { addDays, now, parse, stamp, type DateTime } from '../../console/clock.js'
import { ensureSystemAccounts, LedgerRefused, post, account, type Line, type Source } from '../../console/support/ledger.js'
import { round3 } from '../../t3/money.js'
import { MODELS } from '../constants.js'
import type { X } from '../core.js'

export const cut = (s: string, n: number) => [...s].slice(0, Math.max(0, n)).join('')
const len = (s: string) => [...s].length

/** ‎$entry->sourceable‎: المستندُ كما تجده morphTo — المحذوفُ حذفًا ليّنًا لا يُوجد */
export async function sourceOf(x: X, type: string | null, id: number | null): Promise<Source | null> {
  if (type === null || id === null) return null
  const m = MODELS[type]
  if (!m) throw new Error(`Class "${type}" not found`)
  const row = await x.one(
    `select ${m.owned ? '"business_id"' : 'null as business_id'} from "${m.table}" where "id" = $1${m.soft ? ' and "deleted_at" is null' : ''}`,
    [id]
  )
  return row && { type, id: Number(id), business_id: row.business_id === null ? null : Number(row.business_id) }
}

async function linesOf(x: X, entryId: number): Promise<Row[]> {
  return x.q(
    `select l.debit as l_debit, l.credit as l_credit, l.memo as l_memo, a.* from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = $1 order by l.id`,
    [entryId]
  )
}
async function lockLive(x: X, id: number): Promise<Row | null> {
  const original = await x.one('select * from journal_entries where id = $1 limit 1 for update', [id])
  return original && original.reversed_at === null ? original : null
}
async function postReversal(x: X, original: Row, lines: Line[], date: DateTime, userId: number | null, reason: string | null): Promise<Row> {
  const tail = reason !== null && reason !== '' && reason !== '0' ? ' — ' + reason : ''
  const reversal = await post(x, {
    bid: Number(original.business_id),
    description: cut(cut(x.__('عكس: ') + original.description, 255 - len(tail)) + tail, 255),
    lines,
    date,
    source: cut(x.__('عكس ') + original.source, 30),
    branchId: original.branch_id,
    userId,
    from: await sourceOf(x, original.sourceable_type, original.sourceable_id),
    unwinding: true,
  })
  await x.q('update journal_entries set reverses_id = $2, updated_at = $3 where id = $1', [reversal.id, original.id, stamp()])
  await x.q('update journal_entries set reversed_at = $2, updated_at = $2 where id = $1', [original.id, stamp()])
  return reversal
}
/** Ledger::reverse — قيدٌ يقلب الأطراف، أو null لما عُكس أصلًا */
export function reverse(x: X, entryId: number, date: DateTime | null, userId: number | null, reason: string | null): Promise<Row | null> {
  return x.tx(async () => {
    const original = await lockLive(x, entryId)
    if (!original) return null
    const lines = (await linesOf(x, entryId)).map((l) => ({ account: l, debit: num(l.l_credit), credit: num(l.l_debit), memo: l.l_memo }))
    if (lines.length < 2) return null
    return postReversal(x, original, lines, date ?? now(), userId, reason)
  })
}
/** Ledger::reversePartly */
export function reversePartly(x: X, entryId: number, less: Record<string, number>, userId: number | null, reason: string | null): Promise<Row | null> {
  return x.tx(async () => {
    const original = await lockLive(x, entryId)
    if (!original) return null
    const left = new Map(Object.entries(less))
    const lines: Line[] = []
    for (const l of await linesOf(x, entryId)) {
      const side = { debit: num(l.l_credit), credit: num(l.l_debit) }
      const key = l.system_key ?? ''
      const minus = left.get(key)
      if (minus !== undefined && minus > 0) {
        const s = side.debit > 0 ? 'debit' : 'credit'
        if (side[s] + 0.0005 < minus) throw new LedgerRefused(x.__('لا يُعكس القيد جزئيًّا: سطرُ :account أصغر من المنقوص.', { account: l.name }))
        side[s] = round3(side[s] - minus)
        left.delete(key)
      }
      if (side.debit > 0.0005 || side.credit > 0.0005) lines.push({ account: l, ...side, memo: l.l_memo })
    }
    if (left.size) throw new LedgerRefused(x.__('لا يُعكس القيد جزئيًّا: لا سطرَ لحساب :account.', { account: [...left.keys()].join('،') }))
    if (lines.length < 2) throw new LedgerRefused(x.__('لا يُعكس القيد جزئيًّا: لا يبقى منه سطران بعد المنقوص.'))
    return postReversal(x, original, lines, now(), userId, reason)
  })
}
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
export { account, ensureSystemAccounts, parse, post }
/** أوّلُ رمزٍ حرّ: ‎1210 ثمّ 1210-1‎ */
export async function freeCode(x: X, bid: number, wanted: string): Promise<string> {
  let code = wanted
  for (let n = 1; await x.has('select 1 from accounts where business_id = $1 and code = $2 limit 1', [bid, code]); n++) code = `${wanted}-${n}`
  return code
}
