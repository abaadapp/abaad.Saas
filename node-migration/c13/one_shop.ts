/**
 * C13 — حصرُ الكتابة في متجرٍ واحد (server/app/t4/one_shop.ts) على القاعدة نفسِها، بلا شاشات: ما يُسمح وما يُردّ، ولو أخطأت الشاشة أو خُدع قارئُ الجمل.
 *   ABAAD_NODE_WRITE_SHOP=1 node --import ./server/node_modules/@poppinss/ts-exec/build/index.js c13/one_shop.ts      يجعل متجر 1 تجريبيًّا أثناءه ويعيده
 */
import { asking, targets } from '../server/app/t4/one_shop.js'
import { db } from '../server/app/t4/env.js'
import { spawnSync } from 'node:child_process'
const psql = (s: string) => { const r = spawnSync(`${process.env.PGBIN}/psql`, ['-d', process.env.ABAAD_POC_DB!, '-At', '-v', 'ON_ERROR_STOP=1', '-c', s], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return r.stdout.trim() }
let bad = 0, n = 0
const ok = (what: string, pass: boolean, more = '') => { n++; if (!pass) bad++; console.log(`${pass ? 'PASS' : 'FAIL'}  ${what}${pass ? '' : ' ' + more}`) }
const as = <T,>(mode: any, f: () => Promise<T>) => asking.run({ mode }, f)
const says = async (f: () => Promise<unknown>) => { try { await f(); return 'done' } catch (e: any) { return String(e.message) } }
const inTx = (sqls: string[]) => async () => { const c = await db.connect(); try { await c.query('begin'); for (const s of sqls) await c.query(s); await c.query('commit') } catch (e) { await c.query('rollback'); throw e } finally { c.release() } }
const was = psql('select is_demo from businesses where id = 1'), one = (t: string, b: number) => psql(`select min(id) from ${t} where business_id = ${b}`)
const p1 = one('products', 1), p5 = one('products', 2), seed = (b: number) => psql(`insert into orders (business_id, number, created_at, updated_at) values (${b}, 'C13-ONE', now(), now()) returning id`).split('\n')[0], o1 = seed(1), o5 = seed(2), s1 = psql(`insert into order_items (order_id, name, quantity, price, total, created_at, updated_at) values (${o1}, 'x', 1, 1, 1, now(), now()), (${o5}, 'x', 1, 1, 1, now(), now())`), print = () => psql("select md5(string_agg(x, '' order by x)) from (select 'p' || p::text as x from products p where business_id <> 1 union all select 'o' || o::text from orders o where business_id <> 1 union all select 'i' || i::text from order_items i join orders o on o.id = i.order_id where o.business_id <> 1 union all select 'b' || b::text from businesses b where id <> 1 union all select 'u' || u::text from users u where business_id is distinct from 1) z")
ok('الجداولُ تُقرأ من الجملة', JSON.stringify(targets("with a as (delete from x where n = 'update zz set') insert into \"y\" (a) select 1 on conflict (a) do update set b = 1").map((t) => t.table)) === '["x","y"]' && targets('select * from t for update of t skip locked').length === 0)
try {
  psql('update businesses set is_demo = false where id = 1')
  ok('متجرٌ ليس تجريبيًّا: لا كتابة', /not a demo shop/.test(await says(() => as('shop', () => db.query('update products set name = name where id = $1', [p1])))))
  psql('update businesses set is_demo = true where id = 1'); const before = print()
  ok('متجرُه: سطرٌ وحده', (await says(() => as('shop', () => db.query('update products set name = name where id = $1', [p1])))) === 'done')
  ok('متجرُه: معاملةٌ وفيها savepoint وسطرُ طلب', (await says(() => as('shop', inTx([`update orders set notes = 'c13' where id = ${o1}`, 'savepoint s', `update order_items set note = 'c13' where order_id = ${o1}`, 'release savepoint s'])))) === 'done' && psql(`select notes from orders where id = ${o1}`) === 'c13')
  ok('وبالنداء القديم (callback)', await new Promise((r) => as('shop', async () => { (db as any).query('update products set name = name where id = $1 returning id', [p1], (e: any, x: any) => r(!e && x.rowCount === 1)) })))
  const refused = async (what: string, mode: string, f: () => Promise<unknown>) => { const m = await says(() => as(mode, f)); ok(what, /refused|read-only/.test(m), m) }
  await refused('منتجُ متجرٍ آخر: سطرٌ وحده', 'shop', () => db.query('update products set name = $1 where id = $2', ['سُرق', p5]))
  await refused('منتجُ متجرٍ آخر: وسطَ معاملةٍ صحيحة', 'shop', inTx([`update products set name = 'ok' where id = ${p1}`, `update products set name = 'سُرق' where id = ${p5}`]))
  await refused('وتحت savepoint', 'shop', inTx(['savepoint s', `update products set name = 'سُرق' where id = ${p5}`, 'release savepoint s']))
  await refused('وتحت savepoint رُدّ ما بعده', 'shop', inTx(['savepoint s', `update products set name = 'سُرق' where id = ${p5}`, 'savepoint z', 'rollback to savepoint z']))
  await refused('وداخل CTE', 'shop', () => db.query(`with x as (update orders set notes = 'سُرق' where id = ${o5} returning 1) select * from x`))
  await refused('سطرُ طلبٍ لغيره (بلا عمود متجر)', 'shop', () => db.query(`update order_items set note = 'سُرق' where order_id = ${o5}`))
  await refused('صفُّ متجرٍ آخر', 'shop', () => db.query("update businesses set name = 'سُرق' where id = 2"))
  await refused('جدولٌ لا متجرَ له', 'shop', () => db.query("update plans set name = name"))
  await refused('نقلُ منتجه إلى غيره', 'shop', () => db.query(`update products set business_id = 2 where id = ${p1}`))
  for (const m of ['view', 'none']) for (const [what, f] of [['سطرٌ وحده', () => db.query(`update products set name = 'x' where id = ${p1}`)], ['معاملة', inTx([`update products set name = 'x' where id = ${p1}`])], ['وما لا يُرى في الجملة: ترفضه PostgreSQL', () => db.query("do $$ begin execute 'upd' || 'ate products set name = name'; end $$")]] as [string, () => Promise<unknown>][]) { const s = await says(() => (m === 'none' ? f() : as(m, f))); ok(`${m === 'none' ? 'خارجَ أيّ طلب' : 'مشاهِد'}: ${what}`, /refused|read-only/.test(s), s) }
  await refused('زائرٌ يمحو', 'guest', () => db.query(`delete from products where id = ${p1}`))
  await refused('زائرٌ يكتب لمتجرٍ آخر', 'guest', () => db.query(`update products set name = 'x' where id = ${p5}`))
  await refused('مشاهِدٌ يتّصل بخارج', 'view', () => fetch('http://127.0.0.1:1/'))
  ok('مشاهِدٌ يفتح: الجلسةُ والكاش', (await says(() => as('view', async () => { await db.query("insert into cache (key, value, expiration) values ('c13-one', 'x', 1) on conflict (key) do update set value = 'y'"); await inTx(["select payload from sessions where id = 'none' for update", "update sessions set last_activity = last_activity where id = 'none'"])(); await db.query("delete from cache where key = 'c13-one'") }))) === 'done')
  await refused('وفي معاملة الجلسة لا يمرّ غيرُها', 'view', inTx(["select payload from sessions where id = 'none' for update", `update products set name = 'x' where id = ${p1}`]))
  ok('وبعد الردّ تعود الوصلةُ سليمة', (await says(() => as('shop', () => Promise.all(Array.from({ length: 12 }, () => db.query('update products set name = name where id = $1', [p1])))))) === 'done')
  // ازدحامٌ على الوصلات: طلباتٌ من كلّ نوعٍ تنتظر معًا، ولا يأخذ أحدُها صلاحيّةَ غيره
  const crowd = await Promise.all(Array.from({ length: 120 }, (_, i) => as(i % 2 ? 'view' : 'shop', () => says(() => db.query('update products set name = name where id = $1', [p1])))))
  ok('ازدحام: للمتجر كلُّها، وللمشاهِد ولا واحدة', crowd.every((m, i) => (i % 2 ? /refused/.test(m) : m === 'done')), JSON.stringify(crowd.filter((m, i) => (i % 2 ? !/refused/.test(m) : m !== 'done')).length))
  ok('لا صفَّ لغير المتجر تبدّل', print() === before)
} finally { psql(`update businesses set is_demo = '${was}' where id = 1; delete from order_items where order_id in (${o1}, ${o5}); delete from orders where id in (${o1}, ${o5})`); await db.end() }
console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] حصرُ الكتابة — ${n} فحصًا، ${bad} ساقط`); process.exit(bad ? 1 : 0)
