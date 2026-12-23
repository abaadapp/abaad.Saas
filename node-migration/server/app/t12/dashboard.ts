/**
 * T12 — بيانات لوحة المنصّة: PlatformMetrics::dashboard (Demo::superStats + revenueSeries + businessesGrowthSeries)
 * وDemo::businesses/subscriptions/activities للمدير (super_admin). كلّ دالّة تقابل دالّة Laravel بالاسم.
 * «الآن» من PostgreSQL بتوقيت التطبيق (K.APP_TZ) كما يفعل now(): الأعمدة date تُقارَن بتاريخ اللحظة (PDO يربط النصّ فيُقصّ إلى date).
 */
import { db, K } from '../t4/env.js'
import { tr } from '../t5/lang.js'
import { money, type Cur } from '../t5/product_view.js'
import { roundN } from '../t5/round.js'
import { C12, platformCurrency } from './shared.js'
import { diffForHumans } from './human.js'

const NOW = `(now() at time zone '${K.APP_TZ}')`
const TODAY = `(${NOW})::date`
const M_START = `date_trunc('month', ${NOW})`
const LM_START = `(date_trunc('month', ${NOW}) - interval '1 month')`
const Y_START = `date_trunc('year', ${NOW})`
const LY_START = `(date_trunc('year', ${NOW}) - interval '1 year')`
const BLOCKED = `('معطل', 'معطّل')`
const PAID = 'مدفوعة'
const num = (v: any) => Number(v)

const REAL = 'b.is_demo = false'
/** Business::scopeLive */
const LIVE = `${REAL} and b.status not in ${BLOCKED} and (b.ends_at is null or b.ends_at >= ${TODAY})`
const HAS_PAID = `exists (select 1 from invoices i where i.business_id = b.id and i.status = '${PAID}')`
/** Business::scopeSubscribed / scopeTrialing */
const SUBSCRIBED = `${LIVE} and ${HAS_PAID}`
const TRIALING = `${LIVE} and not ${HAS_PAID}`

const count = async (from: string, where: string) => num((await db.query(`select count(*) c from ${from} where ${where}`)).rows[0].c)
const bcount = (where: string) => count('businesses b', where)

/** Demo::trend */
export function trend(curr: number, prev: number): { trend: string; up: boolean } {
  if (prev <= 0) return { trend: curr > prev ? '+100%' : curr < prev ? '−100%' : '0%', up: curr >= prev }
  const pct = ((curr - prev) / prev) * 100
  const up = pct >= 0
  return { trend: (up ? '+' : '−') + String(roundN(Math.abs(pct), 0)) + '%', up }
}

