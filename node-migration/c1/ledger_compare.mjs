// أتكشف مقارنة السيناريوهات (auto/scenario.mjs) كلّ فرقٍ في القيود؟ بيعةٌ واحدة على الجانبين، ثمّ يُحقن بعد Node فرقٌ واحد كلَّ مرّة:
// كلُّ عمودٍ في journal_entries وjournal_lines، وتبديلُ قيمٍ بين صفّين، وصفٌّ ناقص أو زائد. ويُطلب أن يظهر في فروق الصفوف نفسها لا في فحص التوازن وحده.
//   node c1/ledger_compare.mjs [وحدة مشغّل أخرى]
import { resolve } from 'node:path'
const at = (p) => resolve(import.meta.dirname, '..', p)
const own = process.argv[2] ?? at('auto/scenario.mjs')
const { runScenario } = await import(own)
const { createBaseline, dropBaseline, dumpState } = await import(own.replace(/scenario|scn/, 'state'))
const { q, db, gaps, jarOf } = await import(at('auto/lib.mjs'))
const sale = (await import(at('auto/scenarios/basic.mjs'))).default.find((s) => s.name.startsWith('pos/'))
const last = (t, n = 0) => `(select id from ${t} order by id desc offset ${n} limit 1)`
const swap = (t, cols) => `update ${t} a set ${cols.map((c) => `${c} = b.${c}`).join(', ')} from ${t} b where (a.id = ${last(t)} and b.id = ${last(t, 1)}) or (a.id = ${last(t, 1)} and b.id = ${last(t)})`
const cases = []
for (const t of ['journal_entries', 'journal_lines'])
  for (const { c, d, n } of await q(`select column_name c, data_type d, is_nullable n from information_schema.columns where table_schema = 'public' and table_name = '${t}' order by ordinal_position`)) {
    const to = /timestamp|date/.test(d) ? `coalesce("${c}", now()) + interval '2 days'` : d === 'boolean' ? `not coalesce("${c}", false)` : d === 'numeric' ? `coalesce("${c}", 0) + 0.001` : /int/.test(d) ? `coalesce("${c}", 0) + 700001` : `coalesce("${c}", '') || 'x'`
    cases.push([`${t}.${c}`, t, `update ${t} set "${c}" = ${to} where id = ${last(t)}`])
    if (n === 'YES') cases.push([`${t}.${c} null`, t, `update ${t} set "${c}" = null where id = ${last(t)} and "${c}" is not null`])
  }
cases.push(
  ['القيدان بترتيب ترحيلٍ معكوس', 'journal_entries', swap('journal_entries', ['source', 'description'])],
  ['مبلغا بندين مبدَّلان', 'journal_lines', swap('journal_lines', ['debit', 'credit'])],
  ['حسابا بندين مبدَّلان', 'journal_lines', swap('journal_lines', ['account_id'])],
  ['بندٌ ناقص', 'journal_lines', `delete from journal_lines where id = ${last('journal_lines')}`],
  ['بندٌ مكرَّر', 'journal_lines', `insert into journal_lines select (jsonb_populate_record(l, jsonb_build_object('id', l.id + 1))).* from journal_lines l where id = ${last('journal_lines')}`],
  ['قيدٌ قديم تغيّر', 'journal_entries', `update journal_entries set description = description || 'x' where id = (select min(id) from journal_entries)`],
)
await jarOf(sale.actor) // الدخول قبل اللقطة كي تبقى الجلسة فيها
await createBaseline()
const baseDump = await dumpState(gaps().db_noise.map((x) => x.table))
const clean = await runScenario(sale, { baseDump })
if (!clean.ok) console.log(JSON.stringify({ rows: clean.rowDiffs, resp: clean.respDiffs, ledger: clean.ledger, stock: clean.stock, statuses: clean.statuses }).slice(0, 1500))
if (!clean.ok || !clean.writtenTables.includes('journal_lines')) { await dropBaseline(); await db.end(); process.exit(1) } // بلا أساسٍ مطابق لا معنى لما بعده
let caught = 0, idle = 0; const missed = []
for (const [name, table, sql] of cases) {
  let touched = 0
  const afterNode = `do $$ declare k int; begin set local session_replication_role = replica; ${sql}; get diagnostics k = row_count; perform set_config('c1.touched', k::text, false); if k = 0 then raise notice 'idle'; end if; end $$`
  // عددُ الصفوف التي مسّها الحقن: ما لم يمسّ شيئًا ليس اختبارًا
  const r = await runScenario(sale, { baseDump, afterNode }).catch((e) => ({ error: e.message }))
  if (r.error) { missed.push(`${name}: ${r.error}`); continue }
  touched = r.rowDiffs.filter((d) => d.table === table).length
  if (touched) caught++
  else if (/ null$/.test(name)) idle++ // العمود فارغٌ أصلًا في هذا الصفّ
  else missed.push(name)
}
await dropBaseline(); await db.end()
console.log(`بلا حقن: ${clean.ok ? 'مطابق' : 'مختلف'} · حقن ${cases.length}: كُشف ${caught}، بلا أثر ${idle}، فات ${missed.length}`)
for (const m of missed) console.log('  فات:', m)
process.exit(clean.ok && !missed.length ? 0 : 1)
