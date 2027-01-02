// The same sale read through a channel, through a branch and by the way it was paid says the same as the whole shop:
// the channels and the invoices together are the shop, the branches likewise, and the ways of payment add up to what was sold.
// And an order of the website paid by card and given back later: Paymob is a stand-in on this machine, no money moves.
// Shop 1: tax off, the rose sells at 2.500 and costs 1.100. Shop 2: tax 5%, delivery 1.500. Numbers by hand.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 }), KEY = 'the-shops-own-key'
await w.wholePlan(); await w.vat(1, 0); await w.vat(2, 5)
for (const shop of [1, 2]) {
  await w.q("update businesses set site_slug = $2, storefront_theme = 'ribbon', tier = 'gold' where id = $1", [shop, 'flowers' + shop])
  for (const [k, v] of Object.entries({ store_on: '1', store_pay_cod: '1', store_delivery_fee: shop === 1 ? '0' : '1.500', store_delivery_slots: '9 ص – 12 م' })) await w.q('insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, now(), now())', [shop, k, v])
}
await w.q("insert into payment_gateways (business_id, provider, public_key, secret_key, hmac_secret, api_key, card_integration_id, mode, active, created_at, updated_at) values (2, 'paymob', 'pk', $1, $2, $3, '4569876', 'live', true, now(), now())", ['sk', KEY, 'ak'].map(w.sealed))
// the rose of shop 2 stands on the shelf of its first branch, as the other files of the website put it
await w.q("update products set quantity = 500 where id = 11"); await w.q('insert into branch_stocks (business_id, branch_id, product_id, quantity, created_at, updated_at) select 2, 3, 11, 0, now(), now() where not exists (select 1 from branch_stocks where product_id = 11 and branch_id = 3)'); await w.q('update branch_stocks set quantity = 500 where product_id = 11 and branch_id = 3')
const amount = (v) => Number(/-?[\d,]*\.\d+/.exec(String(v ?? '0.0').replace('−', '-'))[0].replace(/,/g, ''))
const plain = (s) => String(s ?? '').replace(/[\u2068\u2069]/g, '').replace(/\u00A0/g, ' ')
const said = (c, word) => { const line = plain(c.hint).split('\n').find((x) => x.includes(word)); return line ? amount(line) : null }
const board = async (who, query = 'range=today') => {
  const p = (await who.get('/admin/dashboard?' + query, { status: 200 })).json.props, card = (k) => p.stats.find((s) => s.key === k), sales = card('sales')
  return { sides: [amount(sales.value), said(sales, 'مرتجعات وإلغاءات'), said(sales, 'صافي المبيعات')], profit: amount(card('net_profit').value), paid: p.paymentDistribution.series.reduce((s, v) => s + v, 0), slices: Object.fromEntries(p.paymentDistribution.labels.map((l, i) => [l, p.paymentDistribution.series[i]])), chart: p.salesSeries.data.reduce((s, v) => s + (v ?? 0), 0) }
}
const report = async (who, query) => {
  const p = (await who.get('/admin/reports/sales?range=today' + query, { status: 200 })).json.props
  return { sides: [p.summary.gross_sales, p.summary.returns, p.summary.sales], profit: p.summary.profit, paid: Math.round(p.paymentDistribution.series.reduce((s, v) => s + v, 0) * 1000) / 1000, chart: p.salesSeries.data.reduce((s, v) => s + (v ?? 0), 0) }
}
const back = (n) => new Date(Date.now() + 4 * 3600e3 - n * 86400e3).toISOString().slice(0, 10)
const cancel = async (who, o) => { const r = await who.post(`/admin/orders/${o.number}/status`, { status: 'ملغي' }); assert.ok(r.status < 400, r.text); assert.equal((await w.one('select status from orders where id = $1', [o.id])).status, 'ملغي') }
const last = (shop) => w.one('select id, number, branch_id, channel, payment_method, total::text from orders where business_id = $1 order by id desc limit 1', [shop])

