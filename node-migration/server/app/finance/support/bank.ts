/** C7 — App\Support\Bank وقراءاتُ الكشف في Demo (bankAccount / bankStatement / bankLines / reconciliationSummary) */
import { NOT_PAYMOB } from './paymob_bank.js'
import { BANK_MATCH, enabled } from './paymob_refunds.js'
import { num, type Row } from '../../console/ctx.js'
import { now, parse } from '../../console/clock.js'
import { account, bankLeaf, booksClosedThrough, post, postable, filedThrough } from '../../console/support/ledger.js'
import { round3 } from '../../t3/money.js'
import type { X } from '../core.js'
import { balanceOf, balancesFor, liveEntriesFor, reverse } from './ledger.js'

export const BANK = 'App\\Models\\BankAccount'
export const OPENING = 'رصيد افتتاحي'
export const METHODS = ['بطاقة', 'تحويل بنكي']
export const MATCHED = 'مطابق'
export const UNMATCHED = 'غير مطابق'
const truthy = (s: string | null) => s !== null && s !== '' && s !== '0'

/** BankAccount::displayName — substr بالبايت كما في PHP */
export function displayName(x: Pick<X, '__'>, a: Row): string {
  if (truthy(a.label)) return a.label
  if (truthy(a.bank_name)) return truthy(a.iban) ? `${a.bank_name} ••${Buffer.from(a.iban).subarray(-4).toString('utf8')}` : a.bank_name
  return truthy(a.account_name) ? a.account_name : x.__('حساب بنكي')
}
export const current = (x: X, bid: number) =>
  x.one('select * from bank_accounts where business_id = $1 order by is_primary desc, id asc limit 1', [bid])

