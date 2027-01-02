// Faults that said nothing to the shop, found by the audit of 2027-01-02: each act as a person does it, and what must be true after it.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 }), KEY = 'the-shops-own-key', JSON_ = { headers: { Accept: 'application/json' } }; let owner, customer, n = 0
before(async () => {
  await w.wholePlan(); await w.vat(1, null); owner = await w.as('admin_a'); await owner.get('/admin/branch/1/switch')
  customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
})
const sell = async (id = 1, qty = 1) => (await owner.post('/pos/checkout', { items: [{ id, name: 'x', qty }], payment_method: 'نقدي', client_uuid: 'quiet-' + ++n }, JSON_)).json
const invoice = async (items) => { await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items }); return (await w.one('select max(id) id from customer_invoices')).id }

describe('the number of the next invoice', () => {
  const prefix = async (v) => { await w.q("delete from settings where business_id = 1 and key = 'inv_prefix'"); await w.q("insert into settings (business_id, key, value) values (1, 'inv_prefix', $1)", [v]) }
  const three = async () => { const out = []; for (let i = 0; i < 3; i++) out.push((await sell()).invoice); return out }
  for (const [v, start] of [['INV-', 1], ['INV', 1], ['فاتورة-', 1], ['ورد-', 1], ['A2026-', 1], ['A', 1], ['INV-', 4]])
    test(`three sales with the prefix ${v}, from ${start}`, async () => { await prefix(v); assert.deepEqual(await three(), [0, 1, 2].map((i) => v + String(start + i).padStart(6, '0'))) })
  test('past the thousandth in Arabic letters', async () => { await prefix('ورد-'); await w.q("update orders set number = 'ورد-000998' where business_id = 1 and number = 'ورد-000003'"); assert.deepEqual(await three(), ['ورد-000999', 'ورد-001000', 'ورد-001001']) })
  test('a number with letters after it, written by hand, does not stop the sale', async () => {
    await prefix('INV-'); await w.q("update orders set number = 'INV-000006-b' where business_id = 1 and number = 'INV-000006'"); assert.deepEqual(await three(), ['INV-000006', 'INV-000007', 'INV-000008'])
  })
  test('the website counts in the same way', async () => {
    await w.q("update businesses set site_slug = 'flowers', storefront_theme = 'ribbon', tier = 'gold' where id = 2")
    for (const [k, v] of Object.entries({ store_on: '1', store_delivery_fee: '1.500', inv_prefix: 'فاتورة-' })) { await w.q('delete from settings where business_id = 2 and key = $1', [k]); await w.q('insert into settings (business_id, key, value) values (2, $1, $2)', [k, v]) }
    const rose = (await w.one("select id from products where business_id = 2 and sku = 'T3-ROSE'")).id, go = w.visitor(); await go('/s/flowers')
    const order = async () => { await w.calm(); return (await go('/s/flowers/checkout', { items: [{ id: rose, qty: 1 }], name: 'Mona Said', phone: '91110001', fulfil: 'pickup', date: today(), pay: 'cod' })).json?.number }
    assert.deepEqual([await order(), await order(), await order()], ['فاتورة-000001', 'فاتورة-000002', 'فاتورة-000003'])
  })
})

