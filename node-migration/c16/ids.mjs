// C16 — معاملاتُ المسارات: قيمٌ غيرُ رقميّة وأطرافُها على كلّ مسارٍ بمعامل، بكلّ طريقة؛ الحالةُ ووجهةُ التحويل كما في Laravel (‎whereNumber‎ وقيودُ {key} و{token} و{code}).   node c16/ids.mjs
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { shape } from './headers.mjs'
import { L, N, POC, state, stub, world } from './world.mjs'
const routes = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => /\{/.test(r.uri) && /^\/(admin\/(whatsapp-inbox|integrations\/(whatsapp|instagram|connect))|webhooks\/(whatsapp|instagram)|instagram\/|connect\/whatsapp)/.test(r.uri))
const VALUES = ['abc', '0', '1x', '-1', '1.5', '%D9%A1', '1%20', 'a%2Fb', '999999', '9'.repeat(25), 'A'.repeat(40)]
let n = 0, bad = 0; const seen = {}
await world(['admin_a'], async () => {
  for (const r of routes) for (const v of VALUES) for (const as of r.uri.startsWith('/admin') ? ['admin_a'] : [null]) {
    const c = { method: r.method, path: r.uri.replace(/\{[^}]+\}/, v), as, headers: { Accept: 'application/json', ...(r.method === 'GET' ? {} : { 'Content-Type': 'application/json' }) }, body: r.method === 'GET' ? undefined : '{}' }
    const one = async (b) => { await state.restoreBaseline(); await stub([]); const x = await shape(b, c); return `${x.status} ${x.headers.location ?? ''}` }
    const a = await one(L), b = await one(N); n++; seen[a.slice(0, 3)] = (seen[a.slice(0, 3)] ?? 0) + 1
    if (a !== b) { bad++; console.log(`FAIL  ${r.method} ${c.path}: L=${a} N=${b}`) }
  }
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c16] معاملاتُ المسارات — ${routes.length} مسارًا × ${VALUES.length}: ${n} طلبًا، ${bad} مختلف، حالاتُ Laravel ${JSON.stringify(seen)}`); process.exit(bad ? 1 : 0)
