// T3 — استطلاع: بيعةٌ واحدة على Laravel، ثمّ كلّ ما تغيّر في القاعدة كلّها (كلّ جدول: صفوفٌ جديدة وصفوفٌ تبدّلت).
import { login, send, q, db, L } from '../t2/lib.mjs'
import { snapshot, changes } from './lib.mjs'
const who = process.argv[2] || 'cashier_a'; const body = JSON.parse(process.argv[3] || 'null')
const jar = await login(who)
const before = await snapshot()
const sku = async (s, bid) => (await q('select id from products where sku=$1 and business_id=$2', [s, bid]))[0].id
const bid = jar.email.endsWith('_b@poc.test') ? 2 : 1
const payload = body ?? { items: [{ id: await sku('T3-ROSE', bid), name: 'x', qty: 2 }, { id: await sku('T3-BAISA', bid), name: 'x', qty: 3 }], payment_method: 'نقدي' }
const r = await send(L, 'POST', '/pos/checkout', jar, payload, { Referer: L + '/pos', Accept: 'application/json' })
console.log(r.status, r.text.slice(0, 600))
console.log(JSON.stringify(await changes(before), null, 1))
await db.end()
