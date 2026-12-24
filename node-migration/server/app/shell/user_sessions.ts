/** C10 — ‎UserSessions::end‎ لأيّ حساب: دالّةُ C4 لجلساته ورمزِ «تذكّرني»، ومعها جلساتُ الدعم التي فتحها مديرُ منصّةٍ باسم غيره */
import type { Queryable } from '../settings/business.js'
import { endUserSessions } from '../settings/activity.js'
import { seconds } from './config.js'

export async function endSessions(on: Queryable, user: { id: number | string; role: string }): Promise<void> {
  const id = Number(user.id) // عمودُ bigint يصل نصًّا
  if (user.role === 'super_admin') await endSupportSessions(on, id)
  await endUserSessions(on, id)
}
/** الحِملُ base64 لنصٍّ JSON؛ والحيّةُ وحدها. وما لا يُقرأ يُترك: البصمةُ تقطعه في أوّل طلب */
async function endSupportSessions(on: Queryable, admin: number): Promise<void> {
  const alive = Math.floor(Date.now() / 1000) - seconds('SESSION_LIFETIME', 120) * 60
  const { rows } = await on.query(
    'select id, payload from sessions where last_activity >= $1 and user_id is not null',
    [alive]
  )
  const carries = (payload: string) => {
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'))
      return Math.trunc(Number(data?.impersonator_id ?? 0)) === admin
    } catch {
      return false
    }
  }
  const dead = rows.filter((r) => carries(String(r.payload))).map((r) => r.id)
  if (dead.length) await on.query('delete from sessions where id = any($1)', [dead])
}
