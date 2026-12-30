// Cancelling and returning always go through; only the VAT of it waits when its conditions are not met. Every door that takes
// VAT away: an order (till, website, preparation board, deleted sale), an invoice of a customer, a credit note. The same acts
// are done with the switch off first, so that what changes is seen, and that nothing else does. RECORD=file keeps the numbers.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 6 }), one = async (sql, p) => Object.values(await w.one(sql, p))[0], record = {}, HELD = 'vat_returns_pending'; let owner, customer
const ago = (n) => new Date(Date.parse(today()) - n * 86400e3).toISOString().slice(0, 10), month = today().slice(0, 7)
const balances = async (bid = 1) => Object.fromEntries((await w.q("select a.system_key k, round(sum(l.debit - l.credit) * 1000)::int v from journal_lines l join accounts a on a.id = l.account_id where a.business_id = $1 group by 1", [bid])).map((x) => [x.k, x.v]))
const minus = (b, a) => Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - (a[k] ?? 0)]).filter(([, v]) => v)), rose = async () => (await w.shelf(1))[0]
const errors = async (who = owner) => (await who.get('/admin/expenses')).json.props.errors, fine = async (what) => assert.deepEqual(await errors(), {}, what)
/** The VAT report by months, in baisa: [taxable, output] */
const report = async () => Object.fromEntries((await owner.get(`/admin/reports/vat?period=custom&from=${ago(400)}&to=${today()}`)).json.props.rows.map((r) => [r.id, [r.taxable, r.output].map((n) => Math.round(n * 1000))]))
const moved = (b, a) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, [0, 1].map((i) => (b[k]?.[i] ?? 0) - (a[k]?.[i] ?? 0))]).filter(([, v]) => v[0] || v[1]))
const last = () => w.one('select * from vat_returns where business_id = 1 order by id desc limit 1')
const turn = async (on, more = {}) => { await w.turn(null, { env: { VAT_RETURN_REVIEW: on ? '1' : '', ...more } }); owner = await w.as('admin_a'); await owner.get('/admin/branch/1/switch') }

/** Four roses of 2.500 at the till: 10.000 and 0.500 of VAT; cost 4.400. Sold so many days ago */
const sold = async (days, more = {}) => {
  const r = await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty: 4 }], payment_method: 'نقدي', client_uuid: 's' + Math.random(), ...more }, { headers: { Accept: 'application/json' } }); assert.equal(r.status, 200, r.text)
  const o = await w.one('select id, number, total from orders where business_id = 1 order by id desc limit 1'); await w.q("update orders set ordered_at = ordered_at - $2::interval, left_shop_at = left_shop_at - $2::interval where id = $1", [o.id, `${days} days`]); await w.q("update journal_entries set entry_date = $2 where sourceable_type = 'App\\Models\\Order' and sourceable_id = $1", [o.id, ago(days)]); return o
}
const invoiced = async (days) => { await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: ago(days), payment_method: 'آجل', issue: true, items: [{ description: 'تنسيق', quantity: 1, unit_price: 10, tax_rate: 5 }] }); await fine('invoice'); return w.one('select id, number, issued_at::text as on from customer_invoices order by id desc limit 1') }
const out = (o) => w.q("update orders set status = 'خرج للتوصيل', left_shop_at = ordered_at, fulfillment_type = 'delivery' where id = $1", [o.id])
const DOORS = { 'صفحة الطلب': async (o) => { if ((await status(o)) === 'مكتمل') await out(o); return owner.post(`/admin/orders/${o.number}/status`, { status: 'ملغي' }) }, 'حذف البيعة': (o) => owner.del(`/admin/orders/${o.number}`), 'لوحة التجهيز': async (o) => { await out(o); return owner.post(`/admin/preparation/${o.number}/move`, { status: 'ملغي' }) } }
const status = (o) => one('select status from orders where id = $1', [o.id])
before(async () => { await w.wholePlan(); await w.vat(1, 5); await w.vat(2, null); customer = await one("insert into customers (business_id, name, phone, points, language, address, created_at, updated_at) values (1, 'شركة النور', '96890000001', 0, 'ar', 'مسقط', now(), now()) returning id"); await w.q('update products set quantity = 5000 where id = 1'); await w.q('update branch_stocks set quantity = 5000 where product_id = 1 and branch_id = 1') })

