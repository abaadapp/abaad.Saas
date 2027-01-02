// A sale that is corrected is read with its correction: what was added is a sale, what was taken off is a return, and the day of the sale
// stays as it was. The letter of the day, the bell, the files and the doors say what the cards say; a posted expense is not called unposted.
// Tax is off; the rose sells at 2.500 and costs 1.100. Numbers by hand.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), ok = { headers: { Accept: 'application/json' } }
await w.wholePlan(); await w.vat(1, 0); await w.q("update businesses set email = 'shop1@poc.test' where id = 1")
const amount = (v) => Number(/-?[\d,]*\.\d+/.exec(String(v ?? '0.0').replace('−', '-'))[0].replace(/,/g, ''))
const plain = (s) => String(s ?? '').replace(/[\u2068\u2069]/g, '').replace(/\u00A0/g, ' ')
const props = async (path, who = owner) => (await who.get(path, { status: 200 })).json.props
const card = async (key, query) => (await props('/admin/dashboard?' + query)).stats.find((s) => s.key === key)
const said = (c, word) => { const line = plain(c.hint).split('\n').find((x) => x.includes(word)); return line ? amount(line) : null }
const day = async (query = 'range=today') => { const c = await card('sales', query); return [amount(c.value), said(c, 'مرتجعات وإلغاءات'), said(c, 'صافي المبيعات')] }
const back = (n) => new Date(Date.now() + 4 * 3600e3 - n * 86400e3).toISOString().slice(0, 10)
const yesterday = back(1), both = `period=custom&from=${yesterday}&to=${today()}`
const sell = async (qty, uuid, more = {}) => { const r = await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty }], payment_method: 'نقدي', client_uuid: uuid, ...more }, ok); assert.equal(r.status, 200, r.text); return w.one('select id, number from orders where business_id = 1 order by id desc limit 1') }
const correct = async (o, quantity) => { const { id } = await w.one('select id from order_items where order_id = $1', [o.id]), r = await owner.put(`/admin/orders/${o.number}/items/${id}`, { quantity, reason: 'تصحيح', settle: 'refunded', payment_method: 'نقدي' }); assert.ok(r.status < 400, r.text) }
const sinceYesterday = async (id) => {
  await w.q("update orders set ordered_at = ordered_at - interval '1 day', created_at = created_at - interval '1 day' where id = $1", [id])
  await w.q("update journal_entries set entry_date = $2 where business_id = 1 and sourceable_id = $1 and sourceable_type like '%Order'", [id, yesterday])
}
const register = async (path = '', query = 'range=today') => { const t = (await props(`/admin/customer-invoices/sales${path}?${query}`)).totals; return { whole: [t.sales, t.returns, t.net_sales], by: Object.fromEntries(Object.entries(t.by_source).map(([k, v]) => [k, v.sales])) } }
const report = async (name, query = 'range=today') => { const s = (await props(`/admin/reports/${name}?${query}`)).summary; return [s.gross_sales, s.returns, s.sales] }
const letter = async () => { const r = await w.command(today() + ' 23:55:00', 'report:daily-summary'); assert.equal(r.code, 0, r.out); return r.mail.find((m) => m.to === 'shop1@poc.test')?.html ?? '' }
const bell = async () => plain((await owner.get('/admin/notifications/feed', { status: 200 })).json.items.find((n) => n.key.startsWith('daily-')).text)

describe('one rose becomes three on the day it was sold', () => {
  test('sold 7.500 and nothing undone — on the card, its chart, its payments, the register, the reports, the bell and the letter', async () => {
    const o = await sell(1, 'up'); await correct(o, 3)
    assert.deepEqual(await day(), [7.5, null, null])
    const board = await props('/admin/dashboard?range=today')
    assert.equal(board.salesSeries.data.reduce((s, v) => s + (v ?? 0), 0), 7.5); assert.deepEqual(board.paymentDistribution.series, [7.5])
    assert.equal(amount(board.statCatalog.find((s) => s.key === 'daily_sales').value), 7.5)
    assert.deepEqual(await register(), { whole: [7.5, 0, 7.5], by: { pos: 7.5, website: 0, invoice: 0, unknown: 0 } })
    assert.deepEqual(await report('sales'), [7.5, 0, 7.5]); assert.deepEqual(await report('profit'), [7.5, 0, 7.5])
    assert.ok((await bell()).includes('7.500'), await bell()); assert.ok((await letter()).includes('7.500'))
  })
  test('then three become two: 2.500 came back; the day sold 7.500 and keeps 5.000', async () => {
    await correct(await w.one('select id, number from orders where business_id = 1 order by id desc limit 1'), 2)
    assert.deepEqual(await day(), [7.5, 2.5, 5]); assert.deepEqual((await register()).whole, [7.5, 2.5, 5])
  })
})

