// المرحلة 2 معزولةً، على الحزمة نفسِها ومن خلال nginx: متصفّحٌ واحدٌ عند Node ويكتب للمتجر التجريبيّ وحده، ومتجرٌ آخر يُشاهَد، والبقيّةُ عند Laravel.
//   DRILL_DIR=<النسخة> PW_FILE=<كلمةُ الاختبار> TRY=<رابطُ try> node phase2.mjs      (متجر 1 تجريبيّ، و2 الآخر)
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const D = process.env.DRILL_DIR, B = 'https://app.abaadapp.om', pg = createRequire(D + '/opt/abaad-node/app/x.js')('pg'), env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(D + '/abaad/.env', 'utf8'))?.[1].replace(/^"|"$/g, '')
if (env('DB_PORT') === '5432') throw new Error('not an isolated copy')
const c = new pg.Client({ host: '127.0.0.1', port: Number(env('DB_PORT')), user: 'abaad_poc', database: env('DB_DATABASE') }); await c.connect(); const q = async (s, p) => (await c.query(s, p)).rows, PW = readFileSync(process.env.PW_FILE, 'utf8').trim()
let bad = 0, n = 0; const ok = (what, pass, more = '') => { n++; if (!pass) bad++; console.log(`${pass ? 'PASS' : 'FAIL'}  ${what}${pass ? '' : '  ' + more}`) }
const J = { 'content-type': 'application/json', accept: 'application/json' }
class Browser { j = {}
  async go(p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(this.j).map(([k, v]) => `${k}=${v}`).join('; '), 'x-xsrf-token': decodeURIComponent(this.j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const s of r.headers.getSetCookie()) { const [k, ...v] = s.split(';')[0].split('='); this.j[k] = v.join('=') } r.by = r.headers.get('x-request-id') ? 'node' : 'laravel'; r.body_ = await r.text(); return r }
  post(p, b) { return this.go(p, { method: 'POST', headers: J, body: JSON.stringify(b) }) }
  async login(email) { await this.go('/login'); return this.post('/login', { email, password: PW }) } }