/** Bank::total */
export async function total(x: X, bid: number): Promise<number> {
  const rows = await x.q('select account_id from bank_accounts where business_id = $1', [bid])
  const balances = await balancesFor(x, rows.map((r) => r.account_id))
  let sum = 0
  for (const r of rows) sum += balances.get(r.account_id) ?? 0
  const system = await x.one(`select * from accounts where business_id = $1 and system_key = 'bank' limit 1`, [bid])
  if (system && !rows.some((r) => r.account_id === system.id)) sum += await balanceOf(x, system)
  return round3(sum)
}
/** Bank::syncOpening — القيدُ الافتتاحيّ يطابق الحقل مبلغًا وتاريخًا: يُعكس القديمُ ويُرحَّل الجديد */
export async function syncOpening(x: X, a: Row, userId: number | null, dateMoved = false): Promise<void> {
  const wanted = round3(num(a.opening_balance))
  const leaf = await bankLeaf(x, a.business_id, a.id)
  if (!leaf) return
  const live = await liveEntriesFor(x, BANK, a.id)
  let sum = 0
  let inPlace = true
  for (const e of live) {
    const r = (await x.one('select count(*) as n, coalesce(sum(debit), 0) as d, coalesce(sum(credit), 0) as c from journal_lines where journal_entry_id = $1 and account_id = $2', [e.id, leaf.id]))!
    sum += num(r.d) - num(r.c)
    if (Number(r.n) === 0) inPlace = false
  }
  if (inPlace && !dateMoved && Math.abs(round3(sum) - wanted) < 0.0005) return
  await x.tx(async () => {
    // العكسُ بيوم القيد الذي يعكسه، أو أوّلَ يومٍ مفتوحٍ إن أُقفلت فترتُه: فلا تقرأ ميزانيةُ يومٍ بينهما الافتتاحيَّ مرّتين
    const ends = [await booksClosedThrough(x, a.business_id), await filedThrough(x, a.business_id)].filter((d) => d !== null)
    const closed = ends.length ? ends.reduce((p, q) => (q > p ? q : p)) : null
    for (const e of live) {
      const on = parse(e.entry_date)
      const open = closed?.plus({ days: 1 }) ?? null
      await reverse(x, e.id, closed && on <= closed ? (open! < now() ? open : now()) : on, userId, x.__('تصحيح الرصيد الافتتاحي'))
    }
    if (Math.abs(wanted) < 0.0005) return
    const equity = await account(x, a.business_id, 'opening_balance_equity')
    if (!equity || !(await postable(x, equity))) return
    const [into, from] = wanted > 0 ? (['debit', 'credit'] as const) : (['credit', 'debit'] as const)
    await post(x, {
      bid: a.business_id,
      description: x.__('رصيد افتتاحي — ') + displayName(x, a),
      lines: [
        { account: leaf, [into]: Math.abs(wanted) },
        { account: equity, [from]: Math.abs(wanted) },
      ],
      date: parse(a.opening_date ?? a.created_at),
      source: OPENING,
      userId,
      from: { type: BANK, id: a.id, business_id: a.business_id },
    })
  })
}
/** Bank::beforeOpening — ما في الدفتر على الحساب قبل تاريخ رصيده الافتتاحيّ، وما سيقوله الدفترُ والكشفُ لو حُفظ */
export async function beforeOpening(x: X, bid: number, a: Row | null, opening: number, date: string | null): Promise<{ count: number; net: number; ledger: number; statement: number } | null> {
  // أوّلُ حسابٍ يأخذ ورقةَ «البنك» بما فيها
  const leaf =
    (a?.account_id && (await x.one('select id from accounts where id = $1', [a.account_id]))) ||
    ((await x.has('select 1 from bank_accounts where business_id = $1 and account_id is not null limit 1', [bid]))
      ? null
      : await x.one(`select id from accounts where business_id = $1 and system_key = 'bank' limit 1`, [bid]))
  if (!leaf || date === null) return null
  const from = `from journal_lines l join journal_entries e on e.id = l.journal_entry_id
    where e.business_id = $1 and l.account_id = $2 and (e.sourceable_type is null or e.sourceable_type != $3 or e.sourceable_id != $4)`
  const base = [bid, leaf.id, BANK, a?.id ?? 0]
  const before = (await x.one(`select count(*) as n, coalesce(sum(l.debit - l.credit), 0) as net ${from} and e.entry_date < $5`, [...base, date]))!
  if (Number(before.n) === 0) return null
  const all = num(await x.value(`select sum(l.debit - l.credit) ${from}`, base))
  const net = num(before.net)
  return { count: Number(before.n), net: round3(net), ledger: round3(opening + all), statement: round3(opening + all - net) }
}
/** BankAccountController::leafFor — ورقةُ الحساب في الشجرة: «البنك» لأوّل حساب، وأختٌ له لما بعده */
export async function leafFor(x: X, bid: number, a: Row, free: (code: string) => Promise<string>): Promise<Row> {
  const main = (await account(x, bid, 'bank'))!
  const taken = await x.has('select 1 from bank_accounts where business_id = $1 and id != $2 and account_id = $3 limit 1', [bid, a.id, main.id])
  if (!taken && !(await x.has('select 1 from accounts where parent_id = $1 limit 1', [main.id]))) return main
  const n = await x.count('select count(*) as n from bank_accounts where business_id = $1', [bid])
  return x.insert('accounts', {
    active: true,
    business_id: bid,
    parent_id: main.parent_id,
    code: await free(String((Number.parseInt(main.code, 10) || 0) + n * 10)),
    name: x.__('البنك: ') + displayName(x, a),
    type: 'أصل',
    normal_side: 'debit',
  })
}

/** Bank::transactions — شرطُ الحركات البنكيّة ومعاملاتُه */
export async function transactionsWhere(x: X, bid: number, accountId: number | null): Promise<{ where: string; values: unknown[] }> {
  const named = accountId !== null ? await x.one('select * from bank_accounts where business_id = $1 and id = $2 limit 1', [bid, accountId]) : null
  const opening = (named ?? (await current(x, bid)))?.opening_date ?? null
  const values: unknown[] = [bid, METHODS]
  let where = 'business_id = $1 and deleted_at is null and method = any($2)'
  if (enabled(BANK_MATCH, bid)) where += ` and ${NOT_PAYMOB}`
  if (accountId) where += ` and (bank_account_id = $${values.push(accountId)} or bank_account_id is null)`
  if (opening) where += ` and occurred_at >= $${values.push(opening + ' 00:00:00')}`
  return { where, values }
}
export const isDeposit = (t: Row): boolean =>
  t.kind === 'cash_to_bank' ? true : t.kind === 'bank_to_cash' ? false : t.type === 'دخل'

