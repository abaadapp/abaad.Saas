// The ground of the tests of WhatsApp's automations of events (whatsapp-flows*.test.mjs): a shop with its own number, Meta as
// a stand-in on this machine, and the acts of a day. Numbers and shops are invented.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { beforeEach } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 }), owner = await w.as('admin_a'), neighbour = await w.as('admin_b'), cashier = await w.as('cashier_a'), day = today(), URL_ = '/admin/integrations/whatsapp/flows'
const plus = (days) => new Date(Date.parse(day) + days * 86400e3).toISOString().slice(0, 10)
/** The shops' own time, `minutes` from now */
const at = (minutes = 0) => new Date(Date.now() + 4 * 3600e3 + minutes * 60e3).toISOString().slice(0, 19).replace('T', ' ')
await w.wholePlan(); await owner.get('/admin/branch/1/switch')
for (const [k, v] of [['whatsapp_enabled', '1'], ['whatsapp_flows', 'all'], ['whatsapp_campaigns', 'all']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_shared_allowed = true, whatsapp_conversations_enabled = true, customer_invoice_preparation_enabled = true where id in (1, 2)")
const WABA = { api: '601', business_app: '602' }, NUMBER = { api: '6101', business_app: '6102' }
const link = (kind, shop = 1, more = {}) => w.q(`insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, coexistence, billing_exempt, connected_at, created_at, updated_at) values ('business', $1, $2, $3, '+968 6000 0001', $4, 'active', true, $5, $6, now(), now(), now())`,
  [shop, WABA[kind] + (shop === 1 ? '' : shop), NUMBER[kind] + (shop === 1 ? '' : shop), w.sealed(`token-${shop}-${kind}`), kind === 'business_app', more.exempt ?? true])
// The number of the platform is alive all along: a message that leaves by it is a fault
await w.q("insert into whatsapp_connections (owner_type, purpose, waba_id, phone_number_id, display_phone_number, access_token, status, connected_at, created_at, updated_at) values ('platform', 'notifications', '9000', 'PLATFORM', '+968 7000 0001', $1, 'active', now(), now(), now())", [w.sealed('platform-token')])

let n = 0, verdict = 'APPROVED'
const next = () => ++n, answers = (v) => { verdict = v }
const signed = async (entry, app = 'meta-secret') => { const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [entry] }); const r = await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', app).update(body).digest('hex') }, body }); return r.status }
const change = (kind, field, value) => ({ id: WABA[kind], changes: [{ field, value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '96860000001', phone_number_id: NUMBER[kind] }, ...value } }] })
const writes = (kind, from, text) => signed(change(kind, 'messages', { contacts: [{ profile: { name: 'x' }, wa_id: from }], messages: [{ from, id: 'wamid.in' + ++n, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } }] }))
const status = (kind, wamid, s, more = {}) => signed(change(kind, 'messages', { statuses: [{ id: wamid, status: s, timestamp: String(Math.floor(Date.now() / 1000)), recipient_id: '1', ...more }] }))
const sent = () => w.outside.calls.filter((c) => c.method === 'POST' && c.url.endsWith('/messages')), forms = () => w.outside.calls.filter((c) => c.method === 'POST' && c.url.endsWith('/message_templates'))
const hand = w.hand(), go = async (when) => { const r = await hand(when, 'whatsapp:run-flows'); assert.equal(r.code, 0, r.out); return r }
const sweep = async (minutes = 0) => { const r = await hand(at(minutes), 'whatsapp:run-flows'); assert.equal(r.code, 0, r.out); return r }
const flow = (more) => ({ name: 'أتمتة', event: 'website_order', purpose: 'service', line: null, conditions: {}, timing: {}, body_ar: 'أهلًا {الاسم}، طلبك {رقم_الطلب} وصلنا.', body_en: 'Hi {name}, we have your order {order_number} now.', publish: true, ...more })
const errors = async (who = owner) => (await who.get(URL_)).json?.props?.errors ?? {}
const save = async (more, who = owner) => { const r = await who.post(URL_, flow(more)); return { r, row: (await w.q('select * from whatsapp_flows order by id desc limit 1'))[0], errors: r.status === 302 ? await errors(who) : {} } }
const published = async (more) => { const x = await save(more); assert.equal(x.row?.status, 'published', JSON.stringify(x.errors)); return x.row }
const runs = () => w.q('select * from whatsapp_flow_runs order by id')
const customer = async (more = {}) => (await w.one(`insert into customers (business_id, name, phone, language, points, birth_day, birth_month, created_at, updated_at) values ($1, $2, $3, $4, 0, $5, $6, $7, $7) returning id`, [more.shop ?? 1, more.name ?? 'سارة', more.phone ?? '9689' + String(1000000 + ++n), more.language ?? 'ar', more.birth?.[0] ?? null, more.birth?.[1] ?? null, more.at ?? at(-600)])).id
const sell = async (who, more = {}) => { const r = await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty: 4 }], payment_method: 'نقدي', client_uuid: 'f' + ++n + Math.random(), customer_id: who, ...more }, { headers: { Accept: 'application/json' } }); assert.equal(r.status, 200, r.text.slice(0, 300)); return (await w.q('select * from orders where business_id = 1 order by id desc limit 1'))[0] }
/** An order as the website leaves it: written by the shop's own till, then marked as the website marks it */
const fromSite = async (who) => { const o = await sell(who); await w.q("update orders set channel = 'website', status = 'جديد', fulfillment_type = 'delivery', scheduled_for = $2 where id = $1", [o.id, at(3000)]); return o }
const onBoard = async (who, more = {}) => { const o = await sell(who); await w.q("update orders set status = 'قيد التجهيز', fulfillment_type = 'delivery', scheduled_for = $2 where id = $1", [o.id, more.at ?? at(3000)]); return o }
const move = async (o, to) => { await owner.post(`/admin/orders/${o.number}/status`, { status: to }); assert.equal((await w.one('select status from orders where id = $1', [o.id])).status, to) }
const invoice = async (who, more = {}) => { await owner.post('/admin/customer-invoices', { customer_id: who, issued_at: plus(-10), due_at: plus(5), payment_method: 'آجل', issue: true, items: [{ description: 'x', quantity: 1, unit_price: 3 }], ...more }); return (await w.q('select * from customer_invoices order by id desc limit 1'))[0] }