describe('saving a product', () => {
  /** What ProductForm.tsx posts from what the page gave it, nothing touched */
  const form = async (id) => {
    const { props } = (await owner.get(`/admin/products/${id}/edit`, { status: 200 })).json, p = props.product
    return { name: p.name, name_en: p.name_en ?? '', description: props.description ?? '', description_en: props.descriptionEn ?? '', category_id: String(props.categories.find((c) => c.name === p.cat)?.id ?? ''), sku: p.sku ?? '', barcode: p.barcode ?? '', price: String(p.price), cost: String(p.cost),
      tax: p.tax == null ? '' : String(p.tax), discount: String(p.discount), alert_qty: String(p.alert), tracks_stock: p.tracks_stock !== false, active: p.active, published: p.published, pos_enabled: p.pos_enabled, description_web_enabled: p.description_web_enabled, description_pos_enabled: p.description_pos_enabled, _method: 'put' }
  }
  const tax = async (id) => (await w.one('select tax::text from products where id = $1', [id])).tax
  test('a product that follows the rate of the shop still does, and 10% stays 10%, whatever the shop charges', async () => {
    await w.q('update products set tax = null where id = 1'); await w.q('update products set tax = 10 where id = 5')
    for (const rate of [null, 5]) { await w.vat(1, rate); for (const id of [1, 5]) await owner.post(`/admin/products/${id}`, await form(id)); assert.equal(await tax(1), null); assert.equal(await tax(5), '10.00') }
    await w.vat(1, null)
  })
  test('sold while the page was open: a new price does not put the two back, and books nothing', async () => {
    const f = await form(1), [had] = await w.shelf(1); await sell(1, 2)
    assert.deepEqual(await w.booked(() => owner.post('/admin/products/1', { ...f, price: '2.600' })), [])
    assert.equal((await w.shelf(1))[0], had - 2); assert.equal((await w.one('select price::text from products where id = 1')).price, '2.600')
  })
  test('a quantity that was typed is the quantity, and an emptied one is none', async () => {
    await owner.post('/admin/products/1', { ...(await form(1)), quantity: '30' }); assert.equal((await w.shelf(1))[0], 30)
    await owner.post('/admin/products/1', { ...(await form(1)), quantity: '' }); assert.equal((await w.shelf(1))[0], 0)
    await owner.post('/admin/products/1', { ...(await form(1)), quantity: '500' }); await w.sound()
  })
})

test('goods that wait for approval are not offered again, and a refusal is said', async () => {
  const supplier = (await w.one("insert into suppliers (business_id, name, created_at, updated_at) values (1, 'مورّد', now(), now()) returning id")).id
  await owner.post('/admin/purchases', { branch_id: 1, supplier_id: supplier, ordered_at: today(), payment_method: 'نقدي', items: [{ product_id: 1, name: 'ورد', quantity: 10, cost: 2 }] })
  const list = async () => (await owner.get('/admin/purchases/orders', { status: 200 })).json.props, o = (await list()).orders[0], take = (quantity) => owner.post(`/admin/purchases/${o.id}/receive`, { items: [{ id: o.items[0].id, quantity }] })
  assert.equal(o.items[0].remaining, 10); await take(6); await list(); assert.equal((await list()).orders[0].items[0].remaining, 4)
  await take(10); const { flash, errors } = await list(); assert.equal(flash.toast?.type, 'danger'); assert.equal(flash.toast.msg, errors.receive); assert.match(flash.toast.msg, /4/)
  assert.equal((await w.one('select count(*)::int n from goods_receipt_notes')).n, 1)
})

