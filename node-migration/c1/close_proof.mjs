// أيرى المشغّلُ خطأَ تاريخٍ أو رابطٍ في سيناريوهات الإقفال؟ وهل تاريخُ القيد يومُ مسقط فعلًا على الجانبين؟
//   node c1/close_proof.mjs        bash c1/night.sh [--first-of-month] node c1/close_proof.mjs
import { runScenario } from '../auto/scenario.mjs'
import { createBaseline, dropBaseline, dumpState } from '../auto/state.mjs'
import { db, gaps, jarOf, q } from '../auto/lib.mjs'
import scenarios, { T, Y } from './close_scenarios.mjs'
await jarOf('admin_a'); await createBaseline()
const base = await dumpState(gaps().db_noise.map((x) => x.table)), top = async (t) => (await q(`select coalesce(max(id), 0)::int m from ${t}`))[0].m
const J = await top('journal_entries'), X = await top('expenses'), O = await top('orders'), old = (await q('select sourceable_id s from journal_entries where sourceable_id is not null order by id limit 1'))[0]?.s ?? 1
const INJECT = [
  ['القيدُ بيوم UTC (اليومُ السابق)', `update journal_entries set entry_date = entry_date - 1 where id > ${J}`],
  ['القيدُ في اليوم المقفل', `update journal_entries set entry_date = '${Y}' where id > ${J} and entry_date <> '${Y}'`],
  ['وقتُ الترحيل بـUTC', `update journal_entries set posted_at = posted_at - interval '4 hours', created_at = created_at - interval '4 hours' where id > ${J}`],
  ['وقتُ البيع بـUTC', `update orders set ordered_at = ordered_at - interval '4 hours' where id > ${O}`],
  ['المصروفُ بيومٍ سابق', `update expenses set spent_at = spent_at - interval '1 day' where id > ${X}`],
  ['القيدُ على مستندٍ آخر', `update journal_entries set sourceable_id = ${old} + 700001 where id = (select max(id) from journal_entries where id > ${J} and sourceable_id is not null)`],
  ['بندٌ على قيدٍ آخر', `update journal_lines set journal_entry_id = (select min(id) from journal_entries) where id = (select max(id) from journal_lines where journal_entry_id > ${J}) and journal_entry_id <> (select min(id) from journal_entries)`],
]
let bad = 0, seen = 0, none = 0
// حكمٌ مطلق لا مقارنةُ نظامين: كلُّ قيدٍ تكتبه بيعةُ «اليوم» تاريخُه اليومُ في مسقط. يُنفَّذ على قاعدة Node، ومساواةُ Laravel له في الصفوف
const today = `do $$ begin if exists (select 1 from journal_entries where id > ${J} and sourceable_type like '%Order' and entry_date <> '${T}') then raise exception 'قيدُ بيعٍ ليس بتاريخ اليوم في مسقط'; end if; end $$`
for (const def of scenarios) {
  const clean = await runScenario(def, { baseDump: base, afterNode: today })
  if (clean.rowDiffs.length) { bad++; console.log('✗ يختلف بلا حقن:', def.name, JSON.stringify(clean.rowDiffs[0]).slice(0, 300)); continue }
  for (const [name, sql] of INJECT) {
    // أغيّر الحقنُ شيئًا؟ يُسأل في الجملة نفسها
    const r = await runScenario(def, { baseDump: base, afterNode: `do $$ declare k int; begin ${sql}; get diagnostics k = row_count; create table if not exists fnd_base._hit (n int); delete from fnd_base._hit; insert into fnd_base._hit values (k); end $$` })
    const hit = (await q('select n from fnd_base._hit'))[0].n
    if (!hit) none++; else if (r.rowDiffs.length) seen++; else { bad++; console.log('✗ لم يُكشف:', def.name, '—', name) }
  }
}
console.log(`اليومُ في مسقط ${T}، وفي UTC ${new Date().toISOString().slice(0, 10)} — ${scenarios.length} سيناريو: حقنٌ كُشف ${seen} · بلا أثر ${none} · فات أو اختلف ${bad}`)
await dropBaseline(); await db.end(); process.exit(bad ? 1 : 0)
