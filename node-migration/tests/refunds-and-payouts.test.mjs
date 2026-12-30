// The money of cards after it was paid: Paymob says it gave it back, and Paymob sends the shop what it holds.
// A notice of a refund is written down and told to the owner; it never books by itself. A payout names its payments,
// each payment once. Paymob is a stand-in on this machine. One order of the website: 5.000 + 0.250 tax + 1.500 delivery = 6.750.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 }), SHOP = 2, KEY = 'the-shops-own-key'; let owner, rose, customer, phones = 91110000, transaction = 1000
const tomorrow = new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10), DOOR = '/admin/finance/paymob-settlements'
const nothing = async (act) => assert.deepEqual(await w.booked(act), [], 'something was booked')
const errors = async (who = owner) => (await who.get('/admin/expenses')).json.props.errors
const bell = async () => (await owner.get('/admin/expenses')).json.props.notifications.items
const clearing = async () => (await w.one("select coalesce(sum(l.debit - l.credit), 0)::numeric(12,3)::text n from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 2 and a.system_key = 'paymob_clearing'")).n

/** Two roses put in the cart and sent to Paymob, not paid yet */
const awaited = async () => {
  w.outside.rules = [{ url: '/v1/intention', answer: { status: 201, json: { client_secret: 'cs', intention_order_id: 7 } } }]; await w.calm(); const go = w.visitor(); await go('/s/flowers'); const r = await go('/s/flowers/checkout', { items: [{ id: rose, qty: 2 }], name: 'Mona Said', phone: String(++phones), fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: tomorrow, pay: 'card' })
  assert.equal(r.json?.ok, true, r.text); return w.one('select id, reference from store_payment_intents order by id desc limit 1')
}
/** A notice about it. Without more, the card was charged at ten o'clock of 23 December */
const notice = (i, more = {}, key = KEY) => w.paymob(key, { id: ++transaction, amount_cents: 6750, order: { id: 7, merchant_order_id: i.reference }, ...more })
/** The notice of a refund: a transaction of its own that has a parent */
const back = (i, cents = 6750, more = {}, key) => notice(i, { has_parent_transaction: true, amount_cents: cents, created_at: '2026-12-23T11:00:00.000000', ...more }, key)
const intent = (i) => w.one('select i.order_id, i.refund_status r, i.refund_error why, o.number, o.status, o.payment_status paid from store_payment_intents i left join orders o on o.id = i.order_id where i.id = $1', [i.id])
const bought = async () => { const i = await awaited(); await notice(i); const { number, order_id } = await intent(i); assert.ok(number); return { ...i, number, order_id, key: 'intent:' + i.id } }
const WHOLE = 'استُرجعت الدفعةُ عبر البوّابة', PART = 'استُرجع جزءٌ من الدفعة عبر البوّابة'
/** An invoice of 10.500, paid through its link */
const linked = async (pay = true) => {
  await w.calm(); const order = ++transaction; w.outside.rules = [{ url: '/api/auth/tokens', answer: { status: 201, json: { token: 'tok' } } }, { url: '/api/ecommerce/payment-links', answer: { status: 201, json: { id: order, shorten_url: 'https://oman.paymob.com/standalone?ref=p', order, state: 'created' } } }]
  await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ description: 'x', quantity: 1, unit_price: 10, tax_rate: 5 }] })
  const { id: invoice } = await w.one('select max(id) id from customer_invoices'); await owner.post(`/admin/customer-invoices/${invoice}/payment-link`)
  const l = await w.one('select id, reference from customer_payment_links where customer_invoice_id = $1', [invoice]), it = { ...l, invoice, key: 'link:' + l.id }; if (pay) await notice(it, { amount_cents: 10500 }); return it
}
const link = (l) => w.one("select l.status, l.meta, p.id payment, p.cancelled_at is null stands from customer_payment_links l left join customer_payments p on p.id = l.customer_payment_id where l.id = $1", [l.id])

/** A payout as the owner writes it down, and what became of the last one */
const pay = (items, fee, net, more = {}, who = owner) => who.post(DOOR, { items: items.map((i) => i.key ?? i), fee, net, settled_on: today(), ...more })
const last = () => w.one('select id, status, gross, fee, net, hold_reason why from paymob_settlements order by id desc limit 1'), many = async () => (await w.one('select count(*) n from paymob_settlements')).n