describe('invoices of a customer', () => {
  test('the statement shows the day of the invoice', async () => {
    await invoice([{ description: 'x', quantity: 1, unit_price: 10 }]); const { statement } = (await owner.get(`/admin/finance/receivables/${customer}/statement`, { status: 200 })).json.props; assert.equal(statement.rows[0].at, today())
  })
  test('a cheque that cleared shows its day', async () => {
    const id = await invoice([{ description: 'x', quantity: 1, unit_price: 10 }])
    await owner.post('/admin/customer-payments', { customer_id: customer, customer_invoice_id: id, amount: 10, method: 'شيك', request_key: crypto.randomUUID(), cheque_due_at: today() })
    const seen = async () => (await owner.get('/admin/finance/cheques', { status: 200 })).json.props.cheques[0]; assert.equal((await seen()).settled_at, null)
    await owner.post(`/admin/finance/cheques/${(await w.one('select max(id) id from customer_payments')).id}/clear`, { cleared_on: today() }); assert.equal((await seen())?.settled_at ?? (await owner.get('/admin/finance/cheques?status=' + encodeURIComponent('محصَّل'))).json.props.cheques[0].settled_at, today())
  })
  test('a delivery does not take more than the shelf in two lines of one product; what there is goes out, and the search finds it', async () => {
    await w.q('delete from branch_stocks where product_id = 2'); await w.q('update products set quantity = 4, tracks_stock = true where id = 2')
    const line = { product_id: 2, description: 'a', quantity: 3, unit_price: 1 }, id = await invoice([line, { ...line, description: 'b' }]), items = await w.q('select id from customer_invoice_items where customer_invoice_id = $1 order by id', [id])
    const deliver = (...q) => owner.post(`/admin/customer-invoices/${id}/delivery-notes`, { quantities: Object.fromEntries(items.map((i, k) => [i.id, q[k]])) }), left = async () => (await w.one('select quantity from products where id = 2')).quantity
    await deliver(3, 3); assert.equal(await left(), 4); await deliver(3, 1); assert.equal(await left(), 0)
    const find = async (q) => (await owner.get('/admin/delivery-notes?q=' + encodeURIComponent(q), { status: 200 })).json.props.notes.length, { number } = await w.one('select number from delivery_notes')
    assert.deepEqual([await find(number), await find('زبون'), await find('NOTHING-LIKE-THIS'), await find('')], [1, 1, 0, 1])
  })
  test('a long reason of Paymob is written down, and the notice is taken', async () => {
    await w.q("insert into payment_gateways (business_id, provider, public_key, secret_key, hmac_secret, api_key, card_integration_id, mode, active, created_at, updated_at) values (1, 'paymob', 'pk', $1, $2, $3, '4569876', 'live', true, now(), now())", ['sk', KEY, 'ak'].map(w.sealed))
    w.outside.rules = [{ url: '/api/auth/tokens', answer: { status: 201, json: { token: 'tok' } } }, { url: '/api/ecommerce/payment-links', answer: { status: 201, json: { id: 5001, shorten_url: 'https://oman.paymob.com/standalone?ref=p', order: 5001, state: 'created' } } }]
    const id = await invoice([{ description: 'x', quantity: 1, unit_price: 10 }]); await owner.post(`/admin/customer-invoices/${id}/payment-link`); const l = await w.one('select id, reference from customer_payment_links where customer_invoice_id = $1', [id])
    assert.equal(await w.paymob(KEY, { id: 71, amount_cents: 10000, success: false, order: { id: 5001, merchant_order_id: l.reference }, data: { message: 'x'.repeat(600) } }), 200)
    assert.equal((await w.one('select length(error)::int n from customer_payment_links where id = $1', [l.id])).n, 500)
  })
})

describe('a limit counts its own door alone', () => {
  const times = async (k, act) => { let r; for (let i = 0; i < k; i++) r = await act(); return r.status }
  const look = () => owner.get('/admin/live/stamp', { headers: { Accept: 'application/json', 'X-Inertia': undefined } }), ask = () => owner.post('/admin/subscription/addons', { code: 'nothing', cycle: 'monthly' })
  test('an open screen does not use up the requests for an add-on, and the limit of that door still holds: ten', async () => {
    await w.calm(); await times(12, look); assert.notEqual(await times(10, ask), 429); assert.equal((await ask()).status, 429); assert.equal((await look()).status, 200)
  })
  test('a basket priced twelve times is still bought, and the eleventh purchase in a minute is refused', async () => {
    await w.calm(); const go = w.visitor(); await go('/s/flowers'); const rose = (await w.one("select id from products where business_id = 2 and sku = 'T3-ROSE'")).id
    await times(12, () => go('/s/flowers/quote', { items: [{ id: rose, qty: 1 }] })); const buy = () => go('/s/flowers/checkout', { items: [{ id: rose, qty: 1 }], name: 'Mona Said', phone: '91110001', fulfil: 'pickup', date: today(), pay: 'cod' })
    assert.notEqual(await times(10, buy), 429); assert.equal((await buy()).status, 429)
  })
})
test('the books and the shelves are sound after all of it', () => w.sound())
