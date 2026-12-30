// A customer orders on the shop's website and pays, and nobody of the shop is there. Paymob is a stand-in on this machine
// (outside.mjs): it says what Paymob says, and no request leaves. Numbers by hand in the comments.
import assert from 'node:assert/strict'
import { before, beforeEach, describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 }), SHOP = 2, S = '/s/flowers', KEY = 'the-shops-own-key', SECRETS = ['sk_test_secret', KEY, 'api-key-secret']
let rose, hidden, foreign, phones = 91110000
const tomorrow = new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10)
const count = async (t) => (await w.one(`select count(*) n from ${t} where business_id = ${SHOP}`)).n
const shelf = async () => (await w.one('select quantity from products where id = $1', [rose])).quantity
/** An order as the page sends it: two roses to the door */
const order = (more = {}) => ({ items: [{ id: rose, qty: 2 }], name: 'Mona Said', phone: String(++phones), fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: tomorrow, pay: 'cod', ...more })
const buy = async (more, path = `${S}/checkout`) => { const go = w.visitor(); await go(S); return go(path, order(more)) }
const BOOKS = ['orders', 'transactions', 'journal_entries', 'inventory_movements', 'customer_payments']
const books = async () => Object.fromEntries(await Promise.all(BOOKS.map(async (t) => [t, await count(t)])))

before(async () => {
  await w.q(`update businesses set site_slug = 'flowers', storefront_theme = 'ribbon', tier = 'gold' where id = ${SHOP}`); await w.vat(SHOP, 5); await w.wholePlan()
  for (const [k, v] of Object.entries({ store_on: '1', store_pay_cod: '1', store_delivery_fee: '1.500', store_delivery_slots: '9 ص – 12 م' })) await w.q('insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, now(), now())', [SHOP, k, v])
  await w.q("insert into payment_gateways (business_id, provider, public_key, secret_key, hmac_secret, api_key, card_integration_id, mode, active, created_at, updated_at) values ($1, 'paymob', 'pk_test_public', $2, $3, $4, '4569876', 'live', true, now(), now())", [SHOP, ...SECRETS.map(w.sealed)])
  await w.q("insert into coupons (business_id, code, type, value, min_order, active, created_at, updated_at) values ($1, 'WEB10', 'نسبة', 10, 0, true, now(), now())", [SHOP])
  rose = (await w.one("select id from products where business_id = $1 and sku = 'T3-ROSE'", [SHOP])).id; hidden = (await w.one("update products set published = false where business_id = $1 and sku = 'T3-BAISA' returning id", [SHOP])).id; foreign = (await w.one("select id from products where business_id = 1 and sku = 'T3-ROSE'")).id
})
beforeEach(async () => { await w.calm(); w.outside.calls.length = 0; w.outside.rules = [{ url: '/v1/intention', answer: { status: 201, json: { client_secret: 'cs_1', intention_order_id: 777 } } }] })

