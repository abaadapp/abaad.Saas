// البرهانُ بالتجربة: يُزرع الخطأُ في قاعدة Node فعلًا بعد أن تنتهي طلباتُه وقبل أن يقرأها المشغّل، ثمّ يُسأل المشغّلُ نفسُه: أرأيتَه؟
//   GATE_PROOF=results/x.jsonl NODE_OPTIONS="--import <هذا الملفّ>" node c5/writes.mjs <بادئة سيناريو>
//   GATE_OLD=<مجلّد فيه المشغّلاتُ الأصليّة c5/runner.mjs …>   يُشغَّل المشغّلُ كما كان قبل البوّابة، على الحقن نفسه
// لا يغيّر ملفًّا: يلفّ dumpState ودالّةَ run عند التحميل وحده.
import { appendFileSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const POC = resolve(import.meta.dirname, '../..'), OLD = process.env.GATE_OLD, OUT = process.env.GATE_PROOF
const P = (globalThis.__gate = { calls: 0, end: 3 /* c3 يفرّغ الأساس مرّةً للجانبين: فنهايةُ Node عنده الثالث */, prior: null, mode: null, plan: [], hit: 0 })
const TIMES = [['+4h', "interval '4 hours'"], ['-4h', "-interval '4 hours'"], ['+30d', "interval '30 days'"], ['+3m', "interval '3 minutes'"]]
const newRows = (now) => Object.entries(now).flatMap(([t, rows]) => { const had = new Set((P.prior[t] ?? []).map((r) => r.id)); const fresh = rows.filter((r) => typeof r.id === 'number' && !had.has(r.id)); return fresh.length ? [[t, fresh]] : [] })
/** ما يمكن إفسادُه في ما كتبه Node: كلُّ عمود وقت، وكلُّ رابط */
function planOf(now, meta) {
  const plan = []
  for (const [t, rows] of newRows(now)) {
    if (/^(sessions|cache|jobs|migrations)/.test(t)) continue
    const ids = rows.map((r) => r.id).join(',')
    for (const [c, type] of Object.entries(meta[t].cols)) {
      if (!rows.some((r) => r[c] != null)) continue
      if (/timestamp/.test(type)) for (const [n, by] of TIMES) plan.push({ kind: 'time', name: `${t}.${c} ${n}`, sql: `update "${t}" set "${c}" = "${c}" + ${by} where id in (${ids}) and "${c}" is not null` })
      else if (type === 'date') plan.push({ kind: 'date', name: `${t}.${c} -1d`, sql: `update "${t}" set "${c}" = "${c}" - 1 where id in (${ids}) and "${c}" is not null` })
      else if (c.endsWith('_id') && typeof rows.find((r) => r[c] != null)[c] === 'number' && c !== 'business_id') {
        // تبديلُ صفّين لا يفترقان في شيءٍ آخر، أو جهازَي مستخدمٍ واحد، ترتيبُ وصولٍ آخر لا خطأ: يُختار زوجٌ مختلف، وإلّا فلا تبديل
        const a = rows.find((r) => r[c] != null), rest = (r) => JSON.stringify(Object.entries(r).filter(([k]) => k !== 'id' && k !== c && !/_at$/.test(k)))
        const b = rows.find((r) => r[c] != null && r[c] !== a[c] && rest(r) !== rest(a) && !(/device/.test(c) && r.user_id === a.user_id))
        if (b) plan.push({ kind: 'link', name: `${t}.${c} مبدَّل بين صفّين`, sql: `update "${t}" x set "${c}" = (select y."${c}" from "${t}" y where y.id in (${a.id},${b.id}) and y.id <> x.id) where id in (${a.id},${b.id}) and (select count(distinct "${c}") from "${t}" where id in (${a.id},${b.id})) = 2${/device/.test(c) && a.user_id ? ` and (select count(distinct user_id) from "${t}" where id in (${a.id},${b.id})) = 2` : '' /* ترتيبُ الوصول قد يجعلهما لمستخدمٍ واحد في هذا التشغيل */}` })
        const old = (P.prior[t] ?? []).find((r) => r[c] != null && r[c] !== a[c]) // رابطٌ إلى مستندٍ قديم
        if (old) plan.push({ kind: 'link', name: `${t}.${c} إلى صفٍّ قديم`, sql: `update "${t}" set "${c}" = ${old[c]} where id = ${a.id} and "${c}" <> ${old[c]}` })
      }
    }
  }
  return plan
}
/** التفريغُ الرابع في كلّ مقارنة هو نهايةُ جانب Node */
globalThis.__gateDump = async (orig, q, meta, exclude) => {
  const n = P.side ? { laravel: 0, node: 2 }[P.side] + P.at++ : P.calls++ // c8 وc9: الجانبُ معلومٌ من نداء side، فيُحقن في كلّ تشغيلٍ لـNode ولا يُحقن في Laravel. وما سواهما بالعدّ: لا باقي قسمة: إعادةُ جانب Laravel (gateRace) تفريغاتٌ بعد الرابع، ولا تُفسَد
  if (P.mode && n === P.end && P.inject?.kind !== 'file') {
    if (P.mode === 'record') { const now = await orig(exclude); P.plan = planOf(now, await meta()); return now }
    const c = await q.connect()
    try { await c.query('begin'); await c.query('set local session_replication_role = replica'); P.hit = (await c.query(P.inject.sql)).rowCount; await c.query('commit') } catch (e) { P.hit = -1; P.error = e.message; await c.query('rollback') } finally { c.release() }
  }
  P.began = Date.now()
  const out = await orig(exclude); if (n === P.end - 1 || n === 0) P.prior = n === 0 || P.end === 3 ? out : P.prior
  return out
}
// GATE_PICK=5: المتأثّرُ وحده بلا حقن — كلُّ سيناريو متزامن، وواحدٌ من كلّ خمسةٍ من سائرها
const PICK = Number(process.env.GATE_PICK ?? 0); let nth = 0
const together = (def) => (def.steps ?? def.run ?? []).some((s) => s?.parallel) || !!def.unordered
/** نسخةُ c10 الاحتياطيّة تُقرأ من القرص قبل التفريغ الأخير: ما كُتب فيها أثناء هذا الجانب (عدا لحظة التصدير) يُزاح */
const RECENT = /(?<!"exported_at": ?")\b\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\b/g, ms = (v) => Date.parse(v.replace(' ', 'T') + '+04:00')
globalThis.__gateFiles = (files) => {
  if (P.calls !== 3) return files
  const near = (v) => ms(v) >= P.began - 1000 && ms(v) <= Date.now() + 1000 // ما كُتب في جانب Node وحده؛ والبذورُ القريبة لا تُزاح، فإزاحتُها يراها أيُّ مشغّل
  if (P.mode === 'record') P.files = files.some((f) => (f.text.match(RECENT) ?? []).some(near))
  if (P.mode !== 'inject' || P.inject.kind !== 'file') return files
  return files.map((f) => ({ ...f, text: f.text.replace(RECENT, (v) => { if (!near(v)) return v; P.hit++; return new Date(ms(v) + P.inject.by * 3600e3 + 4 * 3600e3).toISOString().slice(0, 19).replace('T', ' ') }) }))
}
globalThis.__gateRun = async (def, run) => {
  if (PICK) {
    if (!together(def) && nth++ % PICK) return { name: def.name, ok: true, diffs: [], bad: [], statuses: [], node: [], status: [], wrote: '«لم يُختر»', said: '', rows: 0, tables: [], ms: 0 }
    const t = Date.now(), r = await run(def), bad = r.diffs ?? r.bad ?? []
    appendFileSync(OUT, JSON.stringify({ scenario: def.name, together: together(def), ok: r.ok ?? !bad.length, ms: Date.now() - t, gate: bad.filter((d) => /^(رابط|وقت) /.test(d.what ?? d.path ?? d)), other: bad.filter((d) => !/^(رابط|وقت) /.test(d.what ?? d.path ?? d)).map((d) => d.what ?? d.path ?? d).slice(0, 3) }) + '\n')
    return r
  }
  const good = (r) => r.ok ?? !r.diffs.length, once = async (mode, inject) => { P.calls = 0; P.mode = mode; P.inject = inject; P.hit = 0; const r = await run(def); P.mode = null; return r }
  const clean = await once('record')
  appendFileSync(OUT, JSON.stringify({ scenario: def.name, clean: good(clean), diffs: good(clean) ? undefined : (clean.diffs ?? clean.bad)?.slice(0, 3) }) + '\n')
  if (!good(clean)) return clean
  if (P.files) { P.files = false; for (const by of [4, -4]) P.plan.push({ kind: 'file', name: `نصُّ النسخة الاحتياطيّة ${by}h`, by }) }
  const only = process.env.GATE_KINDS?.split(','), plan = P.plan.filter((x) => !only || only.includes(x.kind)), step = Math.max(1, Math.ceil(plan.length / Number(process.env.GATE_MAX ?? 400)))
  for (const inj of plan.filter((_, i) => i % step === 0)) {
    const r = await once('inject', inj), seen = !good(r), by = seen ? JSON.stringify((r.diffs ?? r.bad)[0]).slice(0, 160) : null
    appendFileSync(OUT, JSON.stringify({ scenario: def.name, kind: inj.kind, name: inj.name, changed: P.hit, error: P.hit < 0 ? P.error : undefined, seen, by }) + '\n')
  }
  return clean
}
registerHooks({ load(url, ctx, next) {
  if (!url.startsWith('file:')) return next(url, ctx)
  const file = fileURLToPath(url), rel = file.startsWith(POC) ? file.slice(POC.length + 1) : ''
  if (rel === 'auto/state.mjs') {
    const s = readFileSync(file, 'utf8').replace('export async function dumpState(', 'async function __dump(') + '\nexport const dumpState = (exclude) => globalThis.__gateDump(__dump, db, tableMeta, exclude)\n'
    return { format: 'module', shortCircuit: true, source: s }
  }
  if (/^c\d+\/(runner|run-scenarios)\.mjs$/.test(rel)) {
    if (rel.startsWith('c3/')) P.end = 2
    let s = readFileSync(OLD ? resolve(OLD, rel) : file, 'utf8'), k = 0
    s = s.replace(/^export async function (run|runOne)\(def/m, (_, f) => { k++; return `export const ${f} = (def) => globalThis.__gateRun(def, __run)\nasync function __run(def` })
    if (!k) s = s.replace(/^export const run = (again\(.*\))$/m, (_, f) => { k++; return `const __run = ${f}\nexport const run = (def) => globalThis.__gateRun(def, __run)` })
    if (!k) s = s.replace(/^export const run = async \(def\) =>/m, () => { k++; return 'export const run = (def) => globalThis.__gateRun(def, __run)\nconst __run = async (def) =>' })
    if (rel === 'c10/runner.mjs') s = s.replace('const onDisk = () => (', 'const onDisk = () => globalThis.__gateFiles(')
    if (/^c[89]\//.test(rel)) { const was = s; s = s.replace('export async function side(baseUrl, def) {\n', "export async function side(baseUrl, def) {\n  Object.assign(globalThis.__gate, { side: baseUrl === N ? 'node' : 'laravel', at: 0 })\n"); if (s === was) throw new Error('inject: side في ' + rel) }
    // c8 لا يفرّغ القاعدة كلّها: يُفرَّغ هنا في الموضعين نفسيهما كي يُزرع الخطأُ قبل أن يقرأ
    if (rel === 'c8/runner.mjs') s = s.replace('  base = await mark(def)\n', '  base = await mark(def); await state.dumpState()\n').replace('async function delta() {\n', 'async function delta() {\n  await state.dumpState()\n')
    if (k !== 1) throw new Error('inject: لا دالّة run في ' + rel)
    return { format: 'module', shortCircuit: true, source: s }
  }
  if (rel === 'c11/writes.mjs') { // يستدعي side وcompare بنفسه لا run
    const s = readFileSync(file, 'utf8').replace(/import \{ (compare, print.*?side) \} from/, 'import { $1, run } from').replace(/const l = await side\(L, def\); for \(.*?\) \{ const r = compare\(.*?await side\(N, def\)\);/, '{ const r = await run(def);')
    if (!s.includes('await run(def)')) throw new Error('inject: c11/writes.mjs تغيّر')
    return { format: 'module', shortCircuit: true, source: s }
  }
  return next(url, ctx)
} })
