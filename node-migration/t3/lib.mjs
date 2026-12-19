// T3 — لقطةٌ للقاعدة كلّها: كلّ صفّ في كلّ جدول. الفرق بين لقطتين = كلّ ما كتبته العمليّة، لا ما نتوقّعه فحسب.
import { q } from '../t2/lib.mjs'
const SKIP = new Set(['sessions', 'cache', 'cache_locks', 'jobs', 'failed_jobs', 'job_batches', 'migrations'])
let TABLES = null
async function tables() {
  if (TABLES) return TABLES
  const rows = await q(`select c.table_name t, bool_or(c.column_name='id') has_id from information_schema.columns c join information_schema.tables t using (table_schema, table_name) where c.table_schema='public' and t.table_type='BASE TABLE' group by 1 order by 1`)
  TABLES = rows.filter((r) => !SKIP.has(r.t)); return TABLES
}
export async function snapshot() {
  const out = {}
  await Promise.all((await tables()).map(async ({ t, has_id }) => {
    const rows = await q(`select to_jsonb(x) j from "${t}" x`)
    const m = new Map(); rows.forEach((r, i) => m.set(has_id ? String(r.j.id) : JSON.stringify(r.j), JSON.stringify(r.j)))
    out[t] = m
  }))
  // الترتيب ثابت مهما كان أيّ الاستعلامات عاد أوّلًا
  return Object.fromEntries(Object.keys(out).sort().map((t) => [t, out[t]]))
}
/** { table: { added: [row…], changed: [{id, from:{col:v}, to:{col:v}}], removed: [id…] } } للجداول التي تغيّرت فقط */
export async function changes(before) {
  const now = await snapshot(); const out = {}
  for (const t of Object.keys(now)) {
    const a = before[t] ?? new Map(); const b = now[t]; const d = { added: [], changed: [], removed: [] }
    for (const [k, v] of b) {
      if (!a.has(k)) d.added.push(JSON.parse(v))
      else if (a.get(k) !== v) {
        const x = JSON.parse(a.get(k)); const y = JSON.parse(v); const from = {}; const to = {}
        for (const c of Object.keys(y)) if (JSON.stringify(x[c]) !== JSON.stringify(y[c])) { from[c] = x[c]; to[c] = y[c] }
        d.changed.push({ id: k, from, to })
      }
    }
    for (const k of a.keys()) if (!b.has(k)) d.removed.push(k)
    if (d.added.length || d.changed.length || d.removed.length) out[t] = d
  }
  return out
}