/** What an act leaves in the books, on the shelf and in the VAT report, sale included */
const effect = async (name, on, make, act) => {
  const b = await balances(), shelf = await rose(), v = await report(), it = await make(); await act(it); const got = { books: minus(await balances(), b), shelf: (await rose()) - shelf, vat: moved(await report(), v) }
  ;(record[name] ??= {})[on ? 'after' : 'before'] = got; await w.sound(); return got
}
const SCENES = {
  'طلب من 10 أيام': [() => sold(10), DOORS['صفحة الطلب']], 'طلب من 120 يومًا، صفحة الطلب': [() => sold(120), DOORS['صفحة الطلب']], 'طلب من 120 يومًا، حذف البيعة': [() => sold(120), DOORS['حذف البيعة']], 'طلب من 120 يومًا، لوحة التجهيز': [() => sold(120), DOORS['لوحة التجهيز']],
  'فاتورة من 10 أيام، إلغاء': [() => invoiced(10), (i) => owner.post(`/admin/customer-invoices/${i.id}/cancel`, { reason: 'أُلغيت' })], 'فاتورة من 120 يومًا، إلغاء': [() => invoiced(120), (i) => owner.post(`/admin/customer-invoices/${i.id}/cancel`, { reason: 'أُلغيت' })],
  'إشعار إرجاع بعد 120 يومًا': [() => invoiced(120), (i) => note(i, 'return')], 'إشعار إرجاع بعد 10 أيام': [() => invoiced(10), (i) => note(i, 'return')], 'خصم بلا سياسة معلنة': [() => invoiced(10), (i) => note(i, 'discount')], 'خصم بسياسة معلنة، بعد 120 يومًا': [() => invoiced(120), (i) => note(i, 'discount', { vat_policy: true })],
}
const note = async (i, basis, more = {}) => { await owner.post(`/admin/customer-invoices/${i.id}/credit-note`, { amount: 5.25, tax_amount: 0.25, basis, reason: 'رجع جزء', token: crypto.randomUUID(), ...more }); await fine('note ' + basis) }

describe('switched off: as it always was', () => {
  before(() => turn(false))
  for (const [name, [make, act]] of Object.entries(SCENES)) test(name, async () => { const g = await effect(name, false, make, act); if (/طلب|إلغاء/.test(name)) assert.deepEqual([g.books, g.vat], [{}, name.startsWith('فاتورة من 120') ? { [ago(120).slice(0, 7)]: [10000, 500], [month]: [-10000, -500] } : name.startsWith('فاتورة') && ago(10).slice(0, 7) !== month ? g.vat : {}]) })
  test('no row, no account', async () => { assert.equal(await one('select count(*)::int from vat_returns'), 0); assert.equal(await one('select count(*)::int from accounts where system_key = $1', [HELD]), 0) })
})

