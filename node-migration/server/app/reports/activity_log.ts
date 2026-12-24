/** Activity::log لتصدير الملفّات — الكتابةُ الوحيدة في مسار C2 (سجلّ النشاط، لا دفتر ولا مخزون). */
import type { HttpContext } from '@adonisjs/core/http'
import { stampLive } from '../settings/activity.js'
import { db, K } from '../t4/env.js'
import type { Entered } from './http.js'

const ICON: Record<string, [string, string]> = { report: ['file-text', 'info'] }
export async function logActivity(
  ctx: HttpContext,
  e: Entered,
  action: string,
  description: string
): Promise<void> {
  const now = `date_trunc('second', now() at time zone '${K.APP_TZ}')`
  // جلسةُ دعم: مديرُ المنصّة يُكتب مع صاحب الجلسة
  const support = e.session.impersonator_id ?? null
  const found = await db.query('select id, name from users where id = $1 and deleted_at is null', [
    support,
  ])
  const helper = found.rows[0]
  const [icon, color] = ICON[action] ?? ['activity', 'primary']
  await db.query(
    `insert into activity_logs (business_id, user_id, user_name, action, description, icon, color, ip, impersonator_id, impersonator_name, created_at, updated_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, ${now}, ${now})`,
    [
      e.c.bid,
      e.user.id,
      e.user.name,
      action,
      [...description].slice(0, 255).join(''),
      icon,
      color,
      ctx.request.ip(),
      helper?.id ?? null,
      helper?.name ?? null,
    ]
  )
  // سجلُّ النشاط ليس من الجداول الهادئة (LiveStamp::QUIET): كتابتُه تحرّك ختمَ المتجر
  await stampLive(db, e.c.bid)
}
