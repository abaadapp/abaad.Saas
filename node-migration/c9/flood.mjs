// C9 — سقفُ كلّ مسارٍ له سقف: يُطلب حدُّه وزيادةُ واحد على النظامين؛ تُقارَن الحالاتُ كلُّها، وردُّ 429 كاملًا (ترويساتٌ وجسمٌ وكعكات).   node c9/flood.mjs [--mutants]
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { differ, raw } from './front.mjs'
import { live } from './mutlive.mjs'
import { actor, id, L, N, POC, q, state, stub, world } from './world.mjs'
const src = readFileSync(resolve(POC, 'server/start/routes_c9.ts'), 'utf8'), names = new Set([...src.matchAll(/^ {2}'([a-z][\w.-]+)'/gm)].map((m) => m[1]))
const rows = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => r.middleware.some((m) => m.startsWith('throttle:')) && (names.has(r.name) || /^\{(slug|host)\}/.test(r.domain ?? '') || ['my.index', 'my.paper'].includes(r.name)))
const fill = (u) => u.replace(/\{(\w+)\??\}/g, (_, p) => ({ slug: 'ribbon', host: 'ribbon.abaadapp.om', branch: id.b1, business: 5, kind: 'order', id: 1 })[p] ?? 1)
const HOSTS = { '{slug}.abaadapp.om': 'ribbon.abaadapp.om', '{host}': 'ribbon-flowers.example.org', 'ribbon.abaadapp.om': 'ribbon.abaadapp.om' }
const CUSTOM = "insert into website_domains (business_id, hostname, normalized_hostname, type, status, is_primary, verified_at, created_at, updated_at) values (5, 'ribbon-flowers.example.org', 'ribbon-flowers.example.org', 'custom', 'active', true, now(), now(), now())"
async function burst(base, r) {
  await state.restoreBaseline(); await stub([]); if (r.domain === '{host}') await q(CUSTOM)
  // جسرُ السلّة لا يُفتح إلّا على عنوان النظام: عنوانُ المرجع للاثنين
  const host = r.domain ? HOSTS[r.domain] : new URL(L).host, limit = Number(/throttle:(\d+)/.exec(r.middleware.join())[1]), path = fill(r.uri), jar = {}
  // تاجرٌ لمساراته، وزائرٌ لمسارات الزبون
  if (r.middleware.includes('auth')) Object.assign(jar, (await actor('admin_a')).c); else { const f = await raw(base, { path: '/', host: 'ribbon.abaadapp.om' }); for (const x of f.headers['set-cookie'] ?? []) { const [k, v] = x.split(';')[0].split(/=(.*)/s); jar[k] = v } }
  const one = (accept) => raw(base, { path, host, method: r.method, body: r.method === 'GET' ? undefined : '{}', headers: { ...(r.method === 'GET' ? {} : { 'Content-Type': 'application/json' }), 'Accept': accept, 'Origin': 'https://abaadapp.om', 'Referer': L + '/admin/dashboard', 'Cookie': Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? '') } })
  const said = []; for (let i = 0; i < limit; i++) said.push((await one('application/json')).status)
  const json = await one('application/json'), page = await one('text/html'); said.push(json.status, page.status)
  return { said: said.join(), json, page, limit }
}
const near = (r) => ({ ...r, headers: { ...r.headers, 'retry-after': r.headers['retry-after'] && (Number(r.headers['retry-after']) > 30 ? '≈60' : r.headers['retry-after']) } })
let failed = 0
await world(['admin_a'], async () => {
  for (const r of rows) {
    const [a, b] = [await burst(L, r), await burst(N, r)], d = [...(a.said === b.said ? [] : [`الحالات ${a.said} ≠ ${b.said}`]), ...differ(near(a.json), near(b.json)).map((x) => 'JSON ' + x), ...differ(near(a.page), near(b.page)).map((x) => 'صفحة ' + x), ...(a.json.status === 429 ? [] : ['Laravel لم يحدّه'])]
    if (d.length) failed++; console.log(`${d.length ? 'FAIL' : 'PASS'}  ${r.method} ${r.domain ?? ''}${r.uri} حدُّه ${a.limit} ⇒ ${a.json.status}/${b.json.status}`); d.slice(0, 5).forEach((x) => console.log('   ✗ ' + x.slice(0, 400)))
  }
  if (!process.argv.includes('--mutants')) return
  // يُنزع السقفُ عن مسارٍ واحد كلَّ مرّة: يجب أن يُرى
  await live([], async ({ drop }) => { let alive = 0; for (const r of rows) { await drop(r.name); const b = await burst(N, r); if (b.json.status === 429) { alive++; console.log('  ✗ نجت: ' + r.name) } await drop('') } if (alive) failed++; console.log(`${alive ? 'FAIL' : 'PASS'}  [c9] طفراتُ السقف — ${rows.length - alive}/${rows.length} مسارًا يُكتشف نزعُ سقفه`) },
    [['website/throttle.ts', "const limit = limitOf(ctx.route!.name!)\n", "const limit = (globalThis as any).__c9drop === ctx.route!.name! ? null : limitOf(ctx.route!.name!)\n"], ['website/front/serve.ts', "const limit = limitIn(call.middleware)\n", "const limit = (globalThis as any).__c9drop === call.route ? null : limitIn(call.middleware)\n"]])
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] السقوف — ${rows.length} مسارًا، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