/** Demo::superStats */
export async function superStats(locale: string, cur: Cur): Promise<Record<string, any>[]> {
  const T = (k: string) => tr(locale, k)
  const m = (v: number) => money(locale, cur, v)
  const total = await bcount(REAL)
  const active = await bcount(`${REAL} and b.status = 'نشط'`)
  const realUsers = (extra = '') => count('users u', `u.deleted_at is null and not exists (select 1 from businesses b where b.id = u.business_id and b.is_demo = true) ${extra}`)
  const users = await realUsers()
  const subscribed = await bcount(SUBSCRIBED)
  const trialing = await bcount(TRIALING)

  const inMonth = `b.starts_at >= ${M_START}`
  const inLast = `b.starts_at >= ${LM_START} and b.starts_at < ${M_START}`
  const bizNew = await bcount(`${REAL} and ${inMonth}`)
  const bizNewLast = await bcount(`${REAL} and ${inLast}`)
  const activeNew = await bcount(`${REAL} and b.status = 'نشط' and ${inMonth}`)
  const activeNewLast = await bcount(`${REAL} and b.status = 'نشط' and ${inLast}`)
  const usersNew = await realUsers(`and u.created_at >= ${M_START}`)
  const usersNewLast = await realUsers(`and u.created_at >= ${LM_START} and u.created_at < ${M_START}`)
  const subsNew = await bcount(`${SUBSCRIBED} and ${inMonth}`)
  const subsNewLast = await bcount(`${SUBSCRIBED} and ${inLast}`)

  // الإيراد الشهري المتكرّر: Subscription::where(status نشط) ... ->get()->sum(amount / max(1, round(days/30)))
  const mrrAt = async (moment: string) => {
    const rows = (await db.query(
      `select s.amount, (s.ends_at - s.starts_at) as days, (s.starts_at is not null and s.ends_at is not null) as both
         from subscriptions s where s.status = 'نشط' and s.starts_at <= ${moment} and (s.ends_at is null or s.ends_at >= ${moment}) order by s.id`)).rows
    let sum = 0
    for (const r of rows) {
      const months = r.both ? Math.max(1, roundN(num(r.days) / 30, 0)) : 1
      sum += num(r.amount) / months
    }
    return sum
  }
  const mrr = await mrrAt(TODAY)
  const mrrLast = await mrrAt(`(${M_START} - interval '1 month')::date`)

  const churned = await bcount(`${REAL} and b.starts_at < ${M_START} and (b.status in ${BLOCKED} or b.ends_at < ${TODAY}) and b.updated_at >= ${M_START}`)
  const activeAtStart = Math.max(1, await bcount(`${REAL} and b.starts_at < ${M_START}`))
  const churnRate = roundN((churned / activeAtStart) * 100, 0)

  const trialingAt = (moment: string) => bcount(
    `${REAL} and b.starts_at <= ${moment} and (b.ends_at is null or b.ends_at >= ${moment}) and b.status not in ${BLOCKED}
       and not exists (select 1 from invoices i where i.business_id = b.id and i.status = '${PAID}' and i.issued_at <= ${moment})`)
  const trialingLast = await trialingAt(`(${M_START})::date`)

  const paid = async (where: string) => num((await db.query(`select coalesce(sum(i.amount), 0) s from invoices i where i.status = '${PAID}' and ${where}`)).rows[0].s)
  const monthly = await paid(`i.issued_at >= ${M_START}`)
  const monthlyLast = await paid(`i.issued_at >= ${LM_START} and i.issued_at < ${M_START}`)
  const yearly = await paid(`i.issued_at >= ${Y_START}`)
  const yearlyLast = await paid(`i.issued_at between ${LY_START} and ${Y_START}`)

  return [
    { label: T('إجمالي الشركات'), value: String(total), icon: 'building-2', color: 'primary', ...trend(bizNew, bizNewLast) },
    { label: T('الشركات النشطة'), value: String(active), icon: 'circle-check', color: 'success', ...trend(activeNew, activeNewLast) },
    { label: T('الإيراد الشهري المتكرّر'), value: m(mrr), icon: 'repeat', color: 'primary', ...trend(mrr, mrrLast) },
    {
      label: T('الفاقد هذا الشهر'), value: String(churned), icon: 'user-minus',
      trend: (churned > 0 ? '−' : '') + String(churnRate) + '%', up: churned === 0, color: churned > 0 ? 'danger' : 'success',
    },
    { label: T('المشتركون'), value: String(subscribed), icon: 'badge-check', color: 'success', ...trend(subsNew, subsNewLast) },
    { label: T('في التجربة'), value: String(trialing), icon: 'hourglass', color: trialing > 0 ? 'warning' : 'secondary', ...trend(trialing, trialingLast) },
    { label: T('المستخدمون'), value: String(users), icon: 'users', color: 'info', ...trend(usersNew, usersNewLast) },
    { label: T('الإيرادات الشهرية'), value: m(monthly), icon: 'wallet', color: 'warning', ...trend(monthly, monthlyLast) },
    { label: T('الإيرادات السنوية'), value: m(yearly), icon: 'trending-up', color: 'primary', ...trend(yearly, yearlyLast) },
  ]
}

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Demo::yearSeries — الأشهر التي لم تأتِ بعد null لا صفر */
async function yearSeries(sql: (from: string, to: string) => string, locale: string, isMoney: boolean) {
  const from = `(${Y_START})::date`
  const to = `((${Y_START}) + interval '1 year' - interval '1 day')::date`
  const values = new Map<string, number>((await db.query(sql(from, to))).rows.map((r: any) => [r.bucket, num(r.v)]))
  const cur = (await db.query(`select extract(year from ${NOW})::int y, extract(month from ${NOW})::int m`)).rows[0]
  const labels: string[] = [], data: (number | null)[] = []
  for (let mo = 1; mo <= 12; mo++) {
    labels.push(locale === 'ar' ? AR_MONTHS[mo - 1] : EN_MONTHS[mo - 1])
    const v = values.get(`${cur.y}-${String(mo).padStart(2, '0')}`) ?? 0
    data.push(mo > cur.m ? null : isMoney ? roundN(v, 3) : Math.trunc(v))
  }
  return { labels, data }
}
export const revenueSeries = (locale: string) =>
  yearSeries((f, t) => `select to_char(issued_at, 'YYYY-MM') bucket, SUM(amount) v from invoices where status = '${PAID}' and issued_at between ${f} and ${t} group by bucket`, locale, true)
