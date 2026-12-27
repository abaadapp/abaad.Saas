// ط0 — مشغّل مطابقة الكتابة العامّ. سيناريوٌ تصريحيّ واحد يُنفَّذ على Laravel ثمّ على Node من لقطة قاعدةٍ واحدة، ثمّ:
//   (1) مقارنة الردود (الحالة، التحويل، الجسم/الصفحة، وميض الجلسة)  (2) فرق قاعدةٍ عامّ لكلّ جدولٍ وعمود  (3) فحوص الدفتر والمخزون العامّة على الجانبين وتساويهما.
//   node auto/scenario.mjs [--only <اسم>] [--mutant <اسم>] [--file <ملفّ سيناريوهات>]      (الافتراضيّ: كلّ auto/scenarios/*.mjs)
// تعريف السيناريو (مثال في auto/scenarios/expense.mjs):
//   { name, actor:'admin_a', vars:{ branch:'select id from branches where … limit 1' }, steps:[ {method,path,body,form,files,headers,xhr} | {parallel:[step…]} ],
//     expect?:{status}, normalise?:{ ignoreColumns:{table:[col]}, reason:'…' } }
// السلاسل تقبل {{var}}. «المطبِّعات» (توحّد ما يختلف حتمًا) مسمّاة أدناه ومبرَّرة وتُطبع في كلّ تقرير.
import { L, N, q, db, jarOf, fetchPage, gaps, compareResponses, RES, sha, moments, recordedClock, compareLinked } from './lib.mjs'
import { createBaseline, restoreBaseline, dropBaseline, dumpState, deltaOf, raw, tableMeta } from './state.mjs'
import { ledgerNew, stockNew } from './ledger.mjs'
import { readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// ── المطبِّعات المسمّاة (كلّ واحدٍ مبرَّر) ──
export const NORMALISERS = {
  'ts-now': 'أعمدة timestamp: يتساوى الوقتان إن تطابقا حرفًا أو كان بُعدُ كلٍّ منهما عن بداية طلبه واحدًا (بسماحيّة مدّة الطلب، لا نافذة ساعات)؛ ومنتصف الليل تاريخٌ يُقارن حرفًا. وأعمدة date حرفيّة دائمًا — auto/moments.mjs',
  'uuid': 'نصوصٌ على شكل UUID (داخل أيّ قيمة) → «uuid»: تُولَّد عشوائيًّا لكلّ تشغيل (jobs.payload، رموز)',
  'unix-now': 'أعداد jobs.available_at/created_at/reserved_at: القاعدة نفسها',
  'secret-columns': 'password/remember_token/api_token: تُقارَن بالوجود فقط — bcrypt/عشوائيّ بملح مختلف في كلّ تشغيل',
  'unordered-ids': 'سيناريو فيه خطوة parallel: ترتيب الوصول غير حتميّ، فيُستبدل كلّ رابطٍ إلى صفٍّ جديد ببصمة ذلك الصفّ، والرابطُ إلى صفٍّ قديم يبقى حرفيًّا، وتُقارن أرقامُ المستندات مجموعةً؛ والمعرّفُ نفسُه لا يُقارن لأنّ محاولةً مرفوضة تستهلك معرّفًا بحسب ترتيب الوصول — auto/links.mjs',
  'link-token': 'رمزُ رابطٍ أُنشئ في السيناريو نفسه (document_links) → رقمُ صفّه الجديد: عشوائيٌّ في كلّ نظام، ويجب أن يكون له صفّ',
  'sqlstate': 'نصُّ خطأ القاعدة في الوميض → رمزُه وحده: Laravel يضمّ الاستعلام وقيمَه في النصّ',
  'sequence-ids': 'لا مطبِّع: كلا التشغيلين يبدآن من المتسلسلات نفسها (الأساس يعيدها)، فالمعرّفات تُقارَن حرفيًّا — اختلاف ترتيب الإدراج بين النظامين يظهر فرقًا حقيقيًّا',
}
const SECRET = new Set(['password', 'remember_token', 'api_token'])
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
const subst = (v, vars) => (typeof v === 'string' ? v.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error('متغيّر غير معرَّف: ' + k); return vars[k] }) : Array.isArray(v) ? v.map((x) => subst(x, vars)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [subst(k, vars), subst(x, vars)])) : v)