/** Bank::statementLeaf */
async function statementLeaf(x: X, bid: number, a: Row): Promise<Row | null> {
  const leaf = await bankLeaf(x, bid, a.id)
  if (leaf) return leaf
  if ((await current(x, bid))?.id !== a.id) return null
  return x.one(`select * from accounts where business_id = $1 and system_key = 'bank' limit 1`, [bid])
}
/** Bank::statement ثمّ Demo::bankStatement: «مدين» ما خرج من البنك و«دائن» ما دخله */
export async function statement(x: X, bid: number, a: Row) {
  const leaf = await statementLeaf(x, bid, a)
  const opening = num(a.opening_balance)
  const none = { opening, rows: [], closing: round3(opening), before_opening: { count: 0, net: 0 }, ledger_balance: 0 }
  if (!leaf) return none
  const from = `from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id
    where e.business_id = $1 and a.business_id = $1 and e.posted = true and l.account_id = $2`
  const notOpening = `and (e.sourceable_type is null or e.sourceable_type != $3 or e.sourceable_id != $4)`
  const base = [bid, leaf.id, BANK, a.id]
  const before = a.opening_date
    ? await x.one(`select count(*) as n, coalesce(sum(l.debit - l.credit), 0) as net ${from} ${notOpening} and e.entry_date < $5`, [...base, a.opening_date])
    : null
  const lines = await x.q(
    `select l.id, l.debit, l.credit, e.number, e.entry_date, e.description, e.source ${from} ${notOpening} ${a.opening_date ? 'and e.entry_date >= $5' : ''} order by e.entry_date asc, e.id asc, l.id asc`,
    a.opening_date ? [...base, a.opening_date] : base
  )
  let running = opening
  const rows = lines.map((l) => {
    const into = round3(num(l.debit))
    const out = round3(num(l.credit))
    running += into - out
    return { id: l.id, reference: l.number, date: l.entry_date, description: l.description, source: l.source, debit: out, credit: into, balance: round3(running) }
  })
  return {
    opening,
    rows,
    closing: round3(running),
    before_opening: { count: Number(before?.n ?? 0), net: round3(num(before?.net)) },
    ledger_balance: round3(num(await x.value(`select sum(l.debit - l.credit) ${from}`, [bid, leaf.id]))),
  }
}

const mine = `business_id = $1 and (bank_account_id = $2 or bank_account_id is null)`
/** Demo::bankLines — بترتيب التاريخ وحده (تعادلُه بترتيب القاعدة، LARAVEL-DIFFERENCES ج٧) */
export async function lines(x: X, bid: number, accountId: number) {
  const rows = await x.q(`select * from bank_statement_lines where ${mine} order by date asc`, [bid, accountId])
  const refs = new Map((await x.q('select id, reference from transactions where id = any($1) and deleted_at is null', [rows.map((l) => l.transaction_id).filter((i) => i !== null)])).map((t) => [t.id, t.reference]))
  return rows.map((l) => ({
    id: l.id,
    date: l.date ?? '—',
    description: truthy(l.description) ? l.description : '—',
    reference: truthy(l.reference) ? l.reference : '—',
    amount: num(l.amount),
    status: l.match_status,
    matched: l.match_status === MATCHED,
    transaction: refs.get(l.transaction_id) ?? null,
  }))
}
/** Demo::reconciliationSummary */
export async function reconciliation(x: X, bid: number, accountId: number) {
  const rows = await x.q(`select transaction_id, match_status, date, amount from bank_statement_lines where ${mine} order by date asc`, [bid, accountId])
  const matched = rows.filter((l) => l.match_status === MATCHED).length
  let missing = 0
  if (rows.length) {
    const { where, values } = await transactionsWhere(x, bid, accountId)
    const held = rows.map((l) => l.transaction_id).filter((i) => i !== null)
    const p = (v: unknown) => `$${values.push(v)}`
    missing = await x.count(
      `select count(*) as n from transactions where ${where}${held.length ? ` and id != all(${p(held)})` : ''} and occurred_at between ${p(rows[0].date + ' 00:00:00')} and ${p(rows.at(-1)!.date + ' 23:59:59')}`,
      values as any[]
    )
  }
  let sum = 0
  for (const l of rows) sum += num(l.amount)
  return { lines: rows.length, matched, unmatched_bank: rows.length - matched, unmatched_system: missing, bank_total: round3(sum) }
}
