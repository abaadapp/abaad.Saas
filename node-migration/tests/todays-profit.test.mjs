// «صافي ربح اليوم» on the dashboard and in the owner's own alerts is the profit of the reports: without the tax, with the
// invoices and with what the books spent today. Numbers by hand in the comments.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a')
await w.wholePlan(); await w.vat(1, 5); await owner.get('/admin/branch/1/switch')
const amount = (v) => Number(/-?[\d,]*\.\d+/.exec(String(v ?? '0.0').replace('−', '-'))[0].replace(/,/g, ''))
const tile = async () => { const v = (await owner.get('/admin/dashboard', { status: 200 })).json.props.statCatalog.find((s) => s.key === 'today_profit').value; return amount(v) }
const reported = async () => { const p = (await owner.get('/admin/reports/profit?range=today', { status: 200 })).json.props; return (p.totals ?? p.summary).net_profit }
const fires = async () => { const r = await owner.get('/admin/notifications/feed', { status: 200 }); return ['above', 'below'].filter((m) => r.text.includes('alert-' + m)) }

describe('the profit of today', () => {
  // 4 roses at 2.500, tax 5%, cost 1.100 each; an expense of 3.000: 10.000 − 4.400 − 3.000. It read 3.100, with the tax in it
  test('a sale of 10.500 with 0.500 of tax, cost 4.400, expense 3.000: 2.600', async () => {
    assert.equal((await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty: 4 }], payment_method: 'نقدي', client_uuid: 'p1' }, { headers: { Accept: 'application/json' } })).status, 200)
    await owner.post('/admin/expenses', { type: 'تسويق', amount: '3.000', method: 'نقدي', spent_at: today() })
    assert.deepEqual([await tile(), await reported()], [2.6, 2.6])
  })
  test('the owner asked to be told under 3.000 and over 3.000: 2.600 is under', async () => {
    for (const [name, operator] of [['above', '>'], ['below', '<']]) await w.q("insert into custom_alerts (business_id, type, section, metric, operator, threshold, message, active, created_at, updated_at) values (1, 'condition', 'finance', 'today_profit', $1, 3, $2, true, now(), now())", [operator, 'alert-' + name])
    assert.deepEqual(await fires(), ['below'])
  })
  // 2 × 2.500 and 0.250 of tax: 2.600 + 5.000. Such an invoice moves no stock and books no cost, so none is taken off here either
  test('an invoice without an order is counted: 7.600', async () => {
    const customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
    await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ product_id: 1, description: 'ورد', quantity: 2, unit_price: 2.5, tax_rate: 5 }] })
    assert.deepEqual([await reported(), await tile()], [7.6, 7.6])
  })
  test('the neighbour reads nothing of it', async () => { const b = await w.as('admin_b'), v = (await b.get('/admin/dashboard')).json.props.statCatalog?.find((s) => s.key === 'today_profit')?.value; assert.equal(amount(v), 0) })
  test('the books are sound', () => w.sound())
})
