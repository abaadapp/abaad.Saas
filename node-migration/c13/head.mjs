// كلُّ مسار GET يجيب HEAD في Laravel (Router::get يسجّلهما معًا): الحالةُ والوجهةُ والنوعُ وترويساتُ الأمان نفسُها، بلا جسم (ونوعُ المحتوى لا يُقارَن في التحويل، كما في auto/lib.mjs لـGET). زائرًا ثمّ صاحبَ متجر.
//   node c13/head.mjs [guest]
import { L, N, db, jarOf, EVERYWHERE, beforeTheMiddleware } from '../auto/lib.mjs'
import { readFileSync } from 'node:fs'
const st = JSON.parse(readFileSync(new URL('../manifest/status.json', import.meta.url))).routes, man = JSON.parse(readFileSync(new URL('../manifest/routes.json', import.meta.url))).routes
const rows = man.filter((r) => r.method === 'GET' && !r.domain && !r.ref_patch && st[`GET ${r.uri}`]?.registered && !/logout|impersonat|stop-support|\/(xlsx|pdf|download|export)/.test(r.uri))
const jar = process.argv[2] === 'guest' ? null : await jarOf('admin_a'), KEYS = [...Object.keys(EVERYWHERE), 'content-type', 'cache-control']
const ask = async (base, path, me) => {
  const r = await fetch(base + path, { method: 'HEAD', redirect: 'manual', headers: { Accept: 'text/html', ...(me ? { Cookie: jar.ck() } : {}) } })
  return { status: r.status, location: r.headers.get('location')?.replace(/^https?:\/\/(127\.0\.0\.1|localhost):\d+/, '').replace(/^$/, '/').replace(/([?&]state=)[\w-]{16,}/, '$1«random»') ?? null, ...Object.fromEntries(KEYS.map((k) => [k, r.headers.get(k)?.toLowerCase().split(/,\s*/).sort().join(', ') ?? null])) }
}
let n = 0, i = 0; const bad = {}, seen = {}, jobs = rows.flatMap((r) => (jar ? [0, 1] : [0]).map((me) => ({ me, name: r.uri, p: '/' + r.uri.replace(/^\//, '').replace(/\{\w+\??\}/g, '1') })))
await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) {
  const j = jobs[i++], l = await ask(L, j.p, j.me), x = await ask(N, j.p, j.me); n++; seen[l.status] = (seen[l.status] ?? 0) + 1
  const d = Object.keys(l).filter((k) => l[k] !== x[k] && !(k === 'content-type' && l.status >= 300 && l.status < 400) && !(l[k] === null && EVERYWHERE[k] !== undefined && x[k] === EVERYWHERE[k].toLowerCase() && beforeTheMiddleware(l)))
  if (d.length) (bad[d.map((k) => `${k}: ${l[k]} | ${x[k]}`).join(' ; ').slice(0, 220)] ??= []).push((j.me ? 'owner ' : 'guest ') + j.p)
} }))
for (const [d, l] of Object.entries(bad).sort((a, b) => b[1].length - a[1].length)) console.log(`FAIL  ${l.length}×  ${d}\n        ${l.slice(0, 5).join(' · ')}`)
const f = Object.values(bad).flat().length; console.log(`${f ? 'FAIL' : 'PASS'}  HEAD: ${rows.length} routes, ${n} answers, ${f} differ; Laravel's statuses ${JSON.stringify(seen)}`); await db.end(); process.exit(f ? 1 : 0)
