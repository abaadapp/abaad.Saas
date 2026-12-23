// ط0 — مقارنة GET الآليّة. يولّد الطلبات من المانيفست: كلّ مسار GET × كلّ فاعل × لغتان × HTML وXHR × قيم المعاملات من القاعدة المبذورة.
//   node auto/get-parity.mjs                       مقارنة Laravel↔Node لكلّ مسار GET يسجّله Node (الوضع الافتراضيّ parity)
//   node auto/get-parity.mjs --survey              خطّ أساس: كلّ مسارات GET على Laravel وحده (الحالة، الصفحة، مفاتيح الخصائص، الزمن) + كتابات GET في القاعدة
// خيارات: --actors core|all (core افتراضيًّا) · --routes <regex على uri> · --limit N · --full (XHR/لغة لكلّ الفاعلين لا لمن بلغ 200 فقط)
//         --no-gaps (يعطّل known-gaps.props ليُظهر ما تخفيه) · --out <اسم> · --baseline (يكتب auto/baseline/get-survey.json)
import { L, N, q, USERS, jarOf, dropJar, fetchPage, gaps, compareResponses, dbSnapshot, snapDiff, RES, sha, POC } from './lib.mjs'
import { variants } from './params.mjs'
import { createBaseline, restoreBaseline, dropBaseline } from './state.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { shape, loadRoutes } from '../manifest/lib.mjs'
import { readNodeRoutes } from '../manifest/ingest.mjs'

const A = process.argv.slice(2); const flag = (f) => A.includes(f); const opt = (f, d) => { const i = A.indexOf(f); return i >= 0 ? A[i + 1] : d }
const SURVEY = flag('--survey'), FULL = flag('--full'), NOGAPS = flag('--no-gaps')
const re = new RegExp(opt('--routes', '.'))
const limit = Number(opt('--limit', 1e9))
const gp = gaps()
const CORE = ['super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'cashier_b', 'admin_c', 'admin_d']
const ALL = Object.keys(USERS).map((e) => e.replace('@poc.test', '')).filter((k) => k !== 'removed_a' && k !== 'suspended_a')
const names = flag('--actors') && opt('--actors') === 'all' ? ALL : CORE
const SUSP = 'delivery_a' // «موقوف بجلسةٍ حيّة»: نفتح جلسته أوّلًا ثمّ نوقفه في القاعدة ونطلب (المستخدم المبذور suspended_a لا يستطيع الدخول أصلًا)
const actors = [{ name: 'guest', key: null, business_id: null, role: 'guest' }, ...names.map((k) => ({ name: k, key: k, business_id: USERS[`${k}@poc.test`].business_id, role: USERS[`${k}@poc.test`].role }))]
actors.push({ name: 'suspended-live', key: SUSP, business_id: USERS[`${SUSP}@poc.test`].business_id, role: 'sales(suspended)', suspend: true })

const man = loadRoutes().routes.filter((r) => r.method === 'GET' && !r.ref_patch)
const skipSet = new Map(gp.skip_routes.map((s) => [s.uri, s.reason]))
const nodeShapes = new Set(readNodeRoutes().filter((r) => r.methods.includes('GET')).map((r) => shape(r.pattern)))
let routes = man.filter((r) => re.test(r.uri))
const skipped = []; routes = routes.filter((r) => { if (r.domain) { skipped.push({ uri: r.uri, why: 'domain-bound (مضيف المتجر)' }); return false } if (skipSet.has(r.uri)) { skipped.push({ uri: r.uri, why: skipSet.get(r.uri) }); return false } return true })
if (!SURVEY) routes = routes.filter((r) => nodeShapes.has(shape(r.uri)))
routes = routes.slice(0, limit)
const noGapsProps = NOGAPS ? { ...gp, props: [] } : gp

// ── الجلسات ──
const jars = {}
for (const a of actors) if (a.key) { dropJar(a.key); jars[a.name] = await jarOf(a.key); if (!jars[a.name].c['laravel_session'] && !Object.keys(jars[a.name].c).some((k) => /session/.test(k))) a.nologin = true }
async function setLocale(loc) { await q(`update users set locale = $1 where email like '%@poc.test'`, [loc]) }
const summarize = (r) => ({ status: r.status, location: r.location, component: r.page?.component ?? null, propKeys: r.page?.props ? Object.keys(r.page.props).sort() : null, shapeSha: r.page?.props ? sha(shapeOf(r.page.props)) : null, ctype: r.ctype, ms: r.ms, bytes: r.bytes })
const shapeOf = (v) => JSON.stringify(sk(v)); const sk = (v) => Array.isArray(v) ? (v.length ? [sk(v[0])] : []) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sk(v[k])])) : typeof v
const dbx = gp.db_noise.map((x) => x.table)

