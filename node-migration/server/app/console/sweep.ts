/**
 * C3 — كنسُ الجلسات المنتهية: عند Laravel قرعةٌ في كلّ طلب (2 من 100، StartSession::collectGarbage)، وNode لا قرعةَ عنده فتبقى الصفوفُ أبدًا.
 * فيكنسها مجدولُ خادم الاختبار كلَّ ساعة، بالشرط نفسِه (DatabaseSessionHandler::gc). ولا يغيّر جوابًا: المنتهيةُ مرفوضةٌ قبل الكنس وبعده.
 * وصفوفُ الكاش المنتهية يكنسها cache:prune-expired كلَّ ليلة، وأقفالُه تُكنس بقرعتها (laravel_queue.ts).
 */
import { unix } from './clock.js'
import { type Ctx, env } from './ctx.js'

export async function sweepSessions(x: Ctx): Promise<number> {
  if ((env('SESSION_DRIVER', 'database') || 'database') !== 'database') return 0
  const table = env('SESSION_TABLE', 'sessions') || 'sessions'
  if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error(`SESSION_TABLE: ${table}`)
  return (await x.exec(`delete from "${table}" where last_activity <= $1`, [unix() - Math.trunc(Number(env('SESSION_LIFETIME', '120'))) * 60])).count
}
