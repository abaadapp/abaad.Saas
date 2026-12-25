// C12 — تدقيقُ حدود الطلبات على **النظام كلِّه**: كلُّ مسارٍ عليه throttle في مانيفست Laravel. تُستنفد حصّةُ كلّ فاعلٍ في الكاش المشترك (بكلّ بادئة)، ثمّ يُطلب المسارُ مرّةً من كلّ نظام.
//   node c12/throttle_audit.mjs [--burst]   (‎--burst‎: دفعةٌ في لحظةٍ واحدة على Node: أيمرّ منها أكثرُ من الحدّ؟)
// يخرج بـ1 إن رفض Laravel ‏(429) وأجاب Node غيرَه، أو كان المسارُ غيرَ مسجَّلٍ فيه
import http from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { actor, id, L, N, POC, q, state, world } from './world.mjs'
const routes = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => !r.ref_patch && r.middleware.some((m) => /throttle/i.test(m)))
const HOST = { 'ribbon.abaadapp.om': 'ribbon.abaadapp.om', '{slug}.abaadapp.om': 'ribbon.abaadapp.om', '{host}': 'shop.example.com' }
const sha = (v) => createHash('sha1').update(String(v)).digest('hex'), of = (r) => r.middleware.find((m) => /throttle/i.test(m)).split(':')[1].split(','), prefixes = new Set(routes.map((r) => of(r)[2] ?? ''))
const raw = (base, { path, method = 'GET', host, headers = {}, body }) => new Promise((ok, no) => { const u = new URL(base), r = http.request({ host: u.hostname, port: u.port, path, method, headers: { Host: host ?? u.host, Accept: 'text/html', ...headers, ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}) } }, (x) => { let t = ''; x.on('data', (d) => (t += d)); x.on('end', () => ok({ status: x.statusCode, headers: x.headers, text: t })) }); r.on('error', no); r.setTimeout(60000, () => r.destroy(new Error('timeout'))); r.end(body) })
/** رمزٌ بطوله وأحرفه من قيد المسار نفسه */
const shaped = (r, p) => { const m = /^\[[^\]]+\]\{(\d+)\}$/.exec(r.parameters.find((x) => x.name === p)?.where ?? ''); return m ? 'A'.repeat(Number(m[1])) : null }
const fill = (r) => r.uri.replace(/\{(\w+)\??\}/g, (_, p) => shaped(r, p) ?? ({ slug: 'ribbon', host: 'ribbon.abaadapp.om', business: 1, kind: 'order', group: 'pos', customer: 1, action: 'x', provider: 'x', tool: 'x' })[p] ?? 1)
const guests = {}, guest = async (host) => (guests[host ?? ''] ??= await (async () => { const f = await raw(L, { path: host ? '/' : '/login', host }), c = {}; for (const l of f.headers['set-cookie'] ?? []) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(l); c[k] = v } return c })())
const bad = [], skip = [], good = []
await world(['super', 'psales', 'admin_a'], async () => {
  await state.restoreBaseline()
  const users = (await q('select id from users')).map((u) => u.id), ids = [...users, ...[null, ...Object.keys(HOST)].map((d) => `${d ?? ''}|127.0.0.1`)], e = Math.floor(Date.now() / 1000) + 3000
  for (const p of prefixes) for (const i of ids) await q('insert into cache (key, value, expiration) values ($1, $2, $3), ($4, $5, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration', [`abad-pos-cache-${p}${sha(i)}`, 'i:100000;', e, `abad-pos-cache-${p}${sha(i)}:timer`, `i:${e};`])
  const ask = async (r) => {
    const host = r.domain ? HOST[r.domain] : undefined, who = r.uri.startsWith('/super-admin') ? (r.middleware.includes('role:platform_sales') ? 'psales' : 'super') : r.middleware.includes('auth') ? 'admin_a' : null, jar = who ? (await actor(who)).c : await guest(host)
    return { who, send: (base) => raw(base, { path: fill(r), method: r.method, host, headers: { Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? ''), ...(r.method === 'GET' ? {} : { 'Content-Type': 'application/json' }) }, body: r.method === 'GET' ? undefined : '{}' }).catch((x) => ({ status: x.message, headers: {}, text: '' })) }
  }
  if (process.argv.includes('--burst')) {
    for (const r of routes.filter((r) => Number(of(r)[0]) <= 30)) {
      await q("delete from cache where key ~ '[0-9a-f]{40}(:timer)?$'")
      const max = Number(of(r)[0]), { who, send } = await ask(r), all = await Promise.all(Array.from({ length: max + 30 }, () => send(N))), passed = all.filter((x) => x.status !== 429).length
      // أقلُّ من الحدّ عطبٌ كذلك: طلبٌ يُعدّ مرّتين يُنصّفه (وجده C16)
      ;(passed !== max ? bad : good).push(passed !== max ? `${r.method} ${r.domain ? `[${r.domain}] ` : ''}${r.uri} ‏(${of(r).join(',')}) ${who ?? 'ضيف'}: مرّ ${passed} من ${max + 30}` : r)
    }
  } else
  for (const r of routes) {
    const { who, send } = await ask(r), answers = [await send(L), await send(N)]
    const [l, n] = answers, line = `${r.method} ${r.domain ? `[${r.domain}] ` : ''}${r.uri} ‏(${of(r).join(',')}) ${who ?? 'ضيف'}: Laravel ${l.status}، Node ${n.status}`
    if (l.status !== 429) skip.push(line); else if (n.status !== 429) bad.push(line); else { good.push(r); for (const h of ['x-ratelimit-limit', 'x-ratelimit-remaining']) if (l.headers[h] !== n.headers[h]) bad.push(`${line} — ${h}: ${l.headers[h]} ≠ ${n.headers[h]}`); if (!n.headers['retry-after']) bad.push(line + ' — بلا Retry-After') }
  }
  await q("delete from cache where key ~ '[0-9a-f]{40}(:timer)?$'")
})
for (const b of bad) console.log('✗ ' + b); for (const s of skip) console.log('؟ لم يُرفض في Laravel بهذا الطلب فلا يُحكم: ' + s)
console.log(`${bad.length || skip.length ? 'FAIL' : 'PASS'}  [c12] تدقيقُ الحدود على النظام كلِّه — ${routes.length} مسارًا: ${good.length} مرفوضٌ في النظامين، ${bad.length} خلل، ${skip.length} لم يُحكم`)
process.exit(bad.length ? 1 : 0)