const rows = [], findings = { getWrites: [], laravelNondeterministic: [], keyOrder: [], noSource: {}, nodeOnlyDiffs: 0 }
const is200 = new Set() // actor|uri التي بلغت 200 بالعربيّة/HTML
const t0 = Date.now(); let reqs = 0

async function oneRequest(route, a, v, loc, xhr) {
  const jar = a.key ? jars[a.name] : null
  const l = await fetchPage(L, jar, v.uri, { xhr }); reqs++
  const rec = { route: route.uri, actor: a.name, locale: loc, mode: xhr ? 'xhr' : 'html', variant: v.label, uri: v.uri, l: summarize(l) }
  if (!SURVEY) {
    const n = await fetchPage(N, jar, v.uri, { xhr }); reqs++
    rec.n = summarize(n)
    const c = compareResponses(l, n, noGapsProps, { noGaps: NOGAPS })
    rec.diffs = c.diffs; rec.orderOnly = c.orderOnly
    if (c.diffs.length) { // أهو عدم حتميّة في Laravel نفسه؟ طلبٌ ثانٍ
      const l2 = await fetchPage(L, jar, v.uri, { xhr }); reqs++
      const c2 = compareResponses(l, l2, noGapsProps, { noGaps: NOGAPS })
      if (c2.diffs.length) { rec.laravelNondeterministic = c2.diffs.slice(0, 6); findings.laravelNondeterministic.push({ route: route.uri, actor: a.name, uri: v.uri, diffs: c2.diffs.slice(0, 4) }) }
    }
    if (c.orderOnly.length) findings.keyOrder.push({ route: route.uri, actor: a.name, uri: v.uri, what: c.orderOnly })
  }
  rows.push(rec)
  return l
}

async function runPass(loc) {
  for (const route of routes) {
    const before = await dbSnapshot(dbx); let writesL = null, writesN = null
    const work = actors.filter((a) => !a.suspend).map((a) => async () => {
      const vs = await variants(route, a); if (vs.nosource.length) findings.noSource[route.uri] = vs.nosource
      for (const v of vs.list) {
        const k = `${a.name}|${v.uri}`
        if (loc === 'en' && !FULL && !is200.has(k)) continue
        if (loc === 'ar') { const l = await oneRequest(route, a, v, loc, false); if (l.status === 200) is200.add(k); if (FULL || l.status === 200) await oneRequest(route, a, v, loc, true) }
        else { await oneRequest(route, a, v, loc, false); await oneRequest(route, a, v, loc, true) }
      }
    })
    // 6 عمّال Laravel: دفعاتٌ من ستّة فاعلين
    for (let i = 0; i < work.length; i += 6) await Promise.all(work.slice(i, i + 6).map((f) => f()))
    const after = await dbSnapshot(dbx); const w = snapDiff(before, after)
    if (w.length) { findings.getWrites.push({ route: route.uri, locale: loc, tables: w }); await restoreBaseline() } // أثر GET يُمحى كي لا يلوّث المسارات التالية
  }
}
async function runSuspended() {
  const a = actors.find((x) => x.suspend); const email = `${a.key}@poc.test`
  const orig = (await q('select status from users where email=$1', [email]))[0].status
  try {
    await q(`update users set status='موقوف' where email=$1`, [email])
    for (const route of routes) { const vs = await variants(route, a); for (const v of vs.list.slice(0, 2)) await oneRequest(route, a, v, 'ar', false) }
  } finally { await q('update users set status=$2 where email=$1', [email, orig]) }
}

const orig = (await q(`select email, locale from users where email like '%@poc.test' order by id`))
try {
  await setLocale('ar'); await createBaseline(); await runPass('ar')
  await setLocale('en'); await createBaseline(); await runPass('en')
  await setLocale('ar'); await runSuspended()
} finally { for (const u of orig) await q('update users set locale=$2 where email=$1', [u.email, u.locale]); /* عودة آمنة */ await dropBaseline().catch(() => {}) }