describe('an order of the website', () => {
  test('two roses to the door: 5.000 + 0.250 tax + 1.500 delivery = 6.750, owed until it is paid', async () => {
    const had = await shelf(); let r
    const entries = await w.booked(async () => { r = await buy() }); assert.equal(r.json?.ok, true, r.text)
    const o = await w.one('select subtotal::numeric(12,3)::text s, tax::numeric(12,3)::text t, delivery_fee::numeric(12,3)::text d, total::numeric(12,3)::text total, channel, status, payment_status from orders where number = $1 and business_id = $2', [r.json.number, SHOP])
    assert.deepEqual(o, { s: '5.000', t: '0.250', d: '1.500', total: '6.750', channel: 'website', status: 'جديد', payment_status: 'غير مدفوع' })
    // The sales of the website have an account of their own; the cost of two is 2.200
    assert.deepEqual(entries.map((e) => e[1]), [{ receivable: '6.750', sales_website: '-6.500', tax_payable: '-0.250' }, { cogs: '2.200', inventory: '-2.200' }]); assert.equal(await shelf(), had - 2)
  })
  test('the coupon: 5.000 − 0.500 = 4.500, tax 0.225, delivery 1.500: 6.225', async () => {
    const r = await buy({ promo: 'WEB10' }); assert.equal((await w.one('select total::numeric(12,3)::text t from orders where number = $1 and business_id = $2', [r.json?.number, SHOP])).t, '6.225')
  })
  test('collected from the shop: no delivery, 5.250', async () => {
    const r = await buy({ fulfil: 'pickup', area: undefined, address: undefined }); assert.equal((await w.one('select total::numeric(12,3)::text t from orders where number = $1 and business_id = $2', [r.json?.number, SHOP])).t, '5.250')
  })
  test('the price is the shop’s, whatever the browser sends', async () => {
    const r = await buy({ items: [{ id: rose, qty: 2, price: 0.001, total: 0 }], total: 0, delivery_fee: 0, discount: 99 }); assert.equal((await w.one('select total::numeric(12,3)::text t from orders where number = $1 and business_id = $2', [r.json?.number, SHOP])).t, '6.750')
  })
  const refusals = { 'a product that is not on the website': () => ({ items: [{ id: hidden, qty: 1 }] }), 'a product of another shop': () => ({ items: [{ id: foreign, qty: 1 }] }), 'an empty cart': () => ({ items: [] }), 'less than one piece': () => ({ items: [{ id: rose, qty: -1 }] }), 'yesterday': () => ({ date: '2020-01-01' }), 'no telephone': () => ({ phone: '' }), 'a total that changed since the page was read': () => ({ agreed_total: 1 }), 'a way of paying that the shop closed': () => ({ pay: 'transfer' }) }
  for (const [name, more] of Object.entries(refusals)) test(`refused, and nothing is written: ${name}`, async () => {
    const had = await books(), r = await buy(more()); assert.notEqual(r.json?.ok, true, r.text); assert.ok(r.status >= 400 && r.status < 500, String(r.status)); assert.deepEqual(await books(), had)
  })
  /** Runs with this many left on the shelf, and puts back what was there */
  const with_left = async (n, act) => { const q = await shelf(), put = async (x) => { await w.q('update products set quantity = $2 where id = $1', [rose, x]); await w.q('update branch_stocks set quantity = $2 where product_id = $1 and branch_id = 3', [rose, x]) }; await put(n); try { await act() } finally { await put(q) } }
  test('refused, and nothing is written: more than the shelf has', () => with_left(3, async () => { const had = await books(), r = await buy({ items: [{ id: rose, qty: 5 }] }); assert.ok(r.json?.errors?.items, r.text); assert.deepEqual(await books(), had); assert.equal(await shelf(), 3) }))
  test('fifty pieces of one product are the most in one order', async () => { const r = await buy({ items: [{ id: rose, qty: 999999 }] }); assert.equal((await w.one('select quantity from order_items i join orders o on o.id = i.order_id where o.number = $1 and o.business_id = $2', [r.json?.number, SHOP])).quantity, 50) })
  test('six customers at one moment and the last two pieces: one of them has them', async () => {
    await with_left(2, async () => { const gone = await Promise.all(Array.from({ length: 6 }, async () => { const go = w.visitor(); await go(S); return go })), r = await Promise.all(gone.map((go) => go(`${S}/checkout`, order()))); assert.equal(r.filter((x) => x.json?.ok).length, 1); assert.equal(await shelf(), 0) })
  })
  test('the page of an order opens with its own key only', async () => {
    const { json } = await buy({ name: 'Private Person' }), go = w.visitor(), page = await go(json.redirect); assert.equal(page.status, 200); assert.ok(page.text.includes(json.number))
    for (const u of [json.redirect.split('?')[0], json.redirect.slice(0, -1) + 'x']) { const x = await go(u); assert.ok(x.status !== 200 && !x.text.includes('Private Person'), `${u} ${x.status}`) }
  })
  test('a closed website sells nothing', async () => {
    await w.q("update settings set value = '0' where business_id = $1 and key = 'store_on'", [SHOP]); const had = await books(), r = await buy(); await w.q("update settings set value = '1' where business_id = $1 and key = 'store_on'", [SHOP])
    assert.notEqual(r.json?.ok, true); assert.deepEqual(await books(), had)
  })
})

