// C3 — مشغّل سيناريوهات الأوامر: القاعدةُ نفسُها والساعةُ المجمَّدة نفسُها، `php artisan <أمر>` ثمّ `node ace <أمر>`، ثمّ فرقُ القاعدة كلّها (كلّ جدولٍ وعمود) والمخرجُ ورمزُ الخروج.
//   node c3/run-scenarios.mjs [--only <بادئة>] [--file <ملفّ>] [--quiet]
// defect: '<PR>': السيناريو يثبّت عيبًا في Laravel قُرّر إصلاحُه هناك (laravel-defect-pending-fix) — يُبدَّل حين يصل الإصلاحُ إلى المرجع، وليس سلوكًا نهائيًّا
// يبني على auto/state.mjs (اللقطة والاستعادة) وauto/ledger.mjs (فحوص الدفتر). الفرقُ عن auto/scenario.mjs: عمليّاتٌ لا طلبات HTTP، والساعةُ مجمَّدةٌ في الجانبين
// فتُقارَن الأوقاتُ حرفيًّا — لا مطبِّعَ «الآن».
// تعريف السيناريو: { name, now, setup?: async (h) => {}, after?: (كذلك، لإزالة ما لا تعيده اللقطة كمشغّلٍ في القاعدة), run: [['cmd','--opt'], …] | {parallel:[[…],[…]]}, locale?, policies?, env?, writes?: false, expect?: (delta, outs) => string|null, unordered?, mask?:[{table,column,regex,replace}] }
import { spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync, symlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, POC, db } from '../t2/lib.mjs'
import { createBaseline, restoreBaseline, dropBaseline, dumpState, deltaOf, raw } from '../auto/state.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { ledgerNew, stockNew } from '../auto/ledger.mjs'

const A = process.argv.slice(2); const opt = (f) => { const i = A.indexOf(f); return i >= 0 ? A[i + 1] : undefined }
const quiet = A.includes('--quiet')
// التسليم: --handover ln|nl — جانبُ Node يصير خليطًا: التشغيلةُ الأولى لطرفٍ والثانيةُ للآخر (ln: Laravel ثمّ Node)، والمتزامنتان واحدةٌ لكلّ طرفٍ في اللحظة نفسها.
// ويُقارَن بـLaravel وحدَه في الاثنتين: نقلُ الأمر من طرفٍ إلى طرفٍ في أيّ لحظةٍ لا يكتب قيدًا ولا يرسل رسالةً زيادة. ولا يُشغَّل إلّا ما فيه تشغيلتان
const HANDOVER = opt('--handover') ?? null
// العمّال: كلُّ شريحةٍ على نسخةٍ من القاعدة (CREATE DATABASE … TEMPLATE) لها وحدها، فلا يلتقي سيناريوان. حارسُ الفتحة (.slot) يبقى على القاعدة الأمّ.
const SHARD = process.env.C3_SHARD ? Number(process.env.C3_SHARD) : null
const JOBS = Number(opt('--jobs') ?? 4)
/** القالبُ الذي تُستنسخ منه: نسخةٌ من قاعدة الفتحة لا يتّصل بها أحد — bash c3/run.sh --template */
const template = `${process.env.ABAAD_POC_DB}_tpl`
const cloneName = (i) => `${process.env.ABAAD_POC_DB}_w${i}`
if (SHARD !== null) db.options.database = cloneName(SHARD)
if (process.env.C3_DB) db.options.database = process.env.C3_DB // عاملُ الطفرات: نسخةٌ له وحده
// لكلّ عاملٍ مجلّدُ storage وحدَه (storage_path في Laravel، وABAAD_LARAVEL_STORAGE في Node): مجلّدُ مساحات عمل الأرشيف يكنسه كلُّ تشغيلٍ بساعته المجمَّدة، فلا يلتقي فيه عاملان
const STORE = process.env.C3_STORAGE = resolve(POC, 'results/c3-storage', db.options.database)
if (SHARD !== null || process.env.C3_DB || JOBS === 1) {
  rmSync(STORE, { recursive: true, force: true }); for (const d of ['app/public', 'app/private', 'logs']) mkdirSync(resolve(STORE, d), { recursive: true })
  for (const d of ['cache/data', 'sessions', 'testing']) mkdirSync(resolve(STORE, 'framework', d), { recursive: true }); symlinkSync(resolve(POC, 'laravel-ref/storage/framework/views'), resolve(STORE, 'framework/views')) // القوالبُ المترجَمة وحدَها مشتركة
}
const CONSOLE = process.env.C3_CONSOLE ?? 'console' // نسخةٌ من app/console فيها طفرة
const INPROC = process.env.C3_INPROC ? await import('./inproc.mjs') : null
const CACHE = process.env.C3_LARAVEL_CACHE ?? null // نتيجةُ Laravel لا تتبدّل بين طفرةٍ وأخرى: تُقرأ إن وُجدت (للطفرات وحدها، لا لتشغيل الإثبات)
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
// ما لا يمكن أن يتطابق: قيمةُ ختم التغيّر (microtime + رقمٌ عشوائيّ) وUUID. وما عداه حرفيّ.
const norm = (t, r, def) => Object.fromEntries(Object.entries(r).map(([c, v]) => {
  if (typeof v === 'number' && (def.mask ?? []).some((m) => m.table === t && m.column === c)) v = String(v)
  if (typeof v === 'string') { v = v.replace(UUID, '«uuid»'); if (t === 'cache' && c === 'value' && /live-stamp/.test(r.key)) v = v.replace(/^s:\d+:"\d+";$/, '«stamp»')
    for (const m of def.mask ?? []) if (m.table === t && m.column === c) v = v.replace(new RegExp(m.regex, 'g'), m.replace) }
  return [c, v]
}))
const normDelta = (d, def) => Object.fromEntries(Object.entries(d).map(([t, x]) => [t, { inserted: x.inserted.filter((r) => !def.leave?.(t, r)).map((r) => norm(t, r, def)), updated: x.updated.map((u) => ({ key: u.key, before: norm(t, u.before, def), after: norm(t, u.after, def) })), deleted: x.deleted.map((r) => norm(t, r, def)) }]))

