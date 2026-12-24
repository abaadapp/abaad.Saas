// ط0 — يستخلص قيم معاملات المسار من القاعدة المبذورة: صفّ في متجر الفاعل، صفّ في متجرٍ آخر (عزل)، معرّف غير موجود، قيمة غير رقميّة.
// الجدول: من الربط الضمنيّ في المانيفست إن وُجد، وإلّا من المقطع الذي يسبق المعامل في المسار (orders/{number} → orders)، ويُتحقَّق بوجوده في القاعدة.
// ما لا يُستنتج يُسجَّل «بلا مصدر» (no-source) ويُجرَّب بالقيم الاصطناعيّة وحدها — ويظهر في التقرير كي تُبذَر بياناته أو يُضاف override.
import { q } from './lib.mjs'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const OVR = resolve(import.meta.dirname, 'param-sources.json')
const overrides = existsSync(OVR) ? JSON.parse(readFileSync(OVR, 'utf8')) : {}
let cols = null
async function schema() {
  // يُسنَد بعد اكتمال الاستعلام: كان يُسنَد فارغًا قبله، فيفقد أوّلُ مسارٍ ذي معاملٍ حالاتِ الفاعلين المتزامنين (رصدها C11)
  if (!cols) { const all = {}; for (const r of await q(`select table_name t, column_name c from information_schema.columns where table_schema='public'`)) (all[r.t] ??= new Set()).add(r.c); cols = all }
  return cols
}
const snake = (s) => s.replace(/-/g, '_')
const cands = (seg) => { const s = snake(seg); return [s, s + 's', s.replace(/ies$/, 'y'), s.replace(/s$/, ''), s + 'es', s.replace(/ses$/, 's')] }

/** table/column لمعامل في مسار */
export async function sourceFor(route, p) {
  const sc = await schema()
  const ov = overrides[`${route.uri}#${p.name}`] ?? overrides[p.name]
  if (ov) return { table: ov.table, column: ov.column ?? 'id', why: 'override' }
  let table = p.table
  if (!table) {
    const segs = route.uri.split('/'); const i = segs.indexOf(`{${p.name}}`) >= 0 ? segs.indexOf(`{${p.name}}`) : segs.indexOf(`{${p.name}?}`)
    for (let j = i - 1; j >= 0 && !table; j--) { if (segs[j].startsWith('{')) continue; table = cands(segs[j]).find((t) => sc[t]) }
  }
  if (!table || !sc[table]) return null
  const want = p.binding_field ?? (['id', 'number', 'slug', 'token', 'code', 'key', 'uuid'].includes(p.name) ? p.name : null)
  const column = want && sc[table].has(want) ? want : sc[table].has(p.name) ? p.name : 'id'
  return { table, column, why: p.table ? 'model' : 'segment' }
}
const cache = new Map()
async function pick(src, bizId, kind) {
  const sc = await schema(); const k = `${src.table}.${src.column}|${bizId}|${kind}`
  if (cache.has(k)) return cache.get(k)
  const scoped = sc[src.table].has('business_id'); const soft = sc[src.table].has('deleted_at')
  let where = soft ? 'deleted_at is null' : 'true', args = []
  if (scoped && bizId != null) { args = [bizId]; where += kind === 'own' ? ' and business_id = $1' : ' and business_id is distinct from $1' }
  else if (kind === 'foreign' && !scoped) { /* غير مقيّد بمتجر: «الآخر» = الصفّ الثاني */ }
  const order = kind === 'foreign' && !scoped ? 'order by 1 offset 1' : 'order by 1'
  let v = null
  try { v = (await q(`select "${src.column}"::text v from "${src.table}" where ${where} and "${src.column}" is not null ${order} limit 1`, args))[0]?.v ?? null } catch { v = null }
  cache.set(k, v); return v
}
export const FAKE = { missing: '99999999', nonnumeric: 'abc-zzz' }
/** كلّ المتغيّرات لمسارٍ وفاعل: يعيد [{label, uri, kind}] — الموحَّدة فقط (كلّ المعاملات من النوع نفسه) */
export async function variants(route, actor) {
  const ps = route.parameters ?? []
  if (!ps.length) return { list: [{ label: 'static', uri: route.uri }], nosource: [] }
  const srcs = []; const nosource = []
  for (const p of ps) { const s = await sourceFor(route, p); srcs.push(s); if (!s) nosource.push(p.name) }
  const build = (fn) => { let u = route.uri; for (let i = 0; i < ps.length; i++) { const v = fn(ps[i], srcs[i]); if (v == null) return null; u = u.replace(new RegExp(`\\{${ps[i].name}\\??\\}`), encodeURIComponent(v)) } return u }
  const list = []
  const own = build((p, s) => (s ? null : null)); // placeholder لتجنّب تحذير
  for (const kind of ['own', 'foreign']) {
    const vals = []; for (let i = 0; i < ps.length; i++) vals.push(srcs[i] ? await pick(srcs[i], actor.business_id ?? (kind === 'own' ? null : null), kind) : null)
    if (vals.every((v) => v != null)) { let u = route.uri; ps.forEach((p, i) => { u = u.replace(new RegExp(`\\{${p.name}\\??\\}`), encodeURIComponent(vals[i])) }); list.push({ label: kind, uri: u }) }
  }
  for (const [label, v] of Object.entries(FAKE)) { let u = route.uri; for (const p of ps) u = u.replace(new RegExp(`\\{${p.name}\\??\\}`), v); list.push({ label, uri: u }) }
  void own
  return { list: dedupe(list), nosource }
}
const dedupe = (l) => { const s = new Set(); return l.filter((x) => (s.has(x.uri) ? false : (s.add(x.uri), true))) }
