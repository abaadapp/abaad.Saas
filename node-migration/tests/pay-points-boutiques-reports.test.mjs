// Salaries, loyalty points, goods of a boutique, and what the reports say of a day whose numbers are known.
// Numbers by hand in the comments.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), month = today().slice(0, 7)
await w.wholePlan(); await w.vat(1, 5); await owner.get('/admin/branch/1/switch')
const refusal = async () => (await owner.get('/admin/expenses')).json?.props?.errors ?? {}
const sell = async (items, more = {}) => { const r = await owner.post('/pos/checkout', { items: items.map(([id, qty]) => ({ id, name: 'x', qty })), payment_method: 'نقدي', client_uuid: 's' + Math.random(), ...more }, { headers: { Accept: 'application/json' } }); return r }
const report = async (name) => { const p = (await owner.get(`/admin/reports/${name}`, { status: 200 })).json.props; return p.totals ?? p.summary }

describe('the reports of a known day', () => {
  // First, while the shop has nothing else in it: 4 roses at 2.500, tax 5%, cost 1.100 each; an expense of 3.000
  test('sales 10.000, tax 0.500, cost 4.400, expense 3.000: profit 2.600', async () => {
    const before = await report('inventory'); assert.equal((await sell([[1, 4]])).status, 200); await owner.post('/admin/expenses', { type: 'تسويق', amount: '3.000', method: 'نقدي', spent_at: today() })
    const [s, p, v, i, e] = await Promise.all(['sales', 'profit', 'vat', 'inventory', 'expenses'].map(report))
    assert.deepEqual([s.sales, s.net_revenue, s.tax, s.cogs, s.profit], [10.5, 10, 0.5, 4.4, 5.6])
    assert.deepEqual([p.net_revenue, p.cogs, p.gross_profit, p.expenses, p.net_profit], [10, 4.4, 5.6, 3, 2.6])
    assert.deepEqual([v.taxable, v.output, v.due], [10, 0.5, 0.5]); assert.deepEqual([e.total, e.count], [3, 1])
    assert.equal(i.quantity, before.quantity - 4); assert.equal(Math.round((before.value - i.value) * 1000), 4400)
  })
  test('the profit is what the books say', async () => {
    const r = await w.one("select sum(l.credit - l.debit)::numeric(12,3)::text p from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 1 and a.type in ('إيراد', 'مصروف')"); assert.equal(Number(r.p), (await report('profit')).net_profit)
  })
  test('the file says what the screen says, and only for the shop whose page asked for it', async () => {
    const get = async (shop) => { const r = await fetch(`${w.base}/admin/reports/profit/export/csv?range=year&expected_business_id=${shop}`, { redirect: 'manual', headers: { Cookie: owner.cookie() } }); return [r.status, await r.text()] }
    const [status, text] = await get(1); assert.equal(status, 200); for (const n of ['10.000', '4.400', '5.600', '3.000', '2.600']) assert.ok(text.includes(n), `${n} is not in the file:\n${text.slice(0, 500)}`); assert.notEqual((await get(2))[0], 200)
  })
  test('the neighbour reads nothing of it', async () => { const b = await w.as('admin_b'), p = (await b.get('/admin/reports/sales')).json.props; assert.equal((p.totals ?? p.summary).sales, 0) })
})

describe('salaries', () => {
  let run; const P = '/admin/payroll'
  const lines = async () => (await w.q('select id from payroll_lines where payroll_run_id = $1 order by id', [run])).map((l) => l.id)
  test('a month is opened from what each employee earns: 2 × (300.000 + 20.500) = 641.000, and books nothing yet', async () => {
    await w.q("update users set basic_salary = 300, allowances = 20.5 where email in ('sales_a@poc.test', 'cashier_a@poc.test')")
    assert.deepEqual(await w.booked(() => owner.post(P, { period: month })), []); const r = await w.one('select id, net::text, gross::text from payroll_runs where business_id = 1'); run = r.id; assert.deepEqual([r.net, r.gross], ['641.000', '641.000'])
  })
  test('the same month is not opened twice', async () => { await owner.post(P, { period: month }); assert.equal((await w.q('select 1 from payroll_runs where business_id = 1')).length, 1) })
  test('approval books the debt, once', async () => {
    assert.deepEqual((await w.booked(() => owner.post(`${P}/${run}/approve`))).map((e) => e[1]), [{ salaries: '641.000', salaries_payable: '-641.000' }]); assert.deepEqual(await w.booked(() => owner.post(`${P}/${run}/approve`)), [])
  })
  test('one is paid, then both are asked for: the first is not paid again', async () => {
    const [first, second] = await lines(), pay = (l) => owner.post(`${P}/${run}/pay`, { lines: l, paid_at: today(), from: 'cash' })
    assert.deepEqual((await w.booked(() => pay([first]))).map((e) => e[1]), [{ salaries_payable: '320.500', cash: '-320.500' }]); assert.deepEqual(await w.booked(() => pay([first])), [])
    const rest = (await w.booked(() => pay([first, second]))).map((e) => e[1]); assert.deepEqual(rest, [{ salaries_payable: '320.500', cash: '-320.500' }])
    const { left } = await w.one("select sum(l.credit - l.debit)::numeric(12,3)::text \"left\" from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 1 and a.system_key = 'salaries_payable'"); assert.equal(left, '0.000')
  })
  test('the accountant reads the salaries and does not approve or pay them', async () => {
    await w.q("update users set permissions_known = '2027-01' where email = 'accountant_a@poc.test'"); const p = await w.as('accountant_a'); assert.equal((await p.get(P)).status, 200)
    for (const act of ['approve', 'pay']) assert.equal((await p.post(`${P}/${run}/${act}`, { lines: await lines(), paid_at: today(), from: 'cash' })).status, 403)
  })
})

