// قياس خفيف: 200 طلبًا متتاليًا بجلسة صحيحة على كلّ نظام (خوادم تطوير — ليس قياس أداء إنتاجيًّا)
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'); const PW = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`, N = `http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`; const jar = {}
const absorb = (r) => { for (const l of r.headers.getSetCookie()) { const [p] = l.split(';'); const i = p.indexOf('='); jar[p.slice(0, i).trim()] = p.slice(i + 1) } }
const ck = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ')
const f = await fetch(L + '/login', { redirect: 'manual' }); absorb(f)
const version = JSON.parse((await f.text()).match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
absorb(await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: ck(), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email: 'admin_a@poc.test', password: PW }) }))
const nh = await (await fetch(N + '/admin/branches', { headers: { Cookie: ck() } })).text()
const nv = String(JSON.parse(nh.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version)
for (const [name, base, v, n] of [['AdonisJS', N, nv, 200], ['Laravel(artisan serve)', L, version, 50]]) {
  const t = []; let ok = 0
  for (let i = 0; i < n; i++) { const s = performance.now(); const r = await fetch(base + '/admin/branches', { redirect: 'manual', headers: { Cookie: ck(), 'X-Inertia': 'true', 'X-Inertia-Version': v, 'X-Requested-With': 'XMLHttpRequest' } }); await r.text(); if (r.status === 200) ok++; t.push(performance.now() - s) }
  t.sort((a, b) => a - b)
  console.log(`${name}: ${n} طلبًا، 200=${ok}، وسيط ${t[Math.floor(n / 2)].toFixed(1)}ms، p95 ${t[Math.floor(n * 0.95)].toFixed(1)}ms`)
}
