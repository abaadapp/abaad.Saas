// The balance sheet has no door in the merchant's screens (owner, 2026-12-30). Its reading stays, and this is what watches it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), PAGE = '/admin/finance/balance-sheet'
const owner = await w.as('admin_a')
const sheet = async (who = owner) => { const r = await who.get(PAGE); assert.equal(r.status, 200); const { assets, liabilities, equity, periodResult, totalAssets, totalLiabilities, totalEquity, totalRight, balanced } = r.json.props; return { assets, liabilities, equity, periodResult, totalAssets, totalLiabilities, totalEquity, totalRight, balanced } }
const lines = (rows) => Object.fromEntries(rows.map((r) => [r.code, r.amount]))

test('it answers at its address, and balances to the baisa after a sale on account, a collection and an expense', async () => {
  await owner.get('/admin/branch/1/switch'); await w.vat(1, 5)
  const other = await w.as('admin_b'), theirs = await sheet(other)
  const empty = await sheet(); assert.equal(empty.totalAssets, 0); assert.equal(empty.balanced, true)
  const customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
  await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ product_id: 1, description: 'ورد', quantity: 2, unit_price: 12.5, tax_rate: 5 }] })
  const invoice = (await w.one('select id from customer_invoices')).id
  await owner.post('/admin/customer-payments', { customer_id: customer, amount: '10.000', method: 'نقدي', customer_invoice_id: invoice, request_key: 'one' })
  await owner.post('/admin/expenses', { type: 'إيجار', amount: '21.000', method: 'نقدي', spent_at: today() })
  // Cash 10.000 − 21.000 = −11.000; owed by the customer 26.250 − 10.000 = 16.250; tax 1.250; result 25.000 − 21.000 = 4.000
  const s = await sheet()
  assert.deepEqual(lines(s.assets), { 1100: -11, 1300: 16.25 })
  assert.deepEqual([s.totalAssets, s.totalLiabilities, s.periodResult, s.totalRight, s.balanced], [5.25, 1.25, 4, 5.25, true])
  assert.deepEqual(await sheet(other), theirs, "another shop's sheet moved")
  await w.sound()
})
