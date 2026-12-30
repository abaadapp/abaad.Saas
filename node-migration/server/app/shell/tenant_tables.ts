/** C10 — TenantTables وRestoreIsolation: ما هو للمتجر من جداول القاعدة، وما لا يجوز أن تشير إليه نسخةٌ تُستعاد */
import type { PoolClient } from 'pg'
import pg from 'pg'
import type { Queryable } from '../settings/business.js'
import { S } from './constants.js'

type Row = Record<string, any>
const T = S.TENANT
export const TABLES: string[] = T.ORDER
/** جداولُ تأتي مع تغييرٍ للقاعدة لم يُركَّب في كلّ مكان بعد (deploy/paymob-refunds): ما غاب منها لا يُنسخ ولا يُستعاد، ولا يُسقط النسخةَ */
const COMING = ['paymob_refunds', 'paymob_statement_checks', 'paymob_refund_treatments']
export async function tablesNow(on: Queryable): Promise<string[]> {
  const { rows } = await (on as PoolClient).query('select t from unnest($1::text[]) t where to_regclass(t) is null', [COMING])
  const gone = new Set(rows.map((r: Row) => r.t))
  return gone.size ? TABLES.filter((t) => !gone.has(t)) : TABLES
}
const THROUGH = T.THROUGH as Record<string, string[]>
export const columnsIn = (map: object, table: string): string[] =>
  (map as Record<string, string[]>)[table] ?? []

/** قيمُ الصفّ كما تعطيها PHP: الأعدادُ الصحيحة والمنطقيّة بأنواعها، وغيرُها نصٌّ كما كتبته القاعدة */
const INTS = [20, 21, 23]
const raw = {
  getTypeParser: (oid: number, format?: any) =>
    INTS.includes(oid) ? Number : oid === 16 ? pg.types.getTypeParser(16, format) : (v: string) => v,
}
export async function rawRows(on: Queryable, text: string, values: unknown[] = []): Promise<Row[]> {
  const { rows } = await (on as PoolClient).query({ text, values, types: raw } as any)
  return rows
}
/** شرطُ «صفوفُ هذا المتجر»؛ وما لا عمودَ متجرٍ فيه يُعرف بأبيه. ‎$1‎ المتجر */
export function owned(table: string): string {
  const via = THROUGH[table]
  if (!via) return 'business_id = $1'
  return `"${via[1]}" in (select id from "${via[0]}" where ${owned(via[0])})`
}
export const parentOf = (table: string): string[] | undefined => THROUGH[table]

export class RestoreCrossesTenant extends Error {}
export const filled = (v: unknown): boolean =>
  !(v === null || v === undefined || (typeof v === 'string' && v.trim() === ''))
type Owned = { paths: Set<string>; hosts: Set<string> }
/** ملفّاتُ المتجر ونطاقاتُه قبل المحو: ما ليس منها في النسخة يُسقط */
export async function ownedNow(on: Queryable, bid: number): Promise<Owned> {
  const paths = new Set<string>()
  const add = async (sql: string, params: unknown[]) => {
    for (const r of await rawRows(on, sql, params)) if (filled(r.v)) paths.add(String(r.v))
  }
  for (const [table, columns] of Object.entries(T.FILES as Record<string, string[]>))
    for (const c of columns)
      await add(`select "${c}" as v from "${table}" where ${owned(table)} and "${c}" is not null`, [
        bid,
      ])
  await add('select value as v from settings where business_id = $1 and key = any($2)', [
    bid,
    T.FILE_SETTINGS,
  ])
  await add('select logo as v from businesses where id = $1', [bid])
  const domains = 'select normalized_hostname as v from website_domains where business_id = $1'
  const hosts = await rawRows(on, domains, [bid])
  return { paths, hosts: new Set(hosts.map((r) => String(r.v))) }
}
/** صفٌّ من النسخة بلا ملفٍّ ليس للمتجر؛ وnull لنطاقٍ ليس له */
export function cleanRow(table: string, given: Row, { paths, hosts }: Owned): Row | null {
  const row = { ...given }
  const foreign = (v: unknown) => filled(v) && !paths.has(String(v))
  for (const c of columnsIn(T.FILES, table)) if (foreign(row[c])) row[c] = null
  if (table === 'settings' && (T.FILE_SETTINGS as string[]).includes(row.key) && foreign(row.value))
    row.value = null
  if (table === 'website_domains' && !hosts.has(String(row.normalized_hostname ?? ''))) return null
  return row
}
/** أبناءٌ بلا عمود متجر: آباؤهم المذكورون للمتجر، وإلّا رُفضت النسخة */
export async function assertParents(tx: PoolClient, table: string, rows: Row[], bid: number) {
  const via = parentOf(table)
  if (!via) return
  const wanted = new Set(rows.map((r) => r[via[1]] ?? null).filter((v) => v !== null))
  if (!wanted.size) return
  const ids = [...wanted].map((v) => Math.trunc(Number(v)) || 0)
  const { rows: mine } = await tx.query(
    `select id from "${via[0]}" where ${owned(via[0])} and id = any($2)`,
    [bid, ids]
  )
  const known = new Set(mine.map((r) => Number(r.id)))
  if (ids.some((id) => !known.has(id))) throw new RestoreCrossesTenant(`${table}.${via[1]}`)
}
const FOREIGN_KEYS = `select c.relname as t, a.attname as c, f.relname as f
  from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_class f on f.oid = k.confrelid
  join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
  where k.contype = 'f' and cardinality(k.conkey) = 1 and c.relnamespace = 'public'::regnamespace`
/** بعد الإدراج: لا صفَّ للمتجر يشير إلى صفّ متجرٍ آخر، بمفتاحٍ معلَنٍ في القاعدة أو في القائمة */
export async function assertReferences(tx: PoolClient, bid: number): Promise<void> {
  const tables = await tablesNow(tx)
  const tenant = new Set([...tables, 'users', 'businesses'])
  const { rows: keys } = await tx.query(FOREIGN_KEYS)
  const others = (f: string) =>
    f === 'businesses'
      ? 'select id from businesses where id <> $1'
      : f === 'users'
        ? 'select id from users where business_id is not null and business_id <> $1'
        : `select id from "${f}" where id not in (select id from "${f}" where ${owned(f)})`
  for (const table of tables) {
    const refs: Record<string, string> = { ...(T.UNDECLARED as Record<string, Row>)[table] }
    for (const k of keys) if (k.t === table) refs[k.c] = k.f
    delete refs.business_id
    for (const [column, foreign] of Object.entries(refs)) {
      if (!tenant.has(foreign)) continue
      const { rows } = await tx.query(
        `select 1 from "${table}" where ${owned(table)} and "${column}" is not null and "${column}" in (${others(foreign)}) limit 1`,
        [bid]
      )
      if (rows.length) throw new RestoreCrossesTenant(`${table}.${column} → ${foreign}`)
    }
  }
}
