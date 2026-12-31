/**
 * T12 — مستخدمو المنصّة (قراءة): UserController::index وblockedReason وImpersonationController::refusal وPermissions::homeFor وPosTerminal::supportBranchId.
 * كلّ دالّة تقابل دالّتها في Laravel بالاسم.
 */
import { BIO, bioOpen } from '../bio/launch.js'
import { db, K } from '../t4/env.js'
import { allows } from '../t4/permissions.js'
import { loadShop } from '../settings/business.js'
import { userOf } from '../settings/http.js'
import { homeFor } from '../settings/permissions.js'
import { blockReason, loadBusiness } from '../t4/tenancy.js'
import { holdsBoutiques } from '../t5/product_view.js'
import { tr } from '../t5/lang.js'
import { leavesOf, scalarOf, type Ent } from './query.js'
import { strOf } from './businesses.js'

const num = (v: any) => Number(v)
const truthy = (v: string | null) => v !== null && v !== '' && v !== '0'
export const TRASHED = 'محذوف'
export const USER_SORTS: Record<string, string> = { name: 'name', email: 'email', role: 'role', status: 'status', last_login: 'last_login_at' }
export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'مدير المنصة', platform_sales: 'مبيعات المنصة', admin: 'مدير نشاط', manager: 'مدير فرع', accountant: 'محاسب',
  inventory: 'مسؤول مخزون', sales: 'موظف مبيعات', delivery: 'مندوب توصيل', cashier: 'كاشير',
}
export const PLATFORM_ROLES = ['super_admin', 'platform_sales']
/** Roles::label */
export const roleLabel = (locale: string, role: string | null) => (role !== null && Object.hasOwn(ROLE_LABELS, role) ? tr(locale, ROLE_LABELS[role]) : String(role ?? ''))
/** Roles::options */
export const roleOptions = (locale: string) => Object.keys(ROLE_LABELS).map((k) => ({ label: roleLabel(locale, k), value: k }))

/** User::worksAt */
async function worksAt(u: any, branchId: number | null): Promise<boolean> {
  if (!branchId) return false
  if (!(await db.query('select 1 from branches where id = $1 and business_id = $2 and deleted_at is null', [branchId, u.business_id])).rowCount) return false
  const allowed = (await db.query('select b.id from branch_user bu join branches b on b.id = bu.branch_id and b.deleted_at is null where bu.user_id = $1', [u.id])).rows.map((r: any) => num(r.id))
  if (allowed.includes(branchId)) return true
  return num((await db.query('select count(*) c from branch_user bu join branches b on b.id = bu.branch_id where bu.user_id = $1', [u.id])).rows[0].c) === 0
}
/** PosTerminal::supportBranchId */
async function supportBranchId(u: any): Promise<number | null> {
  if (!u.business_id) return null
  for (const r of (await db.query('select id from branches where business_id = $1 and deleted_at is null order by id', [u.business_id])).rows) if (await worksAt(u, num(r.id))) return num(r.id)
  return null
}

/** ImpersonationController::refusal — لماذا لا يُدخَل هذا الحساب (نصُّه في Laravel)، أو null إن جاز. قاعدةٌ واحدة للقائمة والملفّ والدخول نفسه */
export async function refusalReason(u: any): Promise<string | null> {
  if (u.deleted_at) return 'حساب محذوف — يُستعاد أولًا ثم يُدخل إليه.'
  if (u.role === 'super_admin') return 'حساب مدير منصة — لا يُدخل باسمه.'
  u.business = await loadBusiness(u)
  const why = await blockReason(u)
  if (why === 'user_suspended' || why === 'user_removed') return 'حساب موقوف — صاحبه لا يدخله، فلا يُدخل باسمه.'
  if (!u.business_id || !u.business) return 'حساب غير مربوط بنشاط تجاري — لا متجر يُدخل إليه.'
  const home = await homeOf(u)
  if (home === 'login') return 'حساب بلا صلاحية تفتح له شاشة — صاحبه نفسه لا يرى شيئًا بعد دخوله. أعطه صلاحية أولًا.'
  if (home === 'pos.index' && (await supportBranchId(u)) === null && (await db.query('select 1 from branches where business_id = $1 and deleted_at is null', [u.business_id])).rowCount) return 'حساب غير مُسنَد إلى أي فرع في متجره — أسنده إلى فرع أولًا.'
  return null
}
export const refusal = async (u: any): Promise<boolean> => (await refusalReason(u)) !== null
/** Permissions::homeFor — اسمُ المسار، بقاعدة C4 وأعلامِ المتجر كما تُحسب لصاحبه */
export async function homeOf(u: any): Promise<string> {
  const shop = await loadShop(u.business_id === null ? null : num(u.business_id))
  return homeFor(userOf({ ...u, permissions: typeof u.permissions === 'string' ? JSON.parse(u.permissions) : u.permissions, business: shop?.business ?? null }, shop))
}

/** UserController::blockedReason */
export function blockedReason(locale: string, u: any): string | null {
  if (u.email === null || String(u.email).trim() === '') return tr(locale, 'بلا بريد — لا باب يدخل منه')
  if (!PLATFORM_ROLES.includes(u.role) && !u.business_id) return tr(locale, 'بلا نشاط مربوط — يدخل إلى نظام فارغ')
  return null
}

const fmtMin = (v: any) => (v ? `${v}` : null)

