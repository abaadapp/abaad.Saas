// C3 — مشغّل سيناريوهات الأوامر: القاعدةُ نفسُها والساعةُ المجمَّدة نفسُها، `php artisan <أمر>` ثمّ `node ace <أمر>`، ثمّ فرقُ القاعدة كلّها (كلّ جدولٍ وعمود) والمخرجُ ورمزُ الخروج.
//   node c3/run-scenarios.mjs [--only <بادئة>] [--file <ملفّ>] [--quiet]
// يبني على auto/state.mjs (اللقطة والاستعادة) وauto/ledger.mjs (فحوص الدفتر). الفرقُ عن auto/scenario.mjs: عمليّاتٌ لا طلبات HTTP، والساعةُ مجمَّدةٌ في الجانبين
// فتُقارَن الأوقاتُ حرفيًّا — لا مطبِّعَ «الآن».
// تعريف السيناريو: { name, now, setup?: async (h) => {}, run: [['cmd','--opt'], …] | {parallel:[[…],[…]]}, locale?, policies?, env?, writes?: false, expect?: (delta, outs) => string|null, unordered?, mask?:[{table,column,regex,replace}] }
import { spawn } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, POC, db } from '../t2/lib.mjs'
import { createBaseline, restoreBaseline, dropBaseline, dumpState, deltaOf } from '../auto/state.mjs'
import { ledgerNew, stockNew } from '../auto/ledger.mjs'

const A = process.argv.slice(2); const opt = (f) => { const i = A.indexOf(f); return i >= 0 ? A[i + 1] : undefined }
const quiet = A.includes('--quiet')
// العمّال: كلُّ شريحةٍ على نسخةٍ من القاعدة (CREATE DATABASE … TEMPLATE) لها وحدها، فلا يلتقي سيناريوان. حارسُ الفتحة (.slot) يبقى على القاعدة الأمّ.
const SHARD = process.env.C3_SHARD ? Number(process.env.C3_SHARD) : null
const JOBS = Number(opt('--jobs') ?? 4)
const cloneName = (i) => `${process.env.ABAAD_POC_DB}_w${i}`
if (SHARD !== null) db.options.database = cloneName(SHARD)
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
// ما لا يمكن أن يتطابق: قيمةُ ختم التغيّر (microtime + رقمٌ عشوائيّ) وUUID. وما عداه حرفيّ.
const norm = (t, r, def) => Object.fromEntries(Object.entries(r).map(([c, v]) => {
  if (typeof v === 'string') { v = v.replace(UUID, '«uuid»'); if (t === 'cache' && c === 'value' && /live-stamp/.test(r.key)) v = v.replace(/^s:\d+:"\d+";$/, '«stamp»')
    for (const m of def.mask ?? []) if (m.table === t && m.column === c) v = v.replace(new RegExp(m.regex, 'g'), m.replace) }
  return [c, v]
}))
const normDelta = (d, def) => Object.fromEntries(Object.entries(d).map(([t, x]) => [t, { inserted: x.inserted.map((r) => norm(t, r, def)), updated: x.updated.map((u) => ({ key: u.key, before: norm(t, u.before, def), after: norm(t, u.after, def) })), deleted: x.deleted.map((r) => norm(t, r, def)) }]))

