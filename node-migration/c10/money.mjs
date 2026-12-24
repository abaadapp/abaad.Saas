// C10 — ما فيه مبالغُ من صفحات اللوحة، على بيانات C2 الغنيّة (مبيعاتٌ وفواتيرُ ومصروفاتٌ ودفتر): ‎node c10/money.mjs [--only=re] [--verbose]‎
import { enter, get, patch, post, xhr } from './kit.mjs'
import { run, SID } from './runner.mjs'
import { main, world } from './world.mjs'
const failed = await world(async (ids) => {
  // «آخرُ الطلبات» مرتّبةٌ بـordered_at وحدَه، فبيعتان في ثانيةٍ واحدة لا ترتيبَ بينهما في Laravel: تُباعَد المتساوياتُ ثانيةً ثانية
  const apart = "update orders o set ordered_at = o.ordered_at + t.n * interval '1 second' from (select id, row_number() over (partition by business_id, ordered_at order by id) - 1 as n from orders) t where t.id = o.id and t.n > 0"
  const L = [], add = (name, steps, more = {}) => L.push({ name, steps, ...more, before: [apart, more.before ?? []].flat() }), uid = (k) => ids.users[`${k}@poc.test`]
  // USD في بيانات C2 (seed.php)
  // لوحةُ المتجر: أرقامُها من بيانات C2 (seed-money.php)
  for (const who of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'admin_b']) add(`dashboard/${who}`, [...enter(who), get('/admin/dashboard'), xhr(get('/admin/dashboard?range=year')), get('/admin/dashboard?range=today')])
  add('dashboard/en branch currency', [...enter('admin_a'), patch(SID, { current_branch: 1, display_currency: 'USD' }), get('/admin/dashboard')], { before: `update users set locale = 'en' where id = ${uid('admin_a')}` })
  add('dashboard/money hidden', [...enter('manager_a'), get('/admin/dashboard')], { before: `update users set dashboard_money = false where id = ${uid('manager_a')}` })
  add('dashboard/phone review dismissed', [...enter('admin_a'), post('/admin/dashboard/phone-review/dismiss'), get('/admin/dashboard')])
  // أبعاد تطبيقًا: بطاقاتُ اليوم من أرقام اللوحة نفسِها، وأزرارٌ لما يُفتح، ومن لا يرى اللوحة إلى صفحته
  const today = "update orders set ordered_at = (now() at time zone 'Asia/Muscat')::date + interval '1 minute' * (id % 5) where business_id = 1 and id in (select id from orders where business_id = 1 order by id desc limit 6); update customers set created_at = (now() at time zone 'Asia/Muscat')::date where id in (select id from customers where business_id = 1 order by id limit 2); update customers set created_at = date_trunc('month', now() at time zone 'Asia/Muscat') - interval '10 days' where id in (select id from customers where business_id = 1 order by id offset 2 limit 2)"
  const app = (who, before = [], more = []) => [[...enter(who), ...more, get('/app'), xhr(get('/app'))], { before: [today, before].flat() }], hide = (who) => `update users set dashboard_money = false where id = ${uid(who)}`
  for (const who of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'cashier_a', 'delivery_a', 'manual_a', 'manualempty_a', 'admin_b', 'admin_c', 'super', 'psales']) add(`app/${who}`, ...app(who))
  for (const branch of [1, 2, 999]) for (const who of ['admin_a', 'manager_a']) add(`app/branch ${branch} ${who}`, ...app(who, who === 'manager_a' ? hide(who) : [], [patch(SID, { current_branch: branch })]))
  add('app/en currency', ...app('admin_a', `update users set locale = 'en' where id = ${uid('admin_a')}`, [patch(SID, { display_currency: 'USD' })]))
  add('app/money hidden en', ...app('manager_a', [hide('manager_a'), `update users set locale = 'en' where id = ${uid('manager_a')}`]))
  for (const [n, list] of [['nothing', '[]'], ['dashboard only', '["dashboard"]'], ['dashboard and customers', '["dashboard","customers"]'], ['orders without dashboard', '["orders"]'], ['till only', '["pos"]'], ['finance', '["dashboard","finance","orders"]'], ['damaged', '"[\\"dashboard\\"]"']]) add(`app/list: ${n}`, ...app('manual_a', `update users set permissions = '${list}', permissions_known = '2027-01' where id = ${uid('manual_a')}`))
  add('app/quiet day', ...app('admin_a', "update orders set ordered_at = ordered_at - interval '3 days'"))
  return main('money', L, run)
}, ['seed.php', '../c2/seed.php'])
process.exit(failed ? 1 : 0)
