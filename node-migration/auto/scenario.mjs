// ط0 — مشغّل مطابقة الكتابة العامّ. سيناريوٌ تصريحيّ واحد يُنفَّذ على Laravel ثمّ على Node من لقطة قاعدةٍ واحدة، ثمّ:
//   (1) مقارنة الردود (الحالة، التحويل، الجسم/الصفحة، وميض الجلسة)  (2) فرق قاعدةٍ عامّ لكلّ جدولٍ وعمود  (3) فحوص الدفتر والمخزون العامّة على الجانبين وتساويهما.
//   node auto/scenario.mjs [--only <اسم>] [--mutant <اسم>] [--file <ملفّ سيناريوهات>]      (الافتراضيّ: كلّ auto/scenarios/*.mjs)
// تعريف السيناريو (مثال في auto/scenarios/expense.mjs):
//   { name, actor:'admin_a', vars:{ branch:'select id from branches where … limit 1' }, steps:[ {method,path,body,form,files,headers,xhr} | {parallel:[step…]} ],
//     expect?:{status}, normalise?:{ ignoreColumns:{table:[col]}, reason:'…' } }
// السلاسل تقبل {{var}}. «المطبِّعات» (توحّد ما يختلف حتمًا) مسمّاة أدناه ومبرَّرة وتُطبع في كلّ تقرير.
import { L, N, q, db, jarOf, fetchPage, gaps, compareResponses, RES, sha } from './lib.mjs'
import { createBaseline, restoreBaseline, dropBaseline, dumpState, deltaOf, tableMeta } from './state.mjs'
import { ledgerNew, stockNew } from './ledger.mjs'
import { readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// ── المطبِّعات المسمّاة (كلّ واحدٍ مبرَّر) ──
export const NORMALISERS = {
  'ts-now': 'أعمدة timestamp التي تقع قيمتها قرب لحظة التشغيل (±12 ساعة) → «now»: الساعة تختلف بين تشغيل Laravel وتشغيل Node حتمًا؛ وما كان تاريخًا تجاريًّا بعيدًا يبقى حرفيًّا',
  'uuid': 'نصوصٌ على شكل UUID (داخل أيّ قيمة) → «uuid»: تُولَّد عشوائيًّا لكلّ تشغيل (jobs.payload، رموز)',
  'unix-now': 'أعداد صحيحة في أعمدة jobs (available_at/created_at/reserved_at) قرب الآن → «now»: ختم زمن Unix',
  'secret-columns': 'password/remember_token/api_token: تُقارَن بالوجود فقط — bcrypt/عشوائيّ بملح مختلف في كلّ تشغيل',
  'unordered-ids': 'سيناريو فيه خطوة parallel: ترتيب وصول الطلبات المتزامنة غير حتميّ، فتُقارَن المعرّفات كمجموعة وباقي الأعمدة كمتعدّد صفوف بعد إفراغ id/reference/number/*_id؛ سلامة الربط بين القيد ومستنده تُفحَص بفحوص الدفتر العامّة على الجانبين',
  'sqlstate': 'نصُّ خطأ القاعدة في الوميض → رمزُه وحده: Laravel يضمّ الاستعلام وقيمَه في النصّ',
  'sequence-ids': 'لا مطبِّع: كلا التشغيلين يبدآن من المتسلسلات نفسها (الأساس يعيدها)، فالمعرّفات تُقارَن حرفيًّا — اختلاف ترتيب الإدراج بين النظامين يظهر فرقًا حقيقيًّا',
}
const SECRET = new Set(['password', 'remember_token', 'api_token'])
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
const subst = (v, vars) => (typeof v === 'string' ? v.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error('متغيّر غير معرَّف: ' + k); return vars[k] }) : Array.isArray(v) ? v.map((x) => subst(x, vars)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, subst(x, vars)])) : v)

