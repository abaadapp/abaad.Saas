/**
 * T12 — شركات المنصّة (قراءة): BusinessController::index وBusinessesList::query وSelfSignupsList::stats/recent وPageController::filterOptions.
 * كلّ دالّة تقابل دالّتها في Laravel بالاسم.
 */
import { db, K, laravelEnvValue as laravelEnv } from '../t4/env.js'
import { phpInt } from '../t5/php.js'
import { C12 } from './shared.js'
import { leavesOf, scalarOf, type Ent } from './query.js'
import { logoUrl } from './dashboard.js'

const NOW = `(now() at time zone '${K.APP_TZ}')`
const TODAY = `(${NOW})::date`
export const BLOCKED = `('معطل', 'معطّل')`
const PAID = 'مدفوعة'
const num = (v: any) => Number(v)
const truthy = (v: string | null) => v !== null && v !== '' && v !== '0'

export const SORTS: Record<string, string> = { name: 'name', type: 'type', owner: 'owner_name', status: 'status', registered: 'starts_at', expires: 'ends_at', branches: 'branches_count' }
export const BUSINESS_TYPES = ['محل ورود', 'مطعم', 'كافيه', 'بقالة', 'صيدلية', 'متجر ملابس', 'مواد كيميائية']
export const STATUSES = ['نشط', 'منتهي', 'معطل', C12.awaitingPayment]

/** (string) $request->query($k) — مصفوفة ⇒ خطأ «Array to string conversion» (500 في Laravel) */
export const strOf = (bag: Ent[], k: string): string | null => { const v = scalarOf(bag, k); if (v === 'array') throw new Error('Array to string conversion'); return v }

/** BusinessPurge::enabled — config('purge.enabled') من BUSINESS_PURGE_ENABLED عبر env() */
export function purgeEnabled(): boolean {
  const raw = laravelEnv('BUSINESS_PURGE_ENABLED', '')
  const v = raw.toLowerCase()
  if (v === 'true' || v === '(true)') return true
  if (v === 'false' || v === '(false)' || v === 'empty' || v === '(empty)' || v === 'null' || v === '(null)') return false
  return truthy(raw)
}

/** BusinessesList::query — الشروط والترتيب (مصفوفتا where/params بعد $params0) */
export function listWhere(bag: Ent[], params: any[]): { where: string[]; order: string } {
  const where: string[] = ['b.is_demo = false']
  const q = strOf(bag, 'q')
  const term = (q ?? '').replaceAll('%', '').trim()
  if (term) {
    params.push(`%${term}%`); const n = params.length
    where.push(`(b.name ilike $${n} or b.owner_name ilike $${n} or b.email ilike $${n} or exists (select 1 from users u where u.business_id = b.id and u.deleted_at is null and u.role = 'admin' and u.email ilike $${n}))`)
  }
  for (const [k, col] of [['type', 'b.type']] as const) {
    const sc = scalarOf(bag, k)
    if (sc === 'array') { params.push(leavesOf(bag, k)[0] ?? null); where.push(`${col} = $${params.length}`); continue }
    if (truthy(sc)) { params.push(sc); where.push(`${col} = $${params.length}`) }
  }
  const planQ = scalarOf(bag, 'plan')
  if (planQ === 'array') { params.push(leavesOf(bag, 'plan')[0] ?? null); where.push(`exists (select 1 from plans pl where pl.id = b.plan_id and pl.name = $${params.length})`) }
  else if (truthy(planQ)) { params.push(planQ); where.push(`exists (select 1 from plans pl where pl.id = b.plan_id and pl.name = $${params.length})`) }
  const st = scalarOf(bag, 'status')
  if (st === 'array') { params.push(leavesOf(bag, 'status')[0] ?? null); where.push(`b.status = $${params.length}`) }
  else if (truthy(st)) { params.push(st); where.push(`b.status = $${params.length}`) }
  // (int) $request->query('sector') — المصفوفة غير الفارغة تساوي 1
  const sc = scalarOf(bag, 'sector')
  const sector = sc === 'array' ? 1 : sc === null ? 0 : phpInt(sc)
  if (sector) { params.push(sector); where.push(`b.sector_id = $${params.length}`) }
  const key = strOf(bag, 'sort') ?? ''
  const dir = scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc'
  const order = Object.hasOwn(SORTS, key) ? `b.${SORTS[key]} ${dir}, b.id desc` : 'b.id desc, b.id desc'
  return { where, order }
}

