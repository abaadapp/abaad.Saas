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
  return main('money', L, run)
}, ['seed.php', '../c2/seed.php'])
process.exit(failed ? 1 : 0)