describe('switched on', () => {
  before(() => turn(true)); const OLD = ago(120).slice(0, 7), TAX = { [HELD]: 500, tax_payable: -500 }
  for (const [name, [make, act]] of Object.entries(SCENES)) test(name, async () => {
    const late = /120/.test(name) && !/خصم/.test(name), held = late || name === 'خصم بلا سياسة معلنة', part = /إشعار|خصم/.test(name), off = record[name].before, g = await effect(name, true, make, act), r = await last()
    // Everything but the VAT is as it was: money, stock, cost, sales
    const back = held ? (part ? { [HELD]: 250, tax_payable: -250 } : TAX) : {}, sum = { ...off.books }; for (const [k, v] of Object.entries(back)) { sum[k] = (sum[k] ?? 0) + v; if (!sum[k]) delete sum[k] }
    assert.deepEqual(g.books, sum); assert.equal(g.shelf, off.shelf); assert.deepEqual([r.state, r.tax, r.happened_on], [held ? 'held' : 'lowered', part ? '0.250' : '0.500', today()]); assert.equal(r.why, held ? (late ? 'late' : 'no_policy') : null); assert.equal(r.number === null, held || part)
    // The report: the month of the sale keeps its sale, and what was lowered is lowered in this month
    if (!part && late) assert.deepEqual(g.vat, { [OLD]: [10000, 500] }); assert.equal(Object.values(g.vat).reduce((t, [, o]) => t + o, 0), 0 - (g.books.tax_payable ?? 0), 'the report and the books differ')
  })
  test('undelivered, however old: the three months are asked of goods that were handed over', async () => { const o = await sold(120); await w.q("update orders set status = 'قيد التجهيز', left_shop_at = null where id = $1", [o.id]); await DOORS['صفحة الطلب'](o); assert.equal((await last()).state, 'lowered'); assert.equal(await status(o), 'ملغي') })
  test('three months to the day are inside; the day after is not', async () => {
    const edge = async (extra) => { const o = await sold(0), on = await one("select (current_date - interval '3 months' - $1::interval)::date::text", [`${extra} days`]); await w.q('update orders set ordered_at = $2, left_shop_at = null where id = $1', [o.id, `${on} 10:00:00`]); await DOORS['صفحة الطلب'](o); return (await last()).state }
    assert.equal(await edge(-1), 'lowered'); assert.equal(await edge(4), 'held')
  })
  test('its month was filed: the order is cancelled all the same, and no filed day changes', async () => {
    const o = await sold(120); await w.q("insert into settings (business_id, key, value) values (1, 'vat_filed_through', $1)", [ago(60)]); const filed = () => w.one('select count(*)::int n, sum(l.debit) d from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = 1 and e.entry_date <= $1', [ago(60)]), was = await filed(), v = (await report())[OLD]
    await DOORS['صفحة الطلب'](o); assert.equal(await status(o), 'ملغي'); assert.deepEqual(await filed(), was); assert.deepEqual((await report())[OLD], v, 'the filed month changed in the report'); assert.equal((await last()).state, 'held'); await w.q("delete from settings where key = 'vat_filed_through'")
  })
  test('pressed twice at one moment, from two places: once', async () => { const o = await sold(120), b = await balances(); await Promise.all([DOORS['صفحة الطلب'](o), DOORS['حذف البيعة'](o), DOORS['صفحة الطلب'](o)]); assert.equal(await one('select count(*)::int from vat_returns where order_id = $1', [o.id]), 1); assert.equal((await balances())[HELD] - b[HELD], 500); await w.sound() })
  test('the customer is told nothing, the merchant is told before: the page, the board and the invoice', async () => {
    const o = await sold(120), n = await sold(3), i = await invoiced(120); const warned = (await owner.get(`/admin/orders/${o.number}`)).json.props.vatWarning; assert.deepEqual([warned.tax, warned.why, warned.on], [0.5, 'late', ago(120)]); assert.equal((await owner.get(`/admin/orders/${n.number}`)).json.props.vatWarning, undefined)
    await out(o); for (const door of ['orders', 'preparation']) assert.equal((await owner.get(`/admin/${door}/${o.number}/cancel-question`, { headers: { Accept: 'application/json' } })).json.vat.why, 'late'); assert.deepEqual((await owner.get(`/admin/customer-invoices/${i.id}`)).json.props.vatReview, { late: true })
  })
  test('a shop that never answered whether it is registered, and charges VAT since long: it is asked too', async () => { const born = await one('select created_at::text from businesses where id = 1'), had = await w.q("delete from settings where business_id = 1 and key = 'vat_enabled' returning key"); assert.equal(had.length, 1); await w.q("update businesses set created_at = '2026-01-01' where id = 1"); const b = await balances(), o = await sold(120); await DOORS['صفحة الطلب'](o); assert.deepEqual(minus(await balances(), b), TAX); await w.q('update businesses set created_at = $1 where id = 1', [born]); await w.vat(1, 5) })
  test('a filed month does not change in the VAT report, nor in the profit: a taxed order, one at zero, and its cost', async () => {
    const profit = async () => (await owner.get(`/admin/reports/profit?period=custom&from=${ago(150)}&to=${ago(90)}`)).json.props, seen = async () => { const p = await profit(); return JSON.stringify([p.totals ?? p.summary, (await report())[OLD]]) }, orders = [await sold(120)]; await w.q('update products set tax = 0 where id = 1'); orders.push(await sold(120)); await w.q('update products set tax = null where id = 1'); assert.equal(await one('select tax::float8 from orders where id = $1', [orders[1].id]), 0)
    await w.q("insert into settings (business_id, key, value) values (1, 'vat_filed_through', $1)", [ago(60)]); const was = await seen(), all = async () => { const p = (await owner.get(`/admin/reports/profit?period=custom&from=${ago(400)}&to=${today()}`)).json.props; return (p.totals ?? p.summary).cogs }, before_ = await all(); for (const o of orders) { await DOORS['صفحة الطلب'](o); assert.equal(await status(o), 'ملغي') } assert.equal(await seen(), was); assert.equal(Math.round((before_ - (await all())) * 1000), 8800, 'their cost is off this month'); assert.equal((await last()).tax, '0.000'); assert.equal((await last()).number, null); await w.q("delete from settings where key = 'vat_filed_through'")
    assert.ok(!(await owner.get('/admin/finance/vat-returns')).json.props.rows.some((r) => r.tax === 0))
  })
  test('a shop with an old policy written in it goes through the other code, and is asked the same', async () => {
    await w.q("insert into settings (business_id, key, value) values (1, 'accounting_policy.expense_accrual', 'x')"); for (const [act, days, state] of [[(i) => owner.post(`/admin/customer-invoices/${i.id}/cancel`, { reason: 'أُلغيت' }), 120, 'held'], [(i) => note(i, 'return'), 120, 'held'], [(i) => note(i, 'discount', { vat_policy: true }), 5, 'lowered'], [(i) => note(i, 'discount'), 5, 'held']]) { const i = await invoiced(days), n = await one('select count(*)::int from vat_returns'); await act(i); await fine('policied'); assert.equal(await one('select count(*)::int from vat_returns'), n + 1); assert.equal((await last()).state, state); await w.sound() } await w.q("delete from settings where key like 'accounting_policy.%'")
  })
  test('points, a billed order, and a piece of a boutique that did not come back', async () => {
    for (const [k, v] of Object.entries({ loyalty_enabled: '1', loyalty_earn_rate: '2' })) await w.q('insert into settings (business_id, key, value, created_at, updated_at) values (1, $1, $2, now(), now())', [k, v]); const points = () => one('select points from customers where id = $1', [customer]), had = await points(), o = await sold(120, { customer_id: customer }); assert.equal(await points(), had + 21); await DOORS['صفحة الطلب'](o); assert.equal(await points(), had); await w.q("delete from settings where key like 'loyalty%'")
    // On an invoice of its customer: the paper of the cancelled order is written once, and so is its VAT
    const b = await balances(), v = await report(), bill = await sold(120, { customer_id: customer }), inv = await one("insert into customer_invoices (business_id, customer_id, number, status, issued_at, subtotal, tax_total, total, customer_name, created_at, updated_at) values (1, $1, 'CINV-B', 'صادرة', $2, 10, 0.5, 10.5, 'x', now(), now()) returning id", [customer, ago(119)]); await w.q('insert into customer_invoice_orders (customer_invoice_id, order_id) values ($1, $2)', [inv, bill.id]); await DOORS['صفحة الطلب'](bill); assert.equal(await status(bill), 'ملغي')
    assert.equal(await one('select count(*)::int from customer_credit_notes where customer_invoice_id = $1', [inv]), 1); assert.deepEqual(minus(await balances(), b), TAX); assert.deepEqual(moved(await report(), v), { [OLD]: [10000, 500] })
    // Sold ten days ago, and the merchant says that the pieces were lost
    const box = await one("insert into boutiques (business_id, name, commission_rate, active, created_at, updated_at) values (1, 'بوتيك', 20, true, now(), now()) returning id"); await w.q('update businesses set boutiques_enabled = true where id = 1'); await w.q('update products set boutique_id = $1 where id = 1', [box]); const c = await sold(10); await out(c); const line = await one('select id from order_items where order_id = $1', [c.id]), shelf = await rose()
    await owner.post(`/admin/orders/${c.number}/status`, { status: 'ملغي', lines: { [line]: { sellable: 1, damaged: 0, lost: 3 } } }); await w.q('update products set boutique_id = null where id = 1'); assert.deepEqual([(await last()).state, (await last()).why], ['held', 'not_back']); assert.equal((await rose()) - shelf, 1); await w.sound()
  })
  test('approved by another: the VAT is judged when it is carried out, by what was asked', async () => {
    const cols = (await w.q("select column_name c from information_schema.columns where table_name = 'users' and table_schema = 'public' and column_name not in ('id', 'email', 'phone', 'username')")).map((r) => `"${r.c}"`).join(', '); await w.q(`insert into users (email, ${cols}) select 'admin_a2@poc.test', ${cols} from users where email = 'admin_a@poc.test'`)
    await w.q("insert into settings (business_id, key, value, created_at, updated_at) values (1, 'dual_approval_corrections', '1', now(), now())"); const second = await w.as('admin_a2'), n = await one('select count(*)::int from vat_returns')
    for (const [policy, state] of [[true, 'lowered'], [false, 'held']]) { const i = await invoiced(5); await note(i, 'discount', { vat_policy: policy }); const f = await one('select max(id) from financial_corrections'); assert.equal(await one("select status from financial_corrections where id = $1", [f]), 'pending'); await second.post(`/admin/customer-invoices/corrections/${f}/approve`, { note: 'تمام' }); assert.equal(await one("select status from financial_corrections where id = $1", [f]), 'approved'); assert.equal((await last()).state, state) }
    assert.equal(await one('select count(*)::int from vat_returns'), n + 2); await w.q("delete from settings where key = 'dual_approval_corrections'")
  })
})

