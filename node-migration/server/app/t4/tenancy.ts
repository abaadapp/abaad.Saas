/** نقل Tenancy::blockReason — الحساب الزمنيّ في PostgreSQL بمنطقة التطبيق الزمنيّة. */
import { db, K } from './env.js'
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
  if (!u || u.role === 'super_admin') return null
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