function normalRow(table, row, meta, now, extra) {
  const o = {}
  for (const [c, val] of Object.entries(row)) {
    if (extra?.ignoreColumns?.[table]?.includes(c)) continue
    let x = val
    for (const m of extra?.mask ?? []) if (m.table === table && m.column === c && typeof x === 'string') x = x.replace(new RegExp(m.regex), m.replace)
    if (SECRET.has(c)) x = x == null ? null : '«secret»'
    else if (typeof x === 'string' && /timestamp/.test(meta[table]?.cols[c] ?? '') && Math.abs(Date.parse(x.replace(' ', 'T') + 'Z') - now) < 12 * 3600e3) x = '«now»'
    else if (table === 'jobs' && ['available_at', 'created_at', 'reserved_at'].includes(c) && typeof x === 'number' && Math.abs(x * 1000 - now) < 12 * 3600e3) x = '«now»'
    else if (typeof x === 'string') x = x.replace(UUID, '«uuid»')
    o[c] = x
  }
  return o
}
async function normaliseDelta(delta, extra) {
  const meta = await tableMeta(); const now = Date.now(); const out = {}
  for (const [t, d] of Object.entries(delta)) {
    out[t] = {
      inserted: d.inserted.map((r) => normalRow(t, r, meta, now, extra)),
      updated: d.updated.map((u) => ({ key: u.key, before: normalRow(t, u.before, meta, now, extra), after: normalRow(t, u.after, meta, now, extra) })),
      deleted: d.deleted.map((r) => normalRow(t, r, meta, now, extra)),
    }
  }
  return out
}
/** unordered-ids: لسيناريو يحوي خطوة متزامنة ترتيب وصول الطلبات (فيه المعرّفات والمراجع والمفاتيح الأجنبيّة) غير حتميّ بطبيعته: تُقارَن مجموعة المعرّفات لكلّ جدول كمجموعة، وباقي الأعمدة كمتعدّد صفوف بعد إفراغ id وreference وnumber وكلّ *_id */
const VOLATILE = (c) => c === 'id' || c === 'reference' || c === 'number' || c.endsWith('_id') || c === 'request_key'
function unorderRows(rows) { return rows.map((r) => { const o = r.after ?? r; return JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, VOLATILE(k) ? '«v»' : v]))) }).sort() }
function diffUnordered(a, b) {
  const out = []
  for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) for (const kind of ['inserted', 'updated', 'deleted']) {
    const x = a[t]?.[kind] ?? [], y = b[t]?.[kind] ?? []
    const ids = (rs) => rs.map((r) => (r.after ?? r).id).filter((v) => v != null).sort((p, q) => p - q).join(',')
    if (x.length !== y.length) { out.push({ table: t, kind, laravel: x.length, node: y.length }); continue }
    if (ids(x) !== ids(y)) out.push({ table: t, kind, what: 'مجموعة المعرّفات', laravel: ids(x), node: ids(y) })
    const ux = unorderRows(x), uy = unorderRows(y); for (let i = 0; i < ux.length; i++) if (ux[i] !== uy[i]) { out.push({ table: t, kind, what: 'صفّ غير مطابق (متعدّد صفوف)', laravel: short(ux[i]), node: short(uy[i]) }); break }
  }
  return out
}
function diffDeltas(a, b) {
  const out = []
  for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) {
    for (const kind of ['inserted', 'updated', 'deleted']) {
      const x = a[t]?.[kind] ?? [], y = b[t]?.[kind] ?? []
      if (x.length !== y.length) out.push({ table: t, kind, laravel: x.length, node: y.length }); 
      for (let i = 0; i < Math.min(x.length, y.length); i++) if (JSON.stringify(x[i]) !== JSON.stringify(y[i])) out.push({ table: t, kind, row: i, laravel: short(x[i]), node: short(y[i]), cols: colDiff(x[i], y[i]) })
    }
  }
  return out
}
const short = (x) => { const s = JSON.stringify(x); return s.length > 400 ? s.slice(0, 400) + '…' : s }
const colDiff = (x, y) => { const a = x.after ?? x, b = y.after ?? y; return Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])) }

