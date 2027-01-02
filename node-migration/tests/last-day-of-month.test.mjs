// What the shops see on the 31st: a month counted back from it must not fall into the month after (January 31 minus two is not December 1).
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 2, now: '2027-01-31T08:00:00Z' }); let owner
before(async () => { await w.wholePlan(); await w.vat(1, 5); owner = await w.as('admin_a') })

test('payroll offers this month and the five before it, each once', async () => {
  const { openPeriods } = (await owner.get('/admin/payroll', { status: 200 })).json.props
  assert.deepEqual(openPeriods, ['2027-01', '2026-12', '2026-11', '2026-10', '2026-09', '2026-08'])
})
test('the VAT return calls each month by its own name', async () => {
  const months = { '2026-02': 'فبراير', '2026-06': 'يونيو', '2026-09': 'سبتمبر', '2026-11': 'نوفمبر', '2026-12': 'ديسمبر' }
  for (const m in months) await w.q("insert into orders (business_id, number, ordered_at, subtotal, tax, total, status, payment_method, created_at, updated_at) values (1, 'Q' || $1, ($1 || '-15')::timestamp, 10, 0.5, 10.5, 'مكتمل', 'نقدي', now(), now())", [m])
  const text = (await owner.get('/admin/reports/vat?period=all', { status: 200 })).text
  for (const m in months) assert.ok(text.includes(`${months[m]} ${m.slice(0, 4)}`), `${m} is not called ${months[m]}`)
  assert.ok(!text.includes('مارس 2026') && !text.includes('أكتوبر 2026'), 'a month without a sale is in the return')
})
test('the sales of all time are drawn over twelve months', async () => {
  const labels = (v, d = 0) => (v && typeof v === 'object' && d < 5 ? (Array.isArray(v.labels) ? [v.labels] : Object.values(v).flatMap((x) => labels(x, d + 1))) : [])
  const [first] = labels((await owner.get('/admin/reports/sales?range=all', { status: 200 })).json.props); assert.equal(first.length, 12); assert.equal(new Set(first).size, 12)
})