describe('four roses of yesterday', () => {
  // a correction belongs to the day of the sale: nothing written today can change what yesterday sold (the whole reading leans on it)
  test('cannot be corrected today: yesterday sold 10.000, and today is as it was', async () => {
    const o = await sell(4, 'old'); await sinceYesterday(o.id); await correct(o, 3)
    assert.equal((await w.one('select total::text from orders where id = $1', [o.id])).total, '10.000')
    assert.deepEqual(await day('period=yesterday'), [10, null, null]); assert.deepEqual(await day(), [7.5, 2.5, 5]); assert.deepEqual(await day(both), [17.5, 2.5, 15])
    for (const name of ['sales', 'profit']) { assert.deepEqual(await report(name, 'period=yesterday'), [10, 0, 10], name); assert.deepEqual(await report(name, both), [17.5, 2.5, 15], name) }
    const rows = (await props('/admin/reports/profit?' + both)).rows.filter((r) => r.sales); assert.deepEqual(rows.map((r) => r.sales).sort((a, b) => a - b), [5, 10])
  })
  test('the neighbour sees none of it, and the books are sound', async () => {
    const other = await w.as('admin_b'); assert.equal(amount((await props('/admin/dashboard?range=today', other)).stats.find((s) => s.key === 'sales').value), 0); await w.sound()
  })
})

