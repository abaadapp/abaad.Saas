/**
 * C16 — App\Support\Ledger وBooksPeriod: الدفترُ دفترُ C3 (console/support/ledger.ts) ولا نسخةَ مولَّدةً منه هنا (قرارُ المالك 12-24، وعلى مثال C9 native/books.ts).
 * يُكتب على وصلة الطلب نفسِها وداخل معاملتها: ما يفتحه الدفترُ نقطةُ حفظٍ في معاملة الفاتورة، لا ‎begin/commit‎ يُثبّتها قبل أوانها.
 */
import type { PoolClient } from 'pg'
import { askClock, DateTime, APP_TZ, day, parse } from '../../../console/clock.js'
import { Ctx } from '../../../console/ctx.js'
import * as C3 from '../../../console/support/ledger.js'
import { trialBalance } from '../../../finance/support/ledger.js'
import { reverse } from '../../../console/support/ledger_reverse.js'
import { arr, call, fromJs, l, prop, s } from '../runtime/core.js'
import { Carbon } from '../runtime/carbon.js'
import { ctx, testNow } from '../runtime/ctx.js'
import { classOf, DB } from '../runtime/eloquent.js'
import { RuntimeException } from '../runtime/facades.js'
import { round } from '../runtime/lib.js'

// ساعةُ ‎setTestNow‎ في هذا الطلب ساعةُ الدفتر أيضًا (بذرُ متجرٍ تجريبيٍّ بتواريخ سنةٍ مضت)
askClock(() => { const at = testNow(); return at === null ? null : DateTime.fromISO(new Date(at).toISOString().slice(0, 23), { zone: APP_TZ }) })

/** ما يمسّه الدفتر من الجداول: يُسمع لختم المتجر الحيّ كما تسمع LiveStamp استعلاماته */
const WRITES = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?(\w+)/i
class Within extends Ctx {
  constructor() {
    super(ctx().db as unknown as PoolClient, ctx().locale, () => {})
  }
  async tx<T>(fn: () => Promise<T>): Promise<T> {
    return DB.transaction(fn)
  }
  async exec(text: string, values: any[] = []) {
    const r = await super.exec(text, values)
    const table = WRITES.exec(text)?.[1]
    if (table) ctx().wrote?.add(table.toLowerCase())
    return r
  }
}
export class LedgerRefused extends RuntimeException {
  static fqcn = 'App\\Exceptions\\LedgerRefused'
}
export class ClosedPeriod extends LedgerRefused {
  static fqcn = 'App\\Exceptions\\ClosedPeriod'
}
/** رفضُ الدفتر باسمه في Laravel، ليلتقطه من يلتقطه هناك */
const refusing = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work()
  } catch (e) {
    if (e instanceof C3.ClosedPeriod) throw new ClosedPeriod(e.message)
    if (e instanceof C3.LedgerRefused) throw new LedgerRefused(e.message)
    throw e
  }
}
const when = (date: any) => (date === null || date === undefined ? null : parse(s(call(date, 'toDateTimeString', []))))
/** الحسابُ باسمه في الشجرة، أو نموذجُه نفسُه */
const named = (a: any): string | Record<string, any> => (typeof a === 'string' ? a : { id: Number(prop(a, 'id')), name: prop(a, 'name'), active: Boolean(prop(a, 'active')) })
const int = (x: any) => (x === null || x === undefined ? null : Number(x))