describe('the review', () => {
  const url = (id, what = 'decide') => `/admin/finance/vat-returns/${id}/${what}`, yes = { allow: true, confirmed: true, note: 'راجعها المحاسب' }, held = async (days = 120) => { const o = await sold(days); await DOORS['صفحة الطلب'](o); return last() }
  test('lowered: off this month’s return, once, with its paper; kept: an expense, and still due', async () => {
    const r = await held(), b = await balances(), v = await report(); await Promise.all([1, 2, 3].map(() => owner.post(url(r.id), yes))); assert.deepEqual(minus(await balances(), b), { [HELD]: -500, tax_payable: 500 }); assert.deepEqual(moved(await report(), v), { [month]: [-10000, -500] }); const done = await last(); assert.equal(done.state, 'allowed'); assert.match(done.number, /^ADJ-\d{6}$/); await w.sound()
    await w.q("insert into settings (business_id, key, value) values (1, 'vat_number', 'OM1100000001')"); const paper = (await owner.get(url(r.id, 'paper'))).text; for (const t of ['مستند معدل', done.number, r.reference, 'OM1100000001', ago(120), today(), '× 4', '10.000', '5%', '0.500', '10.500']) assert.ok(paper.includes(t), t)
    const k = await held(), c = await balances(), u = await report(); await owner.post(url(k.id), { ...yes, allow: false }); assert.deepEqual(minus(await balances(), c), { [HELD]: -500, other_expenses: 500 }); assert.deepEqual(moved(await report(), u), {}); assert.equal((await owner.get(url(k.id, 'paper'))).status, 404); await owner.post(url(k.id), yes); assert.equal((await last()).state, 'kept')
  })
  test('not without the word of the accountant, nor by one without the right, nor by the neighbour', async () => {
    const r = await held(), b = await balances(); for (const body of [{ ...yes, confirmed: false }, { ...yes, note: '' }, { confirmed: true, note: 'abc' }]) { await owner.post(url(r.id), body); assert.ok(Object.keys(await errors()).length) } const cashier = await w.as('cashier_a'), other = await w.as('admin_b'); await cashier.post(url(r.id), yes); assert.equal((await other.post(url(r.id), yes)).status, 404); assert.equal((await other.get('/admin/finance/vat-returns')).status, 404); assert.deepEqual(await balances(), b); assert.equal((await last()).state, 'held')
    const page = (await owner.get('/admin/finance/vat-returns')).json.props; assert.equal(page.held.tax.toFixed(3), ((await balances())[HELD] / 1000).toFixed(3)); const s = (await owner.get(`/admin/reports/vat?period=custom&from=${ago(400)}&to=${today()}`)).json.props.summary; assert.deepEqual([s.review.count, s.review.tax], [page.held.count, page.held.tax])
  })
  test('the whole report is the whole account: every baisa of VAT that is due', async () => { assert.equal(Object.values(await report()).reduce((t, [, o]) => t + o, 0), -(await balances()).tax_payable) })
  test('a backup taken by a system that does not know them is restored: what waits still waits, and the report is the same', async () => {
    await held(); const v = await report(), rows = await w.q('select * from vat_returns order by id'); await w.q('alter table vat_returns rename to vat_returns_x'); await owner.post('/admin/backup/create'); await w.q('alter table vat_returns_x rename to vat_returns'); const later = await sold(120); await DOORS['صفحة الطلب'](later); assert.equal(await one('select count(*)::int from vat_returns'), rows.length + 1)
    await owner.post('/admin/backup/latest/restore', { confirm: '1' }); assert.match(JSON.stringify((await owner.get('/admin/expenses')).json.props.flash), /تمت استعادة/); assert.deepEqual(await w.q('select * from vat_returns order by id'), rows); assert.deepEqual(await report(), v); await owner.post(url(rows.at(-1).id), yes); assert.equal((await last()).state, 'allowed')
  })
  test('switched off after use: what waits is still seen and decided, and a new cancellation is as it was', async () => {
    const r = await held(), v = await report(); await turn(false); assert.deepEqual(await report(), v); const b = await balances(), o = await sold(120); await DOORS['صفحة الطلب'](o); assert.deepEqual(minus(await balances(), b), {}); await owner.post(url(r.id), yes); assert.equal(await one('select state from vat_returns where id = $1', [r.id]), 'allowed'); await turn(true)
  })
})

