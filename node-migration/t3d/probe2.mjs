// T3D — استطلاع الفترة المقفلة: يضبط إعدادًا ثمّ ينفّذ بابًا. الاستعمال: probe2.mjs door SETTING VALUE [--node]
import { login, q, db, L, N } from '../t2/lib.mjs'
import { snapshot, changes } from '../t3/lib.mjs'
import { api, page, undo } from '../t3c/lib.mjs'
const [door, key, value] = process.argv.slice(2); console.error('door', door, key, value); const base = process.argv.includes('--node') ? N : L
const pid = (await q(`select id from products where sku = 'T3-ROSE' and business_id = 1`))[0].id
const cust = (await q(`select id from customers where business_id = 1 and customer_reference = 'T3C-INV'`))[0].id
const cashier = await login('cashier_a'); const admin = await login('admin_a')
const set = async (v) => { await q(`delete from settings where business_id = 1 and key = $1`, [key]); if (v) await q(`insert into settings (business_id,key,value,created_at,updated_at) values (1,$1,$2,now(),now())`, [key, v]) }
let inv
if (door === 'collect') { const s = await api(L, cashier, 'POST', '/pos/checkout', { items: [{ id: pid, name: 'x', qty: 2 }], payment_method: 'نقدي', credit: true, customer_id: cust }); inv = (await q(`select i.* from customer_invoices i join customer_invoice_orders o on o.customer_invoice_id=i.id join orders x on x.id=o.order_id where x.number=$1 and x.business_id=1`, [s.json.invoice]))[0] }
await set(value)
const before = await snapshot(); let r
if (door === 'sale') r = await api(base, cashier, 'POST', '/pos/checkout', { items: [{ id: pid, name: 'x', qty: 2 }], payment_method: 'نقدي' })
if (door === 'creditsale') r = await api(base, cashier, 'POST', '/pos/checkout', { items: [{ id: pid, name: 'x', qty: 2 }], payment_method: 'نقدي', credit: true, customer_id: cust, paid_now: 1 })
if (door === 'collect') r = await page(base, admin, 'POST', '/admin/customer-payments', { customer_id: inv.customer_id, customer_invoice_id: inv.id, amount: 1, method: 'نقدي', request_key: 'p2-' + Date.now(), occurred_at: process.argv[5] }, {})
console.log(r.status, r.location ?? '', r.json ? JSON.stringify(r.json).slice(0, 400) : r.text.slice(-300), JSON.stringify(r.flash ?? ''))
const ch = await changes(before)
for (const [t, d] of Object.entries(ch)) { for (const a of d.added) console.log('+', t, JSON.stringify(a).slice(0, 260)); for (const c of d.changed) console.log('~', t, c.id) }
await undo(ch, before); await set(null)
if (door === 'collect') {} 
await db.end()