before(async () => {
  await w.q("update businesses set site_slug = 'flowers', storefront_theme = 'ribbon', tier = 'gold' where id = 2"); await w.vat(SHOP, 5); await w.wholePlan()
  for (const [k, v] of Object.entries({ store_on: '1', store_delivery_fee: '1.500', store_delivery_slots: '9 ص – 12 م' })) await w.q('insert into settings (business_id, key, value) values (2, $1, $2)', [k, v])
  await w.q("insert into payment_gateways (business_id, provider, public_key, secret_key, hmac_secret, api_key, card_integration_id, mode, active, created_at, updated_at) values (2, 'paymob', 'pk', $1, $2, $3, '4569876', 'live', true, now(), now())", ['sk', KEY, 'ak'].map(w.sealed))
  rose = (await w.one("select id from products where business_id = 2 and sku = 'T3-ROSE'")).id; await w.q('update products set quantity = 500 where id = $1', [rose]); await w.q('update branch_stocks set quantity = 500 where product_id = $1 and branch_id = 3', [rose])
  customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (2, 'زبون', '96890000001', now(), now()) returning id")).id; owner = await w.as('admin_b')
})

// First, while nothing else waits at Paymob
test('more than the books hold is never settled: a settled order was given back, and the next payout waits and says why', async () => {
  const i = await bought(); await pay([i], 0.1, 6.65); assert.equal((await last()).status, 'posted'); await owner.post(`/admin/orders/${i.number}/status`, { status: 'ملغي' }); assert.equal(await clearing(), '-6.750')
  const [j, k] = [await bought(), await bought()]; await nothing(() => pay([j, k], 0.1, 13.4)); const s = await last(); assert.equal(s.status, 'held'); assert.match(s.why, /6\.750.*13\.500/)
  // Cleared when the money is there again: Paymob's next sale fills the gap
  await bought(); await w.booked(() => owner.post(`${DOOR}/${s.id}/retry`)); assert.equal((await last()).status, 'posted'); assert.equal(await clearing(), '0.000')
})
// Early, while the bell of the shop is empty: it shows its first rows only
describe('Paymob gave back the money of a payment link', () => {
  const told = async (l) => (await bell()).filter((b) => b.key.startsWith(`link-refund-${l.id}-`)).map((b) => b.key.split('-').at(-1))
  test('all of it, told three times: the collection stands until the owner cancels it, once; then the invoice owes again', async () => {
    const l = await linked(), id = ++transaction; await nothing(async () => { for (let i = 0; i < 3; i++) await back(l, 10500, { id }) }); const now = await link(l)
    assert.deepEqual(now.meta.provider_refunds, { [id]: 10500 }); assert.equal(now.stands, true); assert.equal((await w.one("select count(*) n from activity_logs where subject_type = 'customer_payment_link' and subject_id = $1 and action = 'warning'", [l.id])).n, 1, 'written in the log more than once'); assert.deepEqual(await told(l), ['10500'])
    assert.deepEqual((await w.booked(async () => { for (let i = 0; i < 2; i++) await owner.post(`/admin/customer-payments/${now.payment}/cancel`, { reason: 'رُدّ من Paymob' }) })).map((e) => e[1]), [{ paymob_clearing: '-10.500', receivable: '10.500' }]); assert.deepEqual(await told(l), [])
  })
  test('two parts, 4.000 and 1.500: the owner reads 5.500', async () => { const l = await linked(); await nothing(async () => { await back(l, 4000); await back(l, 1500) }); assert.deepEqual(await told(l), ['5500']) })
  test('a refund is never a collection, even when the payment was not heard of', async () => { const l = await linked(false); await nothing(() => back(l, 10500)); assert.deepEqual([(await link(l)).status, (await link(l)).payment], ['pending', null]) })
  test('no refund from a notice signed with another key, or in another currency', async () => { const l = await linked(); await back(l, 10500, {}, 'not-the-key'); await back(l, 10500, { currency: 'EGP' }); assert.equal((await link(l)).meta?.provider_refunds, undefined); assert.deepEqual(await told(l), []) })
})

