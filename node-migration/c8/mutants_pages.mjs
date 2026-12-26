// C8 — الصفحاتُ التي تكشف طفرات كلّ ملفّ، والطفراتُ المكتوبة بيد، والمكافئةُ بسببها
import { UNBILLED } from './scenarios_money.mjs'
const U = '/admin/customers', O = '/admin/orders', LINKS = `${O}?channel=payment_link`
const people = (x) => (x.people ?? []).map((n) => ['admin_a', `${U}/${n}`])
const big = (x) => (x.big ?? []).map((n) => ['c2-big', `${U}/${n}`])
const lists = [['admin_a', U], ['admin_a', `${U}?sort=total_spent`], ['admin_a', `${U}?sort=orders`], ['admin_a', `${U}?sort=last_order`], ['admin_b', U]]
const orders = [['c2-big', O], ['admin_a', LINKS], ['c2-big', LINKS], ['admin_a', O], ['admin_b', O], ['c2-big', `${O}?page=2`], ['c2-big', `${O}?sort=total`], ['c2-big', `${O}?q=1`], ['admin_a', `${O}?q=1`], ['admin_a', `${O}?when=today`], ['admin_a', `${O}?when=tomorrow`], ['admin_a', `${O}?when=upcoming`], ['admin_a', `${O}?when=overdue`], ['admin_a', `${O}?channel=unknown`], ['admin_a', `${O}?channel=website`], ['admin_a', `${LINKS}&q=1`], ['admin_a', `${O}?sort=items_count&dir=asc`], ['c8_branch', O], ['c8_branch', LINKS], ['admin_a', `${O}?payment=${encodeURIComponent('نقدي')}`], ['admin_a', `${O}?status=${encodeURIComponent('مكتمل')}`], ['admin_a', `${O}?q=${encodeURIComponent('عميل كامل')}`]]
const B = '/admin/preparation'
const board = (x) => [['admin_a', B], ['c8_prepb1', B], ['c8_prep', B], ['c8_prepgone', B], ['c8_prepall', B], ['admin_a', B, `update branches set deleted_at = '2026-01-01' where business_id = 1 and id <> ${x.b1}`], ['c8_prepb1', `${B}?when=today`, UNBILLED], ['admin_a', B, "update order_items set custom_details = ((custom_details::jsonb - 'v') || '{\"colors\": [\"أحمر\"]}')::json where custom_details is not null"], ['admin_a', B, `insert into branch_user (user_id, branch_id) values (${x.admin_a}, ${x.b1})`],  ['c8_preplive', B], ['c8_prepb1', B, `update branches set deleted_at = '2026-01-01' where id = ${x.b1}`], ['manager_a', B], ['admin_b', B], ['admin_a', `${B}?branch=${x.b1}`], ['c8_prepb1', `${B}?branch=${x.b2}`], ...['today', 'tomorrow', 'overdue', 'upcoming'].map((w) => ['admin_a', `${B}?when=${w}`]), ['admin_a', `${B}?type=delivery`], ['admin_a', `${B}?type=pickup&when=tomorrow`], ['admin_a', `${B}?show=500&from=600`]]
const gate = (x) => ['جديد', 'داخل', 'موقوف', 'بلا هاتف', 'مرفوع'].flatMap((k) => ['c8_manage', 'c8_share', 'c8_noportal'].map((w) => [w, `${U}/${x[`r_${k}`]}`])).concat([['c8_share', U], ['admin_e', U], ['admin_a', U]])
export const PATHS = {
  'support/purchases.ts': (x) => [...lists, ...people(x), ...big(x)],
  'support/register.ts': (x) => [...people(x), ...big(x)],
  'support/invoice_sql.ts': (x) => [...people(x), ...big(x)],
  'support/collections.ts': (x) => [...people(x), ...big(x)],
  'support/payment_links.ts': (x) => [...people(x), ...big(x), ['c8_cust', U + '/' + (x.people ?? [0])[0]]],
  'support/orders_list.ts': (x) => [...orders, ...(x.links ?? []).map((n) => ['admin_a', `${O}/collections/${n}`]), ...(x.bigLinks ?? []).map((n) => ['admin_a', `${O}/collections/${n}`])],
  'support/board.ts': board,
  'support/scope.ts': board,
  'support/collect_offer.ts': board,
  'support/arrangement.ts': board,
  'support/image.ts': board,
  'support/payment_state.ts': board,
  'preparation.ts': board,
  'support/sale_cells.ts': () => orders,
  'support/portal.ts': gate,
  'support/ctx.ts': () => [...lists, ...orders, ['admin_a', `${U}?page=2&z=1`], ['admin_a', `${U}?period=custom&from=2026-01-01&to=2026-06-30`]],
  // وضبطُ متجرٍ آخر أُطفئ وضبطُنا لم يُكتب
  'customer_pages.ts': (x) => [...lists, ['admin_a', `${U}/${(x.people ?? [0])[0]}`, "insert into settings (business_id, key, value) select 2, k, '0' from unnest(array['customer_birthdays_enabled', 'customer_sale_blocking_enabled']) k where not exists (select 1 from settings where business_id = 2 and key = k); delete from settings where business_id = 1 and key in ('customer_birthdays_enabled', 'customer_sale_blocking_enabled')"], ['admin_a', `${U}?missing=phone`], ['admin_a', `${U}?missing=language`], ['admin_a', `${U}?q=1`], ['admin_a', `${U}?range=all`], ...people(x), ...gate(x)],
  'order_pages.ts': (x) => [...orders, ...(x.links ?? []).map((n) => ['admin_a', `${O}/collections/${n}`]), ['cashier_a', O], ['c8_cust', O], ['manager_a', O], ['c8_orders', O], ['manager_a', LINKS], ['c8_orders', LINKS]],
}
Object.defineProperty(PATHS, 'prepare', { enumerable: false, value: async (q) => {
  const ids = async (bid, n) => (await q(`select c.id from customers c where business_id = ${bid} and deleted_at is null order by (select count(*) from customer_credit_notes n join customer_invoices i on i.id = n.customer_invoice_id where i.customer_id = c.id) desc, (select count(*) from orders o where o.customer_id = c.id) + (select count(*) from customer_invoices i where i.customer_id = c.id) desc, id limit ${n}`)).map((r) => r.id)
  return { bigLinks: (await q('select id from customer_payment_links where business_id = 7 order by id limit 2')).map((r) => r.id), people: await ids(1, 30), big: await ids(7, 12), links: (await q('select id from customer_payment_links where business_id = 1 order by id')).map((r) => r.id) }
} })
export const MANUAL = [
  // [الملفّ، النصّ، البديل]
  ['support/board.ts', "status not in (${list(C.STATUS.CLOSED)})`\nconst tasks", "status is not null`\nconst tasks"],
  ['support/board.ts', 'status not in (${list(C.BOARD.TASK_CLOSED)})', 'status is not null'],
  ['support/board.ts', "invoices\n        ? sql", "true\n        ? sql"],
  ['support/board.ts', 'if (i.is_gift_card) return true', ''],
  ['support/board.ts', "o.channel !== R.SALE.WEBSITE) return false", 'false) return false'],
  ['support/board.ts', '!i.has_product || !(i.tracks_stock ?? true)', 'true'],
  ['support/board.ts', '...(opt.mayCancel ? [] : [R.STR.CANCELLED])', ''],
  ['support/board.ts', 'o.channel === R.SALE.WEBSITE && opt.thermal', 'opt.thermal'],
  ['support/board.ts', "o.occasion_type === 'other' && isFilled(o.occasion_text)", 'false'],
  ['support/board.ts', '...C.BOARD.NEVER, ', ''],
  ['support/board.ts', ', ...notFor(p.fulfillment_type)]\n  return', ']\n  return'],
  ['support/board.ts', 'await Jobs.expireClaims(r.http)', ''],
  ['support/board.ts', "details: mayEdit ? formData(p) : null", 'details: null'],
  ['support/board.ts', "o.is_gift && o.fulfillment_type === DELIVERY && !isFilled(o.delivery_address)", 'false'],
  ['support/board.ts', 'if (fl(i.outstanding) <= 0) return', 'if (false) return'].slice(0, 0),
  ['support/scope.ts', 'if (P.isOwner(c.user) || ', 'if ('],
  ['support/scope.ts', 'allowed.length && !beyond', 'false'],
  ['support/scope.ts', '(${scope.allowed}::bigint[])`}', '(${scope.allowed}::bigint[]) or true`}'],
  ['support/scope.ts', 'return n > mine.length ?', 'return true ?'],
  ['support/scope.ts', 'mine.some((b) => b.id === id)', 'id > 0'],
  ['support/collect_offer.ts', "if (o.status === R.STR.CANCELLED || o.payment_status !== 'غير مدفوع') return null", ''],
  ['support/collect_offer.ts', "if (!P.may(c.user, 'customerPayment.create'))", 'if (false)'],
  ['support/collect_offer.ts', 'if (o.customer_id === null)', 'if (false)'],
  ['support/collect_offer.ts', "P.may(c.user, 'customerInvoice.issue')", 'true'],
  ['support/collect_offer.ts', 'due: may ? due : null', 'due'],
  ['support/arrangement.ts', '< 2', '< 1'],
  ['support/arrangement.ts', 'internal: phpBool(f.internal)', 'internal: false'],
  ['support/image.ts', "existsSync(diskPath('public', display))", 'false'],
  ['support/image.ts', "existsSync(diskPath('public', display))", 'true'],
  ['support/image.ts', "if (raw.startsWith('http')) return raw", ''],
  ['preparation.ts', 'scope.allowed === null && scope.chosen === null && mine.length > 1', 'true'],
  ['preparation.ts', 'branches: mine.length > 1 ? mine : []', 'branches: mine'],
  ['preparation.ts', 'invoices && mayEdit ?', 'mayEdit ?'],
  ['preparation.ts', 'if (await worksAt(c, b.id)) branches.push(b)', 'branches.push(b)'],
  ['preparation.ts', 'thermal: Boolean(c.shop.business.thermal_delivery_note_enabled)', 'thermal: false'],
  ['customer_pages.ts', "shared\n    ? await first", "true\n    ? await first"],
  ['order_pages.ts', 'mayDelete: P.isOwner(c.user)', 'mayDelete: true'],
  ['order_pages.ts', "const finance = P.allows(c.user, 'finance')", 'const finance = true'],
  ['support/payment_links.ts', "can: P.may(user, 'paymentLink.create')", 'can: true'],
  ['support/payment_links.ts', "P.may(user, 'customerPayment.create') && P.allows(user, 'finance')", 'true'],
  ['support/payment_links.ts', "l.status <> 'failed'", 'true'],
].filter((m) => m.length)
/** [الملفّ، نصٌّ بجوار الموضع، السبب] */
export const EQUIVALENT = [
  // ما يزيد من صفوفٍ يُوضع في خريطةٍ مفتاحُها المعرّف، ولا يُقرأ منها إلّا بمعرّفاتٍ أُخذت قبلها من متجر السائل: القراءةُ أثقلُ والجوابُ واحد
  ['support/collections.ts', 'and o.business_id = ${r.bid} order by o.order', 'يُجمع بمعرّف الفاتورة، ولا يُقرأ إلّا بفواتير سندات العميل'],
  ['support/orders_list.ts', "from orders where business_id = ${r.bid} and id = any(${ids('order')}", 'orderRows لا يُقرأ منها إلّا keys الصفحة، وهي من متجر السائل'],
  ['support/orders_list.ts', "${await linkFilter(r, q)} and l.id = any(${ids('link')}", 'linkRows لا يُقرأ منها إلّا keys الصفحة، وهي من المرشِّح نفسه'],
  ['support/board.ts', 'where o.business_id = ${r.bid} and o.id in (${list(ids)})', 'البطاقاتُ توضع في cards بمعرّفها، ولا يُعرض إلّا ما في صفحة اللوحة (preparation.ts)'],
  ['support/board.ts', 'where p.business_id = ${r.bid} and p.id in (${list(ids)})', 'البطاقاتُ توضع في cards بمعرّفها، ولا يُعرض إلّا ما في صفحة اللوحة (preparation.ts)'],
  ['support/payment_state.ts', 'where o.business_id = ${r.bid} and o.id in (${list(ids)})', 'خريطةٌ يُقرأ منها بمعرّفات طلبات الصفحة وحدها'],
  // ما يمنعه قيدٌ في القاعدة أو بناءُ الاستعلام
  ['support/collections.ts', 'order by l.id desc limit 1) as link', 'customer_payment_links.customer_payment_id فريد: لا رابطان لسندٍ واحد'],
  ['support/register.ts', "where r.kind = 'order' and r.paid is null` const pools", 'paid خاليةٌ لطلبٍ حيٍّ تغطّيه فاتورةٌ صادرة وحده (الفاتورةُ لا تخلو)؛ وما يزيد من الطلبات فواتيرُه لا طلبَ مغطًّى فيها ليس في القائمة من قبل'],
  ['support/register.ts', "r.kind = 'order' and r.paid is null and r.status", 'paid خاليةٌ لطلبٍ غير ملغى تغطّيه فاتورةٌ صادرة وحده؛ وما يزيد لا نصيبَ له في coveredShares فلا يُقرأ'],
]
