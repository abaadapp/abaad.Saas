/**
 * C3 — دفتر الأستاذ كما في App\Support\Ledger وBooksPeriod وBank، بساعة الأمر (clock.ts) لا بساعة القاعدة.
 * نسخة t3/t3d من الترحيل تختم بـnow() في SQL وترفض حالاتٍ لم تُنقل هناك (بنك، بوتيك)؛ وأمرُ الاستدراك يلقى الحالاتِ كلَّها فلزمته النسخةُ الكاملة.
 */
import { type Ctx, type Row, num } from '../ctx.js'
import { type DateTime, day, now, parse, stamp } from '../clock.js'
import { amount3, round3 } from '../../t3/money.js'
import { DEFAULT_CHART } from './chart.js'

/** App\Exceptions\LedgerRefused — رفضٌ محاسبيّ مفهوم (وما عداه عطب) */
export class LedgerRefused extends Error {}
export class ClosedPeriod extends LedgerRefused {}
export type Line = { account: string | Row; debit?: number; credit?: number; memo?: string | null }
export type Source = { type: string; id: number; business_id: number | null }

const setting = async (x: Ctx, bid: number, key: string): Promise<string | null> => (await x.one('select value from settings where business_id = $1 and key = $2 limit 1', [bid, key]))?.value ?? null
const truthy = (v: string | null) => v !== null && v !== '' && v !== '0'
const endOf = async (x: Ctx, bid: number, key: string) => { const v = await setting(x, bid, key); return truthy(v) ? parse(v!).endOf('day') : null }
export const booksClosedThrough = (x: Ctx, bid: number) => endOf(x, bid, 'books_closed_through')
export const filedThrough = (x: Ctx, bid: number) => endOf(x, bid, 'vat_filed_through')

/** BooksPeriod::assertOpen */
export async function assertOpen(x: Ctx, bid: number, date: DateTime): Promise<void> {
  const books = await booksClosedThrough(x, bid); const filed = await filedThrough(x, bid)
  const byVat = filed !== null && (books === null || filed >= books)
  const closed = byVat ? filed : books
  if (closed === null || day(date) > day(closed)) return
  throw new ClosedPeriod(x.__(byVat
    ? 'قُدِّم إقرارُ الضريبة حتى :through، فلا يُكتب قيدٌ بتاريخ :date. اختر تاريخًا بعد :through.'
    : 'الدفاتر مقفلة حتى :through، فلا يُكتب قيدٌ بتاريخ :date. اختر تاريخًا بعده، أو يُعيد صاحبُ النشاط فتحَ الفترة من الإعدادات.', { through: day(closed), date: day(date) }))
}
/** BooksPeriod::openOr — شهرٌ مقفل ⇒ اليوم */
export async function openOr(x: Ctx, bid: number, date: DateTime): Promise<DateTime> {
  const all = [await booksClosedThrough(x, bid), await filedThrough(x, bid)].filter((d) => d !== null)
  const closed = all.length ? all.reduce((a, b) => (b > a ? b : a)) : null
  return closed && date <= closed ? now() : date
}
/** BooksPeriod::fit بلا ذيل */
export const fit = (s: string, max = 255) => [...s].slice(0, max).join('')

async function createAccount(x: Ctx, bid: number, parentId: number | null, [code, name, type, side, key]: readonly (string | null)[]) {
  return x.insert('accounts', { active: true, business_id: bid, ...(parentId === null ? {} : { parent_id: parentId }), code, name, type, normal_side: side, system_key: key })
}
/** Ledger::ensureSystemAccounts — شجرةٌ كاملة لمن لا شجرةَ له، والناقصُ وحدَه لمن له */
export async function ensureSystemAccounts(x: Ctx, bid: number): Promise<void> {
  const have = await x.q('select system_key from accounts where business_id = $1', [bid])
  if (!have.length) {
    await x.tx(async () => {
      for (const [code, name, type, side, key, children] of DEFAULT_CHART) {
        const parent = await createAccount(x, bid, null, [code, name, type, side, key])
        for (const c of children) await createAccount(x, bid, Number(parent.id), c)
      }
    })
    return
  }
  const existing = new Set(have.map((r) => r.system_key))
  for (const [code, name, type, side, key, children] of DEFAULT_CHART) for (const [ccode, cname, ctype, cside, ckey] of children) {
    if (existing.has(ckey)) continue
    const parent = (await x.one('select id from accounts where business_id = $1 and code = $2 limit 1', [bid, code])) ?? (await createAccount(x, bid, null, [code, name, type, side, key]))
    let free = ccode
    for (let n = 1; await x.one('select 1 from accounts where business_id = $1 and code = $2 limit 1', [bid, free]); n++) free = `${ccode}-${n}`
    await createAccount(x, bid, Number(parent.id), [free, cname, ctype, cside, ckey])
  }
}
/** Ledger::account */
export async function account(x: Ctx, bid: number, key: string): Promise<Row | null> {
  const find = () => x.one('select * from accounts where business_id = $1 and system_key = $2 limit 1', [bid, key])
  const a = await find()
  if (a) return a
  await ensureSystemAccounts(x, bid)
  return find()
}
/** Account::isPostable */
export const postable = async (x: Ctx, a: Row) => a.active && !(await x.one('select 1 from accounts where parent_id = $1 limit 1', [a.id]))
/** Bank::leaf — حسابُ البنك المسمّى، أو الرئيسيّ؛ null حين لا بنكَ أو لا يقبل قيدًا */
export async function bankLeaf(x: Ctx, bid: number, bankAccountId: number | null = null): Promise<Row | null> {
  const b = bankAccountId !== null
    ? await x.one('select account_id from bank_accounts where business_id = $1 and id = $2 limit 1', [bid, bankAccountId])
    : await x.one('select account_id from bank_accounts where business_id = $1 order by is_primary desc, id asc limit 1', [bid])
  if (!b?.account_id) return null
  const leaf = await x.one('select * from accounts where id = $1', [b.account_id])
  return leaf && (await postable(x, leaf)) ? leaf : null
}
/** JournalEntry::nextNumber — تحت قفل المتجر؛ (int) لما بعد «JV-» */
async function nextNumber(x: Ctx, bid: number): Promise<string> {
  await x.q('select id from businesses where id = $1 for update', [bid])
  const r = await x.one(`select coalesce(max(coalesce(substring(number from '^JV-(\\d+)')::bigint, 0)), 0) as n from journal_entries where business_id = $1 and number like 'JV-%'`, [bid])
  return 'JV-' + String(Number(r!.n) + 1).padStart(6, '0')
}

