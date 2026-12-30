// The till: what the customer pays, what leaves the shelf and what the books say, to the baisa.
// Every expected number is worked out by hand in the comment beside it.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5 })
const ROSE = 1, DISCOUNTED = 3, EXEMPT = 4, TEN = 5, STOPPED = 7, WEB_ONLY = 8, LOW = 9 // world/world.sql: 2.500 | 12.345 less 15% | 1.000 at 0% | 7.777 at 10% | … | two left
let owner, cashier, n = 0
const sell = (who, items, more = {}) => who.post('/pos/checkout', { items: items.map(([id, qty]) => ({ id, name: 'x', qty })), payment_method: 'نقدي', client_uuid: `sale-${++n}`, ...more }, { headers: { Accept: 'application/json' } })
const orders = async () => (await w.one('select count(*) n from orders')).n

before(async () => {
  owner = await w.as('admin_a'); cashier = await w.as('cashier_a')
  for (const p of [owner, cashier]) await p.get('/admin/branch/1/switch')
  for (const [code, type, value] of [['TEN', 'نسبة', 10], ['OVER', 'مبلغ', 9999]]) await w.q('insert into coupons (business_id, code, type, value, min_order, active, created_at, updated_at) values (1, $1, $2, $3, 0, true, now(), now())', [code, type, value])
})

describe('the price', () => {
  test('VAT is added: 4 × 2.500 = 10.000, 5% = 0.500, the customer pays 10.500', async () => {
    await w.vat(1, 5); const [all] = await w.shelf(ROSE)
    let r; const books = await w.booked(async () => { r = await sell(cashier, [[ROSE, 4]]) })
    assert.equal(r.status, 200, r.text); assert.equal(r.json.total, 10.5)
    // The cost of one is 1.100: 4 × 1.100 = 4.400 leaves the stock
    assert.deepEqual(books, [['مبيعات', { cash: '10.500', sales: '-10.000', tax_payable: '-0.500' }], ['تكلفة مبيعات', { cogs: '4.400', inventory: '-4.400' }]])
    assert.deepEqual((await w.shelf(ROSE)).slice(0, 2), [all - 4, all - 4])
  })
  test('VAT is inside the price: 10.000 is paid, 10.000 × 5 ÷ 105 = 0.476 of it is tax', async () => {
    await w.vat(1, 5, 'inclusive')
    let r; const [sale] = await w.booked(async () => { r = await sell(cashier, [[ROSE, 4]]) })
    assert.equal(r.json.total, 10); assert.deepEqual(sale[1], { cash: '10.000', sales: '-9.524', tax_payable: '-0.476' })
  })
  test('a shop that is not registered charges no VAT', async () => {
    await w.vat(1, null)
    const [sale] = await w.booked(() => sell(cashier, [[ROSE, 4]])); assert.deepEqual(sale[1], { cash: '10.000', sales: '-10.000' })
  })
  test('each line has its own rate and is rounded by itself: 0.250 + 0.778 + 0 = 1.028', async () => {
    await w.vat(1, 5) // 5.000 × 5% = 0.250; 7.777 × 10% = 0.7777 → 0.778; 3.000 exempt
    const [sale] = await w.booked(() => sell(cashier, [[ROSE, 2], [TEN, 1], [EXEMPT, 3]])); assert.deepEqual(sale[1], { cash: '16.805', sales: '-15.777', tax_payable: '-1.028' })
  })
  test("the product's discount: 12.345 less 15% = 10.493; × 3 = 31.479, tax 1.574, paid 33.053", async () => {
    const r = await sell(cashier, [[DISCOUNTED, 3]]); assert.equal(r.json.total, 33.053)
  })
  test('a coupon comes off before the tax: 5.000 − 0.500 = 4.500, tax 0.225, paid 4.725', async () => {
    const r = await sell(cashier, [[ROSE, 2]], { coupon_code: 'TEN' }); assert.equal(r.json?.total, 4.725, r.text)
  })
  test('a coupon never makes the shop pay: the least is zero', async () => {
    const r = await sell(cashier, [[ROSE, 1]], { coupon_code: 'OVER' }); assert.equal(r.json?.total, 0, r.text)
  })
  test('the price is the shop’s, whatever the device sends', async () => {
    const r = await cashier.post('/pos/checkout', { items: [{ id: ROSE, name: 'x', qty: 1, price: 0.001, cost: 0, discount: 99, tax: 0 }], payment_method: 'نقدي', client_uuid: 'cheap' }, { headers: { Accept: 'application/json' } })
    assert.equal(r.json?.total, 2.625, r.text) // 2.500 + 0.125
  })
})

