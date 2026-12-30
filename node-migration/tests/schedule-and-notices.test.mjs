// What works while nobody looks: the commands of the schedule, the queue, and the notices that an order sends.
// Hours are the shops' own (Muscat). Mail is caught before it leaves, Meta is a stand-in on this machine.
import assert from 'node:assert/strict'
import { beforeEach, describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 }), owner = await w.as('admin_a'), day = today()
const plus = (days) => new Date(Date.parse(day) + days * 86400e3).toISOString().slice(0, 10)
/** Now, in the shops' time, and some seconds later */
const clock = (seconds = 0) => new Date(Date.now() + 4 * 3600e3 + seconds * 1000).toISOString().slice(0, 19).replace('T', ' ')
const run = async (...a) => { const r = await w.command(...a); assert.equal(r.code, 0, r.out); return r }
const set = (shop, k, v) => w.q('insert into settings (business_id, key, value) values ($1, $2, $3)', [shop, k, v])
const sell = async (more = {}) => { const r = await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty: 4 }], payment_method: 'نقدي', client_uuid: 'n' + Math.random(), ...more }, { headers: { Accept: 'application/json' } }); assert.equal(r.status, 200, r.text); return r.json.invoice }
const clearQueue = () => w.q('delete from jobs')
await w.wholePlan(); await w.vat(1, 5); await owner.get('/admin/branch/1/switch'); await w.q("update businesses set email = 'shop' || id || '@poc.test'")

describe('commands of the night', () => {
  test('a subscription that ended is closed, its last day still counts, and nobody else is touched', async () => {
    const status = async () => Object.fromEntries((await w.q('select id, status from businesses order by id')).map((b) => [b.id, b.status])); await w.q('update businesses set ends_at = $1 where id = 2', [day])
    await run(day + ' 00:10:00', 'subscriptions:expire'); assert.deepEqual(await status(), { 1: 'نشط', 2: 'نشط', 3: 'منتهي', 4: 'معطل', 5: 'منتهي' })
    await run(plus(1) + ' 00:10:00', 'subscriptions:expire'); assert.equal((await status())[2], 'منتهي'); await w.q("update businesses set status = 'نشط', ends_at = current_date + 365 where id = 2")
  })
  test('low stock: one letter to the shop that has it, naming its product and nobody else’s', async () => {
    await w.q('update products set quantity = 1, alert_qty = 5 where id = 4'); const { mail } = await run(day + ' 08:00:00', 'alerts:low-stock'); assert.deepEqual(mail.map((m) => m.to), ['shop1@poc.test']); assert.ok(mail[0].html.includes('صنف معفى'))
    await set(1, 'notify_smart_alerts', '0'); assert.deepEqual((await run(day + ' 08:00:00', 'alerts:low-stock')).mail, [], 'a shop that turned it off is still written to'); await w.q("delete from settings where key = 'notify_smart_alerts'")
  })
  test('a link of payment closes at its hour, and one that was paid stays paid', async () => {
    const customer = (await w.one("insert into customers (business_id, name, created_at, updated_at) values (1, 'x', now(), now()) returning id")).id
    for (const [ref, status, at] of [['past', 'pending', '09:59:59'], ['future', 'pending', '10:00:01'], ['paid', 'paid', '09:00:00']]) await w.q("insert into customer_payment_links (business_id, customer_id, reference, amount, currency, status, meta, expires_at, created_at, updated_at) values (1, $1, $2, 5, 'OMR', $3, '{}', $4, now(), now())", [customer, ref, status, `${day} ${at}`])
    await run(day + ' 10:00:00', 'payment-links:expire'); assert.deepEqual(Object.fromEntries((await w.q('select reference, status from customer_payment_links')).map((l) => [l.reference, l.status])), { past: 'expired', future: 'pending', paid: 'paid' })
  })
  test('a sale that missed the books is booked by the night, once, with the same numbers', async () => {
    const number = await sell(); await clearQueue(); const { id } = await w.one('select id from orders where number = $1', [number]), its = "sourceable_type = 'App\\Models\\Order' and sourceable_id = $1"
    const read = async () => (await w.q(`select a.system_key k, sum(l.debit - l.credit)::numeric(12,3)::text n from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.${its} group by 1 order by 1`, [id])).map((r) => [r.k, r.n])
    const right = await read(); assert.ok(right.length >= 3); await w.q(`delete from journal_lines where journal_entry_id in (select id from journal_entries where ${its})`, [id]); await w.q(`delete from journal_entries where ${its}`, [id]); assert.deepEqual(await read(), [])
    for (let i = 0; i < 2; i++) { await run(plus(1) + ' 01:30:00', 'finance:post-missing-sales'); assert.deepEqual(await read(), right) }
  })
  test('the first of the month opens no salaries: the owner has not opened that policy to any shop', async () => {
    await w.q("update users set basic_salary = 300 where email = 'sales_a@poc.test'"); await run('2027-02-01 06:00:00', 'payroll:open-drafts'); assert.deepEqual(await w.q('select business_id, status from payroll_runs'), [])
  })
  test('the letter of the day says what was sold', async () => {
    const { mail } = await run(day + ' 23:55:00', 'report:daily-summary'); const mine = mail.filter((m) => m.to === 'shop1@poc.test'); assert.equal(mine.length, 1); assert.ok(mine[0].html.includes('10.500'), 'the sale of 10.500 is not in it')
  })
})