beforeEach(async () => {
  // What an earlier test left is of yesterday: a second is wide enough for two tests
  for (const t of ['orders', 'customers', 'customer_invoices', 'customer_payments', 'customer_payment_links']) await w.q(`update ${t} set created_at = created_at - interval '1 day', updated_at = updated_at - interval '1 day'`)
  await w.q("update customer_invoices set issued_by_at = issued_by_at - interval '1 day', due_at = due_at - 40; "); await w.q('update orders set scheduled_for = null'); await w.q('update customers set birth_day = null, birth_month = null'); await w.q('delete from point_transactions')
  for (const t of ['whatsapp_flow_marks', 'whatsapp_flow_runs', 'whatsapp_flows', 'whatsapp_chat_messages', 'whatsapp_chats', 'whatsapp_inbound_messages', 'whatsapp_messages', 'whatsapp_optouts', 'jobs', 'cache']) await w.q(`delete from ${t}`)
  await w.q("delete from whatsapp_connections where owner_type = 'business'"); await link('api'); verdict = 'APPROVED'
  w.outside.calls.length = 0
  w.outside.rules = [
    { url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.out' + ++n }] } }) },
    { url: '/message_templates', answer: ({ body }) => (body?.name ? { json: { id: String(++n), status: verdict, category: body.category } } : { json: { data: [] } }) },
    { url: 'whatsapp_business_manager_messaging_limit', answer: { json: {} } },
  ]
})

export { w, go, WABA, owner, neighbour, cashier, day, URL_, plus, at, link, NUMBER, next, answers, signed, change, writes, status, sent, forms, sweep, flow, errors, save, published, runs, customer, sell, fromSite, onBoard, move, invoice }