const own = (await q("select table_name t from information_schema.columns where table_schema = 'public' and column_name = 'business_id' and table_name in (select relname from pg_class where relkind = 'r') order by 1")).map((r) => r.t)
const others = async () => { const o = {}; for (const t of own) o[t] = (await q(`select md5(coalesce(string_agg(x::text, '' order by x::text), '')) m from "${t}" x where business_id is distinct from 1`))[0].m; o.lines = (await q("select md5(coalesce(string_agg(l::text, '' order by l.id), '')) m from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id <> 1"))[0].m; o.items = (await q("select md5(coalesce(string_agg(l::text, '' order by l.id), '')) m from order_items l join orders e on e.id = l.order_id where e.business_id <> 1"))[0].m; o.shops = (await q("select md5(string_agg(b::text, '' order by id)) m from businesses b where id <> 1"))[0].m; return o }
const other = new Browser(), saud = new Browser(); await saud.login('admin_b@poc.test')   // قبل القياس: دخولُه على Laravel يكتب آخرَ دخوله
const before = await others(), me = new Browser(), t = await me.go(new URL(process.env.TRY).pathname)
ok('الرابطُ السرّيّ يعطي كعكته', t.status === 302 && !!me.j.abaad_try)
ok('بلا الكعكة: Laravel', (await other.go('/login')).by === 'laravel'); ok('وبها: Node', (await me.go('/login')).by === 'node')
const l = await me.login('admin_a@poc.test'); ok('دخولُ مدير المتجر التجريبيّ على Node', l.by === 'node' && l.status < 400, `${l.status} ${l.body_.slice(0, 200)}`)
const [p] = await q('select p.id, p.name from products p join branch_stocks s on s.product_id = p.id where p.business_id = 1 and p.deleted_at is null and not exists (select 1 from product_variants v where v.product_id = p.id) group by p.id having sum(s.quantity) > 60 order by sum(s.quantity) desc limit 1'), stock = async () => Number((await q('select sum(quantity) n from branch_stocks where product_id = $1', [p.id]))[0].n), s0 = await stock(), top = Number((await q('select coalesce(max(id), 0) id from orders'))[0].id), ids = Array.from({ length: 20 }, () => randomUUID())
const sold = await Promise.all([...ids, ...ids].map(async (u) => { const r = await me.post('/pos/checkout', { items: [{ id: p.id, name: p.name, qty: 1 }], payment_method: 'نقدي', client_uuid: u }); return r }))
const [o] = await q('select count(*)::int n, count(distinct client_uuid)::int u, count(distinct number)::int k from orders where id > $1', [top])
ok('20 بيعةً أُرسلت كلٌّ مرّتين في اللحظة نفسها: 20 لا 40', o.n === 20 && o.u === 20 && o.k === 20, JSON.stringify([o, sold[0].status, sold[0].body_.slice(0, 200)])); ok('والمخزونُ نقص 20', s0 - (await stock()) === 20, String(s0 - (await stock())))
ok('ولكلّ بيعةٍ قيدان: البيعُ وتكلفتُه، بلا تكرار، وكلُّها متوازنة', Number((await q("select count(*) n from orders o where o.id > $1 and (select count(*) || '/' || count(distinct source) from journal_entries j where j.sourceable_id = o.id and j.sourceable_type = 'App\\Models\\Order') <> '2/2'", [top]))[0].n) === 0 && Number((await q('select count(*) n from (select journal_entry_id from journal_lines group by 1 having round(sum(debit) - sum(credit), 3) <> 0) x'))[0].n) === 0)
ok('كلُّها خدمها Node', sold.every((r) => r.by === 'node'))
saud.j.abaad_try = me.j.abaad_try; const seen = []; for (const u of ['/admin/dashboard', '/admin/orders', '/admin/products', '/admin/finance', '/admin/settings', '/admin/inventory', '/admin/customers', '/admin/reports', '/admin/website', '/admin/employees']) { const r = await saud.go(u); seen.push([u, r.by, r.status]) }
ok('المتجرُ الآخر يُشاهَد على Node: 10 شاشات', seen.every(([, b, s]) => b === 'node' && s === 200), JSON.stringify(seen))
const w = []; for (const [u, b] of [['/admin/products', { name: 'x', price: 1 }], ['/admin/customers', { name: 'x', phone: '91111111' }], ['/admin/expenses', { amount: 1 }], ['/pos/checkout', { items: [{ id: 1, qty: 1 }], client_uuid: randomUUID() }], ['/admin/settings', { shop_name: 'x' }]]) w.push((await saud.post(u, b)).status)
ok('ولا يُكتب فيه شيء: 503', w.every((s) => s === 503), String(w))
const fresh = new Browser(); fresh.j.abaad_try = me.j.abaad_try; const f = await fresh.login('admin_b@poc.test'); ok('ودخولُه من صفحة Node يُردّ (يكتب في حسابه)', f.by === 'node' && f.status >= 500, `${f.status} ${f.body_.slice(0, 120)}`)
const after = await others(), moved = Object.keys(before).filter((k) => before[k] !== after[k]); ok(`لم يتبدّل صفٌّ لغير المتجر في ${Object.keys(before).length} جدولًا`, moved.length === 0, moved.join(' '))
ok('وغيرُ المتصفّح ما زال عند Laravel', (await other.go('/login')).by === 'laravel'); await me.go('/try-off'); ok('‎/try-off‎ يعيد المتصفّحَ إلى Laravel وهو داخل', await (async () => { delete me.j.abaad_try; const r = await me.go('/admin/orders'); return r.by === 'laravel' && r.status === 200 })())
console.log(`${bad ? 'FAIL' : 'PASS'}  المرحلة 2 معزولةً: ${n} فحصًا، ${bad} ساقط`); console.log('digest', createHash('md5').update(JSON.stringify(after)).digest('hex')); await c.end(); process.exit(bad ? 1 : 0)