describe('what is refused writes nothing', () => {
  const refused = async (items, more) => {
    const had = await orders(), shop = await w.print(1), r = await sell(cashier, items, more)
    assert.equal(r.status, 422, r.text); assert.equal(await orders(), had)
    const now = await w.print(1); for (const t of ['orders', 'order_items', 'products', 'branch_stocks', 'transactions', 'journal_entries', 'inventory_movements']) assert.equal(now[t], shop[t], t + ' changed')
  }
  test('more than the shelf has', () => refused([[LOW, 3]]))
  test('a stopped product', () => refused([[STOPPED, 1]]))
  test('a product of the website alone', () => refused([[WEB_ONLY, 1]]))
  test('half of the cart: one good line does not carry a bad one', () => refused([[ROSE, 1], [LOW, 3]]))
  test('a total other than the one the cashier read', () => refused([[ROSE, 1]], { expected_total: 1 }))
  test('a coupon that does not exist', () => refused([[ROSE, 1]], { coupon_code: 'NOPE' }))
  test('an empty cart', () => refused([]))
})

describe('once is once', () => {
  test('the same sale sent twice is one sale', async () => {
    const had = await orders(), [all] = await w.shelf(ROSE), a = await sell(cashier, [[ROSE, 1]], { client_uuid: 'again' }), b = await sell(cashier, [[ROSE, 1]], { client_uuid: 'again' })
    assert.equal(a.json.invoice, b.json.invoice); assert.equal(await orders(), had + 1); assert.equal((await w.shelf(ROSE))[0], all - 1)
  })
  test('the same sale sent five times at one moment is one sale', async () => {
    const had = await orders(), r = await Promise.all([1, 2, 3, 4, 5].map(() => sell(cashier, [[ROSE, 1]], { client_uuid: 'burst' })))
    assert.equal(new Set(r.filter((x) => x.status === 200).map((x) => x.json.invoice)).size, 1); assert.equal(await orders(), had + 1)
  })
  test('two tills and the last two pieces: one sells, the other is told', async () => {
    const r = await Promise.all([sell(cashier, [[LOW, 2]]), sell(owner, [[LOW, 2]])])
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 422]); assert.equal((await w.shelf(LOW))[0], 0)
  })
  test('eight sales at one moment: eight numbers, eight pieces', async () => {
    const [all] = await w.shelf(ROSE), r = await Promise.all(Array.from({ length: 8 }, () => sell(cashier, [[ROSE, 1]])))
    assert.deepEqual(r.map((x) => x.status), Array(8).fill(200)); assert.equal(new Set(r.map((x) => x.json.invoice)).size, 8); assert.equal((await w.shelf(ROSE))[0], all - 8)
  })
})

describe('taking it back', () => {
  const net = (entries) => { const s = {}; for (const [, l] of entries) for (const [k, v] of Object.entries(l)) s[k] = ((s[k] ?? 0) + Math.round(Number(v) * 1000)); return Object.fromEntries(Object.entries(s).filter(([, v]) => v)) }
  // Two doors, and two pieces of code behind them: the page of the order and the till
  for (const door of ['/admin/orders', '/pos/orders']) test(`one of four comes back through ${door}: 2.625 leaves the drawer, one piece and its cost return`, async () => {
    const { invoice } = (await sell(owner, [[ROSE, 4]])).json, [all] = await w.shelf(ROSE), item = await w.one('select i.id from order_items i join orders o on o.id = i.order_id where o.number = $1', [invoice])
    const books = await w.booked(async () => { const r = await owner.put(`${door}/${invoice}/items/${item.id}`, { quantity: 3, reason: 'رجّع قطعة', settle: 'refunded', payment_method: 'نقدي' }); assert.ok(r.status < 400, r.text) })
    assert.deepEqual(net(books), { cash: -2625, sales: 2500, tax_payable: 125, cogs: -1100, inventory: 1100 }); assert.equal((await w.shelf(ROSE))[0], all + 1)
    // The record of movements is what the shop reads when a number surprises it
    assert.deepEqual(await w.q('select type, quantity, branch_id from inventory_movements where product_id = $1 order by id desc limit 2', [ROSE]), [{ type: 'تعديل فاتورة', quantity: '+1', branch_id: 1 }, { type: 'بيع', quantity: '-4', branch_id: 1 }])
    assert.equal((await w.one('select total::numeric(12,3)::text t from orders where number = $1', [invoice])).t, '7.875')
  })
  test('a cancelled order leaves the shelf and the books as they were before it', async () => {
    const shelf = (await w.shelf(ROSE))[0]; let invoice
    const books = await w.booked(async () => {
      invoice = (await sell(owner, [[ROSE, 3]])).json.invoice
      await w.q("update orders set status = 'قيد التجهيز' where number = $1", [invoice]) // a finished order is corrected, not cancelled
      await owner.post(`/admin/orders/${invoice}/status`, { status: 'ملغي' })
    })
    assert.equal((await w.one('select status from orders where number = $1', [invoice])).status, 'ملغي'); assert.deepEqual(net(books), {}); assert.equal((await w.shelf(ROSE))[0], shelf)
    const again = await w.booked(() => owner.post(`/admin/orders/${invoice}/status`, { status: 'ملغي' })); assert.deepEqual(again, [], 'cancelled twice'); assert.equal((await w.shelf(ROSE))[0], shelf)
  })
})
test('the books and the shelves are sound after all of it', () => w.sound())
