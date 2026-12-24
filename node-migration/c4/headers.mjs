// C4 — ترويساتُ الردّ كلُّها أمام Laravel، في كلّ حالٍ تخرج به السلسلة: صفحة، XHR، تحويل، 401/403/404/409/419/422/503، وHTTPS.
// ‎Link‎ (تحميلٌ مسبق لملفّات الواجهة باسم بناء Laravel) لا يكتبها Node: ليست أمنًا، ومذكورةٌ في PROGRESS.
// auto/lib.mjs يقارن سبعَ ترويساتٍ فقط. هنا تُقارَن كلُّ ترويسةٍ إلّا ما تتبدّل قيمتُه بين خادمين (IGNORED)، وغيابُ ترويسةٍ أو زيادتُها فرق.
//   node c4/headers.mjs [جزء من الاسم]
import { actor, id, L, N, q, state, world } from './world.mjs'
import { xsrf } from './runner.mjs'
import { execFileSync } from 'node:child_process'
import { M, POC } from './lib.mjs'
// ترويساتُ الأمان في كلّ ردّ (قرارُ المالك 2026-12-24، ج٤-٩): ما أغفله Laravel — ‎419‎ والزائر — يجب أن يحملها Node بقيمتها، وما كتبه يُقارَن به
const ALWAYS = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'strict-origin-when-cross-origin' }
const IGNORED = new Set(['date', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'host', 'server', 'x-powered-by', 'set-cookie', 'x-t4-auth', 'x-t4-block', 'x-request-id', 'link'])
const only = process.argv[2] ?? '', S = '/admin/settings', B = '/admin/branches', E = '/admin/employees'
const HTML = { Accept: 'text/html' }, XHR = { Accept: 'text/html, application/xhtml+xml', 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest' }, JSON_ = { Accept: 'application/json' }
const get = (path, headers = HTML) => ({ method: 'GET', path, headers }), send = (method, path, body, headers = XHR) => ({ method, path, body, headers })
const PAGES = [B, E, `${E}/create`, '/admin/activity', '/admin/devices', '/admin/setup', S, `${S}?section=backup`, `${S}/trash`, `${S}/templates/sale`, '/profile']
const CASES = () => [
  ...['admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'admin_b', 'admin_c', 'super', 'psales', 'c4_settings', 'support:admin_a', null].flatMap((who) => PAGES.flatMap((p) => [['HTML', HTML], ['XHR', XHR], ['JSON', JSON_]].map(([kind, h]) => [`${who ?? 'زائر'} ${kind} ${p}`, who, get(p, h)]))),
  ['نسخةٌ قديمة من الواجهة (409)', 'admin_a', get(B, { ...XHR, 'X-Inertia-Version': 'old' })],
  ['404 موظّفُ الجار', 'admin_a', get(`${E}/${id.admin_b}`)], ['404 موظّفُ الجار XHR', 'admin_a', get(`${E}/${id.admin_b}`, XHR)], ['404 قالبٌ مجهول', 'admin_a', get(`${S}/templates/x`)],
  ['بوّابةُ العملاء', 'admin_e', get(`${S}/customer-portal`)],
  ['كتابةٌ ناجحة', 'admin_a', send('POST', B, { name: 'فرعٌ للترويسات' })], ['تعديلٌ ناجح (303)', 'admin_a', send('PUT', `${B}/${id.b3}`, { name: 'فرع للحذف', phone: '5' })],
  ['مدخلٌ مرفوض', 'admin_a', send('POST', B, {})], ['مدخلٌ مرفوض (422 JSON)', 'admin_a', send('POST', B, {}, JSON_)],
  ['بلا رمز (419)', 'admin_a', { ...send('POST', B, {}, HTML), csrf: false }], ['بلا رمز (419 JSON)', 'admin_a', { ...send('POST', B, {}, JSON_), csrf: false }],
  ['كتابةٌ ممنوعة (403)', 'accountant_a', send('POST', B, {}, HTML)], ['كتابةٌ ممنوعة (403 JSON)', 'accountant_a', send('POST', B, {}, JSON_)], ['كتابةُ زائر', null, { ...send('POST', B, {}), csrf: false }],
  ['معاينةُ قالب (JSON)', 'admin_a', send('POST', `${S}/templates/sale/preview`, {})],
  ['تبديلُ اللغة', 'cashier_a', send('POST', '/language', { locale: 'ar' })],
  ['صيانة', 'admin_a', get(B), 'maintenance'], ['صيانة JSON', 'admin_a', get(B, JSON_), 'maintenance'],
]
/** ترويسةٌ تحمل عنوانَ الخادم نفسِه أو نسخةَ واجهته تُقارَن بعد توحيدهما */
const one = async (base, who, step) => {
  const jar = who ? await actor(who) : null
  const r = await fetch(base + step.path, { method: step.method, redirect: 'manual', body: step.body && JSON.stringify(step.body), headers: { ...step.headers, Referer: L + '/admin/dashboard', ...(step.headers['X-Inertia'] && !step.headers['X-Inertia-Version'] ? { 'X-Inertia-Version': await version(base) } : {}), ...(step.body ? { 'Content-Type': 'application/json' } : {}), ...(jar ? { Cookie: jar.ck() } : {}), ...(jar && step.csrf !== false && step.method !== 'GET' ? { 'X-XSRF-TOKEN': xsrf(jar) } : {}) } })
  await r.arrayBuffer()
  const h = Object.fromEntries([...r.headers].filter(([k]) => !IGNORED.has(k)).map(([k, v]) => [k, (k === 'x-inertia-version' && v === versions[base] ? '«version»' : v).replaceAll(base, '«app»').replaceAll(L, '«app»')]))
  return { status: r.status, h }
}
const versions = {}
const version = async (base) => (versions[base] ??= JSON.parse((await (await fetch(base + B, { headers: { ...HTML, Cookie: (await actor('admin_a')).ck() } })).text()).match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version ?? '')
let n = 0; const kinds = {}, added = new Set()
// HTTPS لا يُبلغ على خادم الاختبار: الوسيطُ نفسُه في PHP أمام دالّته
const { securityHeaders } = await M('headers.ts')
const { cases, order } = JSON.parse(execFileSync('php', [`${POC}/c4/headers.php`], { encoding: 'utf8' }))
// ما تقوم عليه ‎`inside`‎ في settings/headers.ts: من يردّ قبل SecurityHeaders في كلّ مسارات Laravel
for (const [name, want] of Object.entries({ PreventRequestForgery: 'before', Authenticate: 'before', ThrottleRequests: 'before', CheckTenantStatus: 'after', EntersPanel: 'after', CheckAbility: 'after' })) { n++; if (order[name] !== want) (kinds[`ترتيبُ الوسائط: ${name} ${order[name]} لا ${want}`] ??= []).push('الوسائط') }
{ // و‎429‎ لا يبلغه مسارٌ في القسم: تُسأل الدالّةُ نفسُها. تحمل الترويسات، وLaravel لا يكتبها فيه
  const { sealHeaders } = await M('headers.ts')
  for (const [status, want] of [[429, true], [419, true], [200, true]]) { const h = {}, response = { writeHead: () => {}, getHeader: (k) => h[k.toLowerCase()], header: (k, v) => (h[k.toLowerCase()] = v), removeHeader: (k) => delete h[k.toLowerCase()], getStatus: () => status }; sealHeaders({ response, request: { secure: () => false } }, () => status === 200); response.writeHead(); n++; if (Boolean(h['x-frame-options']) !== want || h['cache-control'] !== 'no-cache, private') (kinds[`ردّ ${status}: ${JSON.stringify(h)}`] ??= []).push(String(status)) }
}
for (const { secure, policy, headers } of cases) {
  const mine = Object.fromEntries(Object.entries(securityHeaders(secure, policy)).map(([k, v]) => [k.toLowerCase(), v]).sort(([x], [y]) => (x < y ? -1 : 1))); n++
  if (JSON.stringify(mine) !== JSON.stringify(headers)) (kinds[`SecurityHeaders: Laravel ${JSON.stringify(headers)} ← Node ${JSON.stringify(mine)}`] ??= []).push(`${secure ? 'https' : 'http'} «${policy}»`)
}
await world(['admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'admin_b', 'admin_c', 'admin_e', 'super', 'psales', 'c4_settings', 'support:admin_a'], async () => {
  for (const [name, who, step, mode] of CASES().filter(([x]) => x.includes(only))) {
    const out = []
    for (const base of [L, N]) { await state.restoreBaseline(); if (mode) await q("insert into settings (key, value) values ('maintenance_mode', '1')"); out.push(await one(base, who, step)) }
    n++
    const [l, r] = out
    for (const [k, v] of Object.entries(ALWAYS)) if (!(k in l.h)) { l.h[k] = v; added.add(l.status) }
    for (const k of new Set(['status', ...Object.keys(l.h), ...Object.keys(r.h)])) { const [x, y] = k === 'status' ? [l.status, r.status] : [l.h[k] ?? '«غائبة»', r.h[k] ?? '«غائبة»']; if (x !== y) (kinds[`${l.status} ${k}: Laravel ${x} ← Node ${y}`] ??= []).push(name) }
  }
  await state.restoreBaseline()
})
for (const [k, names] of Object.entries(kinds).sort((x, y) => y[1].length - x[1].length)) console.log(`  ✗ ${names.length}× ${k}   مثال: ${names[0]}`)
const bad = new Set(Object.values(kinds).flat()).size
console.log(`  ما زاده Node على Laravel: ترويساتُ الأمان في ${[...added].sort().join('، ') || 'لا شيء'}`)
console.log(`${bad ? 'FAIL' : 'PASS'}  [c4] الترويسات — ${n} ردًّا، ${bad} مختلف`)
process.exit(bad ? 1 : 0)
