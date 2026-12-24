// C13 — every registered GET page without parameters, as the shop owner, the platform owner and a guest: a status of 500 or 501 is printed.
import { readFileSync } from 'node:fs'
import { N, db, jarOf, fetchPage } from '../auto/lib.mjs'
const routes = JSON.parse(readFileSync(new URL('../results/routes.json', import.meta.url))).flatMap((d) => d.routes).filter((r) => r.methods.includes('GET') && !/[:*]/.test(r.pattern) && !/logout|__|impersonate|callback|webhooks/.test(r.pattern)).map((r) => r.pattern)
const [shop, platform, guest] = [await jarOf('admin_a'), await jarOf('super'), { ck: () => '', c: {} }]
let bad = 0; const not = [], count = {}
const one = async (u) => { const jar = u.startsWith('/super-admin') ? platform : /^\/(admin|pos|profile)/.test(u) ? shop : guest
  const r = await fetchPage(N, jar, u, { xhr: false }).catch((e) => ({ status: 'ERR ' + e.message })); count[r.status] = (count[r.status] ?? 0) + 1
  if (r.status === 501) not.push(u); else if (r.status === 500 || String(r.status).startsWith('ERR')) { bad++; console.log(`  ${r.status} ${u}`) } }
for (let i = 0; i < routes.length; i += 6) await Promise.all(routes.slice(i, i + 6).map(one))
console.log(`${bad ? 'FAIL' : 'PASS'} smoke: ${routes.length} pages ${JSON.stringify(count)}${not.length ? ' · 501: ' + not.join(' ') : ''}`)
await db.end(); process.exit(bad ? 1 : 0)