/** شروط UserController::index وترتيبه */
export function userWhere(bag: Ent[], params: any[]): { where: string[]; order: string } {
  const status = scalarOf(bag, 'status')
  const where: string[] = [`not exists (select 1 from businesses b where b.id = u.business_id and b.is_demo = true)`]
  // «محذوف»: onlyTrashed — وإلّا المحذوفون خارج القائمة
  where.push(status === TRASHED ? 'u.deleted_at is not null' : 'u.deleted_at is null')
  const q = strOf(bag, 'q')
  const term = (q ?? '').replaceAll('%', '').trim()
  if (term) { params.push(`%${term}%`); const n = params.length; where.push(`(u.name ilike $${n} or u.email ilike $${n} or u.phone ilike $${n})`) }
  const role = scalarOf(bag, 'role')
  if (role === 'array') { params.push(leavesOf(bag, 'role')[0] ?? null); where.push(`u.role = $${params.length}`) } else if (truthy(role)) { params.push(role); where.push(`u.role = $${params.length}`) }
  if (status === 'array') { params.push(leavesOf(bag, 'status')[0] ?? null); where.push(`u.status = $${params.length}`) } else if (truthy(status) && status !== TRASHED) { params.push(status); where.push(`u.status = $${params.length}`) }
  const key = strOf(bag, 'sort') ?? ''
  const dir = scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc'
  return { where, order: Object.hasOwn(USER_SORTS, key) ? `u.${USER_SORTS[key]} ${dir}` : 'u.id desc' }
}
export function userSortParams(bag: Ent[]) {
  const key = strOf(bag, 'sort') ?? ''
  return { sort: Object.hasOwn(USER_SORTS, key) ? key : null, dir: scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc' }
}

export async function userRows(locale: string, where: string[], order: string, params: any[], perPage: number, offset: number) {
  const rows = (await db.query(
    `select u.*, to_char(u.last_login_at, 'YYYY-MM-DD HH24:MI') as login_fmt, b.name as business_name
       from users u left join businesses b on b.id = u.business_id where ${where.join(' and ')} order by ${order} limit ${perPage} offset ${offset}`, params)).rows
  const out = []
  for (const u of rows) {
    out.push({
      id: num(u.id), name: u.name, email: u.email, phone: u.phone, business: u.business_name ?? tr(locale, 'المنصة'), role: roleLabel(locale, u.role),
      status: u.status, last_login: fmtMin(u.login_fmt) ?? '—', deleted: Boolean(u.deleted_at),
      blocked: u.deleted_at ? null : blockedReason(locale, u), can_enter: !(await refusal(u)),
    })
  }
  return out
}
export async function userTotal(where: string[], params: any[]) {
  return num((await db.query(`select count(*) c from users u where ${where.join(' and ')}`, params)).rows[0].c)
}
/** Business::real()->orderBy('name') */
export async function realBusinessOptions() {
  return (await db.query('select id, name from businesses where is_demo = false order by name')).rows.map((b: any) => ({ label: b.name, value: num(b.id) }))
}

const SECTION_LABELS: Record<string, string> = {
  dashboard: 'لوحة التحكم', customers: 'العملاء', products: 'المنتجات', orders: 'المبيعات', marketing: 'أدوات التسويق', inventory: 'المخزون', finance: 'المالية',
  expenses: 'مصاريف شهرية', settings: 'الإعدادات', website: 'الموقع الإلكتروني', bio: 'صفحة الروابط', integrations: 'التطبيقات التكاملية', suppliers: 'الموردين', purchases: 'المشتريات',
  employees: 'الرواتب والموظفين', pos: 'نقطة البيع', reports: 'التقارير', preparation: 'لوحة التجهيز',
}

/** PageController::permissionsFor — الأقسام بتسمياتها وهل يملكها (User::allows) */
export async function permissionsFor(locale: string, u: any) {
  u.business = await loadBusiness(u)
  u.agreement_features = (await db.query('select features from subscription_agreements where business_id = $1 limit 1', [u.business_id])).rows[0]?.features ?? null
  const flags = (K.UNPORTED_BUSINESS_FLAGS ??= {})
  const prev = flags[String(u.business_id)]
  flags[String(u.business_id)] = { inboxAvailable: false, boutiquesHold: u.business ? await holdsBoutiques(num(u.business_id), u.business) : false }
  try { return (K.SECTIONS as string[]).filter((s) => s !== BIO || bioOpen(u.business_id)).map((s) => ({ label: tr(locale, SECTION_LABELS[s] ?? s), granted: allows(u, s) })) }
  finally { if (prev === undefined) delete flags[String(u.business_id)]; else flags[String(u.business_id)] = prev }
}

/** Demo::userActivities (القارئ مدير منصّة: سطر النشاط كما كُتب) */
export async function userActivities(locale: string, userId: number, now: string, diff: (then: string, now: string, locale: string) => string, limit = 10) {
  const rows = (await db.query(`select a.*, to_char(a.created_at, 'YYYY-MM-DD HH24:MI:SS') cr from activity_logs a where a.user_id = $1 order by a.id desc limit ${limit}`, [userId])).rows
  return rows.map((a: any) => ({ text: String(a.description ?? ''), time: a.cr ? diff(a.cr, now, locale) : '—', icon: a.icon, color: a.color }))
}

/** كلّ المتاجر بالاسم (Business::orderBy('name')) */
export async function allBusinessOptions() {
  return (await db.query('select id, name from businesses order by name')).rows.map((b: any) => ({ label: b.name, value: num(b.id) }))
}
