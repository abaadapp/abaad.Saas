/** C5 — PosCashier: مَن على الصندوق الآن. المختارُ في الجلسة، وإلّا الداخلُ بحسابه */
import { all, first } from './conn.js'
import { amendSession } from '../../settings/session.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'

export type Cashier = { id: number; name: string; status: string }
/** بيعةٌ من الطابور تُكتب باسم مُنشئها (attributeTo) — ‎`null`‎ مُنشئٌ غيرُ معروف */
export type Attribution = { user: Cashier | null } | null

export const selectable = (bid: number) =>
  all(
    `select id, name, job_title, role, avatar from users
      where business_id = $1 and role not in ('super_admin', 'admin') and status = 'نشط' and deleted_at is null order by name`,
    [bid]
  )
export async function current(c: Ctx): Promise<Cashier | null> {
  const id = Math.trunc(Number(c.session[C.CASHIER_KEY] ?? 0)) || 0
  if (id) {
    const row = await first(
      `select id, name, status from users where business_id = $1 and id = $2 and role not in ('super_admin', 'admin') and status = 'نشط' and deleted_at is null`,
      [c.bid, id]
    )
    if (row) return { id: Number(row.id), name: row.name, status: row.status }
    delete c.session[C.CASHIER_KEY]
    c.later.push(() => amendSession(c.sid, { forget: [C.CASHIER_KEY] }))
  }
  return { id: c.user.id, name: c.user.name, status: String((c.user as any).status) }
}
export const nameOf = async (c: Ctx, as: Attribution = null): Promise<string> => (as ? (as.user?.name ?? '—') : ((await current(c))?.name ?? c.user.name))
export const idOf = async (c: Ctx, as: Attribution = null): Promise<number | null> => (as ? (as.user?.id ?? null) : ((await current(c))?.id ?? c.user.id))
