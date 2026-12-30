/**
 * C9 — ما يشترك فيه القسم: القراءةُ بأنواع PDO، حفظُ الصفّ كما يحفظه Eloquent، إعداداتُ التسويق، ذاكرةُ Laravel (جدول cache)، والترقيم.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { PhpArray, str, isArr, type PhpValue } from '../core/validation/php.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { env } from '../console/ctx.js'
import { PhpFloat, serialize, unserialize } from '../console/php_serialize.js'
import { formatTime, systemNow } from '../core/validation/timelib.js'
import { NOW, logActivity } from '../settings/activity.js'
import { featureRefusal, planOpens, type Queryable } from '../settings/business.js'
import { Abort, type Ctx, type Handler } from '../settings/http.js'
import { httpBuildQuery } from '../settings/php.js'
import { transaction } from '../settings/rows.js'
import type { Ctx as ReportCtx } from '../reports/context.js'
import { appNow } from '../reports/context.js'
import { C as RC } from '../reports/constants.js'
import { filterInt, type Locale } from '../reports/php.js'
import { may } from '../settings/permissions.js'
import { registeredFromManifest } from '../manifest/registered.js'
import { db } from '../t4/env.js'
import { K } from './constants.js'

export type Row = Record<string, any>
const PARSERS: Record<number, (v: string) => unknown> = { 16: (v) => v === 't', 20: Number, 21: Number, 23: Number, 700: Number, 701: Number }
const types = { getTypeParser: (oid: number) => PARSERS[oid] ?? ((v: string) => v) }
/** العشريُّ والتاريخُ وJSON نصٌّ كما يعطيها PDO، والصحيحُ عدد، والمنطقيُّ منطقيّ */
export async function rows(sql: string, params: unknown[] = [], on: Queryable = db): Promise<Row[]> {
  const r = await (on as any).query({ text: sql, values: params, types })
  return r.rows
}
export const row = async (sql: string, params: unknown[] = [], on?: Queryable): Promise<Row | null> => (await rows(sql, params, on))[0] ?? null
/** العمودُ الأوّل من الصفّ الأوّل */
export async function value(sql: string, params: unknown[] = [], on?: Queryable): Promise<any> {
  const r = await row(sql, params, on)
  return r ? Object.values(r)[0] : null
}
export const count = async (sql: string, params: unknown[] = [], on?: Queryable): Promise<number> => Number(await value(sql, params, on))
export { transaction, NOW }

/** LiveStamp::observe: ما كُتب في الطلب، جدولًا جدولًا — والصامتُ منها لا يحرّك ختم المتجر */
const written = new AsyncLocalStorage<Set<string>>()
const QUIET = new Set(K.LiveStamp.QUIET as string[])
export async function observed<T>(work: () => Promise<T>, then: (tables: Set<string>) => void): Promise<T> {
  const tables = new Set<string>()
  try { return await written.run(tables, work) } finally { then(tables) }
}
/** كلُّ كتابةٍ في القسم تمرّ من هنا. يعيد عددَ الصفوف */
export async function exec(sql: string, params: unknown[] = [], on: Queryable = db): Promise<number> {
  const table = /^\s*(?:insert\s+into|update|delete\s+from)\s+(\w+)/i.exec(sql)![1]
  const r = await on.query(sql, params)
  if (!QUIET.has(table)) written.getStore()?.add(table)
  return r.rowCount ?? 0
}
/** ‎Model::create()‎ — يعيد المعرّف */
export async function insert(table: string, data: Row, on: Queryable = db): Promise<number> {
  const keys = Object.keys(data)
  const r = await on.query(`insert into ${table} (${keys.join(', ')}, created_at, updated_at) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}, ${NOW}, ${NOW}) returning id`, keys.map((k) => data[k] ?? null))
  if (!QUIET.has(table)) written.getStore()?.add(table)
  return Number(r.rows[0].id)
}

const numeric = (v: unknown) => (typeof v === 'number' || typeof v === 'string') && String(v).trim() !== '' && Number.isFinite(Number(v))
/** originalIsEquivalent: `floats` أعمدةُ cast ‎float‎ تُقارَن قيمةً لا نصًّا */
const same = (a: unknown, b: unknown, float: boolean) =>
  a === b || (a !== null && b !== null && numeric(a) && numeric(b) && (float ? Math.abs(Number(a) - Number(b)) < 1e-15 : String(a) === String(b)))
