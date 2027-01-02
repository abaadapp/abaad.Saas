// What is sold, what is undone and the net are one thing on the cards, the chart, the reports and the owner's alerts, whatever
// door the sale came through: the till, the website, an invoice. A sale that is undone later keeps its own day as it was, and
// the day of the undoing gives back both its price and its cost. Nothing is invented for a product without a cost and nothing
// is posted for an unpaid expense: the card says so. Tax is off; the rose sells at 2.500 and costs 1.100. Numbers by hand.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), S = '/s/flowers'
await w.wholePlan(); await w.vat(1, 0)
await w.q("update businesses set site_slug = 'flowers', storefront_theme = 'ribbon', tier = 'gold' where id = 1")
for (const [k, v] of Object.entries({ store_on: '1', store_pay_cod: '1', store_delivery_fee: '0', store_delivery_slots: '9 ص – 12 م' })) await w.q('insert into settings (business_id, key, value, created_at, updated_at) values (1, $1, $2, now(), now())', [k, v])
const amount = (v) => Number(/-?[\d,]*\.\d+/.exec(String(v ?? '0.0').replace('−', '-'))[0].replace(/,/g, ''))
const plain = (s) => String(s ?? '').replace(/[\u2068\u2069]/g, '').replace(/\u00A0/g, ' ')
const stats = async (query, who = owner) => (await who.get('/admin/dashboard?' + query, { status: 200 })).json.props
const card = async (key, query, who) => (await stats(query, who)).stats.find((s) => s.key === key)
const said = (c, word) => { const line = plain(c.hint).split('\n').find((x) => x.includes(word)); return line ? amount(line) : null }
// [sold, undone, net] of the sales card, and the profit beside it
const day = async (query = 'range=today') => { const c = await card('sales', query); return [amount(c.value), said(c, 'مرتجعات وإلغاءات'), said(c, 'صافي المبيعات'), amount((await card('net_profit', query)).value)] }
const back = (n) => new Date(Date.now() + 4 * 3600e3 - n * 86400e3).toISOString().slice(0, 10)
const yesterday = back(1), both = `period=custom&from=${yesterday}&to=${today()}`
const sell = async (items, uuid) => { const r = await owner.post('/pos/checkout', { items, payment_method: 'نقدي', client_uuid: uuid }, { headers: { Accept: 'application/json' } }); assert.equal(r.status, 200); return w.one('select id, number from orders where business_id = 1 order by id desc limit 1') }
// the order and its entries as they would stand had it been sold yesterday
const sinceYesterday = async (id) => {
  await w.q("update orders set ordered_at = ordered_at - interval '1 day', created_at = created_at - interval '1 day' where id = $1", [id])
  await w.q("update journal_entries set entry_date = $2 where business_id = 1 and sourceable_id = $1 and sourceable_type like '%Order'", [id, yesterday])
}
const cancel = async (o) => {
  await w.q("update orders set status = 'قيد التجهيز' where id = $1", [o.id])
  const r = await owner.post(`/admin/orders/${o.number}/status`, { status: 'ملغي' }); assert.ok(r.status < 400, r.text)
  assert.equal((await w.one('select status from orders where id = $1', [o.id])).status, 'ملغي')
}

describe('a sale undone on a later day, through every door', () => {
  // 2 roses: 5.000 sold, 2.200 of cost, 2.800 earned yesterday. Cancelled today: yesterday stays, today gives 5.000 back and takes 2.200 back
  test('a sale of the till of yesterday is cancelled today: today −5.000 of sale and −2.800 of profit, not −5.000', async () => {
    const o = await sell([{ id: 1, name: 'x', qty: 2 }], 'c1'); await sinceYesterday(o.id)
    assert.deepEqual(await day('period=yesterday'), [5, null, null, 2.8])
    await cancel(o)
    assert.deepEqual(await day('period=yesterday'), [5, null, null, 2.8])
    assert.deepEqual(await day(), [0, 5, -5, -2.8])
    assert.deepEqual(await day(both), [5, 5, 0, 0])
  })
  // the same from the website, paid at the door: 5.000 more on each side
  test('an order of the website of yesterday is cancelled today: sold 10.000 yesterday, undone 10.000 today', async () => {
    const go = w.visitor(); await go(S)
    const r = await go(`${S}/checkout`, { items: [{ id: 1, qty: 2 }], name: 'Mona Said', phone: '91110001', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: back(-1), pay: 'cod' })
    assert.ok(r.status < 400, r.text)
    const o = await w.one("select id, number, total::text from orders where business_id = 1 and channel = 'website' order by id desc limit 1"); assert.equal(o.total, '5.000')
    await sinceYesterday(o.id); await cancel(o)
    assert.deepEqual(await day('period=yesterday'), [10, null, null, 5.6])
    assert.deepEqual(await day(), [0, 10, -10, -5.6])
    assert.deepEqual(await day(both), [10, 10, 0, 0])
  })
  // 4 roses 10.000; one comes back: the sale is undone and written again at 7.500 — sold 10.000, returned 2.500, 3 × 1.400 earned
  test('one rose of four comes back the same day: sold 10.000, undone 12.500 with the two above, net −2.500, profit −1.400', async () => {
    const o = await sell([{ id: 1, name: 'x', qty: 4 }], 'c2'), item = await w.one('select id from order_items where order_id = $1', [o.id])
    const r = await owner.put(`/admin/orders/${o.number}/items/${item.id}`, { quantity: 3, reason: 'رجّع قطعة', settle: 'refunded', payment_method: 'نقدي' }); assert.ok(r.status < 400, r.text)
    assert.deepEqual(await day(), [10, 12.5, -2.5, -1.4])
  })
  test('the report, its chart, the tile of today and the owner’s alert say the same', async () => {
    const p = (await owner.get('/admin/reports/sales?range=today', { status: 200 })).json.props
    assert.deepEqual([p.summary.gross_sales, p.summary.returns, p.summary.sales, p.summary.profit], [10, 12.5, -2.5, -1.4])
    assert.equal(p.salesSeries.data.reduce((s, v) => s + (v ?? 0), 0), 10)
    const board = await stats('range=today')
    assert.equal(amount(board.statCatalog.find((s) => s.key === 'daily_sales').value), 10)
    assert.equal(board.salesSeries.data.reduce((s, v) => s + (v ?? 0), 0), 10)
    const profit = (await owner.get('/admin/reports/profit?range=today', { status: 200 })).json.props, sum = profit.totals ?? profit.summary
    assert.deepEqual([sum.gross_sales, sum.returns, sum.sales, sum.net_profit], [10, 12.5, -2.5, -1.4])
    for (const [name, operator] of [['above', '>'], ['below', '<']]) await w.q("insert into custom_alerts (business_id, type, section, metric, operator, threshold, message, active, created_at, updated_at) values (1, 'condition', 'finance', 'daily_sales', $1, 9, $2, true, now(), now())", [operator, 'alert-' + name])
    const feed = await owner.get('/admin/notifications/feed', { status: 200 })
    assert.deepEqual(['above', 'below'].filter((m) => feed.text.includes('alert-' + m)), ['above'])
    // and the line of the bell for today: what was sold, and the profit after the cost given back
    const figures = feed.json.items.find((n) => n.key.startsWith('daily-')).text.replace(/−/g, '-').match(/-?[\d,]*\.\d+/g).map(Number)
    assert.deepEqual([figures[0], figures.at(-1)], [10, -1.4])
  })
})

