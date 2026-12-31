/** C4 — app/Support/Activity.php وUserSessions::end */
import { randomBytes, randomInt } from 'node:crypto'
import { forgetUser } from '../push/push.js'
import type { Queryable } from './business.js'
import { C } from './constants.js'
import type { Ctx } from './http.js'

/** ‎now()‎ في التطبيق بلا كسور الثانية — أعمدةُ Eloquent الزمنيّة */
export const NOW = `date_trunc('second', now() at time zone '${C.APP_TZ}')`
/** ‎mb_substr($s, 0, $n)‎ */
export const limitChars = (s: string, n: number) => [...s].slice(0, n).join('')

type Options = { subjectId?: number; subjectType?: string; icon?: string; color?: string }
export async function logActivity(
  db: Queryable,
  c: Pick<Ctx, 'user' | 'http' | 'impersonator' | 'wrote'>,
  action: string,
  description: string,
  o: Options = {}
): Promise<void> {
  const { ICONS, COLORS } = C.ACTIVITY as {
    ICONS: Record<string, string>
    COLORS: Record<string, string>
  }
  c.wrote = true
  await db.query(
    `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,${NOW},${NOW})`,
    [
      c.user.business_id,
      c.user.id,
      c.user.name,
      c.impersonator?.id ?? null,
      c.impersonator?.name ?? null,
      action,
      o.subjectType ?? null,
      o.subjectId ?? null,
      limitChars(description, 255),
      o.icon ?? ICONS[action] ?? 'activity',
      o.color ?? COLORS[action] ?? 'primary',
      c.http.request.ip(),
    ]
  )
}

/**
 * LiveStamp: ختمُ المتجر في ذاكرة Laravel — تتبدّل قيمتُه مع كلّ كتابة، فتُحدّث الشاشاتُ المفتوحة نفسَها.
 * يُكتب بعد الردّ على الكتابة لا داخل معاملتها: صفٌّ واحدٌ للمتجر كلّه، وقفلُه يصفّ الطلبات.
 */
export async function stampLive(db: Queryable, businessId: number): Promise<void> {
  const now = Date.now()
  const value = `${now}${String(randomInt(1000)).padStart(3, '0')}${randomInt(100, 1000)}`
  await db.query(
    'insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration',
    [
      `${C.CACHE_PREFIX}${C.LIVE_PREFIX}${businessId}`,
      `s:${value.length}:"${value}";`,
      Math.floor(now / 1000) + 315360000,
    ]
  )
}

/** ‎Str::random(60)‎ */
export const randomToken = (n = 60): string => {
  let out = ''
  while (out.length < n) out += randomBytes(n).toString('base64').replace(/[/+=]/g, '')
  return out.slice(0, n)
}
/**
 * UserSessions::end لموظّف متجر: كلُّ جلساته تُحذف ورمزُ «تذكّرني» يُدوَّر، بلا مسّ updated_at.
 * (فرعُ مدير المنصّة — جلساتُ الدعم التي فتحها — لا يُبلغ من لوحة التاجر: findEmployee يستثنيه.)
 */
export async function endUserSessions(db: Queryable, userId: number): Promise<void> {
  await db.query('delete from sessions where user_id = $1', [userId])
  await forgetUser(db, userId)
  await db.query('update users set remember_token = $2 where id = $1', [userId, randomToken()])
}
