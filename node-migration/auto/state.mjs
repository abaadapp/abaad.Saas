// ط0 — بداية متطابقة للنظامين: «لقطة قاعدة» داخل المخطّط fnd_base من القاعدة نفسها، واستعادتها بين تشغيل Laravel وتشغيل Node.
// لماذا ليس CREATE DATABASE … TEMPLATE؟ لأنّ الخادمين (Laravel وNode) يحملان اتّصالات مفتوحة بالقاعدة نفسها، وإسقاط/إعادة إنشاء القاعدة يتطلّب قطعها
// (Node يحتفظ بمجمّع اتّصالات). الاستعادة داخل القاعدة لا تقطع شيئًا. القياس (مقارنة الكلفة) في README «الأساس المولَّد» وdocs/FOUNDATION-HOWTO.md وتتكرّر بـ`node auto/state.mjs --measure`.
import { q, db, allTables, gaps } from './lib.mjs'
import { createHash } from 'node:crypto'

const BASE = 'fnd_base'
const hashSql = (ts) => ts.map((t) => `select '${t}'::text t, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from "${t}" x`).join(' union all ')
export async function tableHashes(schema = 'public', ts) {
  ts ??= await allTables()
  const sql = ts.map((t) => `select '${t}'::text t, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from ${schema}."${t}" x`).join(' union all ')
  const o = {}; for (const r of await q(sql)) o[r.t] = r.h; return o
}
let baseHashes = null
/** يُنشئ اللقطة من الحالة الراهنة (يستبدل السابقة). يعيد الزمن بالمللي ثانية */
export async function createBaseline() {
  const t0 = performance.now(); const ts = await allTables()
  await q(`drop schema if exists ${BASE} cascade; create schema ${BASE}`)
  await q(ts.map((t) => `create table ${BASE}."${t}" as table public."${t}"`).join(';\n'))
  await q(`create table ${BASE}._seq as select sequencename n, last_value v, start_value s from pg_sequences where schemaname='public'`)
  baseHashes = await tableHashes('public', ts)
  return Math.round(performance.now() - t0)
}
export const dropBaseline = () => q(`drop schema if exists ${BASE} cascade`)
/** يعيد القاعدة إلى اللقطة: الجداول التي تغيّرت فقط (بمقارنة التجزئة)، ثمّ المتسلسلات */
export async function restoreBaseline() {
  const t0 = performance.now(); const ts = await allTables()
  if (!baseHashes) throw new Error('لا لقطة: createBaseline() أوّلًا')
  const cur = await tableHashes('public', ts); const dirty = ts.filter((t) => cur[t] !== baseHashes[t])
  if (dirty.length) {
    const c = await db.connect()
    try {
      await c.query('begin'); await c.query('set local session_replication_role = replica')
      for (const t of dirty) await c.query(`delete from public."${t}"`) // DELETE لا TRUNCATE: TRUNCATE يرفض الجداول المشار إليها بمفاتيح أجنبيّة (والمشغّلات معطَّلة بـreplica)
      for (const t of dirty) await c.query(`insert into public."${t}" overriding system value select * from ${BASE}."${t}"`)
      await c.query('commit')
    } catch (e) { await c.query('rollback'); throw e } finally { c.release() }
  }
  const seqs = await q(`select n, v, s from ${BASE}._seq`)
  await q(seqs.map((s) => (s.v == null ? `select setval('public."${s.n}"', ${s.s}, false)` : `select setval('public."${s.n}"', ${s.v}, true)`)).join(';\n'))
  restored = Date.now()
  return { ms: Math.round(performance.now() - t0), restored: dirty }
}