/** نصوصُ الأخطاء كاملةً لا أسماءُ حقولها (كانت الأسماءُ وحدها تُقارَن فينجو رفضٌ بنصٍّ آخر — رصدها L-T5B). تُقارَن حرفيًّا: الجانبان يبدآن من الأساس نفسه. وحدَه خطأُ القاعدة يُردّ إلى رمزه (sqlstate) */
const textsOf = (m) => Object.fromEntries(Object.entries(m ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, [v].flat().map((t) => /^SQLSTATE\[\w+\]/.exec(String(t))?.[0] ?? t)]))
async function flashOf(jar) {
  if (!jar?.id) return null
  const r = (await q(`select convert_from(decode(payload, 'base64'), 'UTF8')::jsonb as p from sessions where user_id = $1 order by last_activity desc limit 1`, [jar.id]).catch(() => []))[0]?.p ?? {}
  const bag = r.errors?.default ?? r.errors ?? null; const messages = bag?.messages ?? bag ?? {}
  return { errors: textsOf(messages), toast: r.toast ?? null }
}
async function runStep(base, jar, step, vars) {
  const s = subst(step, vars); const headers = { ...(s.headers ?? {}) }
  if (jar?.c?.['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN'])
  headers.Referer ??= L + (s.referer ?? '/admin/dashboard')
  let body
  if (s.files) { const fd = new FormData(); for (const [k, v] of Object.entries(s.body ?? {})) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v)); for (const [k, f] of Object.entries(s.files)) fd.append(k, new Blob([Buffer.from(f.base64 ?? '', 'base64').length ? Buffer.from(f.base64, 'base64') : f.text ?? ''], { type: f.type ?? 'application/octet-stream' }), f.name ?? k); body = fd }
  else if (s.form) { body = new URLSearchParams(s.body ?? {}); headers['Content-Type'] = 'application/x-www-form-urlencoded' }
  else if (s.body !== undefined) { body = JSON.stringify(s.body); headers['Content-Type'] = 'application/json' }
  const r = await fetchPage(base, jar, s.path, { xhr: s.xhr !== false, method: s.method ?? 'POST', body, headers })
  if (r.status < 300 || r.status >= 400) { /* الكعكات الجديدة */ } 
  return r
}
async function runSide(side, def, vars, jar, mutate) {
  const base = side === 'laravel' ? L : N; const out = []
  for (let i = 0; i < def.steps.length; i++) {
    let st = def.steps[i]
    if (mutate?.[side]) st = mutate[side](st, i) ?? st
    if (st.parallel) {
      const rs = await Promise.all(st.parallel.map((p) => runStep(base, jar, p, vars)))
      out.push({ parallel: rs.map((r) => ({ status: r.status, r })), flash: await flashOf(jar) })
    } else if (st.hold) {
      // قفلٌ حتميّ بين اتّصالين: يُمسك اتّصالٌ منفصل صفًّا (hold: SQL يقفله داخل معاملة مفتوحة) ثمّ يُطلق الطلب؛ إن كان الكود يقفل ذلك الصفّ لزم أن يبقى الطلب معلَّقًا طوال holdMs
      // (r.held = 'waiting') ولا يتمّ إلّا بعد الإفراج (commit). طلبٌ لا يقفل الصفّ ينتهي فورًا (r.held = 'done') فيُكتشف الفرق عن Laravel.
      const holder = await db.connect()
      try {
        await holder.query('begin'); await holder.query(subst({ sql: st.hold }, vars).sql)
        const p = runStep(base, jar, st, vars); const early = await Promise.race([p.then(() => 'done'), new Promise((r) => setTimeout(() => r('waiting'), st.holdMs ?? 2500))])
        await holder.query('commit'); const r = await p; r.held = early
        out.push({ r, flash: await flashOf(jar) })
      } finally { await holder.query('rollback').catch(() => {}); holder.release() }
    } else { const r = await runStep(base, jar, st, vars); out.push({ r, flash: await flashOf(jar) }) }
  }
  return out
}
/** ردُّ طلبٍ متزامن للمقارنة كمجموعة: الموقع وجسمُ JSON، والأعدادُ الصحيحة «#» لأنّ المعرّفات تتبع ترتيب الوصول */
const answer = (r) => `${r.status} ${r.location ?? ''} ${r.json ? JSON.stringify(r.json) : ''}`.replace(/\d+/g, '#')
const ro = (x) => ({ held: x.held, sheet: x.sheet, status: x.status, location: x.location, ctype: x.ctype, headers: x.headers, page: x.page, json: x.json, text: x.text, bytes: x.bytes })