describe('what is told beside the numbers', () => {
  test('5.000 out of the drawer is posted: no card says that it is not', async () => {
    const r = await owner.post('/pos/movements', { kind: 'expense', amount: '5', description: 'ماء', client_uuid: 'm1' }, ok); assert.ok(r.status < 400, r.text)
    const e = await card('total_expenses', 'range=today') ?? (await props('/admin/dashboard?range=today')).stats.find((s) => /مصروف/.test(s.label)); assert.equal(amount(e.value), 5); assert.doesNotMatch(plain(e.hint), /غير مرحَّل/)
    assert.doesNotMatch(plain((await card('net_profit', 'range=today')).hint), /غير مرحَّلة/)
  })
  test('46.000 of other income is no sale in the letter and the bell; undone on a later day, it is no returned sale', async () => {
    const acc = async (key) => (await w.one('select id from accounts where business_id = 1 and system_key = $1', [key])).id, sent = (await letter()).replace(/[^\d.]+/g, ' ')
    const write = async (number, date, reverses, debit, credit) => { const { id } = await w.one("insert into journal_entries (business_id, number, entry_date, description, source, posted, reverses_id, created_at, updated_at) values (1, $1, $2, 'خصومات المسيرة', 'رواتب', true, $3, now(), now()) returning id", [number, date, reverses]); await w.q('insert into journal_lines (journal_entry_id, account_id, debit, credit) values ($1, $2, 46, 0), ($1, $3, 0, 46)', [id, await acc(debit), await acc(credit)]); return id }
    const first = await write('T-1', today(), null, 'cash', 'other_income')
    assert.deepEqual(await day(), [7.5, 2.5, 5]); const now = await letter(); assert.ok(now.includes('7.500')); assert.ok(!now.includes('53.500')); assert.ok(sent.includes('7.500')); assert.ok(!(await bell()).includes('53.500'))
    await w.q('update journal_entries set entry_date = $2 where id = $1', [first, yesterday]); await write('T-2', today(), first, 'other_income', 'cash')
    assert.equal(said(await card('net_profit', 'range=today'), 'فترات سابقة'), null)
  })
  test('the CSV of the sales report carries what its screen carries, under the same names (the paper and Excel: sales-papers)', async () => {
    const r = await fetch(`${w.base}/admin/export/reports?range=today&expected_business_id=1`, { redirect: 'manual', headers: { Cookie: owner.cookie() } }); assert.equal(r.status, 200)
    const lines = (await r.text()).split(/\r?\n/).map((x) => x.replace(/"/g, '').split(',')), value = (label) => { const row = lines.find((x) => x[0] === label); return row ? Number(row[1]) : null }
    assert.deepEqual(['إجمالي المبيعات', 'مرتجعات وإلغاءات', 'صافي المبيعات'].map(value), [7.5, 2.5, 5])
  })
})

describe('a credit note on an invoice that covers a sale of the till', () => {
  // four roses on account: 10.000 through the till, covered by an invoice; a note of 3.000 is a return of the till's sale
  test('the till sold 10.000 more and 3.000 of it came back; the door of invoices sold nothing and owes nothing', async () => {
    const customer = (await w.one("insert into customers (business_id, name, phone, allow_credit_sales, credit_limit, created_at, updated_at) values (1, 'زبون', '96890000001', true, 1000, now(), now()) returning id")).id
    const o = await sell(4, 'acc', { credit: true, customer_id: customer, customer_language: 'ar' }), cover = await w.one('select customer_invoice_id as id from customer_invoice_orders where order_id = $1', [o.id]); assert.ok(cover, 'no covering invoice')
    const was = await register('', 'range=today&source=pos'), r = await owner.post(`/admin/customer-invoices/${cover.id}/credit-note`, { amount: '3.000', tax_amount: '0', basis: 'discount', reason: 'خصم لاحق', token: 'note-1' }); assert.ok(r.status < 400, r.text)
    assert.equal((await w.one('select count(*)::int n from customer_credit_notes')).n, 1, r.text.slice(0, 300))
    assert.deepEqual(was.whole, [17.5, 2.5, 15]); assert.deepEqual((await register('', 'range=today&source=pos')).whole, [17.5, 5.5, 12])
    const all = await register(); assert.deepEqual(all, { whole: [17.5, 5.5, 12], by: { pos: 17.5, website: 0, invoice: 0, unknown: 0 } }); assert.deepEqual((await register('', 'range=today&source=invoice')).whole, [0, 0, 0])
    assert.deepEqual(await report('sales', 'range=today&channel=pos'), [17.5, 5.5, 12])
  })
  test('the books are sound', () => w.sound())
})

describe('what the books do not hold, or hold otherwise', () => {
  const acc = async (key) => (await w.one('select id from accounts where business_id = 1 and system_key = $1', [key])).id
  const money = async () => { const p = await props('/admin/dashboard?range=today'); return [await day(), (await register()).whole, await report('sales'), Math.round(p.paymentDistribution.series.reduce((a, b) => a + b, 0) * 1000) / 1000] }
  // the day is closed: the till completes the sale and the books refuse it. One rose more, 2.500
  test('a sale that the books refused is a sale on every screen, and the profit says that it waits', async () => {
    await w.q("insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', $1, now(), now())", [today()])
    const o = await sell(1, 'closed'); await w.q("delete from settings where business_id = 1 and key = 'books_closed_through'")
    assert.equal((await w.one("select count(*)::int n from journal_entries where sourceable_id = $1 and sourceable_type like '%Order'", [o.id])).n, 0)
    assert.deepEqual(await money(), [[20, 5.5, 14.5], [20, 5.5, 14.5], [20, 5.5, 14.5], 20]); assert.deepEqual(await report('profit'), [20, 5.5, 14.5]); assert.deepEqual(await report('sales', 'range=today&channel=pos'), [20, 5.5, 14.5])
    assert.equal(said(await card('net_profit', 'range=today'), 'لم تُرحَّل'), 2.5); assert.ok((await letter()).includes('20.000')); assert.ok((await bell()).includes('20.000'))
  })
  test('posted by the night, it is counted once and waits no more', async () => {
    assert.equal((await w.command(today() + ' 23:58:00', 'finance:post-missing-sales')).code, 0)
    assert.deepEqual(await money(), [[20, 5.5, 14.5], [20, 5.5, 14.5], [20, 5.5, 14.5], 20]); assert.equal(said(await card('net_profit', 'range=today'), 'لم تُرحَّل'), null)
  })
  test('a return of 4.000 written by hand in the journal is a return; reversed there, it is as if it had not been', async () => {
    const r = await owner.post('/admin/finance/journal', { entry_date: today(), date: today(), description: 'مرتجع', memo: 'مرتجع', lines: [{ account_id: await acc('sales_returns'), debit: '4.000', credit: '0' }, { account_id: await acc('cash'), debit: '0', credit: '4.000' }] }); assert.ok(r.status < 400, r.text)
    const entry = await w.one("select id from journal_entries where business_id = 1 and description = 'مرتجع' order by id desc limit 1")
    assert.deepEqual(await money(), [[20, 9.5, 10.5], [20, 9.5, 10.5], [20, 9.5, 10.5], 20])
    const back = await owner.post(`/admin/finance/journal/${entry.id}/reverse`, { reason: 'خطأ' }); assert.ok(back.status < 400, back.text); assert.equal((await w.one('select count(*)::int n from journal_entries where reverses_id = $1', [entry.id])).n, 1)
    assert.deepEqual(await money(), [[20, 5.5, 14.5], [20, 5.5, 14.5], [20, 5.5, 14.5], 20])
  })
  test('a shop whose sales were posted by the month in one entry: its orders are read, not the entry, each on its day and by its door', async () => {
    const was = await money()
    const order = await w.one("select id from orders where business_id = 1 order by id desc limit 1"); await w.q("delete from journal_lines where journal_entry_id in (select id from journal_entries where sourceable_id = $1 and sourceable_type like '%Order')", [order.id]); await w.q("delete from journal_entries where sourceable_id = $1 and sourceable_type like '%Order'", [order.id])
    const { id } = await w.one("insert into journal_entries (business_id, number, entry_date, description, source, posted, created_at, updated_at) values (1, 'M-1', $1, 'مبيعات الشهر', 'مبيعات', true, now(), now()) returning id", [today()]); await w.q('insert into journal_lines (journal_entry_id, account_id, debit, credit) values ($1, $2, 2.5, 0), ($1, $3, 0, 2.5)', [id, await acc('cash'), await acc('sales')])
    assert.deepEqual(await money(), was); assert.deepEqual(await report('sales', 'range=today&channel=pos'), [20, 5.5, 14.5]); assert.equal(said(await card('net_profit', 'range=today'), 'لم تُرحَّل'), null)
  })
  test('a month posted in one entry whose orders are not here stays in sales by its entry', async () => {
    const then = back(70), { id } = await w.one("insert into journal_entries (business_id, number, entry_date, description, source, posted, created_at, updated_at) values (1, 'M-0', $1, 'مبيعات الشهر', 'مبيعات', true, now(), now()) returning id", [then]); await w.q('insert into journal_lines (journal_entry_id, account_id, debit, credit) values ($1, $2, 100, 0), ($1, $3, 0, 100)', [id, await acc('cash'), await acc('sales')])
    for (const name of ['sales', 'profit']) assert.deepEqual(await report(name, `period=custom&from=${then}&to=${then}`), [100, 0, 100], name); assert.deepEqual(await day(), [20, 5.5, 14.5])
  })
  // tax 5% is added: a rose refused by the books is 2.625, 0.125 of it tax, 1.100 its cost: 1.400 earned, not 1.525
  test('the tax of a sale that waits is not profit of its channel', async () => {
    await w.vat(1, 5); const read = async () => (await props('/admin/reports/sales?range=today&channel=pos')).summary, was = await read()
    await w.q("insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', $1, now(), now())", [today()]); await sell(1, 'taxed'); await w.q("delete from settings where business_id = 1 and key = 'books_closed_through'")
    const now = await read(); assert.deepEqual(['gross_sales', 'tax', 'net_revenue', 'cogs', 'profit'].map((k) => Math.round((now[k] - was[k]) * 1000)), [2625, 125, 2500, 1100, 1400])
  })
  // two sales stand in the hour they were made while their revenue is not there: the 2.625 that waits, and the 2.500 posted by the month in one entry,
  // whose revenue stands at 00:00. So that hour is 5.125 over, 00:00 is 2.500 under, and every other hour, the credit note's too, adds up
  test('every hour of the profit report adds up across its line, the credit note among them, but for the two sales with no entry of their own', async () => {
    // A run that passes the turn of an hour makes them in two: the second is put beside the first
    const first = (await w.one("select ordered_at::text at from orders where business_id = 1 and total = 2.500 and ordered_at::date = $1::date", [today()])).at; await w.q("update orders set ordered_at = $1 where business_id = 1 and client_uuid = 'taxed'", [first])
    const off = (await props('/admin/reports/profit?range=today')).rows.map((r) => Math.round((r.sales + (r.other_income ?? 0) - r.tax - r.net_revenue) * 1000)).filter((v) => v !== 0)
    assert.deepEqual(off, first.slice(11, 13) === '00' ? [2625] : [-2500, 5125])
  })
})
