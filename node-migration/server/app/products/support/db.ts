/**
 * C14 — ما يفعله Eloquent بالصفوف: الإدراج والتعديل بقيم المدخل كما هي، ومقارنةُ ما تبدّل بأصناف الأعمدة (casts)،
 * وختمُ التغيير: كلُّ جملةِ كتابةٍ على جدولٍ تراه الشاشات تُعلَّم في الطلب (LiveStamp::observe) ولو لم تمسّ صفًّا أو رُدّت معاملتُها.
 */
import type { PoolClient } from 'pg'
import { ValidationException } from '../../core/validation/index.js'
import { NOW } from '../../settings/activity.js'
import type { Queryable } from '../../settings/business.js'
import { Abort, modelNotFound, type Ctx } from '../../settings/http.js'
import { setLocale } from '../../t3d/period.js'
import { float14 } from '../../t3/money.js'
import { db } from '../../t4/env.js'

export { NOW }
export type Row = Record<string, any>
export type Q = PoolClient

/** LiveStamp::QUIET ممّا قد يُكتب من هذا القسم */
const QUIET = new Set(['sessions', 'cache', 'cache_locks', 'jobs', 'notification_states', 'dismissed_notifications'])
const WRITE = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?(\w+)/i
export function observe(c: Pick<Ctx, 'wrote'>, sql: string) {
  const m = WRITE.exec(sql)
  if (m && !QUIET.has(m[1].toLowerCase())) c.wrote = true
}
/** عددٌ يصل PDO نصًّا كما تكتبه PHP ‏(precision=14) */
const bind = (v: unknown) =>
  typeof v === 'number' && !Number.isInteger(v) ? float14(v) : v === undefined ? null : v

/** اتّصالُ الطلب خارج المعاملة */
export const pool = (c: Ctx): Queryable => ({
  query: async (sql, params = []) => {
    const r = await db.query(sql, params.map(bind))
    observe(c, sql) // QueryExecuted: بعد نجاح الجملة
    return r
  },
})
export async function all(q: Queryable, sql: string, params: unknown[] = []): Promise<Row[]> {
  const { rows } = await q.query(sql, params.map(bind))
  return rows
}
export async function first(q: Queryable, sql: string, params: unknown[] = []): Promise<Row | null> {
  const [row] = await all(q, sql, params)
  return row ?? null
}
export async function value(q: Queryable, sql: string, params: unknown[] = []): Promise<any> {
  const row = await first(q, sql, params)
  return row ? Object.values(row)[0] : null
}
export async function ids(q: Queryable, sql: string, params: unknown[] = []): Promise<number[]> {
  const rows = await all(q, sql, params)
  return rows.map((r) => Number(Object.values(r)[0]))
}
export const exists = async (q: Queryable, sql: string, params: unknown[] = []) =>
  (await first(q, sql, params)) !== null
export async function run(q: Queryable, sql: string, params: unknown[] = []): Promise<number> {
  const r = await q.query(sql, params.map(bind))
  return r.rowCount ?? 0
}

/** ‎DB::transaction()‎ */
export async function transaction<T>(c: Ctx, work: (tx: Q) => Promise<T>): Promise<T> {
  const tx = await db.connect()
  // ما على الاتّصال من قبلُ (الظلُّ لا يكتب، وعلامةُ الانقطاع: t4/env.ts) يعود كما كان. كان يُحذف، فيبقى الاتّصالُ في المجموعة بلا حارسه
  const own = Object.getOwnPropertyDescriptor(tx, 'query')
  const raw = tx.query.bind(tx) as (...a: any[]) => any
  setLocale(tx, c.locale)
  // كلُّ ما يُنفَّذ على الاتّصال، ومنه ما تنفّذه الخدماتُ المستورَدة
  ;(tx as any).query = async (sql: any, ...rest: any[]) => {
    const r = await raw(sql, ...rest)
    observe(c, typeof sql === 'string' ? sql : sql.text)
    return r
  }
  try {
    await tx.query('begin')
    const out = await work(tx)
    await tx.query('commit')
    return out
  } catch (e) {
    await tx.query('rollback')
    throw e
  } finally {
    if (own) Object.defineProperty(tx, 'query', own)
    else delete (tx as any).query
    tx.release()
  }
}

// ───────── الصفوف ─────────
type Cast = 'bool' | 'int' | 'float' | 'json' | 'day' | 'moment' | `dec${number}`
/** ‎$casts‎ في نماذج هذا القسم */
const CASTS: Record<string, Record<string, Cast>> = {
  products: { price: 'dec3', cost: 'dec3', active: 'bool', published: 'bool', website_sold_out: 'bool', pos_enabled: 'bool', tracks_stock: 'bool', description_web_enabled: 'bool', description_pos_enabled: 'bool' },
  product_variants: { price: 'dec3', active: 'bool', sort_order: 'int' },
  product_images: { sort_order: 'int' },
  recipe_items: { quantity: 'dec3', wastage_percent: 'dec2', sort_order: 'int' },
  addons: { price: 'dec3', active: 'bool', pos_enabled: 'bool', web_enabled: 'bool', inventory_quantity: 'dec3' },
  categories: { card_hidden: 'bool' },
}
export const declareCasts = (table: string, casts: Record<string, Cast>) => {
  CASTS[table] = casts
}
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
/** ‎(string)‎ */
export const phpStr = (v: unknown): string =>
  v === null || v === undefined || v === false ? '' : v === true ? '1' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : float14(v)) : String(v)
