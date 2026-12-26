// C9 — سقفُ كلّ مسارٍ له سقف: يُطلب حدُّه وزيادةُ واحد على النظامين؛ تُقارَن الحالاتُ كلُّها، وردُّ 429 كاملًا (ترويساتٌ وجسمٌ وكعكات).   node c9/flood.mjs [--mutants]
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { differ, raw } from './front.mjs'
import { hunt, live } from './mutlive.mjs'
import { actor, id, L, N, OUT, POC, q, state, stub, world } from './world.mjs'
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
  // شروطُ throttle.ts نفسِها: السقفُ والنافذةُ المنتهية والضيفُ والرمزُ الخاطئ، وعدّادُ القاعدة بعدها
  const least = (f) => rows.filter(f).sort((a, b) => Number(/throttle:(\d+)/.exec(a.middleware.join())[1]) - Number(/throttle:(\d+)/.exec(b.middleware.join())[1]))[0], M = least((r) => r.middleware.includes('auth') && r.method !== 'GET'), P = least((r) => !r.middleware.includes('auth')), count = async () => (await q("select regexp_replace(value, 'i:\\d{9,};', 'i:«وقت»;') v, expiration > extract(epoch from now()) + 5 live from cache where value like 'i:%' order by 1, 2")).map((x) => `${x.v}${x.live}`).join(' '), flat = async (x) => ({ k: JSON.stringify([x, await count(), (await q('select payload from sessions order by id')).map((x) => JSON.parse(Buffer.from(x.payload, 'base64'))._previous?.url ?? '').sort()]) })
  const one = async (r, o = {}) => { const jar = o.guest ? {} : (await actor('admin_a')).c, x = await raw(N, { path: fill(r.uri), host: r.domain ? HOSTS[r.domain] : new URL(L).host, method: r.method, body: '{}', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cookie': Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': o.bad ? 'x' : decodeURIComponent(jar['XSRF-TOKEN'] ?? '') } }); return [x.status, x.headers['x-ratelimit-remaining'], x.headers['x-ratelimit-limit'], (x.headers['set-cookie'] ?? []).length] }
  const full = async (r) => { const b = await burst(N, r); return [b.said, b.page.headers['content-type'], b.json.headers['content-type'], b.page.headers['x-ratelimit-remaining'], (b.page.headers['set-cookie'] ?? []).length, b.page.body.length] }, fresh = async () => { await state.restoreBaseline(); await q("delete from cache where value like 'i:%'") }
  await live(['website/throttle.ts'], async (h) => {
    const cases = [M, P].flatMap((r) => [{ name: `سيل ${r.name}`, go: async () => flat(await full(r)) }, { name: `نافذةٌ انتهت ${r.name}`, go: async () => { await full(r); await q("update cache set expiration = 1 where value like 'i:%'"); return flat([await one(r), await one(r)]) } }, { name: `المؤقّتُ وحده انتهى ${r.name}`, go: async () => { await full(r); await q("update cache set expiration = 1 where key like '%:timer'"); return flat([await one(r), await one(r)]) } }, { name: `العدّادُ وحده انتهى ${r.name}`, go: async () => { await full(r); await q("update cache set expiration = 1 where value like 'i:%' and key not like '%:timer'"); return flat([await one(r), await one(r)]) } }, { name: `ضيف ${r.name}`, go: async () => { await fresh(); return flat([await one(r, { guest: true }), await one(r, { guest: true })]) } }, { name: `رمزٌ خاطئ ${r.name}`, go: async () => { await fresh(); return flat([await one(r, { bad: true }), await one(r, { bad: true })]) } }])
    const r = await hunt(h, cases, (a, b) => !a.broke && a.k === b.k, { limit: 99, note: (x, a, b) => console.log('  · ' + x + (a ? ` ${a.k} ⇄ ${b.k}` : '')) }); for (const x of r.alive) console.log('  ✗ نجت: ' + x); for (const x of r.missed) console.log('  – لم تُبلَغ: ' + x)
    writeFileSync(resolve(OUT, 'mutants_throttle.json'), JSON.stringify({ alive: r.alive, missed: r.missed }, null, 1))
    console.log(`INFO  [c9] شروطُ السقف — ${r.killed}/${r.hit} قُتلت · ${r.alive.length} نجت · ${r.missed.length} لم تُبلَغ`)
  })
  // يُنزع السقفُ عن مسارٍ واحد كلَّ مرّة: يجب أن يُرى
  await live([], async ({ drop }) => { let alive = 0; for (const r of rows) { await drop(r.name); const b = await burst(N, r); if (b.json.status === 429) { alive++; console.log('  ✗ نجت: ' + r.name) } await drop('') } if (alive) failed++; console.log(`${alive ? 'FAIL' : 'PASS'}  [c9] طفراتُ السقف — ${rows.length - alive}/${rows.length} مسارًا يُكتشف نزعُ سقفه`) },
    [['website/throttle.ts', "const limit = limitOf(ctx.route!.name!)\n", "const limit = (globalThis as any).__c9drop === ctx.route!.name! ? null : limitOf(ctx.route!.name!)\n"], ['website/front/serve.ts', "const limit = limitIn(call.middleware)\n", "const limit = (globalThis as any).__c9drop === call.route ? null : limitIn(call.middleware)\n"]])
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] السقوف — ${rows.length} مسارًا، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
