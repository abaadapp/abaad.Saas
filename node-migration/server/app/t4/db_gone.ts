/**
 * C13 — انقطاعُ القاعدة خطأُ قاعدةٍ لا خطأُ شبكةٍ ما: يُعلَّم عند مصدره، فيعرفه ‎catch (QueryException)‎ المنقولُ كما يعرفه في Laravel.
 * خطأُ PostgreSQL نفسِه فيه ‎severity‎ ورمزُه؛ وما سواه من هنا انقطاعٌ (رفضُ الاتصال، أو قطعُه، أو وصلةٌ أُغلقت). وخطأُ HTTP لا يمرّ من هنا فلا يُعلَّم.
 */
import type pg from 'pg'
export const tellGone = <E>(e: E): E => {
  if (e instanceof Error && !('severity' in e)) Object.defineProperty(e, 'dbGone', { value: true, configurable: true })
  return e
}
const told = (run: (...a: any[]) => any) =>
  (...a: any[]) => {
    const cb = a.at(-1)
    if (typeof cb === 'function') return run(...a.slice(0, -1), (e: unknown, ...rest: any[]) => cb(tellGone(e), ...rest))
    const r = run(...a)
    return typeof r?.then === 'function' ? r.then((x: any) => x, (e: unknown) => { throw tellGone(e) }) : r
  }
export function markGone(pool: pg.Pool): void {
  const p = pool as any
  p.connect = told(p.connect.bind(p))
  p.query = told(p.query.bind(p))
  pool.on('connect', (client: any) => { client.query = told(client.query.bind(client)) })
}
