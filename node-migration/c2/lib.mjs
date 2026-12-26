// C2 — تشغيل دالّة TypeScript المنقولة على المتّجه نفسه الذي يقرؤه c2/oracle.php، ومقارنة عميقة.
import './ts.mjs'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
const R = resolve(import.meta.dirname, '../server/app/reports')
const load = (f) => import(resolve(R, f))
const [{ db }, RD, { Period }, PHP, X, Costs, Waste, Seasons, RP, Money, Sales, Ledger, Lists, Catalog, SaleLists, Dashboard, Page, Phone, Env] = await Promise.all([import(resolve(R, '../t4/env.ts')), load('report_data.ts'), load('period.ts'), load('php.ts'), load('context.ts'), load('costs.ts'), load('waste.ts'), load('seasons.ts'), load('reports.ts'), load('money.ts'), load('sales.ts'), load('ledger.ts'), load('lists.ts'), load('catalog_lists.ts'), load('sale_lists.ts'), load('dashboard.ts'), load('dashboard_page.ts'), load('phone_review.ts'), load('../t4/env.ts')])
// صفوفُ روابط الدفع توصَل كما في الخادم (c2/hooks.py يضع الملفّ حين يكون C15 في الشجرة)
if (existsSync(resolve(R, '../../start/links_c2.ts'))) await import(resolve(R, '../../start/links_c2.ts'))
export { db, PHP, X }
const users = new Map()
async function userOf(email) {
  if (!email) return null
  if (!users.has(email)) { const u = (await db.query('select * from users where email = $1', [email])).rows[0]; u.business = u.business_id ? (await db.query('select * from businesses where id = $1', [u.business_id])).rows[0] : null; users.set(email, u) }
  return users.get(email)
}
export async function ctxOf(v) { return { db, bid: v.bid ?? 0, locale: v.locale ?? 'ar', user: await userOf(v.email), now: v.now ? PHP.parse(v.now) : X.appNow(), cap: v.uncapped ? null : (v.cap ?? 500) } }
export async function call(v) {
  const c = await ctxOf(v), q = v.query ?? {}
  try {
    switch (v.op) {
      case 'report': return { out: await RP.build(c, v.key, q) }
      case 'period': { const p = RP.periodFor(c, v.key, q); return { out: { prop: await RP.periodProp(c, v.key, p), parts: p.fileParts(), prev: (p.previous() ?? []).map(PHP.stamp) } } }
      case 'sales': { const p = RP.periodFor(c, 'sales', q), till = await Sales.tillOf(c, v.branch ?? null), r = await Sales.salesReport(c, p, q.channel, q.boutique, till); return { out: { report: r, rows: Sales.rowsFor(c, r), breakdown: await Sales.paymentBreakdown(c, p, r.channel, r.branchId) } } }
      case 'drill': return { out: await Costs.drill(c, await Costs.scopeOf(c, RP.filtersFor(c, 'costs', q)), v.account_id ?? null, v.page ?? 1) }
      case 'insights': return { out: await Waste.insights(c, { branch_id: null, category_id: null, product_id: null, reason: null, ...RP.filtersFor(c, 'waste', q) }) }
      case 'suspicious': return { out: await Waste.suspiciousRows(c) }
      case 'category': return { out: X.categoryName(c.locale, v.name, v.name_en ?? null) }
      case 'season': { v.season = { ...v.season, cycle_overrides: v.season.cycle_overrides && typeof v.season.cycle_overrides === 'object' ? JSON.stringify(v.season.cycle_overrides) : v.season.cycle_overrides }; const w = Seasons.current(v.season, PHP.startOfDay(c.now)); return { out: { status: Seasons.statusOf(c, v.season), from: PHP.ymd(w.from), to: PHP.ymd(w.to) } } }
      case 'phone': return { out: Phone.problem(v.raw) }
      case 'dashboard_page': { if (v.money === false) c.user = { ...c.user, role: 'manager', dashboard_money: false }; return { out: await Page.dashboardPage(c, q, { branch: (await Sales.tillOf(c, v.branch ?? null)).branch, display: v.display ?? null, phoneReviewDismissed: v.dismissed ?? false, link: (r) => 'http://localhost/' + Env.ziggy.routes[r].uri.replace(/^\//, '') }) } }
      case 'dashboard': { if (v.money === 'owner') c.user = { ...c.user, dashboard_money: false }; if (v.money === false) c.user = { ...c.user, role: 'manager', dashboard_money: false }; return { out: await Dashboard.snapshot(c, q, (await Sales.tillOf(c, v.branch ?? null)).branch, v.display ?? null) } }
      case 'list': return { out: await list(c, v) }
      case 'derive': return { out: Ledger.derive(...v.args) }
      case 'number': return { out: PHP.numberFormat(v.x, v.n) }
      case 'money': return { out: (await Money.displayMoney(c, v.display ?? null))(v.x) }
    }
    throw new Error('op? ' + v.op)
  } catch (e) {
    if (e instanceof PHP.Abort) return { abort: e.status, message: e.message }
    return { throws: e?.code ?? e?.name, message: String(e?.message).slice(0, 200), stack: String(e?.stack).split('\n').slice(0, 4).join(' | ') }
  }
}
/** فروقٌ بمسارات. العددُ بالقيمة (5 = 5.0، 0 = -0) والترتيبُ في المصفوفات مُلزِم */
export function diff(a, b, path = '', out = []) {
  if (out.length > 8 || a === b) return out
  const ta = Array.isArray(a) ? 'a' : a === null ? 'n' : typeof a, tb = Array.isArray(b) ? 'a' : b === null ? 'n' : typeof b
  if (ta !== tb) out.push([path, a, b])
  else if (ta === 'a') { if (a.length !== b.length) out.push([path + '.length', a.length, b.length]); for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${path}[${i}]`, out) }
  else if (ta === 'object') for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) (k in a && k in b) ? diff(a[k], b[k], `${path}.${k}`, out) : out.push([`${path}.${k}`, k in a ? a[k] : '«absent»', k in b ? b[k] : '«absent»'])
  else out.push([path, a, b])
  return out
}
const LIST = { inventory: Lists.inventoryList, suppliers: Lists.suppliersList, transactions: (c, q) => Lists.transactionsList(c, q, PHP.t(c.locale, 'كل الفروع')), products: Catalog.productsList, customers: Catalog.customersList, orders: SaleLists.ordersList, expenses: SaleLists.expensesList }
async function list(c, v) {
  const query = Object.fromEntries(Object.entries(v.query).map(([k, x]) => [k, x === '' ? null : x])), d = await LIST[v.name](c, query, await Sales.tillOf(c, v.branch ?? null))
  return { title: d.title, file: d.file, parts: d.fileParts, filters: d.filters.filter(([, x]) => x !== null && x.trim() !== ''), branch: d.branch, csv: Lists.listCsv(d), fills: d.rows.map((r) => r.fill ?? null), totals: d.totals.map(([a, b]) => [a, b]), totalsColumn: d.totals.length ? (d.totalsColumn ?? 1) : null }
}
export const same = (w, g) => (w.throws ? (g.throws ? [] : [['throws', w, g.out ? '«result»' : g]]) : w.abort ? diff({ abort: w.abort, message: w.message }, { abort: g.abort, message: g.message }) : g.out === undefined ? [['', '«result»', g]] : diff(w.out, g.out))
/** ترتيبُ المفاتيح مطابقٌ أيضًا؟ (يُبلَّغ ولا يُسقِط) */
export const keyOrder = (w, g) => w.out !== undefined && g.out !== undefined && JSON.stringify(w.out).replace(/\.0(?=[,}\]])/g, '') === JSON.stringify(g.out)
