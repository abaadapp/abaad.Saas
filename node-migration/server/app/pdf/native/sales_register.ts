/** مجاميعُ ورقة سجلّ المبيعات من محرّك الشاشة والملفّين (invoices/sales_register.ts) لا من نسخةٍ ثانيةٍ للحساب */
import { totalsFor } from '../../invoices/sales_register.js'
import type { Query } from '../../reports/period.js'
import * as R from '../runtime/core.js'
import { clock, ctx } from '../runtime/ctx.js'

export async function registerTotals(bid: any, branch: any): Promise<any> {
  const x = ctx(), r = { db: x.db, bid: Number(bid), locale: x.locale, user: x.user ? { ...x.user.attributes } : null, now: Math.floor(clock() / 1000) * 1000, cap: null } as any
  return R.fromJs(await totalsFor(r, R.toJs(x.request.q) as Query, branch === null || branch === undefined ? null : Number(branch)))
}