describe('paying by card', () => {
  /** Goes to Paymob, and gives back what is awaited there */
  const pending = async (more) => { const r = await buy({ pay: 'card', ...more }); assert.equal(r.json?.ok, true, r.text); return { r, ...(await w.one('select id, reference from store_payment_intents where business_id = $1 order by id desc limit 1', [SHOP])) } }
  const paid = (reference, more = {}) => w.paymob(KEY, { id: 5000 + Math.floor(Math.random() * 1e8), amount_cents: 6750, order: { id: 777, merchant_order_id: reference }, ...more })
  const state = (id) => w.one('select status, order_id, error from store_payment_intents where id = $1', [id])

  test('Paymob is asked for 6750 baisa, and no secret goes to the browser', async () => {
    const had = await books(), { r } = await pending(), [call] = w.outside.calls
    assert.equal(w.outside.calls.length, 1); assert.deepEqual([call.url, call.body.amount, call.body.currency, call.auth], ['oman.paymob.com/v1/intention/', 6750, 'OMR', 'Token sk_test_secret'])
    assert.ok(r.json.redirect.startsWith('https://oman.paymob.com/')); for (const s of SECRETS) assert.ok(!r.text.includes(s)); assert.deepEqual(await books(), had, 'before the money there is no order')
  })
  test('the money arrives: one order, paid, waiting to be settled by Paymob', async () => {
    const { id, reference } = await pending(), had = await shelf(), entries = await w.booked(() => paid(reference))
    assert.deepEqual(entries.map((e) => e[1]), [{ paymob_clearing: '6.750', sales_website: '-6.500', tax_payable: '-0.250' }, { cogs: '2.200', inventory: '-2.200' }]); assert.equal(await shelf(), had - 2)
    const s = await state(id); assert.equal(s.status, 'paid'); assert.equal((await w.one('select payment_status p from orders where id = $1', [s.order_id])).p, 'مدفوع')
  })
  test('the same notice five times at one moment and once more: still one order', async () => {
    const { reference } = await pending(), had = await books(), send = () => paid(reference, { id: 70001 }); await Promise.all([1, 2, 3, 4, 5].map(send)); await send()
    const now = await books(); assert.deepEqual([now.orders - had.orders, now.transactions - had.transactions, now.journal_entries - had.journal_entries, now.inventory_movements - had.inventory_movements], [1, 1, 2, 1])
  })
  const LIES = { 'signed with another key': (r) => w.paymob('not-the-key', { amount_cents: 6750, order: { id: 777, merchant_order_id: r } }), 'a card that was refused': (r) => paid(r, { success: false }), 'still pending': (r) => paid(r, { pending: true, success: false }), 'less money': (r) => paid(r, { amount_cents: 6749 }), 'another currency': (r) => paid(r, { currency: 'EGP' }), 'an order nobody made': () => paid('web-2-nobody') }
  for (const [name, notice] of Object.entries(LIES)) test(`no order from a notice: ${name}`, async () => {
    const { id, reference } = await pending(), had = await books(); await notice(reference); assert.deepEqual(await books(), had); assert.notEqual((await state(id)).status, 'paid')
    // and the true one after it is still taken
    await paid(reference); assert.equal((await state(id)).status, 'paid'); assert.equal((await books()).orders, had.orders + 1)
  })
  test('paid when the shelf had emptied: the money is not lost, it is kept with the reason', async () => {
    const { id, reference } = await pending(), q = await shelf(), had = await books(); await w.q('update products set quantity = 0 where id = $1', [rose]); await w.q('update branch_stocks set quantity = 0 where product_id = $1', [rose])
    await paid(reference); const s = await state(id); assert.equal(s.status, 'paid'); assert.equal(s.order_id, null); assert.match(s.error, /نفد/); assert.equal((await books()).orders, had.orders); assert.equal(await shelf(), 0)
    await w.q('update products set quantity = $2 where id = $1', [rose, q]); await w.q('update branch_stocks set quantity = $2 where product_id = $1 and branch_id = 3', [rose, q])
  })
  test('Paymob does not answer: the customer is told, and nothing is written', async () => {
    for (const answer of [{ down: true }, { status: 500 }, { status: 401 }, { status: 200, json: {} }]) { await w.calm(); w.outside.rules = [{ url: '', answer }]; const had = await books(), r = await buy({ pay: 'card' }); assert.notEqual(r.json?.ok, true, JSON.stringify(answer)); assert.ok(r.json?.errors?.pay, r.text); assert.deepEqual(await books(), had) }
  })
})

