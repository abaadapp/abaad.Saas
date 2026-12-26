// T11 — وسيطُ الجسم الخام لا يمسّ إلّا أبوابَ Meta: جسمُ أيّ ‎/webhooks/*‎ آخر (Paymob مالٌ!) يصل معالِجَه محلَّلًا كما هو.   node t11/raw_body.mjs   (من نسخةٍ أُعدّت بـsetup.sh؛ لا يلزمه Laravel)
// يُقلع التطبيقُ نفسُه — kernel.ts وbodyparser.ts الحقيقيّان — على منفذٍ خاصّ، ومعه مسبارٌ يردّ ما وصله. الميزانُ: المسبارُ نفسُه خارج ‎/webhooks‎ حيث لا يعمل الوسيط أصلًا.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { pathToFileURL } from 'node:url'
const S = resolve(import.meta.dirname, '../server'), from = createRequire(resolve(S, 'package.json')), pkg = (n) => import(pathToFileURL(from.resolve(n)).href)
process.chdir(S)
const PORT = process.env.T11_RAW_PORT ?? '3999'
Object.assign(process.env, { PORT, HOST: '127.0.0.1', LOG_LEVEL: 'silent' })
await pkg('@poppinss/ts-exec'); await pkg('reflect-metadata')
const { Ignitor } = await pkg('@adonisjs/core/ignitor'), ROOT = pathToFileURL(S + '/')
let n = 0, bad = 0
const ok = (what, pass, more = '') => { n++; if (!pass) bad++; console.log(`${pass ? 'PASS' : 'FAIL'}  ${what}${pass ? '' : ` — ${more}`}`) }
const echo = ({ request }) => ({ body: request.body(), raw: request.raw(), type: request.header('content-type') ?? null, files: Object.keys(request.allFiles()) })
const PROBES = ['/webhooks/c16-probe', '/webhooks/c16-probe/deep', '/webhooks/whatsapp-probe', '/webhooks/instagrams', '/webhooks/m/whatsapp']
let app
const ig = new Ignitor(ROOT, { importer: (f) => import(/^\.\.?\//.test(f) ? new URL(f, ROOT).href : f.startsWith('#') ? f : pathToFileURL(from.resolve(f)).href) })
ig.tap((a) => { app = a; a.booting(async () => { await import(new URL('start/env.ts', ROOT).href) }); a.booted(async () => { const router = await a.container.make('router'); for (const p of ['/c16-plain', ...PROBES]) router.post(p, echo) }) })
await ig.httpServer().start()
const post = async (path, init) => { const r = await fetch(`http://127.0.0.1:${PORT}${path}`, { method: 'POST', ...init }); return { status: r.status, text: await r.text() } }
// شكلُ إشعار Paymob: كائنٌ متداخل بأعدادٍ ومنطقيّاتٍ وفراغاتٍ وعربيّة، وHMAC في الاستعلام
const paid = { type: 'TRANSACTION', obj: { id: 9001, success: true, pending: false, amount_cents: 12500, currency: 'OMR', order: { id: 77, merchant_order_id: 'pay-x' }, source_data: { pan: '2346', type: 'card', sub_type: 'MasterCard' }, note: '', items: [], name: 'مريم', n: null } }
const form = () => { const f = new FormData(); f.append('success', 'true'); f.append('f', new Blob(['x']), 'a.txt'); return f }
const J = { 'Content-Type': 'application/json' }
const bodies = [['JSON', () => ({ body: JSON.stringify(paid), headers: J })], ['JSON بمحارف', () => ({ body: JSON.stringify(paid), headers: { 'Content-Type': 'application/json; charset=utf-8' } })], ['نموذج', () => ({ body: new URLSearchParams({ 'obj[id]': '9001', success: 'true', name: 'مريم' }) })], ['multipart', () => ({ body: form() })],
  ['JSON كبير', () => ({ body: JSON.stringify({ rows: Array.from({ length: 9000 }, (_, i) => ({ i, s: 'س' })) }), headers: J })], ['بلا جسم', () => ({})], ['JSON معطوب', () => ({ body: '{"a":', headers: J })], ['نوعٌ مجهول', () => ({ body: 'a=1', headers: { 'Content-Type': 'text/plain' } })]]
const bare = (r) => (r.status >= 400 ? { status: r.status } : { ...r, text: r.text.replace(/boundary=[^"]+/, 'boundary=') }) // صفحةُ الخطأ في التطوير تذكر المسارَ نفسَه
for (const [name, make] of bodies) {
  const want = JSON.stringify(bare(await post('/c16-plain?hmac=ab', make())))
  for (const p of PROBES) { const got = JSON.stringify(bare(await post(p + '?hmac=ab', make()))); ok(`${p} ${name}: يصل كما يصل خارج /webhooks`, got === want, `${got.slice(0, 200)} ≠ ${want.slice(0, 200)}`) }
}
const seen = JSON.parse((await post(PROBES[0], bodies[0][1]())).text).body
ok('جسمُ الدفعة محلَّلٌ بقيمه', seen?.obj?.amount_cents === 12500 && seen.obj.success === true && seen.obj.order.merchant_order_id === 'pay-x', JSON.stringify(seen).slice(0, 200))
// ── الوسيطُ وحده: من يُقرأ جسمُه ومن لا يُمسّ
const { default: Mid, RAW } = await import(new URL('app/middleware/t11_raw_body_middleware.ts', ROOT).href)
const run = async (method, url) => { const req = Readable.from([Buffer.from('{"a": 1}')]); Object.assign(req, { method, url, headers: { 'content-type': 'application/json' } }); const ctx = { request: { request: req } }; let next = 0; await new Mid().handle(ctx, async () => { next++ }); return { raw: ctx[RAW]?.body.toString(), kept: ctx[RAW]?.contentType, type: req.headers['content-type'], read: req.readableDidRead, next } }
for (const u of ['/webhooks/whatsapp', '/webhooks/whatsapp?x=1', '/webhooks/whatsapp/', '/webhooks/whatsapp/m/abc', '/webhooks/instagram', '/webhooks/instagram/deauthorize', '/webhooks/instagram/deletion', '/webhooks/%77hatsapp']) { const r = await run('POST', u); ok(`Meta ${u}: الخامُ محفوظٌ بايتًا بايتًا`, r.raw === '{"a": 1}' && r.kept === 'application/json' && r.type !== 'application/json' && r.next === 1, JSON.stringify(r)) }
for (const [m, u] of [['POST', '/webhooks/paymob'], ['POST', '/webhooks/paymob?hmac=/webhooks/whatsapp'], ['POST', '/webhooks/paymob/whatsapp'], ['POST', '/webhooks/whatsapps'], ['POST', '/webhooks'], ['POST', '/webhooks/%zz'], ['POST', '/admin/x'], ['GET', '/webhooks/whatsapp']]) { const r = await run(m, u); ok(`${m} ${u}: لا يُقرأ ولا يُبدَّل نوعُه`, r.raw === undefined && !r.read && r.type === 'application/json' && r.next === 1, JSON.stringify(r)) }
console.log(`${bad ? 'FAIL' : 'PASS'}  [t11] وسيطُ الجسم الخام — ${n} فحصًا، ${bad} فشل`)
await app.terminate(); process.exit(bad ? 1 : 0)