describe('Paymob gave back the money of an order of the website', () => {
  test('all of it: written on the payment, told to the owner, and neither the order nor the books move', async () => {
    const i = await bought(); await nothing(() => back(i)); const now = await intent(i); assert.deepEqual([now.r, now.why, now.status], ['sent', WHOLE, 'جديد'])
    assert.ok((await bell()).some((b) => b.key === 'refunded-order-' + i.id && b.text.includes(i.number)))
    // The owner cancels the order: then the books turn, and the bell is quiet
    assert.deepEqual((await w.booked(() => owner.post(`/admin/orders/${i.number}/status`, { status: 'ملغي' }))).map((e) => e[1]), [{ paymob_clearing: '-6.750', sales_website: '6.500', tax_payable: '0.250' }, { cogs: '-2.200', inventory: '2.200' }])
    assert.ok(!(await bell()).some((b) => b.key === 'refunded-order-' + i.id))
  })
  test('in two parts: a part is called a part, and two parts that make the whole are the whole', async () => {
    const i = await bought(); await nothing(() => back(i, 2750)); assert.equal((await intent(i)).why, PART); await back(i, 4000); assert.equal((await intent(i)).why, WHOLE)
  })
  test('one notice of 3.375, six times and at one moment, is not two halves', async () => { const i = await bought(), id = ++transaction, send = () => back(i, 3375, { id }); await Promise.all([1, 2, 3, 4, 5].map(send)); await send(); assert.equal((await intent(i)).why, PART) })
  test('two halves that arrive at one moment are both counted', async () => { const i = await bought(); await Promise.all([back(i, 3375), back(i, 3375)]); assert.equal((await intent(i)).why, WHOLE) })
  test('Paymob marks the payment itself as refunded, or as voided', async () => {
    for (const mark of ['is_refunded', 'is_voided']) { const i = await awaited(), id = ++transaction; await notice(i, { id }); await nothing(() => notice(i, { id, [mark]: true })); assert.deepEqual([(await intent(i)).r, (await intent(i)).why], ['sent', WHOLE], mark) }
  })
  const LIES = { 'signed with another key': (i) => back(i, 6750, {}, 'not-the-key'), 'a refund that failed': (i) => back(i, 6750, { success: false }), 'still pending': (i) => back(i, 6750, { pending: true }), 'another currency': (i) => back(i, 6750, { currency: 'EGP' }), 'of nothing': (i) => back(i, 0) }
  test(`no refund from a notice: ${Object.keys(LIES).join(', ')}`, async () => { const i = await bought(); for (const [name, lie] of Object.entries(LIES)) { await nothing(() => lie(i)); assert.equal((await intent(i)).r, null, name) } await back(i); assert.equal((await intent(i)).r, 'sent') })
  test('the refund is told before the payment: no order is made, and nothing leaves the shelf', async () => {
    const i = await awaited(), shelf = await w.shelf(rose, [3]); await nothing(async () => { await back(i); await notice(i) }); const now = await intent(i); assert.deepEqual([now.order_id, now.r], [null, 'sent']); assert.deepEqual(await w.shelf(rose, [3]), shelf)
  })
  test('a refund of an earlier try does not stop the payment that came after it', async () => { const i = await awaited(); await back(i, 6750, { created_at: '2026-12-23T09:00:00.000000' }); await notice(i); const now = await intent(i); assert.ok(now.order_id); assert.equal(now.r, null) })
  test('the price moved after the payment: no order, the owner is told to give it back, and Paymob is not asked by us', async () => {
    const i = await awaited(); w.outside.calls.length = 0; await w.q('update products set price = price + 1 where id = $1', [rose]); await nothing(() => notice(i)); await w.q('update products set price = price - 1 where id = $1', [rose])
    const now = await intent(i); assert.deepEqual([now.order_id, now.r], [null, 'pending']); assert.ok((await bell()).some((b) => b.key === 'refund-due-' + i.id)); assert.deepEqual(w.outside.calls, [], 'refunds by the machine are switched off')
    // and when it was given back, the reminder goes
    await back(i); assert.equal((await intent(i)).r, 'sent'); assert.ok(!(await bell()).some((b) => b.key === 'refund-due-' + i.id))
  })
})

