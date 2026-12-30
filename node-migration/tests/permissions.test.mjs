// Who opens what, asked of the server and not of the menu. A changed cell is a decision of the owner, never a side effect.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world()
await w.q("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now())")
const PEOPLE = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a']
//                         owner manager accountant stock sales delivery cashier       Y opens, - is refused (403)
const PAGES = {
  '/admin/dashboard':         'Y Y Y Y Y Y -', '/admin/products':          'Y Y - Y Y - -', '/admin/orders':            'Y Y Y - Y Y -', '/admin/customer-invoices': 'Y Y Y - Y Y -',
  '/admin/customers':         'Y Y Y - Y - -', '/admin/inventory':         'Y Y - Y - - -', '/admin/purchases':         'Y Y Y Y - - -', '/admin/suppliers':         'Y Y Y Y - - -',
  '/admin/expenses':          'Y Y Y - - - -', '/admin/finance':           'Y Y Y - - - -', '/admin/finance/journal':   'Y Y Y - - - -', '/admin/payroll':           'Y Y Y - - - -',
  '/admin/employees':         'Y Y Y - - - -', '/admin/settings':          'Y Y - - - - -', '/admin/reports':           'Y Y Y - - - -', '/admin/reports/profit':    'Y Y Y - - - -',
  '/admin/preparation':       'Y Y - Y Y Y -', '/super-admin/dashboard':   '- - - - - - -', '/super-admin/businesses':  '- - - - - - -',
}
// An account saved under today's list of acts. One saved before an act existed keeps what it had: tested by itself below
await w.q("update users set permissions_known = '2027-01' where permissions is null")
const people = Object.fromEntries(await Promise.all(PEOPLE.map(async (p) => [p, await w.as(p)])))
describe('pages', () => {
  for (const [page, row] of Object.entries(PAGES)) test(page, async () => {
    const got = []; for (const p of PEOPLE) { const { status } = await people[p].get(page); got.push(status === 200 ? 'Y' : status === 403 ? '-' : status) }
    assert.equal(got.join(' '), row)
  })
})
describe('actions the menu hides are refused by the server too, and write nothing', () => {
  const untouched = async (who, method, path, body) => { const a = await w.print(1), r = await people[who].send(method, path, body); assert.equal(r.status, 403, `${who} ${method} ${path}`); assert.deepEqual(await w.print(1), a) }
  const expense = { type: 'إيجار', amount: '5', method: 'نقدي', spent_at: today() }
  test('an expense: not the cashier, the seller, the driver or the storekeeper', async () => { for (const p of ['cashier_a', 'sales_a', 'delivery_a', 'inventory_a']) await untouched(p, 'POST', '/admin/expenses', expense) })
  test('a price: not the cashier, the driver or the accountant', async () => { for (const p of ['cashier_a', 'delivery_a', 'accountant_a']) await untouched(p, 'PATCH', '/admin/products/1/quick', { price: '0.001' }) })
  test('a stock count: not the cashier, the seller or the driver', async () => { for (const p of ['cashier_a', 'sales_a', 'delivery_a']) await untouched(p, 'POST', '/admin/inventory/stocktake', { branch_id: 1, counts: { 1: 1 } }) })
  test('a new employee: not the seller, the storekeeper or the cashier', async () => { for (const p of ['cashier_a', 'sales_a', 'inventory_a']) await untouched(p, 'POST', '/admin/employees', { name: 'x', email: 'x@poc.test', role: 'admin' }) })
  test('the settings: not the accountant', () => untouched('accountant_a', 'POST', '/admin/settings', { vat_rate: '0' }))
})
describe('a person who has the section and not the act', () => {
  // The owner makes one of each; then somebody who reads that page tries what is not theirs
  const at = {}, BOOKS = ['orders', 'order_items', 'products', 'branch_stocks', 'inventory_movements', 'journal_entries', 'journal_lines', 'transactions', 'expenses', 'customer_payments', 'customer_invoices', 'supplier_invoices', 'goods_receipt_notes', 'payroll_runs']
  const last = async (t) => (await w.one(`select max(id) id from ${t} where business_id = 1`)).id
  before(async () => {
    const o = people.admin_a, supplier = (await w.one("insert into suppliers (business_id, name, created_at, updated_at) values (1, 'مورّد', now(), now()) returning id")).id; await o.get('/admin/branch/1/switch')
    at.order = (await o.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty: 2 }, { id: 4, name: 'x', qty: 1 }], payment_method: 'نقدي', client_uuid: 'p1' }, { headers: { Accept: 'application/json' }, status: 200 })).json.invoice
    await w.q("update orders set status = 'قيد التجهيز', fulfillment_type = 'pickup', scheduled_for = now() where number = $1", [at.order]); at.item = await w.one('select i.id from order_items i join orders o on o.id = i.order_id where o.number = $1 and i.product_id = 1', [at.order]).then((r) => r.id)
    await o.post('/admin/expenses', { type: 'إيجار', amount: '5', method: 'نقدي', spent_at: today() }); at.expense = await last('expenses'); 
    const [cash, rent] = await Promise.all(['cash', 'rent'].map(async (k) => (await w.one('select id from accounts where business_id = 1 and system_key = $1', [k])).id))
    await o.post('/admin/finance/journal', { entry_date: today(), date: today(), description: 'قيد', memo: 'قيد', lines: [{ account_id: rent, debit: '1.000', credit: '0' }, { account_id: cash, debit: '0', credit: '1.000' }] }); at.entry = await last('journal_entries')
    await o.post('/admin/purchases', { branch_id: 1, supplier_id: supplier, ordered_at: today(), payment_method: 'نقدي', tax_rate: 0, items: [{ product_id: 1, name: 'x', quantity: 1, cost: 1 }] }); await o.post(`/admin/purchases/${await last('purchase_orders')}/receive`); at.receipt = await last('goods_receipt_notes')
    await o.post('/admin/purchases/invoices', { supplier_id: supplier, supplier_ref: 'S-1', issued_at: today(), subtotal: '1.000', tax: '0' }); at.bill = await last('supplier_invoices')
    await o.post('/admin/customer-invoices', { customer_id: 1, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ description: 'x', quantity: 1, unit_price: 3 }] }); at.invoice = await last('customer_invoices')
    await o.post('/admin/customer-payments', { customer_id: 1, amount: '1.000', method: 'نقدي', customer_invoice_id: at.invoice, request_key: 'p' }); at.payment = await last('customer_payments')
    for (const [k, v] of Object.entries(at)) assert.ok(v, 'the owner could not make: ' + k)
  })
  const TRIES = [
    ['the seller cancels an order', 'sales_a', () => ['POST', `/admin/orders/${at.order}/status`, { status: 'ملغي' }]],
    ['the seller takes a piece off an invoice', 'sales_a', () => ['PUT', `/admin/orders/${at.order}/items/${at.item}`, { quantity: 0, reason: 'سبب', settle: 'refunded', payment_method: 'نقدي' }]],
    ['the cashier takes a piece off an invoice', 'cashier_a', () => ['PUT', `/pos/orders/${at.order}/items/${at.item}`, { quantity: 1, reason: 'سبب', settle: 'refunded', payment_method: 'نقدي' }]],
    ['the storekeeper approves a receipt', 'inventory_a', () => ['POST', `/admin/inventory/receipts/${at.receipt}/approve`, {}]],
    ['the accountant approves a bill', 'accountant_a', () => ['POST', `/admin/purchases/invoices/${at.bill}/approve`, { override_reason: 'سبب' }]],
    ['the accountant undoes a collection', 'accountant_a', () => ['POST', `/admin/customer-payments/${at.payment}/cancel`, { reason: 'سبب' }]],
    ['the seller collects on an invoice', 'sales_a', () => ['POST', '/admin/customer-payments', { customer_id: 1, amount: '0.500', method: 'نقدي', customer_invoice_id: at.invoice, request_key: 'q' }]],
    ['the manager reverses an entry', 'manager_a', () => ['POST', `/admin/finance/journal/${at.entry}/reverse`, { reason: 'سبب' }]],
    ['the manager deletes an expense', 'manager_a', () => ['DELETE', `/admin/expenses/${at.expense}`]],
    ['the manager counts the stock', 'manager_a', () => ['POST', '/admin/inventory/stocktake', { branch_id: 1, counts: { 1: 3 } }]],
    ['the manager writes a quantity', 'manager_a', () => ['PATCH', '/admin/products/1/quick', { quantity: 7 }]],
  ]
  for (const [name, who, request] of TRIES) test(name + ': refused, and nothing is written', async () => {
    const a = await w.print(1), r = await people[who].send(...request()), b = await w.print(1)
    assert.ok([302, 303, 403, 422].includes(r.status), `${r.status}`); for (const t of BOOKS) if (t in a) assert.equal(b[t], a[t], t + ' changed')
  })
  test('and the owner does each of them, or the refusals above prove nothing', async () => {
    const idle = []
    for (const [name, , request] of TRIES.toReversed()) { const a = await w.print(1), r = await people.admin_a.send(...request()), b = await w.print(1); if (!BOOKS.some((t) => t in a && a[t] !== b[t])) idle.push(`${name}: ${r.status}`) }
    assert.deepEqual(idle, [])
  })
})
test('a manager whose account is older than the act of counting stock still counts', async () => {
  await w.q("update users set permissions_known = null where email = 'bound_a@poc.test'"); const old = await w.as('bound_a'), had = await w.shelf(4)
  await old.post('/admin/inventory/stocktake', { branch_id: (await w.one("select branch_id from branch_user b join users u on u.id = b.user_id where u.email = 'bound_a@poc.test'")).branch_id, counts: { 4: 2 } }); assert.notDeepEqual(await w.shelf(4), had)
})
describe('the door', () => {
  const door = async (who, page = '/admin/products') => { const p = await w.as(who), r = await p.get(page); return [p.signedIn, r.status, r.location && new URL(r.location, w.base).pathname] }
  test('a stopped employee does not enter', async () => assert.deepEqual(await door('suspended_a'), [false, 302, '/']))
  test('nor anyone of a stopped shop', async () => assert.deepEqual(await door('admin_d'), [false, 302, '/']))
  test('a shop whose subscription ended is shown that page alone', async () => assert.deepEqual(await door('admin_c'), [true, 302, '/subscription-expired']))
  test('and in its days of grace it works', async () => assert.deepEqual(await door('admin_e'), [true, 200, null]))
  test('nobody enters without a name', async () => { for (const p of ['/admin/dashboard', '/admin/finance', '/pos', '/super-admin/dashboard']) { const r = await fetch(w.base + p, { redirect: 'manual' }); assert.ok(r.status === 302 || r.status === 401, `${p} ${r.status}`) } })
  test('a wrong password is refused', async () => { const p = await w.as('nobody'); assert.equal(p.signedIn, false) })
  test('an employee stopped while at work is out at the next step', async () => {
    const p = await w.as('manager_a'); assert.equal((await p.get('/admin/products')).status, 200)
    await w.q("update users set status = 'موقوف' where email = 'manager_a@poc.test'"); assert.equal((await p.get('/admin/products')).status, 302)
  })
  test('a request without its token is refused', async () => { const r = await people.admin_a.post('/admin/expenses', { type: 'إيجار', amount: '5', method: 'نقدي', spent_at: today() }, { headers: { 'X-XSRF-TOKEN': 'x' } }); assert.equal(r.status, 419) })
})
