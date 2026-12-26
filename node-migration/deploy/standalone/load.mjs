// حملٌ على خادم الاختبار وحده: مستخدمون يفتحون الشاشات، ويبيعون من الصندوق، ويطلبون التقارير. يُطبع الزمنُ والأخطاءُ لكلّ نوع.
//   node tools/load.mjs --users 30 --seconds 600 [--sale 20] [--report 10] [--pdf 0] [--pdf-path /admin/inventory/export-pdf,/admin/finance/pdf] [--think 3] [--url http://127.0.0.1:3333]
//   يرفض كلَّ خادمٍ لا يدخله حسابُ الاختبار الاصطناعيّ (admin_a@poc.test)
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }
const AT = arg('url', process.env.APP_URL ?? 'http://127.0.0.1:3333').replace(/\/$/, ''), USERS = Number(arg('users', 5)), SECONDS = Number(arg('seconds', 60)), SALE = Number(arg('sale', 20)), REPORT = Number(arg('report', 10)), PDF = Number(arg('pdf', 0)), THINK = Number(arg('think', 3)) * 1000
const WORD = readFileSync(resolve(import.meta.dirname, '../config/test-password.txt'), 'utf8').trim(), BASIC = process.env.LOAD_BASIC ? { Authorization: 'Basic ' + Buffer.from(process.env.LOAD_BASIC).toString('base64') } : {}
const READS = ['/admin/dashboard', '/admin/orders', '/admin/products', '/admin/customers', '/admin/customer-invoices', '/admin/expenses', '/admin/finance', '/admin/inventory', '/admin/purchases', '/admin/employees', '/admin/settings', '/pos'], REPORTS = ['/admin/reports', '/admin/reports/finance', '/admin/reports/vat', '/admin/orders?range=all']
const PDFS = arg('pdf-path', '/admin/orders/export-pdf?range=all&expected_business_id=1').split(',')   // فوق 3,000 صفّ يردّ النظامان 422، فلا يعمل المتصفّح
const kinds = {}, codes = {}, note = (kind, ms, status, error) => { (kinds[kind] ??= []).push(ms); if (error || status >= 400) { const k = `${kind} ${error ?? status}`; codes[k] = (codes[k] ?? 0) + 1 } }
class Visitor {
  jar = {}
  async go(path, { json, inertia } = {}) {
    const r = await fetch(AT + path, { method: json ? 'POST' : 'GET', redirect: 'manual', signal: AbortSignal.timeout(60000), body: json && JSON.stringify(json), headers: { ...BASIC, 'Cookie': Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(json || inertia ? { 'X-XSRF-TOKEN': decodeURIComponent(this.jar['XSRF-TOKEN'] ?? ''), 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : { Accept: 'text/html' }), ...(json && { 'Content-Type': 'application/json' }) } })
    for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); this.jar[k] = v.join('=') }
    return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }
  }
  async login(email) { await this.go('/login'); const r = await this.go('/login', { json: { email, password: WORD } }); if (r.status >= 400) throw new Error(`لا دخولَ لـ${email} (${r.status}): ليس خادمَ الاختبار، أو بلغ سقفَ الدخول`) }
}
const timed = async (kind, work) => { const t = performance.now(); try { const r = await work(); note(kind, performance.now() - t, r.status) } catch (e) { note(kind, performance.now() - t, 0, e.name) } }
const pick = (list) => list[Math.floor(Math.random() * list.length)], wait = (ms) => new Promise((r) => setTimeout(r, ms))
// حسابان، وجلسةٌ لكلّ مستخدم: يُدخلون واحدًا واحدًا كيلا يمسكهم سقفُ الدخول
const boss = new Visitor(); await boss.login('admin_a@poc.test')
const props = /data-page="([^"]*)"|<script[^>]*data-page[^>]*>([\s\S]*?)<\/script>/.exec((await boss.go('/admin/inventory')).body.toString()), page = props && JSON.parse((props[1] ?? props[2]).replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))
const goods = (page?.props?.inventory ?? []).filter((p) => p.tracked && p.qty > 100).map((p) => ({ id: p.id, name: p.name }))
if (SALE && !goods.length) console.log('# لا صنفَ برصيدٍ كافٍ: لا بيعَ في هذا الحمل')
const crowd = []; for (let i = 0; i < USERS; i++) { const v = new Visitor(); await v.login(i % 3 ? 'admin_a@poc.test' : 'cashier_a@poc.test'); v.till = i % 3 === 0; crowd.push(v) }
console.log(`# ${USERS} مستخدمًا، ${SECONDS} ث، ${goods.length} صنفًا للبيع`)
const end = Date.now() + SECONDS * 1000
await Promise.all(crowd.map(async (v) => {
  await wait(Math.random() * THINK)
  while (Date.now() < end) {
    const x = Math.random() * 100
    if (x < SALE && goods.length) { const g = pick(goods); await timed('بيع', () => v.go('/pos/checkout', { json: { items: [{ id: g.id, name: g.name, qty: 1 }], payment_method: 'نقدي', client_uuid: crypto.randomUUID() } })) }
    else if (v.till) await timed('صندوق', () => v.go('/pos'))
    else if (x < SALE + PDF) await timed('PDF', () => v.go(pick(PDFS)))
    else if (x < SALE + PDF + REPORT) await timed('تقرير', () => v.go(pick(REPORTS)))
    else await timed('شاشة', () => v.go(pick(READS)))
    await wait(THINK * (0.5 + Math.random()))
  }
}))
const at = (list, p) => Math.round(list[Math.min(list.length - 1, Math.floor(list.length * p))])
for (const [k, l] of Object.entries(kinds)) { l.sort((a, b) => a - b); console.log(`${k}: ${l.length} طلبًا · p50 ${at(l, 0.5)} · p95 ${at(l, 0.95)} · p99 ${at(l, 0.99)} · الأقصى ${Math.round(l.at(-1))} م.ث`) }
const failed = Object.values(codes).reduce((a, b) => a + b, 0), all = Object.values(kinds).reduce((a, l) => a + l.length, 0)
console.log(`المجموع ${all} (${(all / SECONDS).toFixed(1)} في الثانية)، أخطاء ${failed} ${JSON.stringify(codes)}`)