/** ‎$model->forceFill($changes)->save()‎: ما تبدّل وحدَه ومعه updated_at؛ والصفُّ في الذاكرة يحمل الجديد. `encode` لأعمدةٍ مشفَّرة */
export async function save(table: string, model: Row, changes: Row, o: { floats?: string[]; encode?: (k: string, v: unknown) => unknown; on?: Queryable } = {}): Promise<Row> {
  const set = Object.entries(changes).filter(([k, v]) => !same(v ?? null, model[k] ?? null, o.floats?.includes(k) ?? false))
  if (set.length) await exec(`update ${table} set ${set.map(([k], i) => `${k} = $${i + 2}`).join(', ')}, updated_at = ${NOW} where id = $1`, [model.id, ...set.map(([k, v]) => (o.encode ? o.encode(k, v ?? null) : (v ?? null)))], o.on)
  Object.assign(model, changes)
  return Object.fromEntries(set)
}
/** ‎now()‎ في التطبيق نصًّا، و`shift` ثوانٍ تُزاد */
export const nowText = (shift = 0, format = 'Y-m-d H:i:s') => { const n = systemNow(); return formatTime({ sse: n.sse + shift, us: 0 }, format, K.APP_TZ as unknown as string) }
/** ‎toIso8601String()‎ لعمودٍ زمنيّ بتوقيت التطبيق (مسقط بلا توقيتٍ صيفيّ) */
export const iso = (v: string | null | undefined): string | null => (v ? `${v.slice(0, 10)}T${v.slice(11, 19)}+04:00` : null)

// ───── MarketingSettings ─────
export type Settings = Record<string, string>
const GROUPS = K.MarketingSettings.GROUPS as Record<string, Settings>
export async function group(bid: number, name: string, on?: Queryable): Promise<Settings> {
  const out: Settings = { ...GROUPS[name] }
  for (const s of await rows('select key, value from settings where business_id = $1 and key = any($2)', [bid, Object.keys(out)], on)) if (s.value !== null) out[s.key] = s.value
  return out
}
/** ‎MarketingSettings::save‎ — مفتاحًا مفتاحًا بترتيب ما أُعطي، وما ليس من المجموعة يسقط */
export async function saveGroup(bid: number, name: string, values: Record<string, unknown>, on: Queryable = db): Promise<void> {
  for (const [key, raw] of Object.entries(values)) {
    if (!Object.hasOwn(GROUPS[name], key)) continue
    const v = typeof raw === 'boolean' ? (raw ? '1' : '0') : str((raw ?? '') as PhpValue)
    const old = await row('select * from settings where business_id = $1 and key = $2 limit 1', [bid, key], on)
    if (old) await save('settings', old, { value: v }, { on })
    else await insert('settings', { business_id: bid, key, value: v }, on)
  }
}

// ───── Cache (DatabaseStore) ─────
// على وصلة الطلب نفسِها كما في Laravel (`on`): من في معاملةٍ لا يأخذ من المجموعة وصلةً ثانية
type On = { query: (text: string, values: any[]) => Promise<any> }
const cacheKey = (key: string) => (K.CACHE_PREFIX as unknown as string) + key
export async function cacheGet(key: string, on: On = db): Promise<any> {
  const r = (await on.query('select value from cache where key = $1 and expiration > $2', [cacheKey(key), Math.floor(Date.now() / 1000)])).rows[0] ?? null
  return r === null ? null : plain(unserialize(/[:;]/.test(r.value) ? r.value : Buffer.from(r.value, 'base64').toString('utf8')))
}
export async function cachePut(key: string, v: unknown, seconds: number, on: On = db): Promise<void> {
  await on.query('insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration', [cacheKey(key), serialize(v), Math.floor(Date.now() / 1000) + seconds])
}
export const cacheForget = async (key: string, on: On = db): Promise<void> => void (await on.query('delete from cache where key = $1', [cacheKey(key)]))
/** ما يعيده unserialize ⇒ قيمُ JS */
function plain(v: any): any {
  if (Array.isArray(v)) return v.map(plain)
  if (v instanceof PhpFloat) return v.value
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : v
}

