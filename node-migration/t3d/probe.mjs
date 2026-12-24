// T3D — استطلاع: بيعةٌ نقديّة ثمّ طلب تعديل/ردّ على Laravel (أو AdonisJS بـ--node)، ثمّ كلّ ما تغيّر. الاستعمال: probe.mjs <user> <METHOD> <path-with-@N-for-last-sale> '<json>' [--node] [--keep]
import { login, q, db, L, N } from '../t2/lib.mjs'
import { snapshot, changes } from '../t3/lib.mjs'
import { api, page, undo } from '../t3c/lib.mjs'
const [who, method, path0, raw] = process.argv.slice(2); const base = process.argv.includes('--node') ? N : L
const cash = await login('cashier_a'); const jar = await login(who)
const pid = (await q(`select id from products where sku = 'T3-ROSE' and business_id = 1`))[0].id
const pid2 = (await q(`select id from products where sku = 'T3-THIRD' and business_id = 1`))[0].id
const cust = (await q(`select id from customers where business_id = 1 and customer_reference = 'T3C-INV'`))[0].id
const extra = process.env.CREDIT ? { credit: true, customer_id: cust, ...(process.env.PAID ? { paid_now: Number(process.env.PAID) } : {}) } : {}
const SETUP = process.env.SETUP ? JSON.parse(process.env.SETUP) : null
const sale = SETUP ? { status: 0, text: '', json: null } : await api(L, cash, 'POST', '/pos/checkout', { items: [{ id: pid, name: 'x', qty: 3 }, { id: pid2, name: 'y', qty: 2 }], payment_method: 'نقدي', ...extra })
console.log('sale', sale.status, sale.text.slice(0, 200)); const num = sale.json?.invoice ?? 'X'
const setSetting = async (bid, key, value) => { await q('delete from settings where business_id=$1 and key=$2', [bid, key]); if (value) await q(`insert into settings (business_id,key,value,created_at,updated_at) values ($1,$2,$3,now(),now())`, [bid, key, value]) }
const items = !sale.json?.invoice ? [{ id: 0 }, { id: 0 }] : await q('select id, quantity from order_items where order_id = (select id from orders where number = $1 and business_id = 1) order by id', [num])
const path = path0.replace('@N', num).replace('@I1', items[0].id).replace('@I2', items[1].id)
if (process.env.PRE) await q(process.env.PRE)
process.on('exit', () => {})
const before = await snapshot()
const r = await page(base, jar, method, path, raw ? JSON.parse(raw) : undefined, { referer: '/admin/orders' })
console.log(r.status, r.location ?? '', r.text.slice(0, 300), JSON.stringify(r.flash))
const ch = await changes(before)
for (const [t, d] of Object.entries(ch)) {
  for (const a of d.added) console.log(`+ ${t}`, JSON.stringify(Object.fromEntries(Object.entries(a).filter(([k, v]) => (process.argv.includes('--nulls') || v !== null) && !['document_snapshot', 'created_at', 'updated_at'].includes(k)))))
  for (const c of d.changed) console.log(`~ ${t}#${c.id}`, JSON.stringify(Object.fromEntries(Object.entries(c.to).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(c.from[k]) && k !== 'updated_at'))), 'was', JSON.stringify(Object.fromEntries(Object.entries(c.from).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(c.to[k]) && k !== 'updated_at'))))
  for (const c of d.removed) console.log(`- ${t}#${c}`)
}
if (!process.argv.includes('--keep')) { await undo(ch, before) }
if (process.env.POST) await q(process.env.POST)
await db.end()
