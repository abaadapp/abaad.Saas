/** نقل Tenancy::blockReason — الحساب الزمنيّ في PostgreSQL بمنطقة التطبيق الزمنيّة. */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { appKeyRaw, db, K } from './env.js'
import type { LaravelUser } from './session.js'

const BLOCKED_USER = ['موقوف', 'معطل', 'معطّل']
const BLOCKED_BUSINESS = ['معطل', 'معطّل']

async function platform(key: string, fallback: string): Promise<string> {
  const r = await db.query('select value from settings where business_id is null and key = $1 limit 1', [key])
  const v = r.rows[0]?.value
  return v === null || v === undefined || v === '' ? fallback : String(v)
}

export const maintenance = async () => (await platform('maintenance_mode', '0')) === '1'

export async function loadBusiness(u: LaravelUser) {
  if (u.business_id === null) return null
  const r = await db.query('select * from businesses where id = $1', [u.business_id])
  return r.rows[0] ?? null
}

export async function blockReason(u: LaravelUser | null): Promise<string | null> {
  if (!u) return null
  // PR #470: مدير المنصة لا يُفحص متجرُه ولا اشتراكه، لكنّ حسابه يُفحص (حذف ثمّ إيقاف)
  if (u.role === 'super_admin') return u.deleted_at ? 'user_removed' : BLOCKED_USER.includes(String(u.status)) ? 'user_suspended' : null
  if (u.deleted_at) return 'user_removed'
  if (BLOCKED_USER.includes(String(u.status))) return 'user_suspended'
  const b = u.business
  if (!b) return null
  if (BLOCKED_BUSINESS.includes(String(b.status))) return 'business_disabled'
  if (String(b.status) === 'بانتظار السداد') return 'awaiting_payment'
  if (await locked(b)) return 'subscription_expired'
  return null
}

async function locked(b: Record<string, any>): Promise<boolean> {
  if (b.ends_at === null) return false
  const unpaidSelfSignup =
    b.registration_source === 'self_signup' &&
    !b.is_demo &&
    !(await db.query("select 1 from invoices where business_id = $1 and status = 'مدفوعة' and kind = 'اشتراك' limit 1", [b.id])).rowCount
  const grace = unpaidSelfSignup ? 0 : Math.max(0, Number.parseInt(await platform('grace_days', '7'), 10) || 0)
  // expired: نهاية يوم ends_at مضت ؛ locksAt: نهاية اليوم + أيّام المهلة
  const r = await db.query(
    `select (now() at time zone $2) >= (ends_at + 1)::timestamp as expired,
            (now() at time zone $2) >= (ends_at + 1 + $3::int)::timestamp as past_grace
       from businesses where id = $1`,
    [b.id, K.APP_TZ, grace]
  )
  const { expired, past_grace: pastGrace } = r.rows[0]
  if (!expired) return false
  if (unpaidSelfSignup) return true
  if ((await platform('auto_suspend', '1')) === '0') return false
  return pastGrace
}

export const isHard = (reason: string) => reason !== 'subscription_expired'

/** UserSessions::supportFingerprint — HMAC_SHA256(app.key, "<id>|<remember_token>") */
export const supportFingerprint = (id: number | string, rememberToken: string | null) =>
  createHmac('sha256', appKeyRaw).update(`${id}|${rememberToken ?? ''}`).digest('hex')

/**
 * CheckTenantStatus (جلسة دعم): سببُ إنهائها أو null — المدير المنتحِل غير موجود/محذوف ⇒ user_removed؛ blockReason(المدير)؛
 * ثمّ البصمة (غائبة أو مختلفة ⇒ user_suspended). الإنهاء الفعليّ يقوم به Laravel (مالك الجلسة) عبر /session/resume.
 */
export async function supportRefusal(session: Record<string, any>): Promise<string | null> {
  const r = await db.query('select * from users where id = $1 and deleted_at is null', [session.impersonator_id])
  const admin = r.rows[0]
  if (!admin) return 'user_removed'
  admin.business = await loadBusiness(admin as LaravelUser)
  const reason = await blockReason(admin as LaravelUser)
  if (reason !== null) return reason
  const fp = session.impersonator_fp
  if (typeof fp !== 'string') return 'user_suspended'
  const want = Buffer.from(supportFingerprint(admin.id, admin.remember_token))
  const got = Buffer.from(fp)
  return want.length === got.length && timingSafeEqual(want, got) ? null : 'user_suspended'
}