describe('one shop read whole, by channel, by branch and by payment', () => {
  let all, first, second
  test('the day: 10.000 in cash at the first branch, 5.000 by card at the second and cancelled, 5.000 on the website, an invoice of 8.000', async () => {
    all = await w.as('admin_a'); first = await w.as('admin_a'); second = await w.as('admin_a')
    await first.get('/admin/branch/1/switch'); await second.get('/admin/branch/2/switch')
    const sell = async (who, qty, method, uuid) => { const r = await who.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty }], payment_method: method, client_uuid: uuid }, { headers: { Accept: 'application/json' } }); assert.equal(r.status, 200, r.text); return last(1) }
    assert.equal((await sell(first, 4, 'نقدي', 'b1')).branch_id, 1)
    await w.q('insert into branch_stocks (business_id, branch_id, product_id, quantity, created_at, updated_at) select 1, 2, 1, 50, now(), now() where not exists (select 1 from branch_stocks where product_id = 1 and branch_id = 2)'); await w.q('update branch_stocks set quantity = 50 where product_id = 1 and branch_id = 2'); await w.q('update products set quantity = (select sum(quantity) from branch_stocks where product_id = 1) where id = 1')
    const carded = await sell(second, 2, 'بطاقة', 'b2'); assert.equal(carded.branch_id, 2)
    const go = w.visitor(); await go('/s/flowers1')
    const r = await go('/s/flowers1/checkout', { items: [{ id: 1, qty: 2 }], name: 'Mona Said', phone: '91110001', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: back(-1), pay: 'cod' }); assert.ok(r.status < 400, r.text)
    const web = await last(1); assert.deepEqual([web.channel, web.branch_id, web.payment_method, web.total], ['website', 1, 'نقدي', '5.000'])
    const customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
    await all.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ product_id: 1, description: 'ورد', quantity: 1, unit_price: 8, tax_rate: 0 }] })
    await w.q("update orders set status = 'قيد التجهيز' where id = $1", [carded.id]); await cancel(second, carded)
  })
  // sold 10 + 5 + 5 + 8 = 28.000; the card sale of 5.000 undone; net 23.000. Cost: 4 + 2 roses stand = 6.600; profit 16.400
  test('the whole shop: sold 28.000, undone 5.000, net 23.000, profit 16.400 — on the card, its chart, its payments and the report', async () => {
    const whole = { sides: [28, 5, 23], profit: 16.4, paid: 28, chart: 28 }
    const b = await board(all); assert.deepEqual({ sides: b.sides, profit: b.profit, paid: b.paid, chart: b.chart }, whole)
    assert.deepEqual(await report(all, ''), whole)
    // the ways it was paid are what was sold: cash 10 + 5 of the website at the door, the card 5 that was sold before it was undone, the invoice 8
    assert.deepEqual(b.slices, { 'نقدي': 15, 'فواتير العملاء': 8, 'بطاقة (فيزا)': 5 })
  })
  test('the file of the profit report names them as the screen does: total 28.000, returns 5.000, net 23.000', async () => {
    const r = await fetch(`${w.base}/admin/reports/profit/export/csv?range=today&expected_business_id=1`, { redirect: 'manual', headers: { Cookie: all.cookie() } }); assert.equal(r.status, 200)
    const lines = (await r.text()).split(/\r?\n/), value = (label) => { const row = lines.find((x) => x.replace(/^\uFEFF/, '').replace(/"/g, '').startsWith(label + ',')); return row ? amount(row.slice(row.indexOf(',') + 1)) : null }
    assert.deepEqual([value('إجمالي المبيعات'), value('مرتجعات وإلغاءات'), value('صافي المبيعات')], [28, 5, 23])
  })
  // the till: 10 + 5 sold, 5 undone, 10 net, 4 roses of cost → 5.600. The website: 5 sold, 2 roses of cost → 2.800. The invoice has no channel
  test('by channel: the till 15.000 / 5.000 / 10.000 and 5.600; the website 5.000 / 0 / 5.000 and 2.800; with the invoice of 8.000 they are the shop', async () => {
    const pos = await report(all, '&channel=pos'), web = await report(all, '&channel=website')
    assert.deepEqual(pos, { sides: [15, 5, 10], profit: 5.6, paid: 15, chart: 15 })
    assert.deepEqual(web, { sides: [5, 0, 5], profit: 2.8, paid: 5, chart: 5 })
    assert.deepEqual([0, 1, 2].map((i) => pos.sides[i] + web.sides[i] + [8, 0, 8][i]), [28, 5, 23])
  })
  // the first branch: the till's 10 and the website's 5, 6 roses of cost → 8.400. The second: sold 5 and undone 5, its cost given back → 0
  test('by branch: the first 15.000 and 8.400; the second sold 5.000, undone 5.000, profit 0; with the invoice they are the shop', async () => {
    const a = await board(first), b = await board(second)
    assert.deepEqual([a.sides, a.profit, a.paid, a.chart], [[15, null, null], 8.4, 15, 15])
    assert.deepEqual([b.sides, b.profit, b.paid, b.chart], [[5, 5, 0], 0, 5, 5])
    assert.equal(a.sides[0] + b.sides[0] + 8, 28)
  })
  test('the books of shop 1 are sound', () => w.sound())
})

describe('an order of the website paid by card, given back on a later day', () => {
  // two roses 5.000 + 0.250 of tax + 1.500 of delivery = 6.750 through Paymob; 6.500 is revenue, 2.200 the cost: 4.300 earned
  test('paid yesterday and cancelled today: yesterday keeps 6.750 and 4.300; today undoes 6.750 and gives 4.300 back; Paymob holds nothing', async () => {
    const owner = await w.as('admin_b'), rose = (await w.one("select id from products where business_id = 2 and sku = 'T3-ROSE'")).id, yesterday = back(1)
    w.outside.rules = [{ url: '/v1/intention', answer: { status: 201, json: { client_secret: 'cs', intention_order_id: 7 } } }]; await w.calm()
    const go = w.visitor(); await go('/s/flowers2')
    const r = await go('/s/flowers2/checkout', { items: [{ id: rose, qty: 2 }], name: 'Mona Said', phone: '91110002', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: back(-1), pay: 'card' }); assert.equal(r.json?.ok, true, r.text)
    const intent = await w.one('select id, reference from store_payment_intents order by id desc limit 1')
    await w.paymob(KEY, { id: 1001, amount_cents: 6750, order: { id: 7, merchant_order_id: intent.reference } })
    const o = await last(2); assert.deepEqual([o.channel, o.payment_method, o.total], ['website', 'بطاقة', '6.750'])
    const clearing = async () => (await w.one("select coalesce(sum(l.debit - l.credit), 0)::numeric(12,3)::text n from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 2 and a.system_key = 'paymob_clearing'")).n
    assert.equal(await clearing(), '6.750')
    await w.q("update orders set ordered_at = ordered_at - interval '1 day', created_at = created_at - interval '1 day' where id = $1", [o.id])
    await w.q("update journal_entries set entry_date = $2 where business_id = 2 and sourceable_id = $1 and sourceable_type like '%Order'", [o.id, yesterday])
    const before = await board(owner, 'period=yesterday'); assert.deepEqual([before.sides, before.profit, before.slices], [[6.75, null, null], 4.3, { 'بطاقة (فيزا)': 6.75 }])
    await w.q("update orders set status = 'قيد التجهيز' where id = $1", [o.id]); await cancel(owner, o)
    const was = await board(owner, 'period=yesterday'), now = await board(owner)
    assert.deepEqual([was.sides, was.profit, was.paid], [[6.75, null, null], 4.3, 6.75])
    assert.deepEqual([now.sides, now.profit, now.paid], [[0, 6.75, -6.75], -4.3, 0])
    assert.equal(await clearing(), '0.000')
    // nothing left this machine but what the stand-in answered
    assert.ok(w.outside.calls.every((c) => /intention|paymob|refund/i.test(c.url)), JSON.stringify(w.outside.calls.map((c) => c.url)))
  })
  test('the books of both shops are sound', () => w.sound())
})