describe('a payment link for an invoice', () => {
  let owner, invoice, link
  const owes = async () => (await w.one("select (total - coalesce((select sum(amount) from customer_payment_allocations a where a.customer_invoice_id = i.id), 0))::numeric(12,3)::text o from customer_invoices i where id = $1", [invoice])).o
  before(async () => {
    owner = await w.as('admin_b'); const customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values ($1, 'زبون', '96890000001', now(), now()) returning id", [SHOP])).id
    await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ description: 'x', quantity: 1, unit_price: 10, tax_rate: 5 }] }); invoice = (await w.one('select id from customer_invoices where business_id = $1', [SHOP])).id
  })
  test('the link asks for what is owed: 10.500', async () => {
    w.outside.rules = [{ url: '/api/auth/tokens', answer: { status: 201, json: { token: 'tok' } } }, { url: '/api/ecommerce/payment-links', answer: { status: 201, json: { id: 55, shorten_url: 'https://oman.paymob.com/standalone?ref=p_1', order: 888, state: 'created' } } }]
    const had = await books(); await owner.post(`/admin/customer-invoices/${invoice}/payment-link`)
    const e = (await owner.get('/admin/expenses')).json?.props?.errors; assert.deepEqual(e, {}); link = await w.one('select * from customer_payment_links where business_id = $1', [SHOP])
    assert.equal(Number(link.amount), 10.5); assert.match(w.outside.calls.at(-1).body, /name="amount_cents"\r\n\r\n10500\r\n/); assert.deepEqual(await books(), had, 'asking is not collecting')
  })
  const about = (more) => ({ id: 80000 + Math.floor(Math.random() * 1e6), amount_cents: 10500, order: { id: 888, merchant_order_id: link.reference }, ...more })
  const LIES = { 'signed with another key': () => w.paymob('not-the-key', about()), 'less money': () => w.paymob(KEY, about({ amount_cents: 10499 })), 'another currency': () => w.paymob(KEY, about({ currency: 'EGP' })), 'a card that was refused': () => w.paymob(KEY, about({ success: false })), 'still pending': () => w.paymob(KEY, about({ pending: true, success: false })) }
  for (const [name, notice] of Object.entries(LIES)) test(`collects nothing: ${name}`, async () => { const had = await books(); await notice(); assert.deepEqual(await books(), had); assert.equal((await w.one('select status from customer_payment_links where id = $1', [link.id])).status === 'paid', false) })
  test('the money arrives, three notices: collected once, and the invoice owes nothing', async () => {
    const send = () => w.paymob(KEY, { id: 80001, amount_cents: 10500, order: { id: 888, merchant_order_id: link.reference } }), entries = await w.booked(async () => { await Promise.all([send(), send()]); await send() })
    assert.deepEqual(entries.map((e) => e[1]), [{ paymob_clearing: '10.500', receivable: '-10.500' }]); assert.equal(await owes(), '0.000'); assert.equal(await count('customer_payments'), 1)
  })
  test('a second card on a link that is paid: kept for a person to look at, not collected', async () => { const had = await books(); await w.paymob(KEY, about({ id: 90001 })); assert.deepEqual(await books(), had); assert.match(JSON.stringify((await w.one('select meta from customer_payment_links where id = $1', [link.id])).meta), /90001/) })
  test('money of the test mode is not money: the link is marked, nothing is booked', async () => {
    await w.q("update customer_payment_links set status = 'pending', paid_at = null, provider_transaction_id = null, customer_payment_id = null, is_live = false where id = $1", [link.id]); const had = await books()
    await w.paymob(KEY, { id: 80003, amount_cents: 10500, order: { id: 888, merchant_order_id: link.reference } }); assert.deepEqual(await books(), had)
  })
})
test('nothing but Paymob was called, and the books and the shelves are sound', async () => { assert.deepEqual(w.outside.calls.filter((c) => !c.url.startsWith('oman.paymob.com/')), []); await w.sound() })
