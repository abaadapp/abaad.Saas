/** C3 — نظيرُ c3/call.php: دالّةُ خدمةٍ واحدة مباشرةً، للاختبار وحده */
import type { Ctx } from './ctx.js'
import { db, withCtx } from './ctx.js'
import { freeze, now } from './clock.js'
import { recordSale } from './support/books.js'
import { syncMonth } from './support/payroll.js'

export async function call(x: Ctx, [fn, id]: [string, number]): Promise<number> {
  try {
    if (fn === 'record-sale') await recordSale(x, (await x.one('select * from orders where id = $1', [id]))!)
    else if (fn === 'sync-month') x.line(String(await syncMonth(x, id, now())))
    else throw new Error('unknown call ' + fn)
    return 0
  } catch (e: any) { x.line(e.message); return 1 }
}
if (process.argv[1]?.endsWith('test_call.ts')) {
  freeze(process.env.C3_NOW!)
  process.exitCode = await withCtx((x) => call(x, JSON.parse(process.argv[2])))
  await db.end()
}
