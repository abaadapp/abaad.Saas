// C7 — يشغّل سيناريوهات القسم بمشغّل auto/scenario.mjs، ومعها ختمُ LiveStamp (جدول cache مستثنى من فرق القاعدة العامّ).
//   node c7/run-scenarios.mjs <ملفّ> [--only <regex>] [--closed YYYY-MM-DD]
import { q, db, jarOf, gaps } from '../auto/lib.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
// نسختان من أداتَي ط0 بتعديلين (مطلوبان من L-FND في PROGRESS §7): صفوفُ الفرق تُرتَّب بمفتاحها لا بموضعها في ملفّ الجدول، ويُقارَن ختمُ LiveStamp
const auto = resolve(import.meta.dirname, '../auto'), copy = resolve(import.meta.dirname, 'results'); mkdirSync(copy, { recursive: true })
function patched(name, edits) {
  let s = readFileSync(resolve(auto, name), 'utf8').replace(/from '\.\/(lib|ledger)\.mjs'/g, `from '${auto}/$1.mjs'`)
  for (const [a, b] of edits) { if (!s.includes(a)) throw new Error(`${name}: لم يعد فيه «${a}»`); s = s.replace(a, b) }
  writeFileSync(resolve(copy, name), s); return import(resolve(copy, name))
}
const { createBaseline, dropBaseline, dumpState, restoreBaseline } = await patched('state.mjs', [
  ['if (d.inserted.length ||', "const by = (f) => (a, b) => (f(a) < f(b) ? -1 : 1), num = (r) => (typeof r.id === 'number' ? r.id : keyOf(r)); d.inserted.sort(by(num)); d.deleted.sort(by(num)); d.updated.sort(by((u) => num(u.after)))\n    if (d.inserted.length ||"],
  // استعلاماتٌ في Laravel بلا ORDER BY ترتيبُها موضعُ الصفّ في الملفّ؛ والاستعادةُ تترك صفوفًا ميتةً يُعاد استعمالُ مكانها متى شاءت القاعدة ⇒ يُرصّ الجدول فيبدأ النظامان من الموضع نفسه
  ["const seqs = await q(", "for (const t of dirty) if (!['sessions', 'cache', 'cache_locks'].includes(t)) await q(`vacuum full public.\"${t}\"`)\n  const seqs = await q("],
])
const STAMP = `(select string_agg(c.key, ',' order by c.key) from cache c left join fnd_base.cache b on b.key = c.key where c.key like '%live-stamp%' and b.value is distinct from c.value)`
const { runScenario } = await patched('scenario.mjs', [
  ['states[side] = await dumpState(exclude);', `states[side] = await dumpState(exclude); (states.stamp ??= {})[side] = Object.values((await q("select ${STAMP} as s"))[0])[0]; if (def.invariant) (states.prop ??= {})[side] = JSON.stringify(await q(def.invariant));`],
  // طلباتٌ متزامنةٌ من جلسةٍ واحدة: وميضُها لآخر من كتب، فلا يُقارَن
  ['if (a.flash && JSON', 'if (a.flash && !a.parallel && JSON'],
  // `invariant`: تزامنٌ قسمتُه غير حتميّة — تُقارَن خاصّيّتُه النهائيّة على الجانبين لا صفوفُه
  ['const unordered = def.unordered', "const prop = states.prop && (states.prop.laravel === states.prop.node ? 'same' : `L=${states.prop.laravel} N=${states.prop.node}`)\n  const unordered = def.unordered"],
  ['const rowDiffs = unordered ?', "const rowDiffs = prop ? (prop === 'same' ? [] : [{ prop }]) : unordered ?"],
  ['const led = {', "if (states.stamp.laravel !== states.stamp.node) respDiffs.push({ path: 'live-stamp', laravel: states.stamp.laravel, node: states.stamp.node })\n  const led = {"],
])
const A = process.argv.slice(2), opt = (f) => (A.includes(f) ? A[A.indexOf(f) + 1] : null)
const only = new RegExp(opt('--only') ?? '.'), closed = opt('--closed')
const defs = (await import(resolve(import.meta.dirname, 'scenarios', A[0] + '.mjs'))).default.filter((d) => only.test(d.name))
for (const d of defs) await jarOf(d.actor)
const SETTING = `books_closed_through`
if (closed) { await q('delete from settings where business_id = 1 and key = $1', [SETTING]); await q('insert into settings (business_id, key, value, created_at, updated_at) values (1, $1, $2, now(), now())', [SETTING, closed]) }
let bad = 0
try {
  await createBaseline()
  const baseDump = await dumpState(gaps().db_noise.map((x) => x.table))
  for (const d of defs) {
    const r = await runScenario(d, { baseDump })
    // `crash`: عطبُ 500 في Laravel نفسه (LARAVEL-DIFFERENCES ج٧) — تُقارَن الحالةُ والقاعدة لا نصُّ صفحة الخطأ
    if (d.crash) { r.respDiffs = r.respDiffs.filter((x) => x.path !== 'body-html'); r.ok = !r.respDiffs.length && !r.rowDiffs.length }
    const ported = r.nodeStatuses.flat().every((s) => s !== 501 && (s !== 500 || d.crash))
    const ok = r.ok && ported
    if (!ok) bad++
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.name} — L=${JSON.stringify(r.statuses)} N=${JSON.stringify(r.nodeStatuses)} rows=${r.rows} ${r.writtenTables.join(',')}`)
    if (!ok) {
      for (const x of [...r.respDiffs.slice(0, 4), ...r.rowDiffs.slice(0, 5)]) console.log('   ✗', JSON.stringify(x).slice(0, 700))
      for (const s of ['laravel', 'node']) for (const x of [...r.ledger[s], ...r.stock[s].violations].slice(0, 3)) console.log(`   ✗ ${s}`, x)
    }
  }
  await restoreBaseline()
} finally {
  await dropBaseline()
  if (closed) await q('delete from settings where business_id = 1 and key = $1', [SETTING])
}
console.log(`${bad ? 'FAIL' : 'ok'} ${A[0]}: ${defs.length} سيناريو، ${bad} ساقط`)
await db.end(); process.exit(bad ? 1 : 0)
