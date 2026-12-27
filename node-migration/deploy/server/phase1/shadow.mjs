// المرحلة 1: الشاشةُ نفسُها من Laravel ومن Node، بجلسةٍ واحدة. قراءةٌ وحدها، ولا يُطبع إلّا المسارُ والحالُ وأسماءُ الحقول المختلفة: لا قيمةَ ولا اسمَ ولا مبلغ.
//   runtime/node shadow.mjs --laravel https://app.abaadapp.om --node http://127.0.0.1:3333 [--host app.abaadapp.om]
//   يسأل عن البريد وكلمة المرور على الشاشة ولا يحفظهما، ويدخل من Laravel. واخرج من الحساب بعده إن شئت: يفعلها هو.
import { createInterface } from 'node:readline'
import http from 'node:http'
import https from 'node:https'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }
const L = arg('laravel'), N = arg('node'), HOST = arg('host', new URL(L).host), PAUSE = Number(arg('pause', 400))
const ask = (q, hidden) => new Promise((ok) => { const r = createInterface({ input: process.stdin, output: process.stdout, terminal: true }); if (hidden) { let shown = false; r._writeToOutput = (s) => { if (!shown) { process.stdout.write(s); shown = true } } } r.question(q, (a) => { r.close(); if (hidden) console.log(); ok(a.trim()) }) })
const jar = {}
function go(base, path, { method = 'GET', form } = {}) {
  const u = new URL(base), node = base === N, body = form && new URLSearchParams(form).toString()
  return new Promise((ok, no) => {
    const r = (u.protocol === 'https:' ? https : http).request({ host: arg('connect', u.hostname), port: u.port || (u.protocol === 'https:' ? 443 : 80), servername: HOST, path, method, headers: { 'Host': HOST, 'Accept': 'text/html', 'User-Agent': 'abaad-shadow', 'Cookie': Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(node && { 'X-Forwarded-Proto': new URL(L).protocol.slice(0, -1), 'X-Forwarded-For': '127.0.0.1' }), ...(body && { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? '') }) } }, (res) => {
      const b = []; res.on('data', (x) => b.push(x)); res.on('end', () => { if (!node) for (const c of res.headers['set-cookie'] ?? []) { const [k, ...v] = c.split(';')[0].split('='); jar[k] = v.join('=') } ok({ status: res.statusCode, to: res.headers.location, body: Buffer.concat(b).toString() }) })
    })
    r.setTimeout(60000, () => r.destroy(new Error('timeout'))); r.on('error', no); r.end(body)
  })
}
// بياناتُ الشاشة: المكوّنُ والعنوانُ والخصائص. وما حولها غلافُ مكتبةِ Inertia يختلف بين نسختيها ولا يراه أحد
const seen = (p) => p && { component: p.component, url: p.url, props: p.props }
const page = (r) => { const m = /<script[^>]*data-page[^>]*>([\s\S]*?)<\/script>|data-page="([^"]*)"/.exec(r.body); return m ? seen(JSON.parse(m[1] ?? m[2].replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))) : null }
// ما يتبدّل بين طلبين على النظام الواحد يُقاس لا يُفترض: Laravel يُسأل مرّتين، وما اختلف مع نفسه لا يُحسب
function diff(a, b, at = '', out = new Set()) { if (JSON.stringify(a) === JSON.stringify(b)) return out; if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], `${at}.${/^\d+$/.test(k) ? '*' : k}`, out); return out } out.add(at || '.'); return out }
const SCREENS = ['/admin/dashboard', '/admin/orders', '/admin/orders?range=all', '/admin/products', '/admin/customers', '/admin/customer-invoices', '/admin/customer-invoices/sales', '/admin/quotations', '/admin/delivery-notes', '/admin/expenses', '/admin/finance', '/admin/finance/receivables', '/admin/inventory', '/admin/inventory/receipts', '/admin/purchases', '/admin/suppliers', '/admin/employees', '/admin/payroll', '/admin/reports', '/admin/reports/finance', '/admin/reports/vat', '/admin/activity', '/admin/settings', '/admin/website', '/admin/whatsapp-inbox', '/pos']
const email = process.env.SHADOW_EMAIL ?? await ask('البريد: '), password = process.env.SHADOW_PASSWORD ?? await ask('كلمة المرور (لا تظهر): ', true)
await go(L, '/login'); const inn = await go(L, '/login', { method: 'POST', form: { email, password } }); if (inn.status !== 302 || /login\/?$/.test(inn.to ?? '') || new URL(inn.to, L).pathname === '/') { console.log(`لا دخول (${inn.status})`); process.exit(1) }
let same = 0, bad = 0, times = [0, 0]
for (const p of SCREENS) {
  const t0 = performance.now(), l1 = await go(L, p), t1 = performance.now(), n = await go(N, p), t2 = performance.now(), l2 = await go(L, p); times[0] += t1 - t0; times[1] += t2 - t1
  const [a, b, c] = [l1, n, l2].map(page), own = a && c ? diff(a, c) : new Set(), d = a && b ? [...diff(a, b)].filter((x) => !own.has(x)) : []
  const ok = l1.status === n.status && Boolean(a) === Boolean(b) && !d.length; ok ? same++ : bad++
  console.log(`${ok ? '=' : '✗'} ${p}  ${l1.status}/${n.status}  ${Math.round(t1 - t0)}/${Math.round(t2 - t1)} ms${d.length ? '  ' + d.slice(0, 6).join(' ') : ''}`); await new Promise((r) => setTimeout(r, PAUSE))
}
await go(L, '/logout', { method: 'POST', form: {} })
console.log(`\n${same} شاشةً متطابقة، ${bad} مختلفة · متوسّطُ الزمن Laravel ${Math.round(times[0] / SCREENS.length)} م.ث وNode ${Math.round(times[1] / SCREENS.length)} م.ث`); process.exit(bad ? 1 : 0)
