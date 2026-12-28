/**
 * C13 — المرحلة 2: الكتابةُ لمتجرٍ تجريبيٍّ واحد، يفرضها الخادم (شرطُ المالك 2026-12-28). ‎ABAAD_NODE_WRITE_SHOP=<رقم>‎؛ وبلا ضبطه لا يعمل شيءٌ من هذا الملفّ.
 *  1. كلُّ وصلةٍ ‎default_transaction_read_only=on‎: الأصلُ أنّ PostgreSQL ترفض الكتابة، ولا تُفتح إلّا معاملةٌ بعينها لطلبٍ يحقّ له.
 *  2. من الطالب؟ مستخدمُ المتجر المسموح: ‎shop‎. زائرٌ لم يدخل (صفحةُ الدخول، والدفع): ‎guest‎. وأيُّ مستخدمٍ سواهما: ‎view‎، يرى ولا يكتب ولا يتّصل بخارج.
 *  3. قبل كلّ commit يُسأل عن الصفوف التي كتبتها المعاملةُ نفسُها (xmin): صفٌّ لغير المتجر يردّ المعاملةَ كلَّها. فلا يُعتمد على أنّ الشاشة سألت عن المتجر الصحيح.
 *  4. دفاترُ الجلسة والكاش وحدها تُكتب للجميع: بلاها لا يُفتح شيء.
 * ما لا يراه الفحصُ الثالث: صفٌّ مُحي. فالزائرُ لا يمحو إلّا من الدفاتر، ومستخدمُ المتجر تحكمه حدودُ المتجر المجرَّبة.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import type pg from 'pg'
const raw = process.env.ABAAD_NODE_WRITE_SHOP
if (raw !== undefined && !/^[1-9]\d{0,9}$/.test(raw)) throw new Error('refusing: ABAAD_NODE_WRITE_SHOP is one shop number')
export const ONE_SHOP: number | null = raw === undefined ? null : Number(raw)
if (ONE_SHOP !== null && process.env.ABAAD_NODE_READ_ONLY === '1') throw new Error('refusing: ABAAD_NODE_WRITE_SHOP with ABAAD_NODE_READ_ONLY')
export type Mode = 'shop' | 'guest' | 'view'
export const asking = new AsyncLocalStorage<{ mode: Mode }>()
const mode = (): Mode => asking.getStore()?.mode ?? 'view'
export class OtherShop extends Error {
  status = 503
  constructor(what: string) { super(`refused: ${what} (writes are open for shop ${ONE_SHOP} only)`); console.error(`ONE-SHOP ${this.message}`) }
}
const BOOKS = new Set(['sessions', 'cache', 'cache_locks']), QUIET = new Set([...BOOKS, 'jobs', 'job_batches', 'failed_jobs', 'dismissed_notifications', 'password_reset_tokens'])
const TARGET = /\b(insert\s+into|update|delete\s+from)\s+(?:only\s+)?"?([a-z_][a-z0-9_]*)"?/gi, LOCKS = /\s+for\s+(?:no\s+key\s+)?update(?:\s+of\s+\w+)?(?:\s+(?:skip\s+locked|nowait))?/gi
const PLAIN = /^\s*(?:select|with|show|explain|values)\b/i, BEGIN = /^\s*(?:begin|start\s+transaction)\b/i, COMMIT = /^\s*(?:commit|end)\b/i, ROLLBACK = /^\s*rollback\s*;?\s*$/i
/** النصوصُ في الجملة ليست أسماءَ جداول */
export const targets = (sql: string) => [...sql.replace(/'(?:[^']|'')*'/g, "''").replace(/\bfor\s+(?:no\s+key\s+)?update\b(?:\s+of\s+\w+)?/gi, ' ').replace(/\bdo\s+update\s+set\b/gi, ' ').matchAll(TARGET)].map((m) => ({ del: /^delete/i.test(m[1]), table: m[2].toLowerCase() })).filter((x) => x.table !== 'set')