/** يشغّل سيناريوًا واحدًا. mutate: { laravel?:fn, node?:fn } لتعديل خطوةٍ على جانبٍ واحد؛ afterNode: SQL يُحقن بعد Node (طفرة فرق) */
export async function runScenario(def, { mutate, afterNode, baseDump } = {}) {
  const t0 = performance.now(); const gp = gaps(); const exclude = gp.db_noise.map((x) => x.table)
  const jar = await jarOf(def.actor)
  const vars = {}; await restoreBaseline()
  for (const [k, sql] of Object.entries(def.vars ?? {})) { const row = (await q(sql))[0]; if (!row) throw new Error('vars.' + k + ' لم يُرجع صفًّا'); vars[k] = String(Object.values(row)[0]) }
  const timing = {}
  const res = {}, states = {}, live = {}
  // ختم LiveStamp (جدول cache مستثنى كضجيج): المفاتيح التي تحرّكت بين بداية الجانب ونهايته، بطول قيمتها لا بقيمتها العشوائيّة
  const stamps = async () => new Map((await q("select key, value from cache where key like '%live-stamp:%'")).map((r) => [r.key, r.value]))
  for (const side of ['laravel', 'node']) {
    const t1 = performance.now(); const rr = await restoreBaseline(); timing[`restore_${side}`] = rr.ms
    for (const sql of def.setup ?? []) await q(sql) // تهيئة حالةٍ لا تُنتجها البذرة (تُنفَّذ على الجانبين بعد استعادة الأساس)
    const s0 = await stamps()
    res[side] = await runSide(side, def, vars, jar, mutate)
    const s1 = await stamps(); live[side] = [...s1].filter(([k, v]) => s0.get(k) !== v).map(([k, v]) => `${k} ${/^s:(\d+):/.exec(v)?.[1]}`).sort()
    if (side === 'node' && afterNode) await q(afterNode)
    states[side] = await dumpState(exclude); timing[`run_${side}`] = Math.round(performance.now() - t1) - rr.ms
  }
  await restoreBaseline()
  const dL = await normaliseDelta(await deltaOf(baseDump, states.laravel), def.normalise), dN = await normaliseDelta(await deltaOf(baseDump, states.node), def.normalise)
  const unordered = def.unordered ?? def.steps.some((x) => x.parallel)
  const rowDiffs = unordered ? diffUnordered(dL, dN) : diffDeltas(dL, dN)
  const respDiffs = []
  res.laravel.forEach((a, i) => {
    const b = res.node[i]; const pairs = a.parallel ? a.parallel.map((x, j) => [x.r, b.parallel[j].r]) : [[a.r, b.r]]
    if (a.parallel) { // ترتيب الإنهاء غير حتميّ: تُقارَن مجموعة الحالات كمتعدّدة
      const sa = a.parallel.map((x) => x.status).sort().join(','), sb = b.parallel.map((x) => x.status).sort().join(','); if (sa !== sb) respDiffs.push({ step: i, path: 'parallel-statuses', laravel: sa, node: sb })
      const ba = a.parallel.map((x) => answer(x.r)).sort(), bb = b.parallel.map((x) => answer(x.r)).sort(), at = ba.findIndex((x, k) => x !== bb[k]); if (sa === sb && at >= 0) respDiffs.push({ step: i, path: 'parallel-bodies', laravel: short(ba[at]), node: short(bb[at]) })
    } else for (const [l, n] of pairs) { const c = compareResponses(ro(l), ro(n), gp); for (const d of c.diffs) respDiffs.push({ step: i, ...d }); if (l.held !== n.held) respDiffs.push({ step: i, path: 'held-by-lock', laravel: l.held, node: n.held }) }
    if (a.flash && JSON.stringify(a.flash) !== JSON.stringify(b.flash)) respDiffs.push({ step: i, path: 'session-flash', laravel: short(a.flash), node: short(b.flash) })
  })
  if (JSON.stringify(live.laravel) !== JSON.stringify(live.node)) respDiffs.push({ step: -1, path: 'live-stamp', laravel: live.laravel, node: live.node })
  const led = { laravel: ledgerNew(baseDump, states.laravel), node: ledgerNew(baseDump, states.node) }
  const stk = { laravel: stockNew(baseDump, states.laravel), node: stockNew(baseDump, states.node) }
  const expectFail = def.expect?.status != null ? res.laravel.filter((s) => !s.parallel && s.r.status !== def.expect.status).length : 0
  const ledgerEqual = JSON.stringify(led.laravel) === JSON.stringify(led.node) && JSON.stringify(stk.laravel.violations) === JSON.stringify(stk.node.violations)
  const ok = !rowDiffs.length && !respDiffs.length && ledgerEqual && !led.laravel.length && !led.node.length && !stk.laravel.violations.length && !stk.node.violations.length && !expectFail
  const writtenTables = Object.keys(dL)
  timing.total = Math.round(performance.now() - t0)
  return { name: def.name, ok, rowDiffs, respDiffs, ledger: led, stock: { laravel: { ...stk.laravel }, node: { ...stk.node } }, writtenTables, rows: Object.values(dL).reduce((a, d) => a + d.inserted.length + d.updated.length + d.deleted.length, 0), statuses: res.laravel.map((s) => s.parallel ? s.parallel.map((x) => x.status) : s.r.status), nodeStatuses: res.node.map((s) => s.parallel ? s.parallel.map((x) => x.status) : s.r.status), timing }
}

