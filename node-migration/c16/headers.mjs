// C16 — ترويساتُ الردّ كلُّها وكعكاتُه بسماتها، لكلّ نوعٍ من ردود القسم (auto/lib يحتفظ بسبع ترويساتٍ وحدها).   node c16/headers.mjs
import { beforeTheMiddleware, EVERYWHERE } from '../auto/lib.mjs'
import { createHash } from 'node:crypto'
import { sign } from './runner.mjs'
import { inbound, text } from './scenarios_hooks.mjs'
import { actor, id, L, N, q, state, stub, world } from './world.mjs'
// مساراتُ اللوحة: كعكةُ الجلسة يجدّدها Laravel وحدَه مدّةَ التحويل (قرار T4C)، فتُقارَن الكعكاتُ في الأبواب العامّة
// ‎link‎ لصفحات Inertia (تحميلٌ مسبقٌ لأصول التطبيق) من القالب الجذر المشترك لا من القسم: غائبٌ عند الجميع، PROGRESS §7
// و‎Vary: X-Inertia‎ يضيفها وسيطُ Inertia العامّ في Adonis بعد المتحكّم، وLaravel يتركها في التحويل: لا أثرَ لها
// ما يضيفه الناقلُ لا التطبيق
const CARRIER = new Set(['date', 'host', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'x-powered-by', 'x-request-id', 'etag', 'accept-ranges'])
const cookie = (c) => { const [kv, ...a] = c.split(/;\s*/), k = kv.split('=')[0]; return `${k}; ${a.map((x) => x.toLowerCase()).filter((x) => !x.startsWith('expires=')).map((x) => x.replace(/^max-age=(\d+)$/, (_, n) => `max-age=${Math.round(n / 60)}m`)).sort().join('; ')}` }
let ver = null
const version = async () => (ver ??= JSON.parse((await (await fetch(L + '/login')).text()).match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version)
export async function shape(base, c) {
  const jar = c.as ? await actor(c.as) : null, h = { ...(jar ? { Cookie: jar.ck(), 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN'] ?? '') } : {}), ...c.headers }
  if (h['X-Inertia'] && !h['X-Inertia-Version']) h['X-Inertia-Version'] = base === L ? await version() : '1'
  const r = await fetch(base + c.path, { method: c.method ?? 'GET', headers: h, body: c.body, redirect: 'manual', signal: AbortSignal.timeout(20000) }); const html = await r.text()
  const host = (v) => [L, N].reduce((x, b) => x.replaceAll(new URL(b).host, '«host»').replaceAll(encodeURIComponent(new URL(b).host), '«host»'), v).replace(/^(http:\/\/«host»)\/$/, '$1').replace(/([?&]state=)\w{40}/, '$1«s»')
  const out = Object.fromEntries([...r.headers].filter(([k]) => !CARRIER.has(k) && k !== 'set-cookie').map(([k, v]) => [k, k === 'retry-after' || k === 'x-ratelimit-reset' ? '«n»' : k === 'x-inertia-version' ? '«v»' : k === 'vary' ? v.toLowerCase() : host(v)]).sort())
  const z = /Ziggy ?= ?(\{.*?\});?(?:<\/script>|!function|\n|const )/s.exec(html)?.[1]
  if (z) { try { out['«Ziggy»'] = createHash('sha1').update(JSON.stringify(Object.entries(JSON.parse(z).routes).sort())).digest('hex').slice(0, 12) } catch { out['«Ziggy»'] = 'unreadable' } } // جدولُ المسارات الذي يُعطى للصفحة: للزائر مجموعتُه، ولمدير المنصّة كلُّه
  return { status: r.status, headers: out, cookies: r.headers.getSetCookie().map(cookie).sort() }
}
export const cases = () => {
  const J = { Accept: 'application/json' }, X = { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', Accept: 'text/html, application/xhtml+xml' }, V = 'hub.mode=subscribe&hub.verify_token=t11-synthetic-verify-token&hub.challenge=7'
  const body = JSON.stringify(inbound('api', text('96891119999', 'x'))), post = (path, b, x = {}) => ({ method: 'POST', path, body: b, headers: { 'Content-Type': 'application/json', ...x.headers }, ...(x.as ? { as: x.as } : {}) }), live = `/connect/whatsapp/${('live' + 't'.repeat(40)).slice(0, 40)}`
  return [
    { path: `/webhooks/whatsapp?${V}` }, { path: '/webhooks/whatsapp' }, { path: '/webhooks/whatsapp', headers: J }, { path: '/webhooks/whatsapp', headers: { Cookie: 'x=1' } }, { path: '/webhooks/instagram' }, post('/webhooks/whatsapp', body, { headers: { 'X-Hub-Signature-256': sign(body) } }), post('/webhooks/whatsapp', body), post('/webhooks/instagram', '{}', { headers: { 'X-Hub-Signature-256': sign('{}') } }), post('/webhooks/instagram/deletion', '{}'),
    { path: live }, { path: live, as: 'visitor' }, { path: '/connect/whatsapp' }, { path: '/connect/whatsapp', as: 'visitor' }, { path: '/connect/whatsapp?a=1&b[]=2', as: 'visitor' }, { path: '/connect/whatsapp', headers: X, as: 'visitor' }, { path: '/connect/whatsapp', as: 'admin_a' }, { path: '/connect/whatsapp', as: 'super' }, { path: '/connect/whatsapp', as: 'support:admin_a' }, post('/connect/whatsapp', '{}'), post('/connect/whatsapp', '{}', { as: 'visitor' }), post('/connect/whatsapp', '{}', { as: 'visitor', headers: J }),
    { path: '/instagram/deletion/ABCDEF123456' }, { path: '/instagram/deletion/ZZZZZZZZZZZZ' }, { path: '/instagram/deletion/ZZZZZZZZZZZZ', headers: J },
    ...['admin_a', 'c16_none', null].flatMap((as) => ['/admin/whatsapp-inbox', '/admin/whatsapp-inbox/poll', '/admin/integrations/whatsapp', '/admin/integrations/instagram/callback', `/admin/whatsapp-inbox/${id.ch_open}/older`, `/admin/whatsapp-inbox/attachments/${id.at_png}`, '/admin/whatsapp-inbox/999999/older'].flatMap((path) => [{ path, as }, { path, as, headers: X }, { path, as, headers: J }])),
    post(`/admin/whatsapp-inbox/${id.ch_open}/reply`, '{"body":"x"}', { as: 'admin_a' }), post(`/admin/whatsapp-inbox/${id.ch_open}/reply`, '{}', { as: 'admin_a', headers: J }), post('/admin/integrations/instagram/connect', '{}', { as: 'admin_a', headers: X }), { ...post(`/admin/integrations/whatsapp/automations/${id.au_hours}`, undefined, { as: 'admin_a', headers: X }), method: 'DELETE' },
  ]
}
if (process.argv[1] === import.meta.filename) {
  let bad = 0, n = 0
  await world(['admin_a', 'c16_none', 'visitor', 'super', 'support:admin_a'], async () => {
    for (const c of cases()) {
      const [l, k] = []; const run = async (b) => { await state.restoreBaseline(); await stub([]); await q("delete from cache where key like '%whatsapp-inbox-%'"); return shape(b, c) }
      const a = await run(L), b = await run(N); n++
      // قرارُ المالك (ج٤-٩): ترويساتُ الأمان على كلّ ردّ. فحيث يخرج ردُّ Laravel قبل وسيطها تُطلب من Node بقيمتها، ولا يُكتفى بقبولها
      if (beforeTheMiddleware({ status: a.status, location: a.headers.location ? new URL(a.headers.location, L).pathname : 'x' /* بابُ الدخول هو ‎/‎ */ })) for (const [h, v] of Object.entries(EVERYWHERE)) if (h !== 'strict-transport-security') a.headers[h] ??= v
      const ks = [...new Set([...Object.keys(a.headers), ...Object.keys(b.headers)])].filter((x) => a.headers[x] !== b.headers[x] && !(x === 'link' && b.headers[x] === undefined && /app-/.test(a.headers[x])) && !(x === 'vary' && a.headers[x] === undefined && b.headers[x] === 'x-inertia')), diffs = [...(a.status === b.status ? [] : [`status ${a.status}≠${b.status}`]), ...ks.map((x) => `${x}: L=${a.headers[x]} N=${b.headers[x]}`), ...(c.path.startsWith('/admin') || String(a.cookies) === String(b.cookies) ? [] : [`cookies: L=${a.cookies.join(' | ')} N=${b.cookies.join(' | ')}`])]
      if (diffs.length) { bad++; console.log(`FAIL  ${c.method ?? 'GET'} ${c.path.slice(0, 60)} [${c.as ?? ''}] ${Object.keys(c.headers ?? {}).join()} (${a.status})`); for (const d of diffs) console.log('   ✗ ' + d.slice(0, 400)) }
    }
  })
  console.log(`${bad ? 'FAIL' : 'PASS'}  [c16] الترويساتُ والكعكات — ${n} ردًّا، ${bad} مختلف`); process.exit(bad ? 1 : 0)
}
