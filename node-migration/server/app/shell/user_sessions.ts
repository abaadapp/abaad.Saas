/** C10 — ‎UserSessions::end‎ لأيّ حساب: دالّةُ C4 لجلساته ورمزِ «تذكّرني»، ومعها جلساتُ الدعم التي فتحها مديرُ منصّةٍ باسم غيره */
import type { Queryable } from '../settings/business.js'
import { endUserSessions, randomToken } from '../settings/activity.js'
import { deviceIn, forgetUser } from '../push/push.js'
import { seconds } from './config.js'

export async function endSessions(on: Queryable, user: { id: number | string; role: string }): Promise<void> {
  const id = Number(user.id) // عمودُ bigint يصل نصًّا
  if (user.role === 'super_admin') await endSupportSessions(on, id)
  await endUserSessions(on, id)
}
/** ‎UserSessions::endOthers‎: من غيّر كلمتَه بنفسه تُغلق أجهزتُه الأخرى ويبقى جهازُه هذا */
export async function endOtherSessions(on: Queryable, user: { id: number | string; role: string }, sid: string, cookies?: string): Promise<void> {
  const id = Number(user.id)
  await on.query('delete from sessions where user_id = $1 and id <> $2', [id, sid])
  if (user.role === 'super_admin') await endSupportSessions(on, id)
  await on.query('update users set remember_token = $2 where id = $1', [id, randomToken()])
  await forgetUser(on, id, deviceIn(cookies))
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