// ── تفريغ كامل الحالة (كلّ الجداول) كصفوف JSON ──
let meta = null
export async function tableMeta() {
  if (meta) return meta
  const ts = await allTables(); meta = {}
  const cols = await q(`select table_name t, column_name c, data_type d from information_schema.columns where table_schema='public' order by table_name, ordinal_position`)
  const pks = await q(`select tc.table_name t, kcu.column_name c from information_schema.table_constraints tc join information_schema.key_column_usage kcu on kcu.constraint_name=tc.constraint_name and kcu.table_schema=tc.table_schema where tc.table_schema='public' and tc.constraint_type='PRIMARY KEY' order by tc.table_name, kcu.ordinal_position`)
  for (const t of ts) meta[t] = { cols: {}, pk: [] }
  for (const c of cols) if (meta[c.t]) meta[c.t].cols[c.c] = c.d
  for (const p of pks) if (meta[p.t]) meta[p.t].pk.push(p.c)
  return meta
}
// متى أُخذ كلُّ تفريغ: ما بين تفريغ الأساس وتفريغ النهاية هو مدّةُ الجانب، وبها تُقاس الأوقات (auto/gate.mjs)
const when = new WeakMap(); let last = null, links = null, restored = null
/** آخرُ فرقٍ حسبته deltaOf خامًا قبل أيّ تطبيع، بساعته: { delta, clock: [بداية، نهاية], meta, links } — يُحفظ مع نتيجة الجانب ليقارنه auto/gate.mjs */
export const raw = () => last
export async function dumpState(exclude = []) {
  const from = Date.now(), m = await tableMeta(); const out = {}
  const ts = Object.keys(m).filter((t) => !exclude.includes(t))
  // بترتيب المفتاح الأساسيّ: الترتيب الفيزيائيّ يختلف بين الجانبين لصفوفٍ متطابقة (8 من 120 بيعة)؛ والمقارنة بعده صفًّا بصفّ بكلّ أعمدته والمعرّف منها
  const order = (t) => (m[t].pk.length ? ` order by ${m[t].pk.map((c) => `x."${c}"`).join(', ')}` : '')
  const sql = ts.map((t) => `select '${t}'::text t, coalesce(jsonb_agg(to_jsonb(x)${order(t)}), '[]'::jsonb) rows from "${t}" x`).join(' union all ')
  for (const r of await q(sql)) out[r.t] = r.rows
  when.set(out, [from, Date.now()])
  return out
}
/** دلتا حالة نهائيّة عن الأساس: {table: {inserted:[row], updated:[{key,before,after}], deleted:[row]}} (الجداول بلا تغيير تُحذف) */
export async function deltaOf(base, now) {
  const m = await tableMeta(); const out = {}
  for (const t of Object.keys(now)) {
    const pk = m[t].pk; const keyOf = (r) => (pk.length ? pk.map((c) => r[c]).join('|') : JSON.stringify(r))
    const b = new Map((base[t] ?? []).map((r) => [keyOf(r), r])); const n = new Map(now[t].map((r) => [keyOf(r), r]))
    const d = { inserted: [], updated: [], deleted: [] }
    const byKey = (x, y) => String(x.k).localeCompare(String(y.k), 'en', { numeric: true }) // ترتيب حتميّ بالمفتاح لا بترتيب الكومة الماديّ
    for (const [k, r] of [...n].sort((x, y) => byKey({ k: x[0] }, { k: y[0] }))) { if (!b.has(k)) d.inserted.push(r); else if (JSON.stringify(b.get(k)) !== JSON.stringify(r)) d.updated.push({ key: k, before: b.get(k), after: r }) }
    for (const [k, r] of [...b].sort((x, y) => byKey({ k: x[0] }, { k: y[0] }))) if (!n.has(k)) d.deleted.push(r)
    if (d.inserted.length || d.updated.length || d.deleted.length) out[t] = d
  }
  links ??= (await q(`select tc.table_name t, k.column_name c, u.table_name r from information_schema.table_constraints tc
    join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name and k.table_schema = tc.table_schema
    join information_schema.constraint_column_usage u on u.constraint_name = tc.constraint_name and u.table_schema = tc.table_schema
    where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public' and u.column_name = 'id'`)).map((x) => [`${x.t}.${x.c}`, x.r])
  // من لا يفرّغ القاعدة كلَّها (c8 يقرأ ما تبدّل وحدَه): بدايتُه انتهاءُ الاستعادة ونهايتُه الآن؛ وصفوفُ المستخدمين تُقرأ إن لم تكن في ما قرأ
  const users = now.users ?? (await q('select id, email, name from users'))
  last = { delta: Object.fromEntries(Object.entries(out).map(([t, d]) => [t, { inserted: [...d.inserted], updated: [...d.updated], deleted: [...d.deleted] }])), clock: [when.get(base)?.[1] ?? restored, when.get(now)?.[0] ?? Date.now()], meta: m, links, people: Object.fromEntries(users.map((r) => [String(r.email).split('@')[0], r.id])), names: Object.fromEntries(users.map((r) => [r.name, r.id])) }
  return out
}

if (process.argv[1] === import.meta.filename && process.argv.includes('--measure')) {
  const r = []; r.push(['createBaseline', await createBaseline()])
  r.push(['restore(no change)', (await restoreBaseline()).ms])
  await q(`update users set name = name || 'x' where id = 3`); r.push(['restore(1 table dirty)', (await restoreBaseline()).ms])
  await q(`insert into activity_logs (business_id, description, created_at, updated_at) select 1, 'm', now(), now() from generate_series(1,200)`).catch(() => {})
  r.push(['restore(typical write set)', (await restoreBaseline()).ms])
  const t0 = performance.now(); await dumpState(); r.push(['dumpState(all tables)', Math.round(performance.now() - t0)])
  console.log(JSON.stringify(Object.fromEntries(r))); process.exit(0)
}