export const businessesGrowthSeries = (locale: string) =>
  yearSeries((f, t) => `select to_char(starts_at, 'YYYY-MM') bucket, COUNT(*) v from businesses where is_demo = false and starts_at between ${f} and ${t} group by bucket`, locale, false)

/** PlatformMetrics::dashboard */
export async function platformMetrics(locale: string) {
  const cur = await platformCurrency()
  return { stats: await superStats(locale, cur), revenueSeries: await revenueSeries(locale), growthSeries: await businessesGrowthSeries(locale) }
}

const dateStr = (v: any): string => {
  if (!v) return '—'
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
  return String(v).slice(0, 10)
}

/** Business::getLogoAttribute — Storage::url على القرص الافتراضيّ */
export function logoUrl(v: string | null): string | null {
  if (!v) return null
  if (v.startsWith('http')) return v
  const p = '/storage/' + v
  return p.includes('/storage/public/') ? p.replace('/public/', '/') : p
}

/** Demo::businessRow */
export function businessRow(b: any, planName: string | null) {
  return {
    id: num(b.id), name: b.name, name_en: b.name_en, type: b.type, owner: b.owner_name, phone: b.phone, email: b.email,
    plan: planName ?? '—', status: b.status, registered: dateStr(b.starts_at), branches: b.branches_count === null ? null : num(b.branches_count),
    logo: logoUrl(b.logo), city: b.city, country: b.country,
  }
}

/** Demo::businesses()[0..limit] — الحقيقيّة وحدها، الأحدث أوّلًا */
export async function businesses(limit: number | null = null) {
  const rows = (await db.query(
    `select b.*, p.name as plan_name from businesses b left join plans p on p.id = b.plan_id where b.is_demo = false order by b.id desc ${limit ? 'limit ' + limit : ''}`)).rows
  return rows.map((b: any) => businessRow(b, b.plan_name))
}

/** AdminGrants::asked */
export const grantAsked = (b: any) => b.pricing_policy === 'addons_v1' || b.status === C12.awaitingPayment

/** Demo::subscriptions()[0..limit] */
export async function subscriptions(limit: number | null = null) {
  const rows = (await db.query(
    `select s.*, b.name as bname, b.sector_id as bsector, b.pricing_policy as bpolicy, b.status as bstatus, (b.id is not null) as has_b, p.name as pname
       from subscriptions s left join businesses b on b.id = s.business_id left join plans p on p.id = s.plan_id order by s.id desc ${limit ? 'limit ' + limit : ''}`)).rows
  return rows.map((s: any) => ({
    id: num(s.id), business_id: s.business_id === null ? null : num(s.business_id), plan_id: s.plan_id === null ? null : num(s.plan_id),
    sector_id: s.bsector === null || s.bsector === undefined ? null : num(s.bsector), business: s.bname ?? '—', plan: s.pname ?? '—',
    start: dateStr(s.starts_at), end: dateStr(s.ends_at), amount: num(s.amount), payment: s.payment_status, status: s.status,
    grantable: s.has_b ? grantAsked({ pricing_policy: s.bpolicy, status: s.bstatus }) : false,
  }))
}

/** Demo::activities للمدير: سجلّ النشاط بلا أفعال مديري المنصّة (NOT IN يُسقط صفوف user_id null كما في SQL الأصل) */
export async function activities(locale: string, limit = 8) {
  const now = (await db.query(`select to_char(${NOW}, 'YYYY-MM-DD HH24:MI:SS') n`)).rows[0].n as string
  const rows = (await db.query(
    `select a.*, to_char(a.created_at, 'YYYY-MM-DD HH24:MI:SS') cr from activity_logs a
      where a.user_id not in (select id from users where role = 'super_admin' and deleted_at is null) order by a.id desc limit ${limit}`)).rows
  return rows.map((a: any) => ({
    text: (a.user_name ?? '') + (a.impersonator_name ? ' (' + tr(locale, 'عبر الدعم') + ')' : '') + ' — ' + String(a.description ?? ''),
    time: a.cr ? diffForHumans(a.cr, now, locale) : '—', icon: a.icon, color: a.color,
  }))
}