describe('points', () => {
  let customer; const points = async () => (await w.one('select points from customers where id = $1', [customer])).points
  test('10.500 at two points a rial: 21 points', async () => {
    for (const [k, v] of Object.entries({ loyalty_enabled: '1', loyalty_earn_rate: '2', loyalty_redeem_enabled: '1', loyalty_redeem_mode: 'fixed', loyalty_redeem_points: '10', loyalty_redeem_value: '0.500', loyalty_redeem_min: '10' })) await w.q('insert into settings (business_id, key, value, created_at, updated_at) values (1, $1, $2, now(), now())', [k, v])
    customer = (await w.one("insert into customers (business_id, name, phone, points, language, created_at, updated_at) values (1, 'زبون', '96890000001', 0, 'ar', now(), now()) returning id")).id
    assert.equal((await sell([[1, 4]], { customer_id: customer })).json.points_earned, 21); assert.equal(await points(), 21)
  })
  test('a discount the customer asks for by himself is refused, and the true one is told: 21 points are 1.050', async () => {
    const r = await sell([[1, 4]], { customer_id: customer, redeem_points: 1, redeem_discount: 999 }); assert.equal(r.status, 422); assert.deepEqual([r.json.loyalty.points, r.json.loyalty.discount], [21, 1.05]); assert.equal(await points(), 21)
  })
  test('they are spent: 10.000 − 1.050 = 8.950, tax 0.448, paid 9.398, 18 new points; and cancelling gives back what was', async () => {
    let r; const [sale] = await w.booked(async () => { r = await sell([[1, 4]], { customer_id: customer, redeem_points: 21, redeem_discount: 1.05 }) }); assert.deepEqual(sale[1], { cash: '9.398', sales: '-8.950', tax_payable: '-0.448' }); assert.equal(await points(), 18)
    await w.q("update orders set status = 'قيد التجهيز' where number = $1", [r.json.invoice]); await owner.post(`/admin/orders/${r.json.invoice}/status`, { status: 'ملغي' }); assert.equal(await points(), 21)
  })
  test('the same points at two tills in one moment are spent once', async () => {
    const had = await points(), r = await Promise.all([1, 2].map(() => sell([[1, 4]], { customer_id: customer, redeem_points: 21, redeem_discount: 1.05 })))
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 422]); assert.equal(await points(), had - 21 + 18)
  })
  test('the balance is the sum of its record', async () => assert.equal((await w.one('select sum(points)::int s from point_transactions where customer_id = $1', [customer])).s, await points()))
})

describe('goods of a boutique', () => {
  const B = '/admin/products/boutiques'; let id
  test('sold with the shop’s own tax; its cost is not the shop’s', async () => {
    await w.q('update businesses set boutiques_enabled = true where id = 1'); await owner.post(B, { name: 'بوتيك', commission_rate: 20, active: true }); id = (await w.one('select id from boutiques')).id; await w.q('update products set boutique_id = $1 where id = 4', [id])
    // 5 × 1.000, exempt of tax: nothing but the sale is booked
    assert.deepEqual((await w.booked(() => sell([[4, 5]]))).map((e) => e[1]), [{ cash: '5.000', sales: '-5.000' }])
  })
  test('settled: 5.000 less 20% = 4.000 is the boutique’s, and the same pieces are not settled again', async () => {
    const settle = () => owner.post(`${B}/${id}/settle`, { period: month, month }); const books = await w.booked(settle); assert.deepEqual(books.map((e) => [e[1].boutique_payable]), [['-4.000']])
    const s = await w.one('select gross::text, commission::text, net::text from boutique_settlements'); assert.deepEqual([s.gross, s.commission, s.net], ['5.000', '1.000', '4.000'])
    assert.deepEqual(await w.booked(settle), []); assert.ok('settlement' in (await refusal()))
  })
})
test('the books and the shelves are sound after all of it', () => w.sound())