// ───── الباب ─────
const PLAN = K.CheckPlanFeature.ROUTES as Record<string, string>
/** ‎CheckPlanFeature::featureFor‎ */
export function featureFor(route: string): string | null {
  if (Object.hasOwn(PLAN, route)) return PLAN[route]
  for (const [p, key] of Object.entries(PLAN)) if (p.endsWith('*') && route.startsWith(p.slice(0, -1))) return key
  return null
}
/** ‎may:الفعل‎ كما أعلنه المسار */
const actionOf = (route: string) => registeredFromManifest().find((r) => r.name === route)?.laravelMiddleware.find((m) => m.startsWith('may:'))?.slice(4)
/** وسيطا `plan` ثمّ `may` بعد الصلاحيات وقبل المتحكّم */
export const planned = (handler: Handler): Handler => async (c, request) => {
  const key = featureFor(c.http.route!.name!)
  if (key !== null && !(await planOpens(db, c.shop, key, c.http.route!.name!))) throw new Abort(403, featureRefusal(c.locale, c.shop, key))
  const action = actionOf(c.http.route!.name!)
  if (action !== undefined && !may(c.user, action)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
  return observed(() => handler(c, request), (tables) => { if (tables.size) c.wrote = true })
}
export const log = (c: Ctx, action: string, description: string, o: { subject_id?: number; subject_type?: string } = {}) =>
  logActivity(db, c, action, description, { subjectId: o.subject_id, subjectType: o.subject_type })
export const reportCtx = (c: Ctx): ReportCtx => ({ db, bid: c.bid, locale: c.locale as Locale, user: c.user as any, now: appNow(), cap: RC.LIMIT })
/** الاستعلامُ كما تقرؤه ReportingPeriod: نصوصٌ، والمصفوفةُ مصفوفة */
export const queryOf = (request: LaravelRequest): Record<string, unknown> => Object.fromEntries([...request.all.entries()].map(([k, v]) => [String(k), isArr(v) ? [v] : v]))

// ───── الترقيم ─────
export type Page = { page: number; size: number; offset: number }
/** ‎Paginator::resolveCurrentPage‎: عددٌ صحيحٌ من 1، وإلّا الأولى */
export function pageOf(request: LaravelRequest, size: number): Page {
  const raw = request.input('page')
  const n = typeof raw === 'string' || typeof raw === 'number' ? filterInt(raw) : false
  const page = n !== false && n >= 1 ? n : 1
  return { page, size, offset: (page - 1) * size }
}
/** ‎Pagination::meta($paginator->withQueryString())‎ */
export function meta(c: Ctx, request: LaravelRequest, p: Page, total: number, shown: number) {
  const last = Math.max(Math.ceil(total / p.size), 1), first = shown ? p.offset + 1 : null
  const base = `${c.http.request.protocol()}://${c.http.request.host()}${c.http.request.url()}`
  const url = (n: number) => {
    const q = PhpArray.of([...request.all.entries()].filter(([k]) => k !== 'page'))
    q.set('page', n)
    return `${base}?${httpBuildQuery(q)}`
  }
  return { current_page: p.page, last_page: last, from: first, to: first === null ? null : first + shown - 1, total, prev_page_url: p.page > 1 ? url(p.page - 1) : null, next_page_url: p.page < last ? url(p.page + 1) : null }
}

// ───── أوّليّاتُ PHP ─────
/** ‎$x ?: $y‎ يسقط هذه */
export const falsy = (v: unknown) => v === null || v === undefined || v === '' || v === '0' || v === 0 || v === false || (Array.isArray(v) && !v.length) || (isArr(v) && !v.size)
/** ‎(float)‎ على نصٍّ أو عدد */
export const toFloat = (v: unknown): number => { if (typeof v === 'number') return v; if (v === true) return 1; const m = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(String(v ?? '')); return m ? Number(m[0]) : 0 }
export const toInt = (v: unknown): number => { const n = toFloat(v); return Number.isFinite(n) ? Math.trunc(n) : 0 }
/** ‎blank()‎ لنصٍّ أو null */
export const blank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '') === '') || (Array.isArray(v) && !v.length)
export const config = (key: string, fallback: string | null = null) => { const v = env(key, fallback)?.replace(/^'(.*)'$/, '$1') ?? null; return v === 'null' || v === '(null)' ? null : v }
