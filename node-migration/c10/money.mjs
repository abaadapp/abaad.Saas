// C10 — ما فيه مبالغُ من صفحات اللوحة، على بيانات C2 الغنيّة (مبيعاتٌ وفواتيرُ ومصروفاتٌ ودفتر): ‎node c10/money.mjs [--only=re] [--verbose]‎
import { enter, get, patch, post, xhr } from './kit.mjs'
import { run, SID } from './runner.mjs'
import { main, world } from './world.mjs'
const failed = await world(async (ids) => {
  const L = [], add = (name, steps, more = {}) => L.push({ name, steps, ...more }), uid = (k) => ids.users[`${k}@poc.test`]
  const usd = "insert into currencies (business_id, code, name, symbol, rate, is_base, active) values (1, 'USD', 'دولار', '$', 2.6, false, true) on conflict do nothing"
  // لوحةُ المتجر: أرقامُها من بيانات C2 (seed-money.php)
  for (const who of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'admin_b']) add(`dashboard/${who}`, [...enter(who), get('/admin/dashboard'), xhr(get('/admin/dashboard?range=year')), get('/admin/dashboard?range=today')])
  add('dashboard/en branch currency', [...enter('admin_a'), patch(SID, { current_branch: 1, display_currency: 'USD' }), get('/admin/dashboard')], { before: usd + `; update users set locale = 'en' where id = ${uid('admin_a')}` })
  add('dashboard/money hidden', [...enter('manager_a'), get('/admin/dashboard')], { before: `update users set dashboard_money = false where id = ${uid('manager_a')}` })
  add('dashboard/phone review dismissed', [...enter('admin_a'), post('/admin/dashboard/phone-review/dismiss'), get('/admin/dashboard')])
  return main('money', L, run)
}, ['seed.php', '../c2/seed.php'])
process.exit(failed ? 1 : 0)
