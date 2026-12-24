/**
 * C9 — App\Support\Books: الدفترُ دفترُ C3 (console/support/books.ts) ولا نسخةَ ثانيةً منه هنا — القفلُ ثمّ السؤالُ ثمّ الكتابة (#472).
 * يُكتب على وصلة الطلب نفسِها وداخل معاملتها: ما يفتحه الدفترُ نقطةُ حفظٍ في معاملة الدفع، لا ‎begin/commit‎ يُثبّتها قبل أوانها.
 */
import type { PoolClient } from 'pg'
import { Ctx, type Row } from '../../../console/ctx.js'
import { recordSale } from '../../../console/support/books.js'
import { LedgerRefused as Refused } from '../../../console/support/ledger.js'
import { prop } from '../runtime/core.js'
import { RuntimeException } from '../runtime/facades.js'
import { ctx } from '../runtime/ctx.js'
import { DB } from '../runtime/eloquent.js'

/** ما يمسّه الدفتر من الجداول: يُسمع لختم المتجر الحيّ كما تسمع LiveStamp استعلاماته */
const WRITES = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?(\w+)/i
class Within extends Ctx {
  constructor() { super(ctx().db as PoolClient, ctx().locale, () => {}) }
  async tx<T>(fn: () => Promise<T>): Promise<T> { return DB.transaction(fn) }
  async exec(text: string, values: any[] = []) {
    const r = await super.exec(text, values), table = WRITES.exec(text)?.[1]
    if (table) ctx().wrote?.add(table.toLowerCase())
    return r
  }
}
/** يلتقطه WebCheckout باسمه */
export class LedgerRefused extends RuntimeException {
  static fqcn = 'App\\Exceptions\\LedgerRefused'
}
export class Books {
  static fqcn = 'App\\Support\\Books'
  static async recordSale(order: any): Promise<void> {
    try {
      await DB.transaction(async () => {
        const x = new Within()
        await recordSale(x, (await x.one('select * from orders where id = $1', [Number(prop(order, 'id'))])) as Row)
      })
    } catch (e) {
      // رفضُ الدفاتر يمضي بعده الطلب (WebCheckout يكتبه في السجلّ)؛ وما عداه عطبٌ يُسقطه
      if (e instanceof Refused) throw new LedgerRefused(e.message)
      throw e
    }
  }
}