type Run = (...a: any[]) => Promise<any>
/** لكلّ جدولٍ: شرطُ «هذا الصفُّ ليس للمتجر»، من عمودِه أو من آبائه. وما لا طريقَ منه إلى متجرٍ لا يُكتب */
let known: Promise<Map<string, string>> | null = null
export async function rules(run: Run): Promise<Map<string, string>> {
  const cols = await run("select c.relname as t, a.attname as c from pg_class c join pg_attribute a on a.attrelid = c.oid where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace and a.attname in ('id', 'business_id') and not a.attisdropped")
  const fks = await run("select c.conrelid::regclass::text as t, c.confrelid::regclass::text as p, a.attname as f, b.attname as k from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_attribute b on b.attrelid = c.confrelid and b.attnum = c.confkey[1] where c.contype = 'f' and array_length(c.conkey, 1) = 1")
  const own = new Set(cols.rows.filter((r: any) => r.c === 'business_id').map((r: any) => r.t)), all = new Set<string>(cols.rows.map((r: any) => r.t)), out = new Map<string, string>()
  for (const r of fks.rows) all.add(r.t)
  const bad = (t: string, as: string, seen: string[]): string | null => {
    if (t === 'businesses') return `${as}.id <> ${ONE_SHOP}`
    if (own.has(t)) return `${as}.business_id is distinct from ${ONE_SHOP}`
    if (seen.length > 2) return null
    const ways = fks.rows.filter((r: any) => r.t === t && r.p !== t && !seen.includes(r.p)).map((r: any, i: number) => { const p = `${as}_${i}`, b = bad(r.p, p, [...seen, t]); return b && `exists (select 1 from "${r.p}" ${p} where ${p}."${r.k}" = ${as}."${r.f}" and (${b}))` }).filter(Boolean)
    return ways.length ? ways.join(' or ') : null
  }
  for (const t of all) { const b = bad(t, 'w', []); if (b) out.set(t, `select 1 from "${t}" w where case when w.xmin::text::bigint >= $1::bigint then pg_xact_status((w.xmin::text::bigint + $2::bigint)::text::xid8) = 'in progress' else false end and (${b}) limit 1`) }
  const demo = await run('select is_demo from businesses where id = $1', [ONE_SHOP])
  if (demo.rows[0]?.is_demo !== true) throw new OtherShop(`shop ${ONE_SHOP} is not a demo shop`)
  return out
}
async function check(run: Run, wrote: Set<string>) {
  const look = [...wrote].filter((t) => !QUIET.has(t)); if (!look.length) return
  const map = await (known ??= rules(run).catch((e) => { known = null; throw e }))
  // صفٌّ كتبته هذه المعاملةُ أو savepoint تحتها: أراه وهو «in progress». وما كتبه غيري وأراه فقد أُغلق
  const full = (await run('select pg_current_xact_id_if_assigned()::text as x')).rows[0].x; if (full === null) return
  const low = BigInt(full) & 0xffffffffn, ids = [String(low), String(BigInt(full) - low)]
  for (const t of look) {
    const sql = map.get(t); if (!sql) throw new OtherShop(`a write to ${t}, which belongs to no shop`)
    if ((await run(sql, ids)).rowCount) throw new OtherShop(`a row of another shop in ${t}`)
  }
}
export const oneShopOptions = ONE_SHOP === null ? {} : { options: '-c default_transaction_read_only=on' }
export function holdToOneShop(pool: pg.Pool): void {
  if (ONE_SHOP === null) return
  // pool.query في pg ينفّذ جملةَ المنتظر داخل سياق من أفرج عن الوصلة، فيحمل صلاحيّةَ طلبٍ آخر. هنا تُنتظر الوصلةُ بوعدٍ يعيد السياقَ إلى صاحبه
  const p = pool as any
  p.query = (first: any, ...rest: any[]) => {
    const at = rest.findIndex((x) => typeof x === 'function'), cb = at < 0 ? undefined : rest[at], args = at < 0 ? rest : rest.slice(0, at)
    const r = (async () => { const c: any = await p.connect(); try { return await c.query(first, ...args) } finally { c.release() } })()
    return cb ? void r.then((x) => cb(null, x), (e) => cb(e)) : r
  }
  pool.on('connect', (client: any) => {
    const plain = client.query.bind(client), run: Run = (...a) => plain(...a)
    let tx: null | { kind: 'wait' | 'read' | 'books' | 'open'; begin: string; wrote: Set<string> } = null, line: Promise<unknown> = Promise.resolve()
    const may = (list: { del: boolean; table: string }[], m: Mode) => {
      for (const { del, table } of list) if (!BOOKS.has(table)) {
        if (m === 'view') throw new OtherShop(`a write to ${table}`)
        if (del && m === 'guest') throw new OtherShop(`a delete from ${table}`)
      }
    }
    const one = async (first: any, rest: any[], m: Mode): Promise<any> => {
      const text: string = typeof first === 'string' ? first : first.text, list = targets(text), go = (t = text) => run(typeof first === 'string' ? t : { ...first, text: t }, ...rest)
      if (BEGIN.test(text)) { if (m === 'view') { tx = { kind: 'wait', begin: text, wrote: new Set() }; return { command: 'BEGIN', rowCount: null, rows: [], fields: [] } } const r = await run(`${text.replace(/;?\s*$/, '')} read write`); tx = { kind: 'open', begin: text, wrote: new Set() }; return r }
      if (ROLLBACK.test(text)) { const w = tx; tx = null; return w?.kind === 'wait' ? { command: 'ROLLBACK', rowCount: null, rows: [], fields: [] } : go() }
      if (COMMIT.test(text)) {
        const w = tx; if (w?.kind === 'wait') { tx = null; return { command: 'COMMIT', rowCount: null, rows: [], fields: [] } }
        if (w?.kind === 'open') try { await check(run, w.wrote) } catch (e) { tx = null; await run('rollback').catch(() => {}); throw e }
        tx = null; return go()
      }
      // سطرُ «شاهد» و«صدّر» في سجلّ متجرٍ يُشاهَد: يُجاب ولا يُكتب، كما في الظلّ
      if (m === 'view' && list.length === 1 && list[0].table === 'activity_logs' && !list[0].del) return { command: 'NOT SENT', rowCount: 1, rows: /\breturning\b/i.test(text) ? [{ id: 0 }] : [], fields: [] }
      may(list, m)
      if (tx) {
        if (tx.kind === 'wait') { const books = /\b(?:sessions|cache|cache_locks)\b/i.test(text); await run(`${tx.begin.replace(/;?\s*$/, '')}${books ? ' read write' : ''}`); tx.kind = books ? 'books' : 'read' }
        for (const x of list) tx.wrote.add(x.table)
        return go(tx.kind === 'read' ? text.replace(LOCKS, '') : text)
      }
      if (!list.length && (m === 'view' || (PLAIN.test(text) && !/\bnextval\b|\bsetval\b/i.test(text)))) return go(text.replace(LOCKS, ''))
      await run('begin read write')
      try { const r = await go(); await check(run, new Set(list.map((x) => x.table))); await run('commit'); return r } catch (e) { await run('rollback').catch(() => {}); throw e }
    }
    client.query = (first: any, ...rest: any[]) => {
      const text = typeof first === 'string' ? first : first?.text
      if (typeof text !== 'string' || typeof first?.submit === 'function') return plain(first, ...rest)
      const m = mode(), own = typeof first === 'object' ? first.callback : undefined, at = rest.findIndex((x) => typeof x === 'function'), cb = own ?? (at < 0 ? undefined : rest[at]); if (at >= 0) rest = rest.slice(0, at); if (own) { first = { ...first }; delete first.callback }
      const r = line.then(() => one(first, rest, m)); line = r.catch(() => {})
      return cb ? void r.then((x) => cb(null, x), (e) => cb(e)) : r
    }
  })
  // من يشاهد لا يُرسل شيئًا إلى خارج: لا رسالةَ ولا «قُرئت» ولا رابطَ دفع
  const out = globalThis.fetch
  globalThis.fetch = (async (...a: Parameters<typeof out>) => { if (mode() === 'view') throw new OtherShop('a call to the outside'); return out(...a) }) as typeof out
}
