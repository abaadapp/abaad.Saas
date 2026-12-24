/** C10 — SearchController: بحثُ اللوحة (ما يفتحه المستخدم وحدَه، وروابطُه إلى ما يفتحه)، وبحثُ المنصّة */
import { trim } from '../core/validation/php.js'
import { ln } from '../reports/context.js'
import type { Locale } from '../reports/php.js'
import { C } from '../settings/constants.js'
import * as P from '../settings/permissions.js'
import { rawurlencode } from '../settings/php.js'
import { all } from '../settings/rows.js'
import { route } from './auth.js'
import type { Handler, Web } from './web.js'

type Item = { label: string | null; meta: string; url: string }
type Row = Record<string, any>
/** ‎route($name, $id, ['q' => …])‎ بترتيب المعاملات كما كُتبت */
const linked = (name: string, query: Record<string, string>) =>
  route(name) +
  '?' +
  Object.entries(query)
    .map(([k, v]) => `${k}=${rawurlencode(v)}`)
    .join('&')
const truthy = (v: string | null): v is string => v !== null && v !== '' && v !== '0'

const SOFT = ['expenses', 'transactions']
/** أرقامُ السندات: لا تُبحث إلّا بنصٍّ فيه رقم. سبعةٌ على الأكثر */
const DOCUMENTS = [
  ['purchases', 'purchase_orders', 'number', '', 'أمر شراء', 'admin.purchases.orders'],
  ['purchases', 'supplier_invoices', 'supplier_ref', '', 'سند مورّد', 'admin.purchases.invoices'],
  ['inventory', 'goods_receipt_notes', 'number', '', 'إشعار استلام', 'admin.inventory.receipts'],
  ['inventory', 'stock_adjustments', 'number', '', 'تسوية مخزون', 'admin.inventory.adjustments'],
  ['finance', 'journal_entries', 'number', '', 'قيد يومية', 'admin.finance.journal'],
  ['expenses', 'expenses', 'reference', 'payroll', 'مصروف', 'admin.expenses.index'],
  ['finance', 'transactions', 'reference', 'and order_id is null', '', 'admin.reports.finance'],
] as const
async function documents(w: Web, term: string): Promise<Item[]> {
  if (!/\d/.test(term)) return []
  const out: Item[] = []
  for (const [section, table, column, where, meta, to] of DOCUMENTS) {
    if (!P.allows(w.user!, section)) continue
    // مصروفاتُ الرواتب لمن يقرأ الرواتب وحدَه
    const wages = P.may(w.user!, C.PERMISSIONS.PAYROLL_VIEW) ? '' : 'and payroll_key is null'
    const extra = where === 'payroll' ? wages : where
    const rows = await all(
      `select * from ${table} where business_id = $1 ${extra} and ${column} ilike $2 ${SOFT.includes(table) ? 'and deleted_at is null' : ''} order by id desc limit 3`,
      [w.bid, `%${term}%`]
    )
    for (const r of rows) {
      const q = r[column]
      const before: Record<string, string> =
        table === 'expenses' ? { month: '' } : table === 'transactions' ? { range: 'all' } : {}
      out.push({
        label: q,
        meta: meta === '' ? (truthy(r.type) ? r.type : w.t('معاملة')) : w.t(meta),
        url: linked(to, { ...before, q }),
      })
    }
  }
  return out.slice(0, 7)
}

/** ‎Search::term‎ — وأقصرُ من حرفين لا يُبحث */
const termOf = (w: Web): string | null => {
  const given = w.query.get('q') ?? ''
  if (typeof given !== 'string') throw new Error('Array to string conversion') // ‎?q[]=‎: ‏500 كما في Laravel
  const term = trim(given.replaceAll('%', ''))
  return [...term].length < 2 ? null : term
}
const groupIn = (w: Web) => (title: string, icon: string, items: Item[]) =>
  items.length ? [{ title: w.t(title), icon, items }] : []

/** الشركاتُ والمستخدمون في المنصّة كلِّها */
export const platformSearch: Handler = async (w) => {
  const term = termOf(w)
  if (term === null) return { json: { groups: [] } }
  const like = [`%${term}%`]
  const shops = await all('select id, name, owner_name from businesses where (name ilike $1 or owner_name ilike $1) limit 6', like)
  const users = await all('select id, name, email from users where (name ilike $1 or email ilike $1) and deleted_at is null limit 6', like)
  const item = (r: Row, meta: string | null, to: string): Item => ({
    label: r.name,
    meta: truthy(meta) ? meta : '—',
    url: route(to, { id: r.id }),
  })
  const group = groupIn(w)
  return {
    json: {
      groups: [
        ...group('الشركات', 'building-2', shops.map((b) => item(b, b.owner_name, 'super-admin.businesses.show'))),
        ...group('المستخدمون', 'users', users.map((u) => item(u, u.email, 'super-admin.users.show'))),
      ],
    },
  }
}
export const search: Handler = async (w) => {
  const term = termOf(w)
  if (term === null) return { json: { groups: [] } }
  const u = w.user!
  const like = [w.bid, `%${term}%`]
  const find = async (may: boolean, sql: string, item: (r: Row) => Item): Promise<Item[]> =>
    may ? (await all(sql, like)).map(item) : []
  const products = await find(
    P.allows(u, 'products'),
    'select id, name, name_en, sku from products where business_id = $1 and (name ilike $2 or name_en ilike $2 or sku ilike $2) and deleted_at is null limit 5',
    (p) => ({
      label: ln(w.locale as Locale, p.name, p.name_en),
      meta: truthy(p.sku) ? p.sku : '—',
      url: route('admin.products.show', { id: p.id }),
    })
  )
  const seesOrders = P.allows(u, 'orders')
  const orders = await find(
    seesOrders || P.allows(u, 'pos'),
    'select number, customer_name from orders where business_id = $1 and is_held = false and (number ilike $2 or customer_name ilike $2) order by id desc limit 5',
    (o) => ({
      label: o.number,
      meta: o.customer_name ?? w.t('عميل نقدي'),
      url: route(seesOrders ? 'admin.orders.show' : 'pos.order-details', { number: o.number }),
    })
  )
  const customers = await find(
    P.allows(u, 'customers'),
    'select id, name, phone from customers where business_id = $1 and (name ilike $2 or phone ilike $2) and deleted_at is null limit 5',
    (c) => ({
      label: c.name,
      meta: truthy(c.phone) ? c.phone : '—',
      url: route('admin.customers.show', { id: c.id }),
    })
  )
  const suppliers = await find(
    P.allows(u, 'suppliers'),
    'select name, phone, contact_person from suppliers where business_id = $1 and (name ilike $2 or phone ilike $2 or contact_person ilike $2) limit 5',
    (s) => ({
      label: s.name,
      meta: truthy(s.phone) ? s.phone : truthy(s.contact_person) ? s.contact_person : '—',
      url: linked('admin.suppliers.index', { q: s.name }),
    })
  )
  const group = groupIn(w)
  return {
    json: {
      groups: [
        ...group('المنتجات', 'package', products),
        ...group('الطلبات', 'shopping-cart', orders),
        ...group('العملاء', 'users', customers),
        ...group('الموردين', 'truck', suppliers),
        ...group('السندات والمعاملات', 'receipt', await documents(w, term)),
      ],
    },
  }
}
