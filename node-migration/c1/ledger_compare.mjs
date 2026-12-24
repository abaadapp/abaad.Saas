// أتكشف مقارنة السيناريوهات (auto/scenario.mjs) كلّ فرقٍ في القيود؟ بيعةٌ واحدة على الجانبين، ثمّ يُحقن بعد Node فرقٌ واحد كلَّ مرّة:
// (1) كلُّ عمودٍ في journal_entries وjournal_lines، وتبديلُ قيمٍ بين صفّين، وصفٌّ ناقص أو زائد   (2) كلُّ عمود وقتٍ أو تاريخٍ في ما تكتبه البيعة، بإزاحات منها أربعُ ساعات (مسقط أمام UTC)
// (3) خمسة مصروفات متزامنة ثمّ إفسادُ روابطها. ويُطلب أن يظهر الفرق في فروق الصفوف نفسها لا في فحص التوازن وحده.
//   node c1/ledger_compare.mjs [وحدة مشغّل أخرى]
import { resolve } from 'node:path'
const at = (p) => resolve(import.meta.dirname, '..', p)
const own = process.argv[2] ?? at('auto/scenario.mjs')
const { runScenario } = await import(own)
const { createBaseline, dropBaseline, dumpState } = await import(own.replace(/scenario|scn/, 'state'))
const { q, db, gaps, jarOf } = await import(at('auto/lib.mjs'))
const basic = (await import(at('auto/scenarios/basic.mjs'))).default
const [sale, race] = [basic.find((s) => s.name.startsWith('pos/')), basic.find((s) => s.steps[0].parallel)]
const last = (t, n = 0) => `(select id from ${t} order by id desc offset ${n} limit 1)`
const swap = (t, cols, i = 0, j = 1) => `update ${t} a set ${cols.map((c) => `${c} = b.${c}`).join(', ')} from ${t} b where (a.id = ${last(t, i)} and b.id = ${last(t, j)}) or (a.id = ${last(t, j)} and b.id = ${last(t, i)})`
const columns = async (t) => q(`select column_name c, data_type d, is_nullable n from information_schema.columns where table_schema = 'public' and table_name = '${t}' order by ordinal_position`)
const rows = [], times = [], links = []
for (const t of ['journal_entries', 'journal_lines'])
  for (const { c, d, n } of await columns(t)) {
    const to = /timestamp|date/.test(d) ? `coalesce("${c}", now()) + interval '2 days'` : d === 'boolean' ? `not coalesce("${c}", false)` : d === 'numeric' ? `coalesce("${c}", 0) + 0.001` : /int/.test(d) ? `coalesce("${c}", 0) + 700001` : `coalesce("${c}", '') || 'x'`
    rows.push([`${t}.${c}`, t, `update ${t} set "${c}" = ${to} where id = ${last(t)}`])
    if (n === 'YES') rows.push([`${t}.${c} null`, t, `update ${t} set "${c}" = null where id = ${last(t)} and "${c}" is not null`])
  }