/** Ledger::post — قيدٌ متوازنٌ مُرحَّل، أو رفضٌ لا يترك أثرًا */
export async function post(x: Ctx, a: { bid: number; description: string; lines: Line[]; date?: DateTime | null; source: string; branchId?: number | null; userId?: number | null; from?: Source | null; unwinding?: boolean }): Promise<Row> {
  if (a.lines.length < 2) throw new LedgerRefused(x.__('القيد يحتاج سطرين على الأقل: مدين ودائن'))
  if (a.from && a.from.business_id !== a.bid) throw new Error(x.__('مرجعُ هذا القيد لا يتبع هذا النشاط، فلم يُكتب القيد.'))
  return x.tx(async () => {
    await x.q('select id from businesses where id = $1 for update', [a.bid])
    const at = a.date ?? now()
    await assertOpen(x, a.bid, at)
    const entry = await x.insert('journal_entries', {
      business_id: a.bid, branch_id: a.branchId ?? null, number: await nextNumber(x, a.bid), entry_date: day(at), description: a.description, source: a.source,
      sourceable_type: a.from?.type ?? null, sourceable_id: a.from?.id ?? null, created_by: a.userId ?? null,
    })
    const sides = new Map<number, string>()
    let d = 0, c = 0
    for (const l of a.lines) {
      const acc = typeof l.account !== 'string' ? l.account : l.account === 'bank' ? ((await bankLeaf(x, a.bid)) ?? (await account(x, a.bid, 'bank'))) : await account(x, a.bid, l.account)
      if (!acc) throw new LedgerRefused(x.__('حسابٌ غير موجود في الشجرة: :key', { key: String(l.account) }))
      if (!a.unwinding && !(await postable(x, acc))) throw new LedgerRefused(x.__('لا يُرحَّل إلى «:name»: حسابٌ مغلق أو له حسابات فرعية', { name: acc.name }))
      const debit = round3(l.debit ?? 0), credit = round3(l.credit ?? 0)
      if (debit > 0 === credit > 0) throw new LedgerRefused(x.__('كل سطر إمّا مدينٌ وإمّا دائن — لا كلاهما ولا واحدَ منهما'))
      const side = debit > 0 ? 'd' : 'c'
      if ((sides.get(Number(acc.id)) ?? side) !== side) throw new LedgerRefused(x.__('«:name» في طرفي القيد معًا — مدينًا ودائنًا: قيدٌ يُلغي نفسه ولا يحرّك رصيدًا.', { name: acc.name }))
      sides.set(Number(acc.id), side)
      const row = await x.insert('journal_lines', { journal_entry_id: entry.id, account_id: acc.id, debit, credit, memo: l.memo ?? null })
      d += num(row.debit); c += num(row.credit)
    }
    if (Math.abs(d - c) >= 0.0005) throw new Error(x.__('القيد غير متوازن: المدين :d والدائن :c', { d: amount3(d), c: amount3(c) }))
    await x.q('update journal_entries set posted = true, posted_at = $2, updated_at = $2 where id = $1', [entry.id, stamp()])
    return entry
  })
}
/** Ledger::trialBalance — مجموعُ الطرفين وحدَه */
export async function trialTotals(x: Ctx, bid: number): Promise<{ debit: number; credit: number; balanced: boolean }> {
  let d = 0, c = 0
  for (const r of await x.q(`select coalesce(sum(l.debit), 0) as d, coalesce(sum(l.credit), 0) as c from accounts a left join journal_lines l on l.account_id = a.id where a.business_id = $1 group by a.id order by a.code`, [bid])) { d += num(r.d); c += num(r.c) }
  return { debit: round3(d), credit: round3(c), balanced: Math.abs(d - c) < 0.0005 }
}