/** ‎(float)‎ */
export function phpFloat(v: unknown): number {
  if (typeof v === 'number') return v
  if (typeof v === 'boolean') return v ? 1 : 0
  const n = Number.parseFloat(phpStr(v))
  return Number.isNaN(n) ? 0 : n
}
/** ‎(int)‎ */
export const phpInt = (v: unknown): number => Math.trunc(phpFloat(v)) || 0
/** ‎(bool)‎ لقيمةٍ قبلها التحقّق */
export const phpBool = (v: unknown): boolean => !(v === null || v === undefined || v === false || v === 0 || v === '' || v === '0')

/** قيمةٌ عشريّة إلى ‎$places‎ خانات بنصف-إلى-أعلى على نصّها (Eloquent asDecimal ← Brick\Math HALF_UP) */
export function decimal(v: unknown, places: number): string {
  const s = phpStr(v).trim()
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s)
  if (!m) return s
  const e = Number(m[4] ?? 0)
  let digits = (m[2] || '0') + (m[3] ?? '')
  let scale = (m[3] ?? '').length - e
  if (scale < 0) { digits += '0'.repeat(-scale); scale = 0 }
  let n = BigInt(digits)
  if (scale > places) {
    const d = 10n ** BigInt(scale - places)
    n = (n * 2n + d) / (d * 2n)
  } else n *= 10n ** BigInt(places - scale)
  const t = n.toString().padStart(places + 1, '0')
  const sign = m[1] === '-' && n !== 0n ? '-' : ''
  return places ? `${sign}${t.slice(0, -places)}.${t.slice(-places)}` : sign + t
}
/** Model::originalIsEquivalent */
export function equivalent(cast: Cast | undefined, original: unknown, now: unknown): boolean {
  if (now === original) return true
  if (now === null || now === undefined) return original === null || original === undefined
  if (original === null || original === undefined) return false
  if (cast === 'bool') return phpBool(now) === phpBool(original)
  if (cast === 'int') return phpInt(now) === phpInt(original)
  if (cast?.startsWith('dec')) return decimal(now, Number(cast.slice(3))) === decimal(original, Number(cast.slice(3)))
  const a = phpStr(now), b = phpStr(original)
  return NUMERIC.test(a) && NUMERIC.test(b) ? a === b : typeof now === typeof original && a === b
}
/** ‎$model->update($data)‎ على صفٍّ مقروء: يكتب ما تبدّل وحده ومعه updated_at، ويعيد الصفّ بعد الكتابة */
export async function save(q: Queryable, table: string, row: Row, data: Row): Promise<Row> {
  const casts = CASTS[table] ?? {}
  const keys = Object.keys(data).filter((k) => !equivalent(casts[k], row[k], data[k]))
  if (!keys.length) return row
  const after = await first(
    q,
    `update ${table} set ${keys.map((k, i) => `"${k}" = $${i + 2}`).join(', ')}, updated_at = ${NOW} where id = $1 returning *`,
    [row.id, ...keys.map((k) => data[k] ?? null)]
  )
  return after ?? row
}
/** ‎Model::create()‎ */
export async function create(q: Queryable, table: string, data: Row): Promise<Row> {
  const keys = Object.keys(data)
  const row = await first(
    q,
    `insert into ${table} (${keys.map((k) => `"${k}"`).join(', ')}, updated_at, created_at) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}, ${NOW}, ${NOW}) returning *`,
    keys.map((k) => data[k] ?? null)
  )
  return row!
}
/** حذفٌ ناعم */
export const trash = (q: Queryable, table: string, id: unknown) =>
  run(q, `update ${table} set deleted_at = ${NOW}, updated_at = ${NOW} where id = $1`, [id])

// ───────── المعرّفات والرفض ─────────
/** ‎PHP_INT_MAX‎ وأكبرُ bigint في PostgreSQL */
export const MAX_ID = 9223372036854775807n
/** معرّفٌ من المسار بلا قيد أرقام (‎int $x‎ في المتحكّم): غيرُ العدد خطأُ نوعٍ في PHP ⇒ 500 */
export function intParam(v: unknown): string {
  const s = String(v)
  if (/^\d+$/.test(s) && BigInt(s) <= MAX_ID) return BigInt(s).toString()
  if (/^\s*[+-]?\d{1,18}(\.0*)?\s*$/.test(s)) return String(Math.trunc(Number(s)))
  throw new Error(`Argument must be of type int, string given (${s})`)
}
/** ‎{id}‎ مقيَّدٌ بالأرقام؛ وما فوق bigint خطأٌ في PHP وPostgreSQL */
export const idOf = (c: Ctx, name = 'id'): string => intParam(c.http.params[name])
/** ‎$id‎ بلا نوعٍ في المتحكّم: يبقى كما كُتب (‎007‎) في رسالة 404 */
export const rawIdOf = (c: Ctx, name = 'id'): string => (intParam(c.http.params[name]), String(c.http.params[name]))
/** ‎Model::where('business_id', …)->findOrFail($id)‎ */
export async function findOrFail(q: Queryable, model: string, sql: string, params: unknown[], id: unknown): Promise<Row> {
  const row = await first(q, sql, params)
  if (!row) throw modelNotFound(model, id)
  return row
}
export const productOf = (c: Ctx, id: unknown, q: Queryable = db, lock = false) =>
  findOrFail(q, 'Product', `select * from products where business_id = $1 and id = $2 and deleted_at is null${lock ? ' for update' : ''}`, [c.bid, id], id)
export const refuse = (c: Ctx, errors: Record<string, string>) => ValidationException.withMessages(errors, c.locale)
export const forbid = (status: number, message = '') => new Abort(status, message)
export const lockShop = (q: Queryable, bid: number) => q.query('select id from businesses where id = $1 for update', [bid])