/** Sort::params */
export function sortParams(bag: Ent[]) {
  const key = strOf(bag, 'sort') ?? ''
  return { sort: Object.hasOwn(SORTS, key) ? key : null, dir: scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc' }
}

const ownerEmail = `(select u.email from users u where u.business_id = b.id and u.role = 'admin' and u.deleted_at is null order by u.id limit 1)`
const lastSale = `(select max(o.ordered_at) from orders o where o.business_id = b.id and o.is_held = false and o.status <> '${K.ORDER_CANCELLED}')`

const dateOf = (v: any): string | null => {
  if (!v) return null
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
  return String(v).slice(0, 10)
}

/** صفوف الصفحة كما يبنيها BusinessController::index */
export async function indexRows(where: string[], order: string, params: any[], perPage: number, offset: number) {
  const rows = (await db.query(
    `select b.*, pl.name as plan_name, ${ownerEmail} as owner_email, to_char(${lastSale}, 'YYYY-MM-DD') as last_sale_d,
            (b.ends_at - ${TODAY}) as days_left, (${TODAY} - (${lastSale})::date) as silent_days
       from businesses b left join plans pl on pl.id = b.plan_id where ${where.join(' and ')} order by ${order} limit ${perPage} offset ${offset}`, params)).rows
  return rows.map((b: any) => ({
    id: num(b.id), name: b.name, type: b.type, owner: b.owner_name, phone: b.phone, email: b.owner_email, contactEmail: b.email,
    plan: b.plan_name ?? '—', status: b.status, registered: dateOf(b.starts_at) ?? '—', tier: b.tier, expires: dateOf(b.ends_at),
    daysLeft: b.ends_at === null ? null : num(b.days_left), branches: b.branches_count === null ? null : num(b.branches_count), city: b.city, country: b.country,
    logo: logoUrl(b.logo), lastSale: b.last_sale_d, silentDays: b.last_sale_d ? num(b.silent_days) : null,
  }))
}

export async function totalOf(where: string[], params: any[]) {
  return num((await db.query(`select count(*) c from businesses b where ${where.join(' and ')}`, params)).rows[0].c)
}

/** PageController::filterOptions */
export async function filterOptions() {
  const types = (await db.query(`select distinct type from businesses where is_demo = false and type is not null order by type`)).rows.map((r: any) => r.type as string)
  const plans = (await db.query('select name from plans order by id')).rows.map((r: any) => r.name as string)
  return { types: [...new Set([...BUSINESS_TYPES, ...types])], statuses: STATUSES, plans }
}

const SELF = `b.is_demo = false and b.registration_source = '${C12.panel.selfSignup}'`
const LIVE = `b.is_demo = false and b.status not in ${BLOCKED} and (b.ends_at is null or b.ends_at >= ${TODAY})`
const HAS_PAID = `exists (select 1 from invoices i where i.business_id = b.id and i.status = '${PAID}')`
const EXPIRED_UNPAID = `b.ends_at is not null and b.ends_at < ${TODAY} and not ${HAS_PAID}`

/** SelfSignupsList::stats */
export async function selfSignupStats() {
  const c = async (w: string) => num((await db.query(`select count(*) c from businesses b where ${SELF} ${w}`)).rows[0].c)
  return { total: await c(''), trialing: await c(`and ${LIVE} and not ${HAS_PAID}`), expired: await c(`and ${EXPIRED_UNPAID}`), subscribed: await c(`and ${LIVE} and ${HAS_PAID}`) }
}

const fmtMin = (col: string) => `to_char(${col}, 'YYYY-MM-DD HH24:MI')`

/** SelfSignupsList::rows على استعلام query() (بلا طلب) محدودًا بـ limit */
export async function selfSignupRecent(limit = 5) {
  const rows = (await db.query(
    `select b.*, pl.name as plan_name, ${ownerEmail} as owner_email,
            (select u.last_login_at from users u where u.business_id = b.id and u.role = 'admin' and u.deleted_at is null order by u.id limit 1) as owner_last_login,
            (select s.value from settings s where s.business_id = b.id and s.key = 'team_size' limit 1) as team_size,
            (select min(o.ordered_at) from orders o where o.business_id = b.id and o.is_held = false and o.status <> '${K.ORDER_CANCELLED}') as first_sale,
            (select count(*) from products p where p.business_id = b.id and p.deleted_at is null) as products_count,
            ${HAS_PAID} as paid, (${LIVE}) as is_live,
            ${fmtMin('b.created_at')} as created_fmt, ${fmtMin('b.identity_confirmed_at')} as confirmed_fmt,
            ${fmtMin(`(select u.last_login_at from users u where u.business_id = b.id and u.role = 'admin' and u.deleted_at is null order by u.id limit 1)`)} as login_fmt,
            to_char(${lastSale}, 'YYYY-MM-DD') as last_sale_d,
            (select to_char(min(o.ordered_at), 'YYYY-MM-DD') from orders o where o.business_id = b.id and o.is_held = false and o.status <> '${K.ORDER_CANCELLED}') as first_sale_d,
            (b.ends_at - ${TODAY}) as days_left, (b.ends_at < ${TODAY}) as ends_before_today
       from businesses b left join plans pl on pl.id = b.plan_id where ${SELF} order by b.created_at desc, b.id desc limit ${limit}`)).rows
  return rows.map((b: any) => {
    const state = b.is_live && b.paid ? 'subscribed' : b.is_live ? 'trialing' : !b.paid && b.ends_at !== null && b.ends_before_today ? 'expired' : null
    return {
      id: num(b.id), name: b.name, owner: b.owner_name, type: b.type, phone: b.phone, contactEmail: b.email, loginEmail: b.owner_email, teamSize: b.team_size,
      address: b.address, city: b.city, registeredAt: b.created_fmt, plan: b.plan_name ?? null, trialStarts: dateOf(b.starts_at), trialEnds: dateOf(b.ends_at),
      daysLeft: b.ends_at === null ? null : num(b.days_left), state, status: b.status, setupConfirmedAt: b.confirmed_fmt, lastLogin: b.login_fmt,
      products: num(b.products_count), firstSale: b.first_sale_d, lastSale: b.last_sale_d,
    }
  })
}