function normalRow(table, row, extra) {
  const o = {}
  for (const [c, val] of Object.entries(row)) {
    if (extra?.ignoreColumns?.[table]?.includes(c)) continue
    let x = val
    for (const m of extra?.mask ?? []) if (m.table === table && m.column === c && typeof x === 'string') x = x.replace(new RegExp(m.regex), m.replace)
    if (SECRET.has(c)) x = x == null ? null : '«secret»'
    else if (typeof x === 'string') x = x.replace(UUID, '«uuid»')
    o[c] = x
  }
  return o
}
async function normaliseDelta(delta, extra) {
  const out = {}
  for (const [t, d] of Object.entries(delta)) {
    out[t] = {
      inserted: d.inserted.map((r) => normalRow(t, r, extra)),
      updated: d.updated.map((u) => ({ key: u.key, before: normalRow(t, u.before, extra), after: normalRow(t, u.after, extra) })),
      deleted: d.deleted.map((r) => normalRow(t, r, extra)),
    }
  }
  return out
}
function diffDeltas(a, b, settle) {
  const out = []
  for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) {
    for (const kind of ['inserted', 'updated', 'deleted']) {
      const x = a[t]?.[kind] ?? [], y = b[t]?.[kind] ?? []
      if (x.length !== y.length) out.push({ table: t, kind, laravel: x.length, node: y.length }); 
      for (let i = 0; i < Math.min(x.length, y.length); i++) {
        const n = kind === 'updated' ? { ...y[i], after: settle(t, x[i].after, y[i].after) } : settle(t, x[i], y[i])
        if (JSON.stringify(x[i]) !== JSON.stringify(n)) out.push({ table: t, kind, row: i, laravel: short(x[i]), node: short(n), cols: colDiff(x[i], n) })
      }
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
  return { errors: textsOf(messages), toast: r.toast ?? null, old: r._old_input ?? null, keys: Object.keys(r).filter((k) => !/^(_|login_|password_hash_|errors$|toast$)/.test(k)).sort() } // والمدخلُ المحفوظُ لإعادة ملء النموذج (withInput)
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
/** رمزُ رابط المستند (‎document_links.token‎) عشوائيٌّ يُنشأ أثناء الطلب ويُطبع في QR: يُستبدل في ردّ كلّ جانبٍ بترتيب صفّه الجديد في قاعدته هو. فالرمزُ الذي لا صفَّ له، أو لرابطٍ كان قائمًا قبل السيناريو، يبقى حرفيًّا ويظهر فرقًا */
const newTokens = async (baseDump, state) => (state ? ((await deltaOf(baseDump, state)).document_links?.inserted ?? []).slice().sort((a, b) => a.id - b.id).map((x) => x.token).filter((t) => typeof t === 'string' && t.length >= 16) : [])
const relink = (x, tokens) => { if (!tokens.length) return x; const f = (v) => { if (v == null) return v; let t = typeof v === 'string' ? v : JSON.stringify(v); tokens.forEach((k, i) => { t = t.replaceAll(k, `«link ${i + 1}»`) }); return typeof v === 'string' ? t : JSON.parse(t) }; return { ...x, page: f(x.page), json: f(x.json), text: f(x.text), location: f(x.location) } }
const ro = (x) => ({ held: x.held, sheet: x.sheet, status: x.status, location: x.location, ctype: x.ctype, headers: x.headers, page: x.page, json: x.json, text: x.text, bytes: x.bytes })

/** يشغّل سيناريوًا واحدًا. mutate: { laravel?:fn, node?:fn } لتعديل خطوةٍ على جانبٍ واحد؛ afterNode: SQL يُحقن بعد Node (طفرة فرق) */
export async function runScenario(def, { mutate, afterNode, baseDump, kept, held, flip } = {}) {
  const t0 = performance.now(); const gp = gaps(); const exclude = gp.db_noise.map((x) => x.table)
  const jar = await jarOf(def.actor)
  const vars = {}; await restoreBaseline()
  for (const [k, sql] of Object.entries(def.vars ?? {})) { const row = (await q(sql))[0]; if (!row) throw new Error('vars.' + k + ' لم يُرجع صفًّا'); vars[k] = String(Object.values(row)[0]) }
  const timing = {}
  const res = {}, states = {}, live = {}, clock = {}
  // ختم LiveStamp (جدول cache مستثنى كضجيج): المفاتيح التي تحرّكت بين بداية الجانب ونهايته، بطول قيمتها لا بقيمتها العشوائيّة
  const stamps = async () => new Map((await q("select key, value from cache where key like '%live-stamp:%'")).map((r) => [r.key, r.value]))
  for (const side of ['laravel', 'node']) {
    // جوابُ Laravel لا يتبدّل بين طفرات Node: يُحفظ من المرّة الأولى (`kept`، c13/flip.mjs)
    if (side === 'laravel' && kept?.res) { [res[side], states[side], live[side], clock[side], timing.restore_laravel] = [kept.res, kept.state, kept.live, kept.clock, 0]; continue }
    // وجوابُ Node يُحفظ كذلك (`held`) حين يُعاد جانبُ Laravel وحده لسباقٍ له أكثرُ من مآل
    if (side === 'node' && held?.res) { [res[side], states[side], live[side], clock[side], timing.restore_node] = [held.res, held.state, held.live, held.clock, 0]; continue }
    const t1 = performance.now(); const rr = await restoreBaseline(); timing[`restore_${side}`] = rr.ms
    clock[side] = [Date.now()]
    for (const sql of def.setup ?? []) await q(sql) // تهيئة حالةٍ لا تُنتجها البذرة (تُنفَّذ على الجانبين بعد استعادة الأساس)
    const s0 = await stamps()
    // `flip`: الطلبان أنفسُهما معًا، ويخرج الثاني أوّلًا، ليبلغ Laravel مآلَه الآخر أيضًا
    res[side] = await runSide(side, flip && side === 'laravel' ? { ...def, steps: def.steps.map((x) => x.parallel ? { ...x, parallel: [...x.parallel].reverse() } : x) } : def, vars, jar, mutate)
    const s1 = await stamps(); live[side] = [...s1].filter(([k, v]) => s0.get(k) !== v).map(([k, v]) => `${k} ${/^s:(\d+):/.exec(v)?.[1]}`).sort()
    clock[side].push(Date.now())
    if (side === 'node' && afterNode) await q(afterNode)
    states[side] = await dumpState(exclude); timing[`run_${side}`] = Math.round(performance.now() - t1) - rr.ms
    const keep = side === 'laravel' ? kept : held
    if (keep) Object.assign(keep, { res: res[side], state: states[side], live: live[side], clock: clock[side] })
  }
  await restoreBaseline()
  const dL = await normaliseDelta(await deltaOf(baseDump, states.laravel), def.normalise), dN = await normaliseDelta(await deltaOf(baseDump, states.node), def.normalise)
  const meta = await tableMeta()
  const unordered = def.unordered ?? def.steps.some((x) => x.parallel)
  const { settle, token } = moments(meta, { ...clock, laravel: clock.laravel ?? recordedClock(dL) }); let linked = null
  const rowDiffs = unordered ? (linked = compareLinked(dL, dN, { meta, token, states, links: raw().links })).diffs : diffDeltas(dL, dN, settle)
  const respDiffs = []
  const made = { laravel: await newTokens(baseDump, states.laravel), node: await newTokens(baseDump, states.node) }
  res.laravel.forEach((a, i) => {
    const b = res.node[i]; const pairs = a.parallel ? a.parallel.map((x, j) => [x.r, b.parallel[j].r]) : [[a.r, b.r]]
    if (a.parallel) { // ترتيب الإنهاء غير حتميّ: تُقارَن مجموعة الحالات كمتعدّدة
      const sa = a.parallel.map((x) => x.status).sort().join(','), sb = b.parallel.map((x) => x.status).sort().join(','); if (sa !== sb) respDiffs.push({ step: i, path: 'parallel-statuses', laravel: sa, node: sb })
      const ba = a.parallel.map((x) => answer(x.r)).sort(), bb = b.parallel.map((x) => answer(x.r)).sort(), at = ba.findIndex((x, k) => x !== bb[k]); if (sa === sb && at >= 0) respDiffs.push({ step: i, path: 'parallel-bodies', laravel: short(ba[at]), node: short(bb[at]) })
    } else for (const [l, n] of pairs) { const c = compareResponses(ro(relink(l, made.laravel)), ro(relink(n, made.node)), gp); for (const d of c.diffs) respDiffs.push({ step: i, ...d }); if (l.held !== n.held) respDiffs.push({ step: i, path: 'held-by-lock', laravel: l.held, node: n.held }) }
    // ‎anyFlash‎ على خطوةٍ متزامنة برسائلَ مختلفة: الوميضُ لآخر من ردّ في الجلسة الواحدة، فلا يُقارَن نصُّه (والصفوفُ والحالاتُ تُقارَن)
    if (a.flash && !(a.parallel && def.steps[i].anyFlash) && JSON.stringify(a.flash) !== JSON.stringify(b.flash)) respDiffs.push({ step: i, path: 'session-flash', laravel: short(a.flash), node: short(b.flash) })
  })
  if (JSON.stringify(live.laravel) !== JSON.stringify(live.node)) respDiffs.push({ step: -1, path: 'live-stamp', laravel: live.laravel, node: live.node })
  const led = { laravel: ledgerNew(baseDump, states.laravel), node: ledgerNew(baseDump, states.node) }
  const stk = { laravel: stockNew(baseDump, states.laravel), node: stockNew(baseDump, states.node) }
  const expectFail = def.expect?.status != null ? res.laravel.filter((s) => !s.parallel && s.r.status !== def.expect.status).length : 0
  const ledgerEqual = JSON.stringify(led.laravel) === JSON.stringify(led.node) && JSON.stringify(stk.laravel.violations) === JSON.stringify(stk.node.violations)
  const ok = !rowDiffs.length && !respDiffs.length && ledgerEqual && !led.laravel.length && !led.node.length && !stk.laravel.violations.length && !stk.node.violations.length && !expectFail
  const writtenTables = Object.keys(dL)
  timing.total = Math.round(performance.now() - t0)
  return { name: def.name, ok, unresolvedLinks: linked?.unresolved, rowDiffs, respDiffs, ledger: led, stock: { laravel: { ...stk.laravel }, node: { ...stk.node } }, writtenTables, rows: Object.values(dL).reduce((a, d) => a + d.inserted.length + d.updated.length + d.deleted.length, 0), statuses: res.laravel.map((s) => s.parallel ? s.parallel.map((x) => x.status) : s.r.status), nodeStatuses: res.node.map((s) => s.parallel ? s.parallel.map((x) => x.status) : s.r.status), timing }
}

// ── CLI ──
if (process.argv[1] === import.meta.filename) {
  const A = process.argv.slice(2); const opt = (f, d) => { const i = A.indexOf(f); return i >= 0 ? A[i + 1] : d }
  const dir = resolve(import.meta.dirname, 'scenarios'); const only = opt('--only'); const mutant = opt('--mutant')
  const files = opt('--file') ? [opt('--file')] : readdirSync(dir).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => resolve(dir, f))
  const defs = []; for (const f of files) { const m = await import(f); defs.push(...(m.default ?? [])) }
  const sel = defs.filter((d) => !only || d.name === only || d.name.startsWith(only))
  await q("update products set alert_qty = 0 where sku ~ '^T5-CASE-[2-5]$'") // خمسةُ أصنافٍ منخفضة بكمّيّةٍ واحدة: لا ترتيبَ للجرس بينها، فيتبدّل بين النظامين (كما في c13/flip.mjs)
  for (const d of sel) await jarOf(d.actor) // الدخول قبل اللقطة كي تدخل صفوف الجلسات فيها
  const bt = await createBaseline(); const baseDump = await dumpState(gaps().db_noise.map((x) => x.table))
  console.log(`# baseline created in ${bt} ms; scenarios=${sel.length}; normalisers: ${Object.keys(NORMALISERS).join(', ')}`)
  const all = []; let bad = 0
  for (const d of sel) {
    const m = mutant ? (await import(resolve(dir, '_mutants.mjs'))).default[mutant] : null
    // خطوةٌ متزامنة: قد يكون لها في Laravel نفسه أكثرُ من مآل (من سبق). يُحفظ جوابُ Node الأوّل كما هو ويُعاد جانبُ Laravel حتّى أربعين مرّة، ويجب أن يساويه مآلٌ
    // وصل إليه Laravel فعلًا، بصفوفه ووميضه وحالاته كاملةً (كما في gate.mjs/gateRace). لا يُستثنى شيء، وإن لم يصل بقيت فروقُ المرّة الأولى.
    const held = d.steps.some((x) => x.parallel) ? {} : undefined, o = { baseDump, mutate: m?.mutate, afterNode: m?.afterNode, held }
    let r = await runScenario(d, o)
    for (let i = 0; held && !r.ok && i < 40; i++) { const x = await runScenario(d, { ...o, flip: i % 2 === 0 }); if (x.ok) { console.log(`# ${d.name}: مآلُ Node يساوي مآلَ Laravel في إعادته ${i + 1}`); r = x } }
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