function exec(side, args, def) {
  const env = { ...process.env, ABAAD_POC_DB: db.options.database, DB_DATABASE: db.options.database, C3_NOW: def.now ?? '', APP_LOCALE: def.locale ?? 'en', C3_POLICIES: (def.policies ?? []).join(','), ...(def.env ?? {}), ...(side === 'laravel' ? def.phpEnv ?? {} : def.nodeEnv ?? {}) }
  const [cmd, argv, cwd] = side === 'laravel' ? ['php', [resolve(POC, 'c3/artisan.php'), ...args, '--no-ansi'], resolve(POC, 'laravel-ref')]
    : ['node', ['--import', resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), resolve(POC, 'server/app/console/test_entry.ts'), ...args], resolve(POC, 'server')]
  return new Promise((ok) => { const p = spawn(cmd, argv, { env, cwd }); let out = '', err = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d)); p.on('close', (code) => ok({ code, out, err })) })
}
async function runSide(side, def) {
  const outs = []
  for (const step of def.run) {
    if (step.parallel) { const rs = await Promise.all(step.parallel.map((a) => exec(side, a, def))); outs.push(...rs.sort((a, b) => (a.out < b.out ? -1 : 1))) }
    else if (typeof step === 'function') await step(helpers)
    else outs.push(await exec(side, step, def))
  }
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
export async function runOne(def) {
  const t0 = Date.now(); const s = {}
  await restoreBaseline(); await def.setup?.(helpers); const base = await dumpState(['migrations'])
  for (const side of ['laravel', 'node']) {
    if (side === 'node') { await restoreBaseline(); await def.setup?.(helpers) }
    const outs = await runSide(side, def); const st = await dumpState(['migrations'])
    s[side] = { outs, st, d: normDelta(await deltaOf(base, st), def) }
  }
  // سباقٌ لا قفلَ فيه عند Laravel نفسه: عددُ الصفوف يتبدّل بين تشغيلين لجانبٍ واحد. `race` تُعيد الخاصّيّةَ الثابتة (وهي وحدَها ما يُقارَن) — ويُذكر سببُها في السيناريو
  const bad = def.race ? (JSON.stringify(def.race(s.laravel.d)) === JSON.stringify(def.race(s.node.d)) ? [] : [`race property: laravel=${short(def.race(s.laravel.d))} node=${short(def.race(s.node.d))}`]) : diff(s.laravel.d, s.node.d, def.unordered)
  s.laravel.outs.forEach((o, i) => {
    const n = s.node.outs[i]; const cut = def.maskOut ?? ((x) => x)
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
  return { name: def.name, ok: !bad.length, bad, rows, tables: Object.keys(s.laravel.d), out: s.laravel.outs.map((o) => o.out), ms: Date.now() - t0 }
}

if (process.argv[1] === import.meta.filename) {
  const dir = resolve(import.meta.dirname, 'scenarios'); const files = opt('--file') ? opt('--file').split(',').map((f) => resolve(dir, f)) : readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort().map((f) => resolve(dir, f))
  const defs = []; for (const f of files) defs.push(...(await import(f)).default)
  const names = new Set(); for (const d of defs) { if (names.has(d.name)) throw new Error('duplicate scenario ' + d.name); names.add(d.name) }
  const sel = defs.filter((d) => !opt('--only') || d.name.startsWith(opt('--only')))
  if (!sel.length) { console.log('no scenario matches'); process.exit(1) }
  const out = resolve(POC, 'results'); mkdirSync(out, { recursive: true })
  const all = []
  if (SHARD === null && JOBS > 1 && sel.length > 1) {
    const n = Math.min(JOBS, sel.length)
    for (let i = 0; i < n; i++) { await q(`drop database if exists "${cloneName(i)}"`); await q(`create database "${cloneName(i)}" template "${process.env.ABAAD_POC_DB}"`).catch((e) => { throw new Error('cannot clone the database (stop the servers first: servers.sh stop-keep-db): ' + e.message) }) }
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
        if (!quiet || !r.ok) console.log(`${r.ok ? 'PASS' : 'FAIL'}  [c3] ${r.name} — rows=${r.rows} ${r.tables.join(',')} (${r.ms} ms)` + r.bad.slice(0, 12).map((b) => '\n   ✗ ' + b).join('') + (A.includes('--show') ? '\n' + r.out?.join('\n---\n') : ''))
      }
    } finally { await restoreBaseline(); await dropBaseline() }
    if (SHARD !== null) { writeFileSync(resolve(out, `c3-scenarios-${SHARD}.json`), JSON.stringify(all)); process.exit(0) }
  }
  writeFileSync(resolve(out, 'c3-scenarios.json'), JSON.stringify(all, null, 1))
  const failed = all.filter((r) => !r.ok).length
  console.log(`${all.length} checks — C3 scenarios: ${all.length - failed} passed, ${failed} failed${all.length === sel.length ? '' : ` (MISSING ${sel.length - all.length})`}`)
  process.exit(failed || all.length !== sel.length ? 1 : 0)
}
