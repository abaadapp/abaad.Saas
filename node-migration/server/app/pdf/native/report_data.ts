/** C15 — App\Support\ReportData من خدمات C2 (server/app/reports): الأرقامُ منها، والورقةُ من القالب المولَّد. لا يُنقل الحسابُ مرّتين */
import { build } from '../../reports/reports.js'
import type { Query } from '../../reports/period.js'
import { fromJs, s, toJs } from '../runtime/core.js'
import { clock, ctx } from '../runtime/ctx.js'
import { query } from '../runtime/eloquent.js'
/** سقفُ الصفوف: 500 للشاشة، وبلا سقفٍ للملفّ — في سياق الطلب لا في الوحدة */
const capOf = (): number | null => (ctx().memo!.has('report-cap') ? null : 500)
const of = (key: string) => async (bid: any): Promise<any> => {
  const c = ctx()
  const u = c.user ? { ...c.user.attributes } : null
  if (u) u.business = u.business_id ? (await query('select * from businesses where id = $1', [u.business_id]))[0] : null
  const data = await build({ db: c.db as any, bid, locale: c.locale as any, user: u as any, now: Math.floor(clock() / 1000) * 1000, cap: capOf() }, key, toJs(c.request.q) as Query)
  return fromJs(data)
}
export const ReportData: any = new Proxy(
  {
    async uncapped(f: any) {
      ctx().memo!.set('report-cap', null)
      try {
        return await f()
      } finally {
        ctx().memo!.delete('report-cap')
      }
    },
  } as Record<string, any>,
  { get: (o, k) => (typeof k === 'string' && !(k in o) ? of(s(k)) : o[k as string]) }
)
