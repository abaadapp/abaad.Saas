// Node يُقتل وهو يخدم الجميع، والبيعُ ورسائلُ الزبائن جارية: يعود الجميعُ إلى Laravel وحدهم، ولا بيعَ يضيع أو يتكرّر ولا رسالة. على نسخةٍ معزولةٍ وحدها.
//   DRILL_DIR=<النسخة> KILL='<أمرُ القتل>' TO_NODE='<أمرُ التبديل إلى Node>' WHO='<أمرٌ يقول من يخدم>' node killed.mjs [جولات]
//   البائعُ يعيد البيعةَ بمعرّفها حتى يُجاب (كما يفعل الصندوق)، وMeta تعيد الإشعارَ حتى 200
import { execSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const D = process.env.DRILL_DIR, B = 'https://app.abaadapp.om', ROUNDS = Number(process.argv[2] ?? 5), pg = createRequire(D + '/opt/abaad-node/app/x.js')('pg')
const env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(D + '/abaad/.env', 'utf8'))?.[1].replace(/^"|"$/g, ''), SECRET = env('META_WHATSAPP_APP_SECRET'), LINE = '100000000000001'
const c = new pg.Client({ host: '127.0.0.1', port: Number(env('DB_PORT')), user: 'abaad_poc', database: env('DB_DATABASE') }); await c.connect(); const q = async (s, p) => (await c.query(s, p)).rows, sh = (x) => execSync(x, { encoding: 'utf8' }), wait = (ms) => new Promise((r) => setTimeout(r, ms))
if (env('DB_PORT') === '5432') throw new Error('not an isolated copy')
class Till { j = {}
  async go(p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(this.j).map(([k, v]) => `${k}=${v}`).join('; '), 'x-xsrf-token': decodeURIComponent(this.j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); this.j[k] = v.join('=') } await r.arrayBuffer(); return r } }
const J = { 'content-type': 'application/json', accept: 'application/json' }, PW = readFileSync(process.env.PW_FILE, 'utf8').trim(), tills = []
for (let i = 0; i < 6; i++) { const v = new Till(); await v.go('/login'); const r = await v.go('/login', { method: 'POST', headers: J, body: JSON.stringify({ email: 'admin_a@poc.test', password: PW }) }); if (r.status >= 400) throw new Error('login ' + r.status); tills.push(v) }
const [good] = await q('select p.id, p.name from products p join branch_stocks s on s.product_id = p.id where p.business_id = 1 and p.deleted_at is null group by p.id having sum(s.quantity) > 2000 order by sum(s.quantity) desc limit 1'), stock = async () => Number((await q('select sum(quantity)::int s from branch_stocks where product_id = $1', [good.id]))[0].s)
const top = Number((await q('select coalesce(max(id),0) id from orders'))[0].id), before = await stock(), served = {}, uuids = [], wamids = []; let retries = 0, over = false
/** يعيد حتى يُجاب بما ليس عطلَ خادم */
const until = async (kind, call) => { for (;;) { let r; try { r = await call() } catch { r = null } if (r && r.status < 500) { const k = `${kind} ${r.status} ${r.headers.get('x-request-id') ? 'node' : 'laravel'}`; served[k] = (served[k] ?? 0) + 1; return } retries++; await wait(60) } }
const selling = tills.map(async (v) => { while (!over) { const u = randomUUID(); uuids.push(u); await until('sale', () => v.go('/pos/checkout', { method: 'POST', headers: J, body: JSON.stringify({ items: [{ id: good.id, name: good.name, qty: 1 }], payment_method: 'نقدي', client_uuid: u }) })); await wait(20) } })
const writing = [0, 1].map(async (w) => { while (!over) { const id = `wamid.DRILL.${randomUUID()}`; wamids.push(id); const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'W', changes: [{ field: 'messages', value: { metadata: { phone_number_id: LINE }, messages: [{ id, from: `9689${String(1000000 + wamids.length)}`, type: 'text', timestamp: String(Math.floor(Date.now() / 1000)), text: { body: 'مرحبا' } }] } }] }] })
  await until('message', () => fetch(B + '/webhooks/whatsapp', { method: 'POST', headers: { ...J, 'x-hub-signature-256': 'sha256=' + createHmac('sha256', SECRET).update(body).digest('hex') }, body }).then(async (r) => { await r.arrayBuffer(); return r })); await wait(30 + w * 20) } })
const backs = []
for (let r = 0; r < ROUNDS; r++) { for (let i = 0; i < 60; i++) { try { sh(process.env.TO_NODE); if (sh(process.env.WHO).includes('node')) break } catch { /* لم يقم بعد */ } await wait(500) } await wait(1200 + Math.random() * 900); const t = Date.now(); sh(process.env.KILL); while (!sh(process.env.WHO).includes('laravel')) await wait(20); backs.push(Date.now() - t); await wait(600) }
over = true; await Promise.all([...selling, ...writing]); await wait(500)
const [o] = await q('select count(*)::int n, count(distinct client_uuid)::int uuids, count(distinct number)::int numbers from orders where id > $1', [top]), n = async (s, p) => Number((await q(s, p))[0].n)
const got = { sales: uuids.length, orders: o.n, uuids: o.uuids, numbers: o.numbers, stockTaken: before - await stock(), withoutEntry: await n("select count(*) n from orders o where o.id > $1 and not exists (select 1 from journal_entries j where j.sourceable_id = o.id and j.sourceable_type = 'App\\Models\\Order')", [top]), sameEntryTwice: await n("select count(*) n from (select sourceable_id, source from journal_entries where sourceable_type = 'App\\Models\\Order' and sourceable_id > $1 and reverses_id is null group by 1, 2 having count(*) > 1) x", [top]),
  unbalanced: await n('select count(*) n from (select e.id from journal_entries e join journal_lines l on l.journal_entry_id = e.id group by e.id having round(sum(debit) - sum(credit), 3) <> 0) x'), messages: wamids.length, stored: await n('select count(*) n from whatsapp_inbound_messages where wamid = any($1)', [wamids]), distinct: await n('select count(distinct wamid) n from whatsapp_inbound_messages where wamid = any($1)', [wamids]) }
console.log(served, { retries, 'back to Laravel in ms': backs }); console.log(got)
const ok = got.orders === got.sales && got.uuids === got.sales && got.numbers === got.sales && got.stockTaken === got.sales && !got.withoutEntry && !got.sameEntryTwice && !got.unbalanced && got.stored === got.messages && got.distinct === got.messages
console.log(ok ? `PASS  Node killed ${ROUNDS} times: nothing lost, nothing twice` : 'FAIL'); await c.end(); process.exit(ok ? 0 : 1)