describe('the schedule itself', () => {
  const said = (out) => out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)).filter((l) => l.event === 'schedule')
  test('a command runs at its minute, not at the one before, and once if the minute comes twice', async () => {
    const d = '2027-03-02', r = await w.minutes(`${d} 00:09:00`, `${d} 00:10:00`, `${d} 00:10:30`); const mine = said(r.out).filter((l) => l.command === 'subscriptions:expire')
    assert.deepEqual(mine.filter((l) => l.result === 'ran').map((l) => l.due), [`${d} 00:10`], r.out.slice(-1500))
  })
  test('every hour of a first day of the month: nothing ends in an error', async () => {
    // The minutes at which something of the list is due, on a Monday that is the first of its month
    const d = '2027-02-01', at = ['00:10', '01:30', '02:30', '03:00', '03:30', '03:40', '04:00', '04:30', '05:00', '05:30', '06:00', '06:10', '06:20', '06:30', '07:00', '07:30', '08:00', '08:25', '08:30', '08:40', '09:00', '23:55'].map((t) => `${d} ${t}:00`)
    const all = said((await w.minutes(...at)).out), bad = all.filter((l) => l.result === 'error' || (l.exit ?? 0) !== 0); assert.deepEqual(bad, []); assert.ok(new Set(all.filter((l) => l.result === 'ran').map((l) => l.command)).size >= 20, `only ${all.length} ran`)
  })
  test('neither the schedule nor the worker starts without its switch', async () => {
    for (const name of ['node:worker', 'node:schedule']) { const r = await w.service(name, {}, async () => false, 10); assert.equal(r.code, 1, name); assert.match(r.out, /must be one of/) }
  })
})

