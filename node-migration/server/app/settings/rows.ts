/** C4 — ما يفعله Eloquent عند الحفظ: لا يُكتب إلّا ما تبدّل، و`updated_at` معه وحده */
import type { PoolClient } from 'pg'
import { db } from '../t4/env.js'
import { NOW } from './activity.js'
import type { Queryable } from './business.js'

type Row = Record<string, any>
const pool: Queryable = db
export async function all(sql: string, params: unknown[] = [], on = pool): Promise<Row[]> {
  const { rows } = await on.query(sql, params)
  return rows
}
export async function first(sql: string, params: unknown[] = [], on = pool): Promise<Row | null> {
  const [row] = await all(sql, params, on)
  return row ?? null
}
/** العمودُ الأوّل من الصفّ الأوّل، أو null بلا صفّ */
export async function scalar(sql: string, params: unknown[] = [], on = pool): Promise<any> {
  const row = await first(sql, params, on)
  return row ? Object.values(row)[0] : null
}
export async function column(sql: string, params: unknown[] = [], on = pool): Promise<any[]> {
  const rows = await all(sql, params, on)
  return rows.map((r) => Object.values(r)[0])
}
export async function rowCount(sql: string, params: unknown[] = [], on = pool): Promise<number> {
  const r = await on.query(sql, params)
  return r.rowCount ?? 0
}
export const exists = async (sql: string, params: unknown[] = [], on = pool): Promise<boolean> => {
  const row = await first(sql, params, on)
  return row !== null
}
export async function transaction<T>(work: (tx: PoolClient) => Promise<T>): Promise<T> {
  const tx = await db.connect()
  try {
    await tx.query('begin')
    const out = await work(tx)
    await tx.query('commit')
    return out
  } catch (e) {
    await tx.query('rollback')
    throw e
  } finally {
    tx.release()
  }
}
const numeric = (v: unknown) =>
  typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))
/** originalIsEquivalent: المتساويان حرفًا، والعددان بنصٍّ واحد («5» و5 نعم، و«300» و«300.000» لا) */
const equivalent = (a: unknown, b: unknown) =>
  a === b ||
  (numeric(a) && numeric(b) && String(a) === String(b)) ||
  (a !== null && typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b))
export const dirty = (row: Row, changes: Row): Row =>
  Object.fromEntries(
    Object.entries(changes).filter(([k, v]) => !equivalent(v ?? null, row[k] ?? null))
  )
const value = (v: unknown) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)

/** ‎$model->update($changes)‎ — يعيد ما تبدّل */
export async function saveRow(tx: PoolClient, table: string, row: Row, changes: Row): Promise<Row> {
  const set = dirty(row, changes)
  const keys = Object.keys(set)
  if (keys.length)
    await tx.query(
      `update ${table} set ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = ${NOW} where id = $1`,
      [row.id, ...keys.map((k) => value(set[k]))]
    )
  return set
}
/** ‎Model::create()‎ — يعيد المعرّف */
export async function insertRow(tx: PoolClient, table: string, data: Row): Promise<number> {
  const keys = Object.keys(data)
  const { rows } = await tx.query(
    `insert into ${table} (${keys.join(', ')}, created_at, updated_at) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}, ${NOW}, ${NOW}) returning id`,
    keys.map((k) => value(data[k]))
  )
  return Number(rows[0].id)
}
/** ‎findOrFail‎ يأخذ رقمًا من المسار؛ وما فوق bigint لا صفَّ له */
export const idParam = (v: unknown): string => (/^\d{1,18}$/.test(String(v)) ? String(v) : '0')
