/**
 * C16 — App\Support\Ledger وBooksPeriod: الدفترُ دفترُ C3 (console/support/ledger.ts) ولا نسخةَ مولَّدةً منه هنا (قرارُ المالك 12-24، وعلى مثال C9 native/books.ts).
 * يُكتب على وصلة الطلب نفسِها وداخل معاملتها: ما يفتحه الدفترُ نقطةُ حفظٍ في معاملة الفاتورة، لا ‎begin/commit‎ يُثبّتها قبل أوانها.
 */
import type { PoolClient } from 'pg'
import { parse } from '../../../console/clock.js'
import { Ctx } from '../../../console/ctx.js'
import * as C3 from '../../../console/support/ledger.js'
import { arr, call, prop, s } from '../runtime/core.js'
import { ctx } from '../runtime/ctx.js'
import { DB } from '../runtime/eloquent.js'
import { RuntimeException } from '../runtime/facades.js'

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
const int = (x: any) => (x === null || x === undefined ? null : Number(x))

export class Ledger {
  static fqcn = 'App\\Support\\Ledger'
  /** لا أحدَ في هذا القسم يقرأ القيدَ المعاد */
  static async post(bid: any, description: any, lines: any, date: any = null, source: any = 'يدوي', branchId: any = null, userId: any = null, from: any = null, unwinding: any = false): Promise<void> {
    await refusing(() =>
      DB.transaction(async () => {
        const rows: C3.Line[] = arr(lines).vals().map((l: any) => ({ account: s(l.get('account')), debit: Number(l.get('debit') ?? 0), credit: Number(l.get('credit') ?? 0), memo: l.get('memo') ?? null }))
        return C3.post(new Within(), {
          bid: Number(bid), description: s(description), lines: rows, date: when(date), source: s(source), branchId: int(branchId), userId: int(userId), unwinding: Boolean(unwinding),
          from: from ? { type: (from.constructor as any).fqcn, id: Number(prop(from, 'id')), business_id: int(prop(from, 'business_id')) } : null,
        })
      })
    )
  }
}
export class BooksPeriod {
  static fqcn = 'App\\Support\\BooksPeriod'
  static async assertOpen(bid: any, date: any): Promise<void> {
    await refusing(() => C3.assertOpen(new Within(), Number(bid), when(date)!))
  }
}