function exec(side, step, def) {
  const args = Array.isArray(step) ? { list: step } : step // (للمصفوفة دالّةٌ اسمُها push)
  const env = { ...(INPROC?.BASE ?? process.env), ABAAD_POC_DB: db.options.database, DB_DATABASE: db.options.database, LARAVEL_STORAGE_PATH: STORE, ABAAD_LARAVEL_STORAGE: resolve(STORE, 'app'), C3_NOW: args.now ?? def.now ?? '', APP_LOCALE: def.locale ?? 'en', C3_POLICIES: (def.policies ?? []).join(','), ...(def.env ?? {}), ...(side === 'laravel' ? def.phpEnv ?? {} : def.nodeEnv ?? {}) }
  if (INPROC && side === 'node' && !args.artisan) { INPROC.enter(env); return INPROC.run(args) }
  // {work:[…]}: عاملُ كلّ جانبٍ يعالج مهمّةً واحدة. {artisan:[…]}: Laravel على الجانبين (عاملُه يعالج ما أدرجه Node). {call:[…]}: دالّةُ خدمةٍ مباشرةً. {push:[…]}: إدراجُ مهمّةٍ في الطابور، كلٌّ بكوده
  const php = side === 'laravel' || args.artisan
  const script = args.day ? `server/app/${CONSOLE}/test_day.ts` : args.call ? (php ? 'c3/call.php' : `server/app/${CONSOLE}/test_call.ts`) : args.push ? (php ? 'c3/queue-push.php' : `server/app/${CONSOLE}/test_push.ts`) : args.work && side === 'node' ? `server/app/${CONSOLE}/test_worker.ts` : php ? 'c3/artisan.php' : `server/app/${CONSOLE}/test_entry.ts`
  const list = args.day ? [JSON.stringify(args.day)] : args.call ? [JSON.stringify(args.call)] : args.push ? [JSON.stringify(args.push)] : args.artisan ?? args.work ?? args.list
  const [cmd, argv, cwd] = php ? ['php', [resolve(POC, script), ...list, ...(args.push || args.call ? [] : ['--no-ansi'])], resolve(POC, 'laravel-ref')]
    : ['node', ['--import', resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), resolve(POC, script), ...list], resolve(POC, 'server')]
  return new Promise((ok) => { const p = spawn(cmd, argv, { env, cwd }); let out = '', err = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d)); const t = setTimeout(() => { err += ' [timeout]'; p.kill('SIGKILL') }, Number(process.env.C3_TIMEOUT ?? 120) * 1000); p.on('close', (code) => { clearTimeout(t); ok({ code, out, err }) }) })
}
// البريد: من وإلى والموضوعُ حرفيًّا، والمتنُ بعد ضمّ المسافات حول الوسوم (Blade يترك مسافاتِ سطوره)
const tidy = (h) => h.replace(/\s+/g, ' ').replace(/> /g, '>').replace(/ </g, '<').trim()
/** {held: [sql…], run: خطوة}: جلسةٌ أخرى تكتب ولم تلتزم بعد؛ يبدأ الأمرُ فيقف على قفلها (يُنتظر حتّى يُرى واقفًا فعلًا)، ثمّ تلتزم. من قرأ بلا قفلٍ يمضي بما قرأه قديمًا — فيُكشف */
async function held(side, step, def) {
  const other = await db.connect()
  try {
    await other.query('begin'); for (const s of step.held) await other.query(s)
    let ended = false; const run = exec(side, step.run, def).finally(() => { ended = true }); let waited = false
    for (let i = 0; i < 400 && !ended && !waited; i++) { waited = (await q(`select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)).length > 0; if (!waited) await new Promise((r) => setTimeout(r, 25)) }
    await other.query('commit'); const out = await run
    out.neverWaited = !waited
    return out
  } finally { await other.query('rollback').catch(() => {}); other.release() }
}
async function runSide(side, def) {
  const outs = []; const box = resolve(POC, 'results', `c3-mail-${process.pid}-${side}.jsonl`); rmSync(box, { force: true }); def = { ...def, env: { ...def.env, C3_MAIL: box, C3_HTTP_LOG: box + '.http' } }; rmSync(box + '.http', { force: true })
  // {day: [مواعيد], entries: [[موعد، [أمر، …]], …]}: Laravel يشغّل أوامرَ كلّ موعدٍ بنفسه، وNode يمرّ على المواعيد بمجدوله
  const day = async (step) => { if (side === 'node') return exec('node', { day: step.day, now: step.day[0] }, def); const o = { code: 0, out: '', err: '' }; for (const [now, list] of step.entries) { const r = await exec('laravel', { list, now }, def); o.code ||= r.code; o.err += r.err } return o }
  let turn = 0; const hand = () => (side === 'node' && HANDOVER ? (turn++ % 2 === (HANDOVER === 'ln' ? 0 : 1) ? 'laravel' : 'node') : side)
  for (const step of def.run) {
    if (step.parallel) { const rs = await Promise.all(step.parallel.map((a) => exec(hand(), a, def))); outs.push(...rs.sort((a, b) => (a.out < b.out ? -1 : 1))) }
    else if (step.day) outs.push(await day(step))
    else if (step.held) outs.push(await held(hand(), step, def))
    else if (typeof step === 'function') await step(helpers)
    else outs.push(await exec(!Array.isArray(step) && (step.push || step.artisan) ? step.by ?? side : hand(), step, def))
  }
  outs.mail = existsSync(box) ? readFileSync(box, 'utf8').trim().split('\n').map((l) => { const m = JSON.parse(l); return { ...m, html: tidy(m.html) } }) : []; rmSync(box, { force: true })
  outs.http = existsSync(box + '.http') ? readFileSync(box + '.http', 'utf8').trim().split('\n') : []; rmSync(box + '.http', { force: true })
  return outs
}

let cols = null
/** أدوات البذر: صفٌّ يُملأ فيه كلُّ عمودٍ إلزاميّ بلا افتراضيّ بقيمةٍ محايدة، وأختامٌ ثابتة */
export const helpers = {
  q,
  async ins(table, row) {
    cols ??= (await q(`select table_name t, column_name c, data_type d, is_nullable n, column_default f from information_schema.columns where table_schema='public'`)).reduce((m, r) => ((m[r.t] ??= []).push(r), m), {})
    const o = { ...row }
    for (const c of cols[table]) if (!(c.c in o)) {
      if (c.c === 'created_at' || c.c === 'updated_at') o[c.c] = '2025-01-01 08:00:00'
      else if (c.n === 'NO' && c.f === null) o[c.c] = /char|text/.test(c.d) ? 'x' : /json/.test(c.d) ? '{}' : /bool/.test(c.d) ? false : /timestamp|date/.test(c.d) ? '2025-01-01' : 0
    }
    const k = Object.keys(o)
    return (await q(`insert into "${table}" (${k.map((x) => `"${x}"`)}) values (${k.map((_, i) => '$' + (i + 1))}) returning *`, k.map((x) => (o[x] !== null && typeof o[x] === 'object' ? JSON.stringify(o[x]) : o[x]))))[0]
  },
  customer: (business_id, row = {}) => helpers.ins('customers', { business_id, name: 'عميل', points: 0, ...row }),
  setting: (business_id, key, value) => helpers.ins('settings', { business_id, key, value }),
}

const short = (v) => { const s = JSON.stringify(v); return s === undefined ? 'undefined' : s.length > 260 ? s.slice(0, 260) + '…' : s }
const byKey = (rows) => [...rows].sort((p, s) => { const x = p.key ?? p.id ?? JSON.stringify(p), y = s.key ?? s.id ?? JSON.stringify(s); return Number(x) - Number(y) || (String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0) })
function diff(a, b, unordered) {
  const out = []
  const strip = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !(k === 'id' || k === 'number' || k === 'reference' || k.endsWith('_id'))))
  for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) for (const kind of ['inserted', 'updated', 'deleted']) {
    let l = byKey(a[t]?.[kind] ?? []), n = byKey(b[t]?.[kind] ?? [])
    if (l.length !== n.length) { out.push(`${t}.${kind}: laravel=${l.length} node=${n.length} ${short((l.length > n.length ? l : n)[0])}`); continue }
    if (unordered) { l = l.map((r) => strip(r.after ?? r)).sort((p, s) => (JSON.stringify(p) < JSON.stringify(s) ? -1 : 1)); n = n.map((r) => strip(r.after ?? r)).sort((p, s) => (JSON.stringify(p) < JSON.stringify(s) ? -1 : 1)) }
    l.forEach((r, i) => { const x = r.after ?? r, y = n[i].after ?? n[i]; for (const c of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[c]) !== JSON.stringify(y[c])) out.push(`${t}.${kind}[${i}].${c}: laravel=${short(x[c])} node=${short(y[c])}`) })
  }
  return out
}
/** الاستعادةُ ثمّ إعادةُ رصّ ما تبدّل بترتيب مفتاحه: PostgreSQL يعيد استعمال فراغ الصفوف الميتة، فيبدّل ترتيبَ استعلامٍ بلا ORDER BY بين الجانبين (وLaravel فيه منه كثير) */
let pkeys = null
const dump = () => dumpState(['migrations'])
async function restore() {
  pkeys ??= Object.fromEntries((await q(`select c.relname t, i.relname k from pg_index x join pg_class c on c.oid = x.indrelid join pg_class i on i.oid = x.indexrelid where x.indisprimary and c.relnamespace = 'public'::regnamespace`)).map((r) => [r.t, r.k]))
  for (const t of (await restoreBaseline()).restored) await q(pkeys[t] ? `cluster "${t}" using "${pkeys[t]}"` : `vacuum full "${t}"`)
}
export async function runOne(def) {
  const t0 = Date.now(); const s = {}
  const cached = CACHE && resolve(CACHE, def.name.replace(/[^\w-]/g, '_') + '.json')
  let base
  if (cached && existsSync(cached)) ({ base, laravel: s.laravel } = JSON.parse(readFileSync(cached, 'utf8')))
  for (const side of ['laravel', 'node']) {
    if (s[side]) continue
    if (side === 'laravel' && def.nodeOnly) { s.laravel = { outs: [], mail: [], http: [], st: null, d: {} }; continue } // دَينٌ لا يُشغَّل عليه Laravel (كان سيخاطب Meta)
    await restore(); await def.setup?.(helpers); base ??= await dump()
    const outs = await runSide(side, def); const st = await dump()
    await def.after?.(helpers)
    s[side] = { outs, mail: outs.mail, http: outs.http, st, probe: def.probe ? await def.probe(helpers, outs, side) : null, d: normDelta(await deltaOf(base, st), def), raw: def.unordered ? raw() : null }
    if (side === 'laravel' && cached) writeFileSync(cached, JSON.stringify({ base, laravel: s.laravel }))
  }
  // سباقٌ لا قفلَ فيه عند Laravel نفسه: عددُ الصفوف يتبدّل بين تشغيلين لجانبٍ واحد. `race` تُعيد الخاصّيّةَ الثابتة (وهي وحدَها ما يُقارَن) — ويُذكر سببُها في السيناريو
  // دَينٌ معلَن: ما يرفضه Node عمدًا لأنّ تابعَه لم يُنقل. لا يُقارَن، ويُفحص أنّ Node رفض بلا أثر، ويُطبع DEBT لا PASS
  if (def.debt) { const e = def.debt.node(s.node.d, s.node.outs, s.node.mail); return { name: def.name, ok: !e, debt: def.debt.why, bad: e ? ['debt guard: ' + e] : [], rows: 0, tables: [], out: [], ms: Date.now() - t0 } }
  const bad = def.race ? (JSON.stringify(def.race(s.laravel.d)) === JSON.stringify(def.race(s.node.d)) ? [] : [`race property: laravel=${short(def.race(s.laravel.d))} node=${short(def.race(s.node.d))}`]) : diff(s.laravel.d, s.node.d, def.unordered)
  if (def.unordered && !def.race) for (const x of gate(s.laravel.raw, s.node.raw, { parallel: true, frozen: true, without: ["cache", "cache_locks"], ignore: (def.mask ?? []).map((m) => m.column) })) bad.push(`${x.what}: laravel=${short(x.laravel)} node=${short(x.node)}`)
  if (JSON.stringify(s.laravel.probe) !== JSON.stringify(s.node.probe)) bad.push(`probe (files): laravel=${short(s.laravel.probe)} node=${short(s.node.probe)}`)
  if (JSON.stringify(s.laravel.http ?? []) !== JSON.stringify(s.node.http)) bad.push(`http calls: laravel=${short(s.laravel.http)} node=${short(s.node.http)}`)
  if (def.calls !== undefined && s.laravel.http.length !== def.calls) bad.push(`expected ${def.calls} http calls from Laravel, got ${s.laravel.http.length}`)
  if (s.laravel.mail.length !== s.node.mail.length) bad.push(`mails: laravel=${s.laravel.mail.length} node=${s.node.mail.length}`)
  else s.laravel.mail.forEach((m, i) => { for (const k of ['to', 'subject', 'from', 'replyTo', 'html']) { const a = JSON.stringify(m[k]), b = JSON.stringify(s.node.mail[i][k]); if (a !== b) { let j = 0; while (a[j] === b[j]) j++; bad.push(`mail[${i}].${k} at ${j}: laravel=…${a.slice(Math.max(0, j - 40), j + 80)}… node=…${b.slice(Math.max(0, j - 40), j + 80)}…`) } } })
  if (def.mails !== undefined && s.laravel.mail.length !== def.mails) bad.push(`expected ${def.mails} mails from Laravel, got ${s.laravel.mail.length}`)
  s.laravel.outs.forEach((o, i) => {
    const n = s.node.outs[i]; const cut = def.maskOut ?? ((x) => x)
    for (const [side, z] of [['laravel', o], ['node', n]]) if (z.neverWaited) bad.push(`${side} never waited for the other session`)
    if (o.code !== n.code) bad.push(`exit[${i}]: laravel=${o.code} node=${n.code} ${short(n.err.slice(-300))} ${short(o.err.slice(0, 200))}`)
    if (cut(o.out) !== cut(n.out)) bad.push(`stdout[${i}]: laravel=${short(o.out)} node=${short(n.out)} ${short(n.err.slice(-300))}`)
  })
  for (const side of ['laravel', 'node']) for (const v of [...ledgerNew(base, s[side].st), ...(def.stock === false ? [] : stockNew(base, s[side].st).violations)]) if (!(def.allow ?? []).some((r) => r.test(v))) bad.push(`${side} invariant: ${v}`)
  const rows = Object.values(s.laravel.d).reduce((n, d) => n + d.inserted.length + d.updated.length + d.deleted.length, 0)
  // حارسُ الفراغ: سيناريو يُفترض أن يكتب ولم يكتب شيئًا لا يُثبت شيئًا
  const own = Object.keys(s.laravel.d).filter((t) => t !== 'cache')
  if (def.writes !== false && !own.length) bad.push('vacuous: Laravel wrote nothing (declare writes:false if intended)')
  if (def.writes === false && own.length) bad.push('declared writes:false but Laravel wrote ' + own)
  const e = def.expect?.(s.laravel.d, s.laravel.outs); if (e) bad.push('expectation on Laravel itself: ' + e)
  return { name: def.name, defect: def.defect, ok: !bad.length, bad, rows, tables: Object.keys(s.laravel.d), out: s.laravel.outs.map((o) => o.out), ms: Date.now() - t0 }
}

if (process.argv[1] === import.meta.filename) {
  const dir = resolve(import.meta.dirname, 'scenarios'); const files = opt('--file') ? opt('--file').split(',').map((f) => resolve(dir, f)) : readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort().map((f) => resolve(dir, f))
  const defs = []; for (const f of files) defs.push(...(await import(f)).default)
  const names = new Set(); for (const d of defs) { if (names.has(d.name)) throw new Error('duplicate scenario ' + d.name); names.add(d.name) }
  const twice = (d) => !d.debt && !d.nodeEnv && d.run.reduce((n, s) => n + (s.parallel ? s.parallel.length : typeof s === 'function' || (!Array.isArray(s) && (s.push || s.artisan)) ? 0 : 1), 0) > 1
  const sel = defs.filter((d) => !HANDOVER || twice(d)).filter((d) => !opt('--only') || opt('--only').split(',').some((o) => d.name.startsWith(o)))
  if (!sel.length) { console.log('no scenario matches'); process.exit(1) }
  const out = resolve(POC, 'results'); mkdirSync(out, { recursive: true })
  const all = []
  if (SHARD === null && JOBS > 1 && sel.length > 1) {
    const n = Math.min(JOBS, sel.length)
    for (let i = 0; i < n; i++) { await q(`drop database if exists "${cloneName(i)}" with (force)`); await q(`create database "${cloneName(i)}" template "${template}"`) }
    await db.end()
    await Promise.all([...Array(n).keys()].map((i) => new Promise((ok) => { const p = spawn(process.execPath, [import.meta.filename, ...A], { env: { ...process.env, C3_SHARD: String(i), C3_SHARDS: String(n) }, stdio: 'inherit' }); p.on('close', ok) })))
    for (let i = 0; i < n; i++) all.push(...JSON.parse(readFileSync(resolve(out, `c3-scenarios-${i}.json`), 'utf8')))
  } else {
    const mine = SHARD === null ? sel : sel.filter((_, i) => i % Number(process.env.C3_SHARDS) === SHARD)
    if (SHARD !== null) writeFileSync(resolve(out, `c3-scenarios-${SHARD}.json`), JSON.stringify(mine.map((d) => ({ name: d.name, ok: false, bad: ['shard did not finish'] }))))
    await createBaseline()
    try {
      for (const d of mine) {
        let r; try { r = await runOne(d) } catch (e) { r = { name: d.name, ok: false, bad: ['runner: ' + e.message], rows: 0, tables: [], ms: 0 } }
        all.push(r)
        if (!r.ok && A.includes('--bail')) { console.log(`KILLED by ${r.name}: ${r.bad[0].slice(0, 200)}`); break }
        if (!quiet || !r.ok || r.debt || r.defect) console.log(`${r.ok ? (r.debt ? 'DEBT' : 'PASS') : 'FAIL'}  [c3] ${r.name}${r.debt ? ' — ' + r.debt : ''}${r.defect ? ` — laravel-defect-pending-fix (${r.defect})` : ''} — rows=${r.rows} ${r.tables.join(',')} (${r.ms} ms)` + r.bad.slice(0, 12).map((b) => '\n   ✗ ' + b).join('') + (A.includes('--show') ? '\n' + r.out?.join('\n---\n') : ''))
      }
    } finally { await restoreBaseline(); await dropBaseline() }
    await INPROC?.close(); if (SHARD !== null) { writeFileSync(resolve(out, `c3-scenarios-${SHARD}.json`), JSON.stringify(all)); process.exit(0) }
  }
  if (!process.env.C3_DB) writeFileSync(resolve(out, 'c3-scenarios.json'), JSON.stringify(all, null, 1))
  const failed = all.filter((r) => !r.ok).length
  console.log(`${all.length} checks — C3 scenarios: ${all.length - failed} passed, ${failed} failed, ${all.filter((r) => r.debt).length} of them declared debt${HANDOVER ? `, handover ${HANDOVER}` : ''}, ${all.filter((r) => r.defect).length} assert a laravel-defect-pending-fix${all.length === sel.length ? '' : ` (MISSING ${sel.length - all.length})`}`)
  process.exit(failed || all.length !== sel.length ? 1 : 0)
}
