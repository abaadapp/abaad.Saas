// «مبيعات الفترة» says what was sold; what was returned or cancelled in the period stands under it, and the net under that.
// A cancelled invoice is undone by an entry dated the day of the cancel, so a day in which old invoices were cancelled
// read a negative sale (30.400 + 99.400 − 211.800 = −82.000 on a real day). No entry and no date is touched: only what the card says.
// Tax is off; the rose sells at 2.500. Numbers by hand in the comments.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a')
await w.wholePlan(); await w.vat(1, 0)
const amount = (v) => Number(/-?[\d,]*\.\d+/.exec(String(v ?? '0.0').replace('−', '-'))[0].replace(/,/g, ''))
const page = async (query) => (await owner.get('/admin/dashboard?' + query, { status: 200 })).json.props
// [what the card says was sold, what it says was undone, the net it says] — the two last are null when nothing was undone
const sides = async (query = 'range=today', who = owner) => {
  const card = (await who.get('/admin/dashboard?' + query, { status: 200 })).json.props.stats.find((s) => s.key === 'sales')
  const lines = String(card.hint ?? '').split('\n')
  const said = (word) => { const line = lines.find((x) => x.includes(word)); return line ? amount(line.replace(/[\u2068\u2069\u00A0]/g, ' ')) : null }
  return [amount(card.value), said('مرتجعات وإلغاءات'), said('صافي المبيعات')]
}
const tile = async () => amount((await page('range=today')).statCatalog.find((s) => s.key === 'daily_sales').value)
const profit = async (query) => amount((await page(query)).stats.find((s) => s.key === 'net_profit').value)
const day = (back) => new Date(Date.now() + 4 * 3600e3 - back * 86400e3).toISOString().slice(0, 10)
const yesterday = day(1), since = (d) => `period=custom&from=${d}&to=${today()}`
const sell = async (qty, uuid) => assert.equal((await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty }], payment_method: 'نقدي', client_uuid: uuid }, { headers: { Accept: 'application/json' } })).status, 200)
let customer
// an invoice issued today, then moved to `on` with its entry — as if it had been issued that day
const invoice = async (price, on = null) => {
  customer ??= (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
  await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ product_id: 1, description: 'ورد', quantity: 1, unit_price: price, tax_rate: 0 }] })
  const { id } = await w.one('select id from customer_invoices where business_id = 1 order by id desc limit 1')
  if (on) {
    await w.q('update customer_invoices set issued_at = $2 where id = $1', [id, on])
    await w.q("update journal_entries set entry_date = $2 where business_id = 1 and sourceable_id = $1 and sourceable_type like '%CustomerInvoice'", [id, on])
  }
  return id
}
const cancel = async (id) => { await owner.post(`/admin/customer-invoices/${id}/cancel`, { reason: 'خطأ' }); assert.equal((await w.one('select status from customer_invoices where id = $1', [id])).status, 'ملغاة') }
const entries = () => w.one("select count(*)::int n, coalesce(sum(l.debit), 0)::numeric(12,3)::text d from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = 1 and e.entry_date < $1", [today()])

describe('what was sold, what was undone, and the net', () => {
  let old
  test('nothing undone: the card says the sale and no more — 4 roses 10.000 and an invoice of yesterday 112.400', async () => {
    old = await invoice(112.4, yesterday); await sell(4, 's1')
    assert.deepEqual(await sides(), [10, null, null])
    assert.deepEqual(await sides('period=yesterday'), [112.4, null, null])
    assert.deepEqual(await sides(since(yesterday)), [122.4, null, null])
  })
  test('the invoice of yesterday is cancelled today: today sold 10.000, undone 112.400, net −102.400 — it read −102.400 as the sale', async () => {
    const before = await entries()
    await cancel(old)
    assert.deepEqual(await sides(), [10, 112.4, -102.4])
    assert.equal(await tile(), 10)
    // yesterday keeps what it sold, and the two days together net to the 10.000 that stands
    assert.deepEqual(await sides('period=yesterday'), [112.4, null, null])
    assert.deepEqual(await sides(since(yesterday)), [122.4, 112.4, 10])
    // nothing of yesterday's books moved: the cancel wrote one entry, dated today
    assert.deepEqual(await entries(), before)
    assert.equal((await w.one("select count(*)::int n from journal_entries where business_id = 1 and reverses_id is not null and entry_date = $1", [today()])).n, 1)
  })
  test('an invoice of 20.000 made and cancelled the same day: sold 30.000, undone 132.400, net as before', async () => {
    await cancel(await invoice(20))
    assert.deepEqual(await sides(), [30, 132.4, -102.4])
    assert.equal(await tile(), 30)
  })
  test('a credit note of 3.000 on an invoice of 8.000 is a return: sold 38.000, undone 135.400, net −97.400', async () => {
    const id = await invoice(8)
    await owner.post(`/admin/customer-invoices/${id}/credit-note`, { amount: '3.000', tax_amount: '0', basis: 'discount', reason: 'خصم لاحق', token: 'note-1' })
    assert.equal((await w.one('select count(*)::int n from customer_credit_notes where business_id = 1')).n, 1)
    assert.deepEqual(await sides(), [38, 135.4, -97.4])
  })
  test('every period that holds today says the same three; the net is what the books say', async () => {
    for (const range of ['week', 'month', 'year']) {
      const [sold, undone, net] = await sides('range=' + range)
      // yesterday may fall before the week, the month or the year began: then its 112.400 is not in what was sold
      const start = (await w.one(`select date_trunc($1, $2::date + (case when $1 = 'week' then 1 else 0 end))::date - (case when $1 = 'week' then 1 else 0 end) <= $3::date as inside`, [range, today(), yesterday])).inside
      assert.deepEqual([range, sold, undone, net], [range, start ? 150.4 : 38, 135.4, start ? 15 : -97.4])
    }
    const books = Number((await w.one("select sum(l.credit - l.debit)::numeric(12,3)::text v from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = 1 and e.posted and a.type = 'إيراد' and e.entry_date >= $1", [yesterday])).v)
    assert.deepEqual([books, (await sides(since(yesterday)))[2]], [15, 15])
  })
  // 10.000 − 4 × 1.100 of cost = 5.600 stands; today alone carries the 112.400 of yesterday and reads −106.800: said, not hidden
  test('the profit is the net of the books, in the day and over the two days', async () => {
    assert.deepEqual([await profit('range=today'), await profit(since(yesterday))], [-101.8, 10.6])
  })
  test('the neighbour sold nothing and is told nothing', async () => assert.deepEqual(await sides('range=today', await w.as('admin_b')), [0, null, null]))
  test('the books are sound', () => w.sound())
})