describe('the notices of an order', () => {
  const EVENTS = { order_confirmed: 'wa_on_order', order_ready: 'wa_on_ready', order_out_for_delivery: 'wa_on_out_for_delivery', invoice_overdue: 'wa_on_invoice_overdue', invoice_due_soon: 'wa_on_invoice_due_soon' }
  const messages = () => w.q('select event_type e, status s, recipient_phone p from whatsapp_messages order by id'), sent = () => w.outside.calls.filter((c) => c.url.endsWith('/messages'))
  let customer, out = 0; const ok = { url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.n' + ++out }] } }) }
  beforeEach(async () => { await clearQueue(); await w.q('delete from whatsapp_messages'); w.outside.calls.length = 0; w.outside.rules = [ok] })
  /** An order on the board, with its customer; then moved */
  const order = async (who = customer) => { const n = await sell(who ? { customer_id: who } : {}); await w.q("update orders set status = 'قيد التجهيز', fulfillment_type = 'delivery', scheduled_for = now() where number = $1", [n]); return n }
  const move = (n, status) => owner.post(`/admin/orders/${n}/status`, { status })

  test('ready: one message to the customer, by the approved form, with the shop and the number; and a letter to the owner', async () => {
    await set(null, 'whatsapp_enabled', '1'); await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'abaad_shared', whatsapp_shared_allowed = true where id in (1, 2)")
    await w.q("insert into whatsapp_connections (owner_type, purpose, waba_id, phone_number_id, display_phone_number, access_token, status, connected_at, created_at, updated_at) values ('platform', 'notifications', '9000', 'PLATFORM', '+968 7000 0001', $1, 'active', now(), now(), now())", [w.sealed('platform-token')])
    for (const [e, k] of Object.entries(EVENTS)) { await w.q("insert into whatsapp_template_mappings (scope_type, event_type, enabled, template_name, language_code, meta_status, created_at, updated_at) values ('platform', $1, true, $2, 'ar', 'APPROVED', now(), now())", [e, 'form_' + e]); await set(1, k, '1') }
    customer = (await w.one("insert into customers (business_id, name, phone, language, created_at, updated_at) values (1, 'زبون', '96890000001', 'ar', now(), now()) returning id")).id
    const n = await order(); await move(n, 'جاهز'); assert.deepEqual(await messages(), [{ e: 'order_ready', s: 'queued', p: '96890000001' }]); assert.equal(sent().length, 0, 'sent while the owner was waiting for the page')
    const mail = await w.queue(clock(60)); assert.deepEqual(mail.map((m) => m.to), ['shop1@poc.test']); assert.ok(mail[0].subject.includes(n))
    const [m] = sent(); assert.equal(sent().length, 1); assert.deepEqual([m.auth, m.body.to, m.body.template.name], ['Bearer platform-token', '96890000001', 'form_order_ready']); assert.ok(JSON.stringify(m.body.template).includes(n)); assert.equal((await messages())[0].s, 'sent')
  })
  test('the same step twice sends one message, and each step its own', async () => {
    const n = await order(); await move(n, 'جاهز'); await move(n, 'جاهز'); await move(n, 'خرج للتوصيل'); await w.queue(clock(60)); assert.deepEqual(sent().map((c) => c.body.template.name).sort(), ['form_order_out_for_delivery', 'form_order_ready'])
  })
  test('nobody is written to when the shop turned the notice off, or the customer left no telephone', async () => {
    const quiet = async (n) => { await move(n, 'جاهز'); await w.queue(clock(60)); assert.equal(sent().length, 0) }
    await quiet(await order(null)); await w.q("update settings set value = '0' where business_id = 1 and key = 'wa_on_ready'"); await quiet(await order()); await w.q("update settings set value = '1' where business_id = 1 and key = 'wa_on_ready'")
  })
  test('Meta is down, then it is back: tried again, and one message arrives', async () => {
    w.outside.rules = [{ url: '/messages', answer: { status: 503, json: { error: { message: 'down', code: 2 } } } }]; const n = await order(); await w.q("delete from jobs where queue <> 'whatsapp'"); await move(n, 'جاهز'); await w.q("delete from jobs where queue <> 'whatsapp'"); await w.queue(clock(60), 1)
    assert.equal(sent().length, 1); assert.notEqual((await messages())[0].s, 'sent'); assert.equal((await w.one('select count(*) n from jobs')).n, 1, 'the message was given up after one try')
    w.outside.rules = [ok]; await w.queue(clock(3600)); assert.equal((await messages())[0].s, 'sent'); assert.equal(sent().length, 2); assert.equal((await w.one('select count(*) n from jobs')).n, 0)
  })
  test('Meta refuses the number: failed, said so, and not tried again', async () => {
    w.outside.rules = [{ url: '/messages', answer: { status: 400, json: { error: { message: 'no such number', code: 131026 } } } }]; const n = await order(); await move(n, 'جاهز'); for (const later of [60, 3600, 7200, 10800]) await w.queue(clock(later))
    assert.equal((await messages())[0].s, 'failed'); assert.equal(sent().length, 1); assert.equal((await w.one('select count(*) n from jobs')).n, 0)
  })
  test('a letter whose work broke in the middle is not lost: it goes when the fault is over', async () => {
    const n = await order(); await w.q("delete from jobs where queue = 'whatsapp'"); const left = async () => (await w.one('select count(*) n from jobs')).n
    assert.equal(await left(), 1); await w.q('alter table orders rename to orders_away'); try { assert.deepEqual(await w.queue(clock(60), 1), []) } finally { await w.q('alter table orders_away rename to orders') }
    assert.equal(await left(), 1, 'the letter was thrown away'); const mail = await w.queue(clock(7200)); assert.equal(mail.length, 1); assert.ok(mail[0].subject.includes(n)); assert.equal(await left(), 0)
  })
  test('an invoice past its day, or three days before it, is reminded of once; never when it is paid or further away', async () => {
    const invoice = async (due) => { await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: plus(-10), due_at: due, payment_method: 'آجل', issue: true, items: [{ description: 'x', quantity: 1, unit_price: 3 }] }); return (await w.one('select max(id) id from customer_invoices')).id }
    const late = await invoice(plus(-2)), soon = await invoice(plus(3)), paid = await invoice(plus(-2)); await invoice(plus(4))
    await owner.post('/admin/customer-payments', { customer_id: customer, amount: '3.150', method: 'نقدي', customer_invoice_id: paid, request_key: 'r' }); assert.equal((await w.one('select count(*) n from customer_payments')).n, 1); await w.q('delete from whatsapp_messages')
    for (let i = 0; i < 2; i++) await run(day + ' 09:00:00', 'invoices:remind'); assert.deepEqual(await w.q('select customer_invoice_id i, event_type e from whatsapp_messages order by 1'), [{ i: late, e: 'invoice_overdue' }, { i: soon, e: 'invoice_due_soon' }])
  })
  test('the worker of the server takes the queue by itself and stops when it is told', async () => {
    const n = await order(); await move(n, 'جاهز'); const empty = async () => (await w.one('select count(*) n from jobs')).n === 0, r = await w.service('node:worker', { ABAAD_NODE_WORKER: 'alone' }, empty)
    assert.equal(r.code, 0, r.out); assert.ok(await empty(), r.out.slice(-1500)); assert.equal((await messages())[0].s, 'sent'); assert.equal(sent().length, 1)
  })
})
test('nothing but Meta was called, and the books are sound', async () => { assert.deepEqual(w.outside.calls.filter((c) => !c.url.startsWith('graph.facebook.com/')), []); await w.sound() })
