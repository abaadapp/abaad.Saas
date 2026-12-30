// Buying, moving, counting, spending, invoicing and collecting. Numbers by hand in the comments.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), ROSE = 1
let owner, supplier, customer
const ok = async (r, what) => { const page = await owner.get('/admin/expenses'), e = page.json?.props?.errors ?? {}; assert.ok([200, 302, 303].includes(r.status), `${what}: ${r.status} ${r.text.slice(0, 300)}`); assert.deepEqual(e, {}, what); return r }
const refusedWith = async (r, field) => { const e = r.status === 422 ? r.json.errors : (await owner.get('/admin/expenses')).json?.props?.errors ?? {}; assert.ok(field in e, `expected a refusal on "${field}", got ${r.status} ${JSON.stringify(e)}`) }
const cost = async () => (await w.one('select cost::numeric(12,3)::text c from products where id = $1', [ROSE])).c

before(async () => {
  owner = await w.as('admin_a'); await owner.get('/admin/branch/1/switch'); await w.vat(1, 5)
  supplier = (await w.one("insert into suppliers (business_id, name, created_at, updated_at) values (1, 'مورّد', now(), now()) returning id")).id
  customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
})

describe('a purchase, from the order to the money', () => {
  let po, bill
  test('an order moves nothing; its receipt waits for approval; approval brings the goods, once', async () => {
    const books = await w.booked(async () => {
      await ok(await owner.post('/admin/purchases', { branch_id: 1, supplier_id: supplier, ordered_at: today(), payment_method: 'نقدي', tax_rate: 0, items: [{ product_id: ROSE, name: 'ورد', quantity: 1000, cost: 2.2 }] }), 'the order')
      po = (await w.one('select id from purchase_orders')).id; await ok(await owner.post(`/admin/purchases/${po}/receive`), 'the receipt')
    })
    assert.deepEqual(books, []); assert.deepEqual(await w.shelf(ROSE), [1000, null, null])
    const { id } = await w.one('select id from goods_receipt_notes'), approve = () => owner.post(`/admin/inventory/receipts/${id}/approve`)
    assert.deepEqual(await w.booked(async () => { await ok(await approve(), 'the approval') }), [['إذن استلام', { inventory: '2200.000', goods_received_not_invoiced: '-2200.000' }]])
    assert.deepEqual(await w.shelf(ROSE), [2000, 2000, null])
    assert.equal(await cost(), '1.650') // (1000 × 1.100 + 1000 × 2.200) ÷ 2000
    assert.deepEqual(await w.booked(approve), [], 'approved twice'); assert.equal((await w.shelf(ROSE))[0], 2000)
  })
  test('the bill turns the goods into a debt, and paying it clears the debt', async () => {
    await ok(await owner.post('/admin/purchases/invoices', { supplier_id: supplier, purchase_order_id: po, supplier_ref: 'S-1', issued_at: today(), subtotal: '2200.000', tax: '0' }), 'the bill')
    bill = (await w.one('select id from supplier_invoices')).id
    assert.deepEqual((await w.booked(async () => { await ok(await owner.post(`/admin/purchases/invoices/${bill}/approve`), 'its approval') })).map((e) => e[1]), [{ goods_received_not_invoiced: '2200.000', payable: '-2200.000' }])
    const pay = (amount, key) => owner.post(`/admin/purchases/invoices/${bill}/pay`, { amount, paid_at: today(), from: 'cash', request_key: key })
    assert.deepEqual((await w.booked(async () => { await ok(await pay('700.000', 'k1'), 'a part'); await pay('700.000', 'k1') })).map((e) => e[1]), [{ payable: '700.000', cash: '-700.000' }], 'the same press twice is one payment')
    assert.deepEqual(await w.booked(() => pay('1500.001', 'k2')), [], 'more than the 1500.000 left')
    await ok(await pay('1500.000', 'k3'), 'the rest')
    const { left } = await w.one("select sum(l.credit - l.debit)::numeric(14,3)::text \"left\" from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 1 and a.system_key = 'payable'"); assert.equal(left, '0.000')
  })
})