describe('Paymob sends the shop its money', () => {
  const waiting = async () => (await owner.get(DOOR + '/candidates')).json.payouts.map((p) => p.key)

  test('an order of 6.750 and a link of 10.500, less a fee of 0.345: 16.905 in the bank, and no payment twice', async () => {
    const i = await bought(), l = await linked(); assert.deepEqual((await waiting()).filter((k) => [i.key, l.key].includes(k)), [i.key, l.key])
    assert.deepEqual((await w.booked(() => pay([i, l], 0.345, 16.905))).map((e) => e[1]), [{ bank: '16.905', payment_gateway_fees: '0.345', paymob_clearing: '-17.250' }]); assert.ok(!(await waiting()).includes(i.key))
    const had = await many(); await nothing(() => pay([i], 0, 6.75)); assert.ok((await errors()).items); assert.equal(await many(), had)
  })
  test('sent from two windows at one moment: settled once', async () => { const i = await bought(), had = await many(); assert.equal((await w.booked(() => Promise.all([1, 2, 3].map(() => pay([i], 0.1, 6.65))))).length, 1); assert.equal(await many(), had + 1) })
  test('the same payment named twice in one payout counts once: 13.500 is refused', async () => { const i = await bought(), had = await many(); await nothing(() => pay([i, i], 0, 13.5)); assert.ok((await errors()).items); assert.equal(await many(), had) })
  test('refused, and nothing is written: a sum that is off by a baisa, a net of zero, a fee below zero, another shop’s payment, its bank, a payment nobody made', async () => {
    const i = await bought(), had = await many(), bank = (await w.one("insert into bank_accounts (business_id, bank_name, created_at, updated_at) values (1, 'x', now(), now()) returning id")).id, stranger = await w.as('admin_a')
    const tries = [() => pay([i], 0.1, 6.649), () => pay([i], 6.75, 0), () => pay([i], -1, 7.75), () => pay([i], 0.1, 6.65, {}, stranger), () => pay([i], 0.1, 6.65, { bank_account_id: bank }), () => pay(['intent:999999'], 0.1, 6.65), () => pay([], 0.1, 6.65)]
    for (const [n, t] of tries.entries()) { await nothing(t); assert.ok(Object.keys(await errors(n === 3 ? stranger : owner)).length, `try ${n} said nothing`); assert.equal(await many(), had, `try ${n}`) } await pay([i], 0.1, 6.65); assert.equal((await last()).status, 'posted')
  })
  test('one who may not settle does not', async () => { const i = await bought(), had = await many(), cashier = await w.as('cashier_b'); const r = await pay([i], 0.1, 6.65, {}, cashier); assert.ok([302, 403].includes(r.status)); assert.equal(await many(), had) })
  test('a payment that was given back is held with its reason, stays held when asked again, and is free after the payout is cancelled', async () => {
    const good = await bought(), gone = await bought(); await back(gone); await nothing(() => pay([good, gone], 0.5, 13)); const s = await last(); assert.equal(s.status, 'held'); assert.match(s.why, /طُلب ردُّها/)
    await nothing(() => owner.post(`${DOOR}/${s.id}/retry`)); assert.equal((await last()).status, 'held'); await nothing(() => owner.post(`${DOOR}/${s.id}/cancel`)); assert.equal((await last()).status, 'cancelled')
    assert.equal((await w.booked(() => pay([good], 0.25, 6.5))).length, 1); assert.equal((await last()).status, 'posted')
  })
  test('a payout that is posted is not cancelled, and another shop reaches none of them', async () => {
    const i = await bought(); await pay([i], 0.1, 6.65); const s = await last(); await nothing(() => owner.post(`${DOOR}/${s.id}/cancel`)); assert.equal((await last()).status, 'posted')
    const j = await bought(); await back(j); await pay([j], 0.1, 6.65); const held = await last(), stranger = await w.as('admin_a'); for (const act of ['retry', 'cancel', 'post']) assert.equal((await stranger.post(`${DOOR}/${held.id}/${act}`)).status, 404); assert.equal((await last()).status, 'held')
  })
  // A payout from which Paymob took a refund has no way in here, in Laravel neither: what matters is that nothing wrong is booked
  test('one of the two roses came back to the card: the books hold 4.125 of the 6.750, so it waits for a person', async () => {
    const i = await bought(), item = await w.one('select id from order_items where order_id = $1', [i.order_id]); await w.q("update orders set status = 'مكتمل' where id = $1", [i.order_id])
    const had = await clearing(); await owner.put(`/admin/orders/${i.number}/items/${item.id}`, { quantity: 1, reason: 'رجّع قطعة', settle: 'refunded', payment_method: 'بطاقة' }); assert.equal((had - await clearing()).toFixed(3), '2.625')
    await nothing(() => pay([i], 0.1, 6.65)); const s = await last(); assert.equal(s.status, 'held'); assert.match(s.why, /4\.125.*6\.750/)
  })
  test('money of the test mode is never settled', async () => { const l = await linked(); await w.q('update customer_payment_links set is_live = false where id = $1', [l.id]); assert.ok(!(await waiting()).includes(l.key)); const had = await many(); await nothing(() => pay([l], 0.5, 10)); assert.equal(await many(), had) })
  test('a big payout in steps: what changed after it was added stops the posting; without it, posted once', async () => {
    const [a, b, c] = [await bought(), await bought(), await bought()], open = await owner.post(DOOR + '/drafts', { fee: 0.5, net: 13, settled_on: today() }); assert.equal(open.status, 201, open.text); const d = `${DOOR}/${open.json.id}`
    await owner.post(d + '/items', { items: [a.key, b.key] }); const r = await owner.post(d + '/items', { items: [b.key, c.key] }); assert.deepEqual([r.json.count, r.json.gross], [3, 20.25])
    await back(c); await nothing(() => owner.post(d + '/post')); assert.equal((await last()).status, 'draft'); await owner.post(d + '/drop-unsure')
    assert.deepEqual((await w.booked(async () => { for (let i = 0; i < 2; i++) await owner.post(d + '/post') })).map((e) => e[1]), [{ bank: '13.000', payment_gateway_fees: '0.500', paymob_clearing: '-13.500' }]); assert.equal((await last()).status, 'posted')
  })
})
test('the books and the shelves are sound', () => w.sound())