describe('a shop that is not registered, and prices that hold their VAT', () => {
  test('not registered: no question, no row, the same books, though its switch is on', async () => {
    await w.vat(1, null); const n = await one('select count(*)::int from vat_returns'), b = await balances(), o = await sold(120), i = await (async () => { await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: ago(120), payment_method: 'آجل', issue: true, items: [{ description: 'تنسيق', quantity: 1, unit_price: 10 }] }); return w.one('select id from customer_invoices order by id desc limit 1') })()
    assert.equal((await owner.get(`/admin/orders/${o.number}`)).json.props.vatWarning, undefined); assert.equal((await owner.get(`/admin/customer-invoices/${i.id}`)).json.props.vatReview, undefined); await DOORS['صفحة الطلب'](o); await owner.post(`/admin/customer-invoices/${i.id}/cancel`, { reason: 'أُلغيت' }); assert.deepEqual(minus(await balances(), b), {}); assert.equal(await one('select count(*)::int from vat_returns'), n); await w.vat(1, 5)
  })
  test('inclusive: 10.000 with 0.476 inside', async () => { await w.vat(1, 5, 'inclusive'); const b = await balances(), o = await sold(120); await DOORS['صفحة الطلب'](o); assert.deepEqual(minus(await balances(), b), { [HELD]: 476, tax_payable: -476 }); const r = await last(); assert.deepEqual([r.net, r.tax], ['9.524', '0.476']); await owner.post(`/admin/finance/vat-returns/${r.id}/decide`, { allow: true, confirmed: true, note: 'راجعها' }); const paper = (await owner.get(`/admin/finance/vat-returns/${r.id}/paper`)).text; assert.ok(paper.includes('>5%<'), 'the rate is not what was charged'); await w.vat(1, 5); if (process.env.RECORD) writeFileSync(process.env.RECORD, JSON.stringify(record, null, 1)) })
})