// ── CLI ──
if (process.argv[1] === import.meta.filename) {
  const A = process.argv.slice(2); const opt = (f, d) => { const i = A.indexOf(f); return i >= 0 ? A[i + 1] : d }
  const dir = resolve(import.meta.dirname, 'scenarios'); const only = opt('--only'); const mutant = opt('--mutant')
  const files = opt('--file') ? [opt('--file')] : readdirSync(dir).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => resolve(dir, f))
  const defs = []; for (const f of files) { const m = await import(f); defs.push(...(m.default ?? [])) }
  const sel = defs.filter((d) => !only || d.name === only || d.name.startsWith(only))
  for (const d of sel) await jarOf(d.actor) // الدخول قبل اللقطة كي تدخل صفوف الجلسات فيها
  const bt = await createBaseline(); const baseDump = await dumpState(gaps().db_noise.map((x) => x.table))
  console.log(`# baseline created in ${bt} ms; scenarios=${sel.length}; normalisers: ${Object.keys(NORMALISERS).join(', ')}`)
  const all = []; let bad = 0
  for (const d of sel) {
    const m = mutant ? (await import(resolve(dir, '_mutants.mjs'))).default[mutant] : null
    const r = await runScenario(d, { baseDump, mutate: m?.mutate, afterNode: m?.afterNode })
    all.push(r); if (!r.ok) bad++
    const mark = mutant ? (r.ok ? 'MISSED' : 'CAUGHT') : r.ok ? 'PASS' : 'FAIL'
    console.log(`${mark}  [scenario] ${r.name} — statuses L=${JSON.stringify(r.statuses)} N=${JSON.stringify(r.nodeStatuses)} rows=${r.rows} tables=${r.writtenTables.join(',')} | ${r.timing.total} ms (restore ${r.timing.restore_laravel}+${r.timing.restore_node}, L ${r.timing.run_laravel}, N ${r.timing.run_node})`)
    if (!r.ok) { for (const x of r.respDiffs.slice(0, 5)) console.log('   ✗ resp', JSON.stringify(x).slice(0, 300)); for (const x of r.rowDiffs.slice(0, 6)) console.log('   ✗ row', JSON.stringify(x).slice(0, 400)); for (const s of ['laravel', 'node']) { for (const x of r.ledger[s].slice(0, 3)) console.log(`   ✗ ledger(${s})`, x); for (const x of r.stock[s].violations.slice(0, 3)) console.log(`   ✗ stock(${s})`, x) } }
  }
  await restoreBaseline(); await dropBaseline() // t2/lib.mark() يعدّ كلّ الجداول بلا مخطّط: لا يبقى fnd_base بعد الانتهاء
  writeFileSync(resolve(RES, mutant ? `scenarios-mutant-${mutant}.json` : 'scenarios.json'), JSON.stringify({ at: new Date().toISOString(), baselineMs: bt, normalisers: NORMALISERS, results: all }, null, 1))
  console.log(`\nSCENARIOS ${mutant ? 'mutant=' + mutant : ''} total=${sel.length} ${mutant ? 'caught' : 'failed'}=${bad}`)
  process.exit(mutant ? (bad === sel.length ? 0 : 1) : bad ? 1 : 0)
}