rows.push(
  ['القيدان بترتيب ترحيلٍ معكوس', 'journal_entries', swap('journal_entries', ['source', 'description'])],
  ['مبلغا بندين مبدَّلان', 'journal_lines', swap('journal_lines', ['debit', 'credit'])],
  ['حسابا بندين مبدَّلان', 'journal_lines', swap('journal_lines', ['account_id'])],
  ['بندٌ ناقص', 'journal_lines', `delete from journal_lines where id = ${last('journal_lines')}`],
  ['بندٌ مكرَّر', 'journal_lines', `insert into journal_lines select (jsonb_populate_record(l, jsonb_build_object('id', l.id + 1))).* from journal_lines l where id = ${last('journal_lines')}`],
  ['قيدٌ قديم تغيّر', 'journal_entries', `update journal_entries set description = description || 'x' where id = (select min(id) from journal_entries)`],
)
const E = 'journal_entries', X = 'expenses', T = 'transactions'
// ليس هنا: تبديلُ رقمَي مستندين جديدين لا يذكرهما صفٌّ آخر (EXP-1004 وEXP-1005) — هو نفسه ترتيبُ وصولٍ آخر، فلا يُميَّز ولا يُعدّ خطأ
links.push(
  ['مستندا قيدين مبدَّلان', E, swap(E, ['sourceable_id'])],
  ['مستندا قيدين بعيدين مبدَّلان', E, swap(E, ['sourceable_id'], 0, 4)],
  ['قيدان على مستندٍ واحد', E, `update ${E} set sourceable_id = (select sourceable_id from ${E} where id = ${last(E, 1)}) where id = ${last(E)}`],
  ['قيدٌ على مستندٍ قديم', E, `update ${E} set sourceable_id = (select min(id) from ${X}) where id = ${last(E)}`],
  ['قيدٌ على مستندٍ غير موجود', E, `update ${E} set sourceable_id = 99999999 where id = ${last(E)}`],
  ['قيدٌ بلا مستند', E, `update ${E} set sourceable_id = null, sourceable_type = null where id = ${last(E)}`],
  ['نوعُ المستند خطأ', E, `update ${E} set sourceable_type = 'App\\Models\\Order' where id = ${last(E)}`],
  ['بنودُ قيدين مبدَّلة', 'journal_lines', `update journal_lines set journal_entry_id = case journal_entry_id when ${last(E)} then ${last(E, 1)} else ${last(E)} end where journal_entry_id in (${last(E)}, ${last(E, 1)})`],
  ['رقما قيدين مبدَّلان', E, `with n as (select id, number from ${E} where id in (${last(E)}, ${last(E, 1)})) update ${E} a set description = replace(a.description, 'x', 'x') || ' ' || b.number from n b where b.id <> a.id and a.id = ${last(E)}`],
  ['وصفا قيدين مبدَّلان', E, swap(E, ['description'])],
  ['حركةُ الصندوق على مصروف غيرها', T, swap(T, ['amount'])],
  ['فرعُ قيدٍ تغيّر', E, `update ${E} set branch_id = coalesce(branch_id, 0) + 1 where id = ${last(E)}`],
  ['وصفُ قيدٍ يسمّي رقم مصروف غيره', E, `update ${E} e set description = (select coalesce(nullif(x.reference, ''), 'x') from ${X} x where x.id <> e.sourceable_id order by id desc limit 1) where id = ${last(E)}`],
  ['متجرُ قيدٍ تغيّر', E, `update ${E} set business_id = 2 where id = ${last(E)}`],
  ['حسابا بندين من قيدين مبدَّلان', 'journal_lines', swap('journal_lines', ['account_id'], 0, 3)],
  ['مبلغُ مصروفٍ تغيّر بيسة', X, `update ${X} set amount = amount + 0.001 where id = ${last(X)}`],
)
await jarOf(sale.actor); await jarOf(race.actor) // الدخول قبل اللقطة كي تبقى الجلسة فيها
await createBaseline()
const baseDump = await dumpState(gaps().db_noise.map((x) => x.table))
let failed = false
async function prove(title, scenario, cases) {
  const clean = await runScenario(scenario, { baseDump })
  // البرهانُ على الصفوف: فرقُ ترويسةٍ في الردّ يُقال ولا يُبطله، وكلُّ فرقٍ آخر يُبطله
  const other = clean.respDiffs.filter((d) => !d.path.startsWith('header.')), headers = clean.respDiffs.length - other.length
  if (headers) console.log(`# ${title}: ${headers} ترويسةً مختلفة في الردّ (${[...new Set(clean.respDiffs.map((d) => d.path))].join(' ')})`)
  const same = !clean.rowDiffs.length && !other.length && !clean.ledger.laravel.length && !clean.ledger.node.length && !clean.stock.laravel.violations.length && !clean.stock.node.violations.length
  if (!same || !clean.writtenTables.includes('journal_lines')) { console.log(`${title}: الأساس بلا حقنٍ مختلف — لا معنى لما بعده`, JSON.stringify({ rows: clean.rowDiffs, resp: clean.respDiffs, ledger: clean.ledger, stock: clean.stock }).slice(0, 1500)); failed = true; return clean }
  let caught = 0; const idle = [], missed = []
  for (const [name, table, sql] of cases) {
    const before = `do $$ declare h text; g text; begin set local session_replication_role = replica; select md5(string_agg(x::text, '|' order by id)) into h from "${table}" x; ${sql}; select md5(string_agg(x::text, '|' order by id)) into g from "${table}" x; if h = g then raise exception 'c1-idle'; end if; end $$`
    const r = await runScenario(scenario, { baseDump, afterNode: before }).catch((e) => ({ error: e.message }))
    if (r.error) (/c1-idle/.test(r.error) ? idle : missed).push(/c1-idle/.test(r.error) ? name : `${name}: ${r.error}`)
    else if (r.rowDiffs.some((d) => d.table === table)) caught++
    else missed.push(name)
  }
  console.log(`${title}: حقن ${cases.length} · كُشف ${caught} · بلا أثر ${idle.length} · فات ${missed.length}${clean.unresolvedLinks?.length ? ` · روابطُ بلا جدولٍ معروف: ${clean.unresolvedLinks.join('، ')}` : ''}`)
  if (cases.length < 50) for (const m of idle) console.log('  بلا أثر (القيمتان واحدة أو العمود فارغ):', m)
  for (const m of missed) console.log('  فات:', m)
  if (missed.length) failed = true
  return clean
}
const first = await prove('القيود وبنودها', sale, rows)
for (const t of first.writtenTables) for (const { c, d } of await columns(t)) if (/timestamp|date/.test(d))
  for (const shift of ['4 hours', '-4 hours', '1 hour', '-11 hours', '3 minutes', '-1 day']) times.push([`${t}.${c} ${shift}`, t, `update "${t}" set "${c}" = "${c}" + interval '${shift}' where id = ${last(`"${t}"`)} and "${c}" is not null${d === 'date' && !/day/.test(shift) ? ' and false' : ''}`])
await prove('الأوقات والتواريخ', sale, times)
await prove('روابط الطلبات المتزامنة', race, links)
await dropBaseline(); await db.end()
process.exit(failed ? 1 : 0)
