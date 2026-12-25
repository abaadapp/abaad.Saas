/**
 * C3 — ساعة الأوامر المجدولة. نظير `now()` في Laravel: وقتُ التطبيق بمنطقته (config app.timezone) لا وقتُ القاعدة،
 * و`freeze()` نظير Carbon::setTestNow — للمقارنة وحدها، ويناديها مُدخل الاختبار (c3/node-cmd.ts) لا شيءٌ في التشغيل.
 */
import { DateTime } from 'luxon'

export const APP_TZ = process.env.APP_TIMEZONE ?? 'Asia/Muscat'
let frozen: DateTime | null = null
export const freeze = (local: string | null) => { frozen = local === null ? null : parse(local) }
export const isFrozen = () => frozen !== null
/** ساعةُ الطلب وحدَه (‎Carbon::setTestNow‎ في الشيفرة المولَّدة: بذرُ متجرٍ تجريبيٍّ بتواريخه) — تُسأل كلَّ مرّة، وnull = الساعة الحيّة */
let own: (() => DateTime | null) | null = null
export const askClock = (f: () => DateTime | null) => { own = f }
let shift = 0
/** للاختبار وحده: ساعةٌ تمشي من لحظةٍ مختارة (بتوقيت التطبيق) */
export const startAt = (local: string) => { shift = parse(local).toMillis() - Date.now() }
export const now = (): DateTime => frozen ?? own?.() ?? DateTime.fromMillis(Date.now() + shift, { zone: APP_TZ })
/** نصّ القاعدة (timestamp بلا منطقة أو date) → وقتٌ بمنطقة التطبيق — Carbon::parse */
export function parse(s: string): DateTime {
  const d = DateTime.fromISO(s.trim().replace(' ', 'T'), { zone: APP_TZ, setZone: false })
  if (!d.isValid) throw new Error(`Could not parse '${s}': ${d.invalidExplanation}`)
  return d
}
/** ما يكتبه Eloquent في أعمدة الوقت: ثوانٍ بلا كسر */
export const stamp = (d: DateTime = now()) => d.toFormat('yyyy-MM-dd HH:mm:ss')
export const day = (d: DateTime) => d.toFormat('yyyy-MM-dd')
export const unix = (d: DateTime = now()) => Math.floor(d.toSeconds())
/** addDays/subDays في Carbon: أيّامٌ تقويميّة (لا 24 ساعة) */
export const addDays = (d: DateTime, n: number) => d.plus({ days: n })
/** (int) $a->startOfDay()->diffInDays($b->startOfDay(), false) */
export const diffDays = (a: DateTime, b: DateTime) => Math.trunc(b.startOf('day').diff(a.startOf('day'), 'days').days)
export { DateTime }