// ── التلخيص ──
const failedRows = rows.filter((r) => r.diffs?.length && !r.laravelNondeterministic)
const byRoute = {}; for (const r of rows) { const o = (byRoute[r.route] ??= { checks: 0, diffs: 0 }); o.checks++; if (r.diffs?.length && !r.laravelNondeterministic) o.diffs++ }
const status501 = rows.filter((r) => r.n?.status === 501).length
const out = { at: new Date().toISOString(), mode: SURVEY ? 'survey' : 'parity', actors: actors.map((a) => a.name), no_gaps: NOGAPS, routes: routes.length, skipped, requests: reqs, rows: rows.length, seconds: Math.round((Date.now() - t0) / 1000), findings, byRoute, failed: failedRows.slice(0, 400) }
mkdirSync(RES, { recursive: true })
const file = resolve(RES, `${opt('--out', SURVEY ? 'get-survey' : 'get-parity')}.json`)
writeFileSync(file, JSON.stringify({ ...out, all: SURVEY ? rows : undefined }, null, 1))
if (SURVEY && flag('--baseline')) {
  const base = {}; for (const r of rows) (base[r.route] ??= []).push([r.actor, r.locale, r.mode, r.variant, r.l.status, r.l.location, r.l.component, r.l.shapeSha, r.l.ctype])
  mkdirSync(resolve(import.meta.dirname, 'baseline'), { recursive: true })
  writeFileSync(resolve(import.meta.dirname, 'baseline/get-survey.json'), JSON.stringify({ doc: 'خطّ أساس Laravel (GET): [actor, locale, mode, variant, status, location, component, shapeSha, ctype]', actors: out.actors, routes: base }))
}
const KD = resolve(import.meta.dirname, 'baseline/get-parity-known-diffs.json')
const causeOf = (route, p) => /^header\.(content-type|content-disposition)$|^body-html$/.test(p) ? 'error-page-format: Laravel يردّ صفحة خطأ HTML كاملة وNode نصًّا مجرّدًا (403/404)' : /^(status|location|header\.x-inertia)$/.test(p) ? 'guard/status: اختلاف حالة أو تحويل (حارس، قيد where ناقص، أو 501 غير منقول)' : p === '' || p === '$' ? 'node-501-or-no-page: Node لا يعيد صفحة Inertia (غير منقولة 501 أو مسار مختلف)' : /planFeatures|translations/.test(p) ? 'shared-prop-missing: خاصيّة مشتركة غير منقولة في هذا المسار' : 'props: فرق خصائص صفحة'
const sig = {}; for (const r of failedRows) for (const d of r.diffs) { const k = `${r.route} | ${d.path.replace(/\[\d+\]/g, '[]')}`; sig[k] = (sig[k] ?? 0) + 1 }
if (!SURVEY && flag('--update-baseline')) { mkdirSync(resolve(import.meta.dirname, 'baseline'), { recursive: true }); writeFileSync(KD, JSON.stringify({ doc: 'فروق GET المعروفة بين Laravel وNode (دَين): «المسار | مسار الفرق» ← عدد الحالات. تنكمش ولا تتّسع؛ أيّ فرقٍ جديد أو زيادة عدد يفشل auto-get.', diffs: Object.fromEntries(Object.entries(sig).sort().map(([k, n]) => [k, { n, cause: causeOf(k.split(' | ')[0], k.split(' | ').slice(1).join(' | ')) }])) }, null, 1)) }
let known = {}; try { known = JSON.parse(readFileSync(KD, 'utf8')).diffs } catch {}
const regress = Object.entries(sig).filter(([k, n]) => n > (known[k]?.n ?? 0)), fixed = Object.entries(known).filter(([k, n]) => (sig[k] ?? 0) < (n?.n ?? 0) && routes.some((r) => k.startsWith(r.uri + ' |')))
if (!SURVEY) {
  // سطور PASS/FAIL لكلّ مسار (تجمعها run-all)
  for (const r of routes) { const o = byRoute[r.uri]; if (!o) continue; const reg = regress.filter(([k]) => k.startsWith(r.uri + ' |')).length; console.log(`${reg ? 'FAIL' : 'PASS'}  [auto-get] ${r.uri} — ${o.checks} فحصًا، ${o.diffs} فروق${reg ? '، ' + reg + ' جديدة/متزايدة' : o.diffs ? ' (كلّها معروفة في الأساس)' : ''}`) }
  for (const [k, n] of regress.slice(0, 20)) console.log('  ✗ جديد/متزايد:', k, n, 'مقابل', known[k]?.n ?? 0)
  for (const [k, n] of fixed.slice(0, 20)) console.log('  ✓ أُصلح/نقص (حدّث الأساس):', k, n, '→', sig[k] ?? 0)
}
console.log(`\nAUTO-GET ${out.mode}: routes=${routes.length} skipped=${skipped.length} requests=${reqs} rows=${rows.length} diffs=${failedRows.length} node501=${status501} getWrites=${findings.getWrites.length} laravelNondet=${findings.laravelNondeterministic.length} keyOrder=${findings.keyOrder.length} seconds=${out.seconds} → ${file}`)
process.exit(!SURVEY && regress.length ? 1 : 0)
