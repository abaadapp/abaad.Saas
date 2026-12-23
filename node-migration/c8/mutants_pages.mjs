// C8 — الصفحاتُ التي تكشف طفرات كلّ ملفّ، والطفراتُ المكتوبة بيد، والمكافئةُ بسببها
const U = '/admin/customers', O = '/admin/orders', LINKS = `${O}?channel=payment_link`
const people = (x) => (x.people ?? []).map((n) => ['admin_a', `${U}/${n}`])
const big = (x) => (x.big ?? []).map((n) => ['c2-big', `${U}/${n}`])
const lists = [['admin_a', U], ['admin_a', `${U}?sort=total_spent`], ['admin_a', `${U}?sort=orders`], ['admin_a', `${U}?sort=last_order`], ['admin_b', U]]
const orders = [['c2-big', O], ['admin_a', LINKS], ['c2-big', LINKS], ['admin_a', O], ['admin_b', O], ['c2-big', `${O}?page=2`], ['c2-big', `${O}?sort=total`], ['c2-big', `${O}?q=1`], ['admin_a', `${O}?q=1`], ['admin_a', `${O}?when=today`], ['admin_a', `${O}?when=tomorrow`], ['admin_a', `${O}?when=upcoming`], ['admin_a', `${O}?when=overdue`], ['admin_a', `${O}?channel=unknown`], ['admin_a', `${O}?channel=website`], ['admin_a', `${LINKS}&q=1`], ['admin_a', `${O}?sort=items_count&dir=asc`], ['c8_branch', O], ['c8_branch', LINKS], ['admin_a', `${O}?payment=${encodeURIComponent('نقدي')}`], ['admin_a', `${O}?status=${encodeURIComponent('مكتمل')}`], ['admin_a', `${O}?q=C8`]]
const gate = (x) => ['جديد', 'داخل', 'موقوف', 'بلا هاتف', 'مرفوع'].flatMap((k) => ['c8_manage', 'c8_share', 'c8_noportal'].map((w) => [w, `${U}/${x[`r_${k}`]}`])).concat([['c8_share', U], ['admin_e', U], ['admin_a', U]])
export const PATHS = {
  'support/purchases.ts': (x) => [...lists, ...people(x), ...big(x)],
  'support/register.ts': (x) => [...people(x), ...big(x)],
  'support/invoice_sql.ts': (x) => [...people(x), ...big(x)],
  'support/collections.ts': (x) => [...people(x), ...big(x)],
  'support/payment_links.ts': (x) => [...people(x), ...big(x), ['c8_cust', U + '/' + (x.people ?? [0])[0]]],
  'support/orders_list.ts': (x) => [...orders, ...(x.links ?? []).map((n) => ['admin_a', `${O}/collections/${n}`]), ...(x.bigLinks ?? []).map((n) => ['admin_a', `${O}/collections/${n}`])],
  'support/sale_cells.ts': () => orders,
  'support/portal.ts': gate,
  'support/ctx.ts': () => [...lists, ...orders, ['admin_a', `${U}?page=2&z=1`], ['admin_a', `${U}?period=custom&from=2026-01-01&to=2026-06-30`]],
  'customer_pages.ts': (x) => [...lists, ['admin_a', `${U}?missing=phone`], ['admin_a', `${U}?missing=language`], ['admin_a', `${U}?q=1`], ['admin_a', `${U}?range=all`], ...people(x), ...gate(x)],
  'order_pages.ts': (x) => [...orders, ...(x.links ?? []).map((n) => ['admin_a', `${O}/collections/${n}`]), ['cashier_a', O], ['c8_cust', O]],
}
Object.defineProperty(PATHS, 'prepare', { enumerable: false, value: async (q) => {
  const ids = async (bid, n) => (await q(`select c.id from customers c where business_id = ${bid} and deleted_at is null order by (select count(*) from customer_credit_notes n join customer_invoices i on i.id = n.customer_invoice_id where i.customer_id = c.id) desc, (select count(*) from orders o where o.customer_id = c.id) + (select count(*) from customer_invoices i where i.customer_id = c.id) desc, id limit ${n}`)).map((r) => r.id)
  return { bigLinks: (await q('select id from customer_payment_links where business_id = 7 order by id limit 2')).map((r) => r.id), people: await ids(1, 30), big: await ids(7, 12), links: (await q('select id from customer_payment_links where business_id = 1 order by id')).map((r) => r.id) }
} })
export const MANUAL = []
/** [الملفّ، نصٌّ بجوار الموضع، السبب] */
export const EQUIVALENT = [
  ['support/register.ts', "where r.kind = 'order' and r.paid is null` const pools", 'الفاتورةُ لا يكون مدفوعُها null؛ وطلبٌ بلا غطاءٍ لا صفَّ له في customer_invoice_orders'],
  ['support/register.ts', "r.kind = 'order' and r.paid is null and r.status", 'ما يزيد من الطلبات لا نصيبَ له في coveredShares فلا يُقرأ'],
  ['support/purchases.ts', 'pcn.customer_credit_note_id = pn.id and pco.status', 'لا إشعارَ دائنٍ يدويّ يغطّي طلبًا ملغًى في البذور؛ الشرطُ منقولٌ حرفيًّا ومتّجهاتُه عند C2'],
]
