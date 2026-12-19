// T3B — استطلاع: طلبٌ واحد على Laravel (أو AdonisJS بـ--node)، ثمّ ما تغيّر في القاعدة مختصرًا. الاستعمال: probe.mjs <user> '<json>' [--node] [--keep]
import { login, q, db, L, N } from '../t2/lib.mjs'
import { snapshot, changes } from '../t3/lib.mjs'
const who = process.argv[2]; const body = JSON.parse(process.argv[3]); const base = process.argv.includes('--node') ? N : L
const jar = await login(who); const before = await snapshot()
const r = await fetch(base + '/pos/checkout', { method: 'POST', redirect: 'manual', headers: { Cookie: jar.ck(), Referer: L + '/pos', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) }, body: JSON.stringify(body) })
console.log(r.status, (await r.text()).slice(0, 900))
const ch = await changes(before)
const skip = new Set(process.argv.includes('--all') ? [] : ['branch_stocks', 'inventory_movements', 'products', 'order_items'])
for (const [t, d] of Object.entries(ch)) {
  if (skip.has(t)) { console.log(`${t}: +${d.added.length} ~${d.changed.length}`); continue }
  for (const a of d.added) console.log(`+ ${t}`, JSON.stringify(Object.fromEntries(Object.entries(a).filter(([k, v]) => v !== null && !['document_snapshot', 'created_at', 'updated_at'].includes(k)))))
  for (const c of d.changed) console.log(`~ ${t}#${c.id}`, JSON.stringify(c.from), '→', JSON.stringify(c.to))
}
if (!process.argv.includes('--keep')) {
  for (const [t, d] of Object.entries(ch)) for (const c of d.changed) { const cols = Object.keys(c.from); await q(`update "${t}" x set ${cols.map((k) => `"${k}" = r."${k}"`).join(', ')} from jsonb_populate_record(null::"${t}", $1::jsonb) r where x.id = $2`, [JSON.stringify(c.from), c.id]) }
  const order = ['journal_lines', 'journal_entries', 'customer_payment_allocations', 'customer_payments', 'customer_invoice_items', 'customer_invoice_orders', 'customer_invoices', 'transactions', 'inventory_movements', 'order_items', 'point_transactions', 'coupon_redemptions', 'activity_logs', 'branch_stocks', 'orders']
  for (const t of [...Object.keys(ch).filter((t) => !order.includes(t)), ...order]) if (ch[t]?.added.length) await q(`delete from "${t}" where id = any($1)`, [ch[t].added.map((r) => r.id)])
}
await db.end()