describe('moving and counting', () => {
  before(() => w.wholePlan())
  test('a transfer leaves one shelf when it is sent and enters the other when it arrives', async () => {
    const [all, one] = await w.shelf(ROSE), T = '/admin/inventory/transfers'
    await ok(await owner.post(T, { from_branch_id: 1, to_branch_id: 2, items: [{ product_id: ROSE, quantity: 30 }] }), 'the request')
    const { id } = await w.one('select id from branch_transfers'), line = (await w.one('select id from branch_transfer_lines')).id
    await ok(await owner.post(`${T}/${id}/approve`, { self_approve: true }), 'approval'); await ok(await owner.post(`${T}/${id}/prepare`), 'preparing'); assert.deepEqual(await w.shelf(ROSE), [all, one, null])
    await ok(await owner.post(`${T}/${id}/dispatch`), 'sending'); assert.deepEqual((await w.shelf(ROSE)).slice(0, 2), [all - 30, one - 30])
    await ok(await owner.post(`${T}/${id}/receive`, { quantities: { [line]: 30 } }), 'arrival'); assert.deepEqual(await w.shelf(ROSE), [all, one - 30, 30])
    await owner.post(`${T}/${id}/receive`, { quantities: { [line]: 30 } }); assert.deepEqual(await w.shelf(ROSE), [all, one - 30, 30], 'received twice')
  })
  test('a count that finds four fewer: the shelf follows and the loss is an expense at cost', async () => {
    const [all, one, two] = await w.shelf(ROSE)
    const books = await w.booked(async () => { await ok(await owner.post('/admin/inventory/stocktake', { branch_id: 1, counts: { [ROSE]: one - 4 } }), 'the count') })
    assert.deepEqual(await w.shelf(ROSE), [all - 4, one - 4, two]); assert.equal(books.length, 1); assert.equal(books[0][1].inventory, '-6.600') // 4 × 1.650
  })
  test('a branch never goes below zero by a transfer', async () => {
    const had = await w.shelf(ROSE); assert.equal(had[2], 30)
    await refusedWith(await owner.post('/admin/inventory/transfers', { from_branch_id: 2, to_branch_id: 1, items: [{ product_id: ROSE, quantity: 31 }], execute: true, self_approve: true }), 'transfer')
    assert.deepEqual(await w.shelf(ROSE), had)
  })
  test('the total never changed by moving: only the count did', async () => assert.equal((await w.shelf(ROSE))[0], 1996))
})

describe('an expense', () => {
  test('21.000 in cash: out of the drawer, into the rent', async () => {
    assert.deepEqual(await w.booked(async () => { await ok(await owner.post('/admin/expenses', { type: 'إيجار', amount: '21.000', method: 'نقدي', spent_at: today() }), 'the expense') }), [['مصروف', { rent: '21.000', cash: '-21.000' }]])
  })
  test('nothing and less than nothing are refused', async () => { for (const amount of ['0', '-5', 'abc', '']) assert.deepEqual(await w.booked(() => owner.post('/admin/expenses', { type: 'إيجار', amount, method: 'نقدي', spent_at: today() })), [], amount) })
  test('a day in closed books takes no entry', async () => {
    await w.q("insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', '2026-01-31', now(), now())")
    assert.deepEqual(await w.booked(() => owner.post('/admin/expenses', { type: 'إيجار', amount: '5', method: 'نقدي', spent_at: '2026-01-15' })), [])
  })
})

describe('an invoice and its money', () => {
  let invoice, presses = 0
  const pay = (amount, more = {}) => owner.post('/admin/customer-payments', { customer_id: customer, amount, method: 'نقدي', customer_invoice_id: invoice, request_key: `pay-${++presses}`, ...more })
  const owes = async () => (await w.one("select coalesce(sum(l.debit - l.credit), 0)::numeric(14,3)::text o from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 1 and a.system_key = 'receivable'")).o
  test('2 × 12.500 = 25.000, tax 1.250: the customer owes 26.250', async () => {
    const books = await w.booked(async () => { await ok(await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ product_id: ROSE, description: 'ورد', quantity: 2, unit_price: 12.5, tax_rate: 5 }] }), 'the invoice') })
    assert.deepEqual(books, [['فاتورة عميل', { receivable: '26.250', sales: '-25.000', tax_payable: '-1.250' }]]); invoice = (await w.one('select id from customer_invoices')).id
  })
  test('10.000 is collected, then the rest; never more than is owed', async () => {
    const books = await w.booked(async () => { await ok(await pay('10.000'), 'a part') }); assert.deepEqual(books.map((e) => e[1]), [{ cash: '10.000', receivable: '-10.000' }]); assert.equal(await owes(), '16.250')
    await refusedWith(await pay('16.251'), 'amount'); assert.equal(await owes(), '16.250', 'more than is owed was taken')
    assert.deepEqual((await w.booked(async () => { await ok(await pay('16.250', { request_key: 'one-press' }), 'the rest'); await pay('16.250', { request_key: 'one-press' }) })).length, 1, 'the same press twice is one collection')
    assert.equal(await owes(), '0.000')
  })
})
test('the books and the shelves are sound after all of it', () => w.sound())