describe('what the profit does not hold is said, not made up', () => {
  test('the profit of today says that 10.000 of it undoes sales of an earlier day', async () => {
    const c = await card('net_profit', 'range=today')
    assert.equal(said(c, 'فترات سابقة'), 10)
    assert.equal(said(await card('net_profit', both), 'فترات سابقة'), null)
  })
  // the ribbon sells at 0.335 and its card is given no cost: the profit grows by 0.335 whole, and the card says which sale has no cost
  test('a product without a cost: 0.335 is sold, no cost is invented, and the card names it', async () => {
    await w.q('update products set cost = 0 where id = 2'); await sell([{ id: 2, name: 'y', qty: 1 }], 'c3')
    const c = await card('net_profit', 'range=today')
    assert.deepEqual([amount(c.value), said(c, 'بلا تكلفة')], [-1.065, 0.335])
    assert.match(plain(c.hint), /1 بندًا/)
    assert.equal((await w.one('select cost::text from products where id = 2')).cost, '0.000')
  })
  // salaries written on the expenses page and not paid: 465.000 with no entry. Nothing is posted for them; both cards say so
  test('an unpaid salary of 465.000 is in no card, and both say it is waiting', async () => {
    await w.q("insert into expenses (business_id, type, amount, method, spent_at, status, created_at, updated_at) values (1, 'رواتب', 465, 'نقدي', $1, 'غير مدفوع', now(), now())", [today()])
    const spent = await card('expenses', 'range=today'), profit = await card('net_profit', 'range=today')
    assert.deepEqual([amount(spent.value), said(spent, 'غير مرحَّل'), amount(profit.value), said(profit, 'غير مرحَّلة')], [0, 465, -1.065, 465])
    assert.equal((await w.one("select count(*)::int n from journal_entries where business_id = 1 and sourceable_type like '%Expense'")).n, 0)
    // paid and posted, it is an expense and the note goes
    await owner.post('/admin/expenses', { type: 'تسويق', amount: '3.000', method: 'نقدي', spent_at: today() })
    assert.deepEqual([amount((await card('expenses', 'range=today')).value), said(await card('expenses', 'range=today'), 'غير مرحَّل')], [3, 465])
  })
  test('in English the same lines are English', async () => {
    await w.q("update users set locale = 'en' where business_id = 1")
    const en = await w.as('admin_a'), sales = plain((await card('sales', 'range=today', en)).hint), profit = plain((await card('net_profit', 'range=today', en)).hint), spent = plain((await card('expenses', 'range=today', en)).hint)
    assert.match(sales, /Returns and cancellations: .*12\.500/); assert.match(sales, /Net sales: /)
    assert.match(profit, /earlier periods/); assert.match(profit, /no recorded cost/); assert.match(profit, /unposted expenses/i); assert.match(spent, /Not posted/)
    assert.doesNotMatch(sales + profit + spent, /[\u0600-\u06FF]{3,}/)
    await w.q("update users set locale = null where business_id = 1")
  })
  test('the neighbour is told nothing of it', async () => {
    const b = await w.as('admin_b'), c = await card('net_profit', 'range=today', b)
    assert.deepEqual([amount((await card('sales', 'range=today', b)).value), c.hint ?? null], [0, null])
  })
  test('the books are sound', () => w.sound())
})
