// يوصل مشغّلاتِ الأقسام التسعة بالبوّابة المشتركة auto/gate.mjs. تعديلٌ بنصٍّ مطابق: يتوقّف إن تغيّر الموضع، ولا يعيد ما طُبّق.
//   node c1/gate/apply.mjs [--check]        --check: يقول أيُّها موصولٌ ولا يكتب، ويخرج 1 إن نقص واحد
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '../..'), check = process.argv.includes('--check')
const IMPORT = "import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام\n"
const RACED = ['import { gate, gateRace } from', 'import { gate, gateRace, raced } from']
const rows = ['rows: await delta(), ', 'rows: await delta(), raw: state.raw(), ']
/** يضيف سطر البوّابة قبل النصّ المعطى */
const before = (at, line) => [at, `${line}\n${at}`]
const EDITS = {
  'c3/run-scenarios.mjs': ["import { createBaseline, restoreBaseline, dropBaseline, dumpState, deltaOf } from '../auto/state.mjs'\n", [
    ['dumpState, deltaOf } from', 'dumpState, deltaOf, raw } from'],
    ['d: normDelta(await deltaOf(base, st), def) }', 'd: normDelta(await deltaOf(base, st), def), raw: def.unordered ? raw() : null }'],
    before('  if (JSON.stringify(s.laravel.probe) !== JSON.stringify(s.node.probe))', '  if (def.unordered && !def.race) for (const x of gate(s.laravel.raw, s.node.raw, { parallel: true, frozen: true, without: ["cache", "cache_locks"], ignore: (def.mask ?? []).map((m) => m.column) })) bad.push(`${x.what}: laravel=${short(x.laravel)} node=${short(x.node)}`)')]],
  'c4/runner.mjs': ["import { canon, compareResponses, gaps } from '../auto/lib.mjs'\n", [rows,
    before("  eq('الملفّات', l.disk, n.disk)", '  diffs.push(...await gateRace(l.raw, n.raw, { parallel: parallel || !!def.unordered, def, ignore: def.ignore }, async () => (await side(L, def)).raw))')]],
  'c5/runner.mjs': ["import { canon, gaps } from '../auto/lib.mjs'\n", [rows,
    RACED, ['  let r = judge(def, l, n)\n', '  let r = await raced(def, judge(def, l, n), async () => judge(def, await side(L, def), n))\n'],
    before('  if (def.steps.some((s) => s.parallel)) eq(\'الصفوف\'', '  diffs.push(...gate(l.raw, n.raw, { parallel: def.steps.some((s) => s.parallel), def, ignore: def.ignore }))')]],
  'c6/runner.mjs': ["import { canon, compareResponses, gaps } from '../auto/lib.mjs'\n", [['  const rows = await delta()\n', '  const rows = await delta(), raw = state.raw()\n'], ['moved(disk, files(def.disk)) : null, replies, sessions: clock(sessions), rows, ', 'moved(disk, files(def.disk)) : null, replies, sessions: clock(sessions), rows, raw, '],
    before("  eq('LiveStamp', l.live, n.live)", '  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: parallel ? ignore : [] }, async () => (await side(L, def)).raw))')]],
  'c8/runner.mjs': ["import { canon, compareResponses, gaps } from '../auto/lib.mjs'\n", [rows,
    before("  eq('LiveStamp', l.live, n.live)", '  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))')]], // C13
  'c9/runner.mjs': ["import { canon, compareResponses, gaps } from '../auto/lib.mjs'\n", [rows,
    before("  eq('LiveStamp', l.live, n.live)", '  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))'), // C13
    // كان المتزامنُ يُعاد خمسًا على الجانبين حتّى يتّفقا مرّة: خللٌ في Node يقع مرّتين من خمسٍ ينجو. الآن يُعاد Laravel وحده، ومآلُ Node الأوّلُ هو المحكوم عليه
    ['  let r\n  for (let i = 0; i < (def.steps.some((s) => s.parallel) ? 5 : 1); i++) if ((r = await once(def)).ok) break\n', '  let r; const kept = {}\n  for (let i = 0; i < (def.steps.some((s) => s.parallel) ? 5 : 1); i++) if ((r = await once(def, kept)).ok) break\n'],
    ['async function once(def) {\n  const l = await side(L, def), n = await side(N, def), diffs = []\n', 'async function once(def, kept) {\n  const l = await side(L, def), n = (kept.n ??= await side(N, def)), diffs = []\n']]],
  'c10/runner.mjs': ["import { compareResponses, fetchPage, gaps, hostUnify, L, N, POC, q } from '../auto/lib.mjs'\n", [
    ['  const d = await delta(before)\n', '  const d = await delta(before), kept = state.raw()\n'],
    ['  return { files, broken, replies, record, ', '  return { files, broken, replies, record, raw: kept, '],
    // نافذةُ ‎±5‎ ساعات كانت تُخفي فرق مسقط عن UTC في نصّ النسخة الاحتياطيّة: «الآن» = ما وقع بين بداية الجانب الأوّل ونهاية الثاني
    [["(v) => (Math.abs(Date.parse(v.replace(' ', 'T') + '+04:00') - Date.now()) < 5 * 3600000 ? '«now»' : v))", "(v) => { const at = Date.parse(v.replace(' ', 'T') + '+04:00'); return at >= during[0] - 1500 && at <= during[1] + 1500 ? '«now»' : v })", "(v) => { const near = ['+04:00', 'Z'].some((z) => { const at = Date.parse(v.replace(' ', 'T') + z); return at >= during[0] - 1500 && at <= during[1] + 1500 }) /* وتهيئةُ السيناريو بـnow() في SQL تكتب UTC */; return near ? '«now»' : v })"], "(v) => { const zone = [['+04:00', '«now»'], ['Z', '«now UTC»']].find(([z]) => { const at = Date.parse(v.replace(' ', 'T') + z); return at >= during[0] - 1500 && at <= during[1] + 1500 }) /* تهيئةُ السيناريو بـnow() في SQL تكتب UTC في الجانبين؛ ولكلّ منطقةٍ اسمُها، فمن كتب بمسقط ومن كتب بـUTC لا يستويان */; return zone ? zone[1] : v })"],
    before('const recent = (t) =>', 'let during = [0, 0]'),
    ['gp = gaps(), diffs = []\n', 'gp = gaps(), diffs = []\n  during = [l.raw.clock[0], n.raw.clock[1]]\n'],
    before('  if (def.disk) {\n    // نسخٌ', "  for (const d of gate(l.raw, n.raw, { parallel: def.steps.some((s) => s?.parallel), def, ignore: def.ignore, without: ['sessions', 'cache', 'cache_locks'] })) diffs.push({ path: d.what, laravel: d.laravel, node: d.node })")]],
  'c11/runner.mjs': ["import { canon, compareResponses, gaps, sha } from '../auto/lib.mjs'\n", [
    ['rows: await delta(start, end, began),', 'rows: await delta(start, end, began), raw: state.raw(),'],
    // كان بلا حدٍّ أعلى: وقتٌ في المستقبل يمرّ
    ["const near = (v, now) => /^\\d{4}-\\d\\d-\\d\\d[T ]\\d\\d:\\d\\d:\\d\\d$/.test(v) && Date.parse(v.replace(' ', 'T') + '+04:00') >= now - 1500", "const within = (at, now) => at >= now - 1500 && at <= Date.now() + 1500\nconst near = (v, now) => /^\\d{4}-\\d\\d-\\d\\d[T ]\\d\\d:\\d\\d:\\d\\d$/.test(v) && within(Date.parse(v.replace(' ', 'T') + '+04:00'), now)"],
    ['(Date.parse(at) >= now - 1500 ? \'"since":', '(within(Date.parse(at), now) ? \'"since":'],
    ["eq('الدفتر والمخزون', [], [...a.broken, ...n.broken])\n", "eq('الدفتر والمخزون', [], [...a.broken, ...n.broken]); diffs.push(...gate(a.raw, n.raw, { parallel: true, def, ignore: def.ignore }))\n"],
    before("  eq('الملفّات', l.files, n.files); eq('LiveStamp'", '  if (l.raw && n.raw) diffs.push(...gate(l.raw, n.raw, { parallel, def, ignore: def.ignore, tables: def.race }))')]],
  'c12/runner.mjs': ["import { canon, compareResponses, gaps } from '../auto/lib.mjs'\n", [
    ['...(await delta()), live:', '...(await delta()), raw: state.raw(), live:'],
    RACED, ['async (def) => compare(def, await side(L, def), await side(N, def))', 'async (def) => { const l = await side(L, def), n = await side(N, def); return raced(def, compare(def, l, n), async () => compare(def, await side(L, def), n)) }'],
    before("  eq('LiveStamp', l.live, n.live); eq('probe'", "  diffs.push(...gate(l.raw, n.raw, { parallel, def, ignore: [...(def.ignore ?? []), ...(def.mask ?? [])], without: def.without, drop: def.archiveRace ? (t, r) => t === 'activity_logs' && ARCHIVE_RACE.test(r.description) : null, mask: (t, r) => (r.mime === 'application/pdf' && r.kind ? { ...r, size: 0, sha256: '«بصمة»', path: r.path?.replace(/-[0-9a-f]{16}-[0-9a-f]{8}(?=\\.pdf$)/, '-«بصمة»') } : r) }))")]],
  'c14/runner.mjs': ["import { canon, compareResponses, gaps } from '../auto/lib.mjs'\n", [rows,
    // probeOnly: أربعةُ طلباتٍ يقرّر ترتيبُها المبالغَ نفسَها (أربعٌ وعشرون مآلًا)؛ يفحص السيناريو ثوابتَه بنفسه
    before("  eq('LiveStamp', l.live, n.live)", '  if (!def.probeOnly) diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))')]],
  'c16/runner.mjs': ["import { canon, compareResponses, gaps } from '../auto/lib.mjs'\n", [rows,
    before("  // سيناريو يُراد به كتابةٌ ولم تقع", '  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))')]],
}
/** يُطبَّق على ما وُصل من قبلُ أيضًا: كلُّ تعديلٍ موجودٍ يُترك، وما استجدّ يُضاف */
let missing = 0
for (const [file, [after, edits]] of Object.entries(EDITS)) {
  const path = resolve(POC, file), was = readFileSync(path, 'utf8'); let s = was
  for (const [from, b] of [[after, after + IMPORT], ...edits]) {
    const a = [from].flat().find((x) => s.includes(x)) ?? [from].flat()[0] // صيغٌ مرّ بها الموضع
    if (s.includes(b) || (b.includes('raw: state.raw()') && s.includes('raw: state.raw()')) || (a === after && s.includes("from '../auto/gate.mjs'"))) continue
    if (s.split(a).length !== 2) throw new Error(`${file}: الموضع «${a.slice(0, 90)}» ورد ${s.split(a).length - 1} مرّة — لم يُكتب شيء في هذا الملفّ`)
    s = s.replace(a, () => b)
  }
  if (s === was) { console.log(`موصول  ${file}`); continue }
  if (check) { missing++; console.log(`${was.includes("from '../auto/gate.mjs'") ? 'موصولٌ بنسخةٍ أقدم' : 'غير موصول'}  ${file}`); continue }
  writeFileSync(path, s); console.log(`وُصل  ${file}`)
}
process.exit(missing ? 1 : 0)
