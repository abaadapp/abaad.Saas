/** T5B — ما تشترك فيه أبوابُ كتابة المخزون والتحويلات: StockLosses (القيدُ وصفُّ المصروف) وBranchStock::bookOf ونصوصُ Laravel */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { PoolClient } from 'pg'
import { K, pocRoot } from '../t4/env.js'
import { round3, float14 } from '../t3/money.js'
import { ClosedPeriod, Refused, STAMP } from '../t3/sale.js'
import { loc } from '../t3d/period.js'
import { type DateTime, day, parse, stamp } from '../console/clock.js'
import * as Books from '../console/support/ledger.js'
import { ledgerOn } from '../products/support/stock.js'

export const C = JSON.parse(readFileSync(resolve(pocRoot, 't5b/data/constants.json'), 'utf8'))
export { Refused }
export type Q = PoolClient

export const fill = (t: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(':' + k, String(v)), t)

/** الوقت الحاليّ بتوقيت التطبيق: «YYYY-MM-DD HH:MM:SS» (Carbon::now()) */
export async function nowStamp(c: Pick<Q, 'query'>): Promise<string> {
  return (await c.query(`select to_char(date_trunc('second', now() at time zone '${K.APP_TZ}'), 'YYYY-MM-DD HH24:MI:SS') t`)).rows[0].t
}

/** رفضُ الدفتر باسمَيه في هذه الأبواب: الفترةُ المقفلة وما سواها */
export async function refusals<T>(work: () => Promise<T>): Promise<T> {
  try { return await work() } catch (err) {
    if (err instanceof Books.ClosedPeriod) throw new ClosedPeriod(err.message)
    if (err instanceof Books.LedgerRefused) throw new Refused(err.message)
    throw err
  }
}

/**
 * StockLosses::record — قيدٌ (فاقد: مدين other_expenses دائن inventory | زيادة: مدين inventory دائن cogs) ثمّ صفّ مصروفٍ للفاقد فقط.
 * `at` ختمٌ بالثانية (Carbon)؛ المصدر sourceable = {type,id} أو null. والقيدُ بدفتر C3 الكامل: يُكمل شجرةَ الحسابات متى نقصت كما يفعل Laravel.
 */
export async function recordLoss(c: Q, o: {
  bid: number; value: number; loss: boolean; description: string; at: string | DateTime; branchId: number | null; userId: number | null; employee: string | null
  expenseType: string; sourceable: { type: string; id: number } | null
}): Promise<void> {
  const value = round3(o.value)
  if (value <= 0) return
  const lines = o.loss
    ? [{ account: 'other_expenses', debit: value }, { account: 'inventory', credit: value }]
    : [{ account: 'inventory', debit: value }, { account: 'cogs', credit: value }]
  const at = typeof o.at === 'string' ? parse(o.at) : o.at
  await refusals(() => Books.post(ledgerOn({ locale: loc(c) }, c), {
    bid: o.bid, description: o.description, lines, date: at, source: C.LOSS_SOURCE, branchId: o.branchId, userId: o.userId, from: o.sourceable && { ...o.sourceable, business_id: o.bid },
  }))
  if (!o.loss) return
  const ref = 'SHR-' + stamp(at).replace(/[-: ]/g, '') + '-' + (100 + Math.floor(Math.random() * 900))
  await c.query(
    `insert into expenses (business_id, branch_id, reference, type, description, amount, method, employee_name, spent_at, updated_at, created_at)
     values ($1,$2,$3,$4,$5,$6::numeric,$7,$8,$9::timestamp::date,${STAMP},${STAMP})`,
    [o.bid, o.branchId, ref, o.expenseType, o.description, float14(value), C.LOSS_METHOD, o.employee, day(at)])
}

/** BranchStock::bookOf */
export async function bookOf(c: Q, bid: number, productId: number, branchId: number): Promise<number> {
  const { books } = await import('../t5/stock.js')
  return Number((await books(c, bid))[productId]?.[branchId] ?? 0)
}
