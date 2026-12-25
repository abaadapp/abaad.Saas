/** C13 — كنسُ الجلسات المنتهية. عند Laravel قرعةٌ على كلّ طلب (‎session.lottery‎ ‏2 من 100) تنادي ‎DatabaseSessionHandler::gc‎؛ وNode لا يقترع في الطلب، فيكنس المجدولُ كلَّ دقيقة */
import { K } from '../t4/env.js'
import { unix } from './clock.js'
import type { Querier } from './laravel_queue.js'

export async function sweepSessions(q: Querier): Promise<number> {
  const r = await q.query('delete from sessions where last_activity <= $1', [unix() - K.SESSION_LIFETIME_MIN * 60])
  return r.rowCount ?? 0
}
