// C3 — اختبار الطفرات: كلُّ حارسٍ وفرعٍ وشرطِ SQL في app/console يُفسَد وحدَه (عاملٌ مقلوب، حدٌّ مُزاح، شرطٌ محذوف) ثمّ تُعاد سيناريوهاتُ أوامره؛ يجب أن يسقط أحدُها.
//   node c3/mutate.mjs [--files a.ts,b.ts] [--jobs 4] [--list]       النتيجة: c3/mutants.json (والباقون الأحياءُ بسببهم في c3/mutants-equivalent.json)
// لا يمسّ app/console: كلُّ عاملٍ على نسخةٍ (app/console_mN) وعلى قاعدةٍ مستنسخةٍ له. ونتيجةُ Laravel تُحسب مرّةً لكلّ سيناريو.
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { q, db, POC } from '../t2/lib.mjs'
const A = process.argv.slice(2); const opt = (f, d) => { const i = A.indexOf(f); return i >= 0 ? A[i + 1] : d }
const APP = resolve(POC, 'server/app')
// لقطةٌ من الكود والسيناريوهات: تعديلٌ في الشجرة أثناء التشغيل (الطويل) لا يغيّر ما يُختبَر
const SNAP = resolve(POC, 'c3_snap'); rmSync(SNAP, { recursive: true, force: true }); cpSync(import.meta.dirname, SNAP, { recursive: true }); rmSync(resolve(APP, 'console_base'), { recursive: true, force: true }); cpSync(resolve(APP, 'console'), resolve(APP, 'console_base'), { recursive: true })
// الملفّ ← بادئاتُ السيناريوهات التي تمرّ به
const TARGETS = JSON.parse(readFileSync(resolve(import.meta.dirname, 'mutate-targets.json'), 'utf8'))
const OPS = [
  [/ < /g, ' <= '], [/ <= /g, ' < '], [/ > /g, ' >= '], [/ >= /g, ' > '], [/ === /g, ' !== '], [/ !== /g, ' === '], [/ && /g, ' || '], [/ \|\| /g, ' && '],
  [/ and /g, ' or '], [/ or /g, ' and '], [/ is null/g, ' is not null'], [/ is not null/g, ' is null'], [/ = (?=\$\d|'|true|false)/g, ' <> '], [/ <> /g, ' = '],
  [/ asc\b/g, ' desc'], [/ desc\b/g, ' asc'], [/ for update/g, ''], [/round3\(/g, '('], [/\.startOf\('month'\)/g, ''], [/\.endOf\('(day|month)'\)/g, ''], [/\bcontinue\b/g, 'void 0'], [/\bbreak\b/g, 'void 0'],
  [/\bFAILED\b(?!,| })/g, 'OK'], [/not exists/g, 'exists'], [/if \(!/g, 'if ('], [/ \?\? /g, ' && '],
]
/** مواضعُ الكود وحدَها: لا تعليقَ ولا سطرَ استيراد */
function sites(src) {
  const skip = [...src.matchAll(/\/\*[\s\S]*?\*\/|^import .*$|^export type .*$|(?<=[\s;{])\/\/ .*$/gm)].map((m) => [m.index, m.index + m[0].length])
  const out = []
  for (const [re, to] of OPS) for (const m of src.matchAll(re)) if (!skip.some(([a, b]) => m.index >= a && m.index < b)) out.push({ at: m.index, from: m[0], to, line: src.slice(0, m.index).split('\n').length })
  return out.sort((a, b) => a.at - b.at)
}
const files = opt('--files') ? opt('--files').split(',') : Object.keys(TARGETS); const mutants = []
for (const f of files) {
  if (!TARGETS[f]) throw new Error('no scenarios declared for ' + f)
  const src = readFileSync(resolve(APP, 'console_base', f), 'utf8')
  for (const s of sites(src)) { const code = src.split('\n')[s.line - 1].trim(); const col = s.at - src.lastIndexOf('\n', s.at - 1); mutants.push({ id: createHash('sha1').update(f + code + s.from + s.to + src.split('\n')[s.line - 1].slice(0, col)).digest('hex').slice(0, 8), file: f, ...s, code: code.length > 150 ? '…' + code.slice(Math.max(0, col - 70), col + 70) + '…' : code, only: TARGETS[f].join(',') }) }
}
if (A.includes('--list')) { for (const m of mutants) console.log(m.id, m.file + ':' + m.line, JSON.stringify(m.from), '→', JSON.stringify(m.to)); console.log(mutants.length); process.exit(0) }
const equivPath = resolve(import.meta.dirname, 'mutants-equivalent.json'); const EQ = existsSync(equivPath) ? JSON.parse(readFileSync(equivPath, 'utf8')) : {}
const cache = resolve(POC, 'results/c3-laravel-cache'); if (!A.includes('--keep-cache')) rmSync(cache, { recursive: true, force: true }); mkdirSync(cache, { recursive: true })
const jobs = Math.min(Number(opt('--jobs', 4)), mutants.length)
// نسخةُ العامل: تُستنسخ من جديدٍ بعد كلّ قتلٍ بالمهلة — عمليّةٌ قُتلت في وسط سيناريو تترك صفوفَه، فتصير أساسَ ما بعدها
const clone = async (i) => { const name = `${process.env.ABAAD_POC_DB}_m${i}`; await q(`drop database if exists "${name}" with (force)`); await q(`create database "${name}" template "${process.env.ABAAD_POC_DB}_tpl"`)
  // صفوفُ كلّ نسخةٍ بترتيب مفاتيحها: نتيجةُ Laravel المحفوظةُ من نسخةٍ تُقارَن بـNode على أخرى، واستعلامٌ بلا ORDER BY يقرأ ترتيبَ القرص
  const c = new db.constructor({ ...db.options, database: name })
  for (const r of (await c.query(`select c.relname t, i.relname k from pg_index x join pg_class c on c.oid = x.indrelid join pg_class i on i.oid = x.indexrelid where x.indisprimary and c.relnamespace = 'public'::regnamespace`)).rows) await c.query(`cluster "${r.t}" using "${r.k}"`)
  await c.end() }
for (let i = 0; i < jobs; i++) await clone(i)
const TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js')
const run = (i, only, dir, extra = []) => new Promise((ok) => { let out = ''; const p = spawn(process.execPath, ['--import', TS, resolve(SNAP, 'run-scenarios.mjs'), '--jobs', '1', '--quiet', '--only', only, ...extra], { env: { ...process.env, C3_DB: `${process.env.ABAAD_POC_DB}_m${i}`, ABAAD_POC_DB: process.env.ABAAD_POC_DB, C3_INPROC: '1', C3_CONSOLE: dir, C3_TIMEOUT: dir === 'console_base' ? '120' : '12', /* طفرةُ حلقةٍ لا تنتهي = مقتولة بالمهلة */ C3_LARAVEL_CACHE: cache } }); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); const t = setTimeout(() => { out += 'KILLED by timeout: '; p.kill('SIGKILL') }, dir === 'console_base' ? 600000 : 75000); p.on('close', (code) => { clearTimeout(t); ok({ code, out, killed: code === null }) }) })
const fn = (i, dir) => new Promise((ok) => { let out = ''; const p = spawn(process.execPath, ['--import', TS, resolve(SNAP, 'fn.mjs')], { env: { ...process.env, C3_CONSOLE: dir, C3_FN_CACHED: '1' } }); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => ok({ code, out: code ? 'KILLED by timeout: or by a function vector ' + (/FAIL.*/.exec(out)?.[0] ?? '') + out : out })) })
// خطُّ الأساس: بلا طفرةٍ كلُّ شيءٍ أخضر — وإلّا فلا معنى لسقوطه بعدها. ويملأ ذاكرةَ نتائج Laravel
{ const b = await fn(0, 'console_base'); if (b.code !== 0) { console.log('function vectors are red\n' + b.out.slice(0, 800)); process.exit(2) } }
const groups = [...new Set(mutants.flatMap((m) => m.only.split(',')))].filter((g) => g !== 'fn')
await Promise.all([...Array(jobs).keys()].map(async (i) => { for (;;) { const g = groups.shift(); if (!g) return; const r = await run(i, g, 'console_base'); if (r.code !== 0) { console.log('baseline is red for ' + g + '\n' + r.out.slice(0, 1500)); process.exit(2) } } }))
const queue = [...mutants]; const done = []; const t0 = Date.now(); setInterval(() => console.log(`… ${done.length}/${mutants.length} after ${Math.round((Date.now() - t0) / 1000)} s`), 120000).unref()
await Promise.all([...Array(jobs).keys()].map(async (i) => {
  const dir = `console_m${i}`
  for (;;) {
    const m = queue.shift(); if (!m) break
    rmSync(resolve(APP, dir), { recursive: true, force: true }); cpSync(resolve(APP, 'console_base'), resolve(APP, dir), { recursive: true })
    const p = resolve(APP, dir, m.file); const src = readFileSync(p, 'utf8'); writeFileSync(p, src.slice(0, m.at) + m.to + src.slice(m.at + m.from.length))
    await clone(i) // قاعدةٌ نظيفةٌ لكلّ طفرة: ما تركه تشغيلٌ سابقٌ من ترتيب الصفوف يُسقط سيناريو سليمًا فيُحسب قتلًا
    let r = await run(i, m.only.split(',').filter((o) => o !== 'fn').join(','), dir, ['--bail'])
    if (r.code === 0 && m.only.split(',').includes('fn')) r = await fn(i, dir) // متّجهاتُ الدوالّ (c3/fn.mjs) بعد السيناريوهات
    const by = /KILLED by (.*)/.exec(r.out)?.[1]
    if (r.killed || by) await clone(i) // وسقوطٌ يقف في وسط المجموعة: بياناتُه تُستعاد وترتيبُ صفوفه على القرص لا
    // سقوطٌ لا يُحسب إلّا إن نجح السيناريو نفسُه بالكود السليم على القاعدة نفسها في اللحظة نفسها
    if (by && !by.startsWith('timeout')) { const again = await run(i, by.split(': ')[0], 'console_base'); if (again.code !== 0) { m.status = 'error'; m.by = 'flaky scenario: ' + by; done.push(m); console.log(`error  ${m.id} ${m.by.slice(0, 200)}`); continue } }
    m.status = r.code !== 0 && by ? 'killed' : r.code === 0 ? (EQ[m.id] ? 'equivalent' : 'SURVIVED') : /throw new Error\(error\.message\)|SyntaxError/.test(r.out) ? 'invalid' : 'error'; m.by = by?.slice(0, 160) ?? (r.code ? r.out.slice(-300) : undefined); if (m.status === 'equivalent') m.reason = EQ[m.id]
    done.push(m)
    if (m.status === 'SURVIVED' || m.status === 'error') console.log(`${m.status}  ${m.id} ${m.file}:${m.line} ${JSON.stringify(m.from)} → ${JSON.stringify(m.to)}   ${m.code}${m.status === 'error' ? '\n' + m.by : ''}`)
  }
  rmSync(resolve(APP, dir), { recursive: true, force: true })
}))
rmSync(SNAP, { recursive: true, force: true }); rmSync(resolve(APP, 'console_base'), { recursive: true, force: true })
await db.end()
const n = (s) => done.filter((m) => m.status === s).length
const path = resolve(import.meta.dirname, 'mutants.json'); const prev = opt('--files') && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')).filter((m) => !files.includes(m.file)) : []
writeFileSync(path, JSON.stringify([...prev, ...done.filter((m) => m.status !== 'invalid').map(({ only, at, by, ...m }) => ({ ...m, by: m.status === 'killed' ? by.split(':').slice(0, 2).join(':').slice(0, 90) : undefined }))].sort((a, b) => (a.file + String(a.line).padStart(5, '0') + a.id < b.file + String(b.line).padStart(5, '0') + b.id ? -1 : 1)), null, 0).replaceAll('},{', '},\n{') + '\n')
console.log(`C3 mutants: ${done.length - n('invalid')} (${n('invalid')} more do not compile) — killed ${n('killed')}, equivalent ${n('equivalent')}, survived ${n('SURVIVED')}, error ${n('error')}`)
process.exit(n('SURVIVED') || n('error') || done.length !== mutants.length ? 1 : 0)
