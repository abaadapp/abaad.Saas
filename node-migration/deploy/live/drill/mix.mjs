// كلُّ شيءٍ معًا: كاشيرٌ في كلّ متجرٍ يبيع بلا توقّف، وطلباتٌ من متاجر الويب وشاشاتُ الإدارة، وزبائنُ صفحات الروابط. يُقاس البيعُ وحدَه أوّلًا ثمّ مع الزحام.
//   BASE=… node mix.mjs <shops.json: [{who, product, branch, menus}]> <ثوانٍ>
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
const B = process.env.BASE ?? 'https://app.abaadapp.om', shops = JSON.parse(readFileSync(process.argv[2], 'utf8')), S = Number(process.argv[3] ?? 40), J = { 'content-type': 'application/json', accept: 'application/json' }, wait = (ms) => new Promise((r) => setTimeout(r, ms))
class P { j = {}; async go(p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', signal: AbortSignal.timeout(30e3), ...o, headers: { cookie: Object.entries(this.j).map(([k, v]) => k + '=' + v).join('; '), 'x-xsrf-token': decodeURIComponent(this.j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); this.j[k] = v.join('=') } r.t = await r.text(); return r } send(m, p, b) { return this.go(p, { method: m, headers: J, body: JSON.stringify(b) }) } }
const people = []
for (const s of shops) { const p = new P(); await p.go('/login'); const r = await p.send('POST', '/login', { email: s.who + '@poc.test', password: 'test-only' }); if (r.status >= 400) throw new Error(s.who + ' ' + r.status); await p.go(`/admin/branch/${s.branch}/switch`); people.push([s, p]) }
// صفحةٌ لكلّ متجرٍ ينشرها صاحبُها، وصفحةُ أحدهم أثقلُ ما يُصنع: اثنتا عشرةَ قائمةً بمئتي صنف
for (const [s, p] of people) {
  const h = { headers: { accept: 'application/json', 'x-requested-with': 'XMLHttpRequest' } }, start = await p.send('POST', '/admin/bio', { handle: s.who.replace('_', '-'), kind: 'shop' })
  let page = start.status === 200 ? JSON.parse(start.t).page : null
  if (page === null) { const r = await p.go('/admin/bio'), m = /<script[^>]*data-page="app"[^>]*>([^]*?)<\/script>/.exec(r.t), old = /data-page="(\{[^"]*)"/.exec(r.t); page = JSON.parse(m ? m[1] : old[1].replaceAll('&quot;', '"').replaceAll('&#039;', "'").replaceAll('&amp;', '&')).props.page }
  if (s.menus?.length) { const r = await p.send('PUT', '/admin/bio/draft', { revision: page.revision, draft: { ...page.draft, blocks: s.menus.map((c, i) => ({ id: 'm' + i, type: 'menu', hidden: false, data: { title: 'قائمة', category_id: c } })) } }); if (r.status !== 200) throw new Error('draft ' + r.status + r.t.slice(0, 200)); page = JSON.parse(r.t).page }
  const r = await p.send('POST', '/admin/bio/publish', { revision: page.revision }); if (r.status !== 200) throw new Error('publish ' + r.status + r.t.slice(0, 200)); s.handle = page.handle; void h
}
const at = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] ?? 0
let bad = 0
async function phase(name, crowd, secs = S) {
  const end = Date.now() + secs * 1000, sale = [], screen = [], page = [], faults = {}, fault = (k) => { faults[k] = (faults[k] ?? 0) + 1 }
  const timed = async (into, kind, want, call) => { const t = performance.now(); try { const r = await call(); into.push(performance.now() - t); if (!want.includes(r.status)) { fault(`${kind} ${r.status}`); if ((faults[`${kind} ${r.status}`] ?? 0) < 2) console.log('  ', kind, r.status, (r.t ?? '').replace(/\s+/g, ' ').slice(0, 200)) } } catch (e) { fault(`${kind} ${e.cause?.code ?? e.name}`) } }
  const jobs = people.map(async ([s, p]) => { while (Date.now() < end) { await timed(sale, 'sale', [200, 201], () => p.send('POST', '/pos/checkout', { items: [{ id: s.product, name: 'x', qty: 1 }], payment_method: 'نقدي', client_uuid: randomUUID() })); await wait(700) } })
  for (const [, p] of people) jobs.push((async () => { const list = ['/admin/orders', '/admin/products', '/admin/customers']; for (let i = 0; Date.now() < end; i++) { await timed(screen, 'screen', [200], () => p.go(list[i % 3])); await wait(900) } })())
  // زوّارُ الصفحات لا ينتظر بعضُهم بعضًا: عددٌ في الثانية مهما أبطأ الخادم. والحدُّ لكلّ عنوانٍ 25 في الثانية، والتمرينُ كلُّه من عنوانٍ واحد
  const hits = []; if (crowd) jobs.push((async () => { const names = shops.map((s) => s.handle).filter(Boolean); for (let i = 0; Date.now() < end; i++) { hits.push(timed(page, 'page', [200], async () => { const r = await fetch(`${B}/l/${names[i % names.length]}`, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }, signal: AbortSignal.timeout(30e3) }); return { status: r.status, t: await r.text() } })); await wait(1000 / crowd) } })())
  await Promise.all(jobs); await Promise.all(hits)
  const say = (n, a) => `${n}: ${a.length}, half under ${at(a, 0.5).toFixed(0)} ms, 95% under ${at(a, 0.95).toFixed(0)} ms, the longest ${Math.max(0, ...a).toFixed(0)} ms`
  console.log(name); for (const [n, a] of [['sales', sale], ['screens', screen], ['pages', page]]) if (a.length) console.log('  ' + say(n, a)); console.log('  faults:', JSON.stringify(faults)); if (Object.keys(faults).length) bad = 1; return sale
}
await phase('(warming up)', 5, 8); const alone = await phase(`${shops.length} shops sell, nobody opens a page`, 0), crowded = await phase(`${shops.length} shops sell, and 20 customers a second open their pages`, 20)
// ينتظر الكاشيرُ أقلَّ من ثانيةٍ في 95 بيعةً من كلّ مئة، ولا بيعةَ تبلغ ثلاثًا
const p95 = at(crowded, 0.95), max = Math.max(...crowded); if (p95 > 1000 || max > 3000) { bad = 1; console.log(`TOO SLOW: 95% ${p95.toFixed(0)} ms, the longest ${max.toFixed(0)} ms (1000 and 3000 allowed)`) }
console.log(`the sale: 95% under ${at(alone, 0.95).toFixed(0)} ms alone, ${p95.toFixed(0)} ms in the crowd`); process.exit(bad)
