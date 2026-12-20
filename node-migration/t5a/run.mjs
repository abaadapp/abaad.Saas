// T5A — مقارنة شاشات القراءة بين Laravel المرجعيّ وAdonisJS. كلّ شيء محلّيّ واصطناعيّ.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { check, compare, both, get, jarOf, dropJar, L, N, POC, q, db, snapshot, finish, setUserLocale, switchBranch, results, same } from './lib.mjs'
const t0 = Date.now()
const ONLY = (process.env.T5A_GROUPS ?? '').split(',').filter(Boolean)
const on = (g) => ONLY.length === 0 || ONLY.includes(g)
const USERS = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'admin_b', 'cashier_b', 'super', 'psales', 'suspended_a', 'admin_c', 'admin_d', 'admin_e', 'admin_f', 'manualempty_a', 'bound_a']
const ROUTES = { feed: '/admin/products/stock-feed', inv: '/admin/inventory', stocktake: '/admin/inventory/stocktake', adj: '/admin/inventory/adjustments', addons: '/admin/addons', products: '/admin/products' }

// لقطة القاعدة كلّها (بلا الجلسات): قراءة الصفحات لا تكتب شيئًا
async function dbDigest() {
  const tables = (await q("select tablename from pg_tables where schemaname = 'public' and tablename <> 'sessions' order by 1")).map((r) => r.tablename)
  const out = {}
  for (const t of tables) out[t] = (await q(`select count(*)::int c, coalesce(max(id),0)::bigint m from "${t}"`).catch(() => q(`select count(*)::int c, 0 m from "${t}"`)))[0]
  return JSON.stringify(out)
}

// ───── S: stock-feed (JSON) لكلّ دور وكلا المتجرين ─────
if (on('S')) for (const u of USERS) {
  const jar = await jarOf(u)
  const l = await get(L, jar, ROUTES.feed, { headers: { Accept: 'application/json' } }), n = await get(N, jar, ROUTES.feed, { headers: { Accept: 'application/json' } })
  const d = compare(l, n, { json: true, stripTime: true })
  check('S-stock-feed', `${u} ⇒ ${l.status}${l.location ? '→' + l.location : ''}`, d.length === 0, { d, np: n.notPorted })
  // المتصفّح (Accept: text/html): الحالة والتحويل، والجسم حرفيًّا حين ينجح
  const l2 = await get(L, jar, ROUTES.feed), n2 = await get(N, jar, ROUTES.feed)
  const d2 = compare(l2, n2, { json: true, stripTime: true })
  check('S-stock-feed', `${u} متصفّح ⇒ ${l2.status}`, d2.length === 0 || (l2.status >= 400 && l2.status === n2.status && l2.location === n2.location), { d2 })
}

finish(resolve(POC, 'results/t5a-results.json'), t0)
await db.end(); process.exit(0)