export class Ledger {
  static fqcn = 'App\\Support\\Ledger'
  /** يعيد القيدَ نموذجًا: ‎Books‎ يربطه بحركته */
  static async post(bid: any, description: any, lines: any, date: any = null, source: any = 'يدوي', branchId: any = null, userId: any = null, from: any = null, unwinding: any = false): Promise<any> {
    const made = await refusing(() =>
      DB.transaction(async () => {
        const rows: C3.Line[] = arr(lines).vals().map((l: any) => ({ account: named(l.get('account')), debit: Number(l.get('debit') ?? 0), credit: Number(l.get('credit') ?? 0), memo: l.get('memo') ?? null }))
        return C3.post(new Within(), {
          bid: Number(bid), description: s(description), lines: rows, date: when(date), source: s(source), branchId: int(branchId), userId: int(userId), unwinding: Boolean(unwinding),
          from: from ? { type: (from.constructor as any).fqcn, id: Number(prop(from, 'id')), business_id: int(prop(from, 'business_id')) } : null,
        })
      })
    )
    return classOf('App\\Models\\JournalEntry').query().find(Number((made as any).id))
  }
  static async seedChart(bid: any): Promise<void> {
    const x = new Within()
    if (!(await x.one('select 1 from accounts where business_id = $1 limit 1', [Number(bid)]))) await C3.ensureSystemAccounts(x, Number(bid))
  }
  static async ensureSystemAccounts(bid: any): Promise<void> { await C3.ensureSystemAccounts(new Within(), Number(bid)) }
  static async account(bid: any, key: any): Promise<any> {
    const a = await C3.account(new Within(), Number(bid), s(key))
    return a && classOf('App\\Models\\Account').query().find(Number(a.id))
  }
  static async reverse(entry: any, date: any = null, userId: any = null, reason: any = null): Promise<any> {
    const made = await refusing(() => DB.transaction(() => reverse(new Within(), Number(prop(entry, 'id')), when(date), int(userId), reason === null ? null : s(reason))))
    return made && classOf('App\\Models\\JournalEntry').query().find(Number((made as any).id))
  }
  // ── قراءاتُ التقارير (‎postedLines‎ وما فوقها) كما في Laravel، بمنشئ الاستعلام نفسِه: ينادي بها جرسُ المتجر وملخّصُه (C13)
  static REVENUE_TYPE = 'إيراد'
  static EXPENSE_TYPE = 'مصروف'
  static postedLines(bid: any, start: any = null, end: any = null, branchId: any = null): any {
    let q: any = DB.table('journal_lines').join_('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id').join_('accounts', 'accounts.id', '=', 'journal_lines.account_id')
      .where('journal_entries.business_id', bid).where('accounts.business_id', bid).where('journal_entries.posted', true)
    if (start) q = q.where('journal_entries.entry_date', '>=', call(start, 'toDateString', []))
    if (end) q = q.where('journal_entries.entry_date', '<', call(end, 'toDateString', []))
    return branchId === null ? q : q.where('journal_entries.branch_id', branchId)
  }
  static consignedCostLines(bid: any, start: any = null, end: any = null, branchId: any = null): any { return Ledger.postedLines(bid, start, end, branchId).where('accounts.system_key', 'consigned_cogs') }
  static async operatingExpenses(bid: any, start: any = null, end: any = null, branchId: any = null): Promise<number> {
    const q = Ledger.postedLines(bid, start, end, branchId).where('accounts.type', Ledger.EXPENSE_TYPE).where((w: any) => w.whereNull('accounts.system_key').orWhereNotIn('accounts.system_key', l('cogs', 'consigned_cogs')))
    return round(Number((await q.sum(DB.raw('journal_lines.debit - journal_lines.credit'))) ?? 0), 3)
  }
  static async netRevenue(bid: any, start: any = null, end: any = null, branchId: any = null): Promise<number> {
    const q = Ledger.postedLines(bid, start, end, branchId).where('accounts.type', Ledger.REVENUE_TYPE)
    return round(Number((await q.sum(DB.raw('journal_lines.credit - journal_lines.debit'))) ?? 0), 3)
  }
  static async balance(bid: any, key: any, through: any = null): Promise<number> {
    const x = new Within(), a = await C3.account(x, Number(bid), s(key))
    if (!a) return 0
    const until = through ? day(when(through)!.plus({ days: 1 })) : null
    const sums = (await x.one(`select coalesce(sum(l.debit), 0) d, coalesce(sum(l.credit), 0) c from journal_lines l ${until ? 'join journal_entries e on e.id = l.journal_entry_id' : ''} where l.account_id = $1 ${until ? 'and e.entry_date < $2' : ''}`, until ? [a.id, until] : [a.id]))!
    const diff = Number(sums.d) - Number(sums.c)
    return round(a.normal_side === 'credit' ? -diff : diff, 3)
  }
  /** ميزانُ المراجعة عند C7 (finance/support/ledger.ts) */
  static async trialBalance(bid: any, through: any = null): Promise<any> {
    return fromJs(await trialBalance(new Within() as any, Number(bid), through ? when(through) : null))
  }
}
export class BooksPeriod {
  static fqcn = 'App\\Support\\BooksPeriod'
  static async assertOpen(bid: any, date: any): Promise<void> {
    await refusing(() => C3.assertOpen(new Within(), Number(bid), when(date)!))
  }
  static async openOr(bid: any, date: any): Promise<any> {
    const at = when(date)!
    return (await C3.openOr(new Within(), Number(bid), at)) === at ? date : Carbon.now()
  }
  static async closedThrough(bid: any): Promise<any> {
    const x = new Within(), all = [await C3.booksClosedThrough(x, Number(bid)), await C3.filedThrough(x, Number(bid))].filter((d) => d !== null)
    return all.length ? Carbon.parse(all.reduce((a, b) => (b > a ? b : a)).toFormat('yyyy-MM-dd HH:mm:ss')) : null
  }
  static fit(head: any, tail: any = null, max: any = 255): string {
    const end = tail !== null && s(tail) !== '' ? ' — ' + s(tail) : '', cut = (v: string, n: number) => [...v].slice(0, n).join('')
    return cut(cut(s(head), Math.max(0, Number(max) - [...end].length)) + end, Number(max))
  }
}
