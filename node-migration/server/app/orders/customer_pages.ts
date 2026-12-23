/** C8 — قائمةُ العملاء وملفُّ العميل: Admin\CustomerController::index وPageController::customersShow */
import type { LaravelRequest } from '../core/validation/index.js'
import { searchTerm } from '../reports/lists.js'
import { fl, t, truthy } from '../reports/php.js'
import { raw, sql, when, type Frag, type Row } from '../reports/sql.js'
import { branchList } from '../settings/branches.js'
import { Abort, routeUrl, type Ctx, type Reply } from '../settings/http.js'
import { all, first, idParam } from '../settings/rows.js'
import { C } from './constants.js'
import { collections, pending, received } from './support/collections.js'
import * as X from './support/ctx.js'
import { reviewCount, reviewIds, status } from './support/customer_phone.js'
import { panel as paymentLinks } from './support/payment_links.js'
import * as portal from './support/portal.js'
import {
  lastPurchase,
  PURCHASES,
  purchasesCount,
  purchasesTotal,
  storeTotal,
} from './support/purchases.js'
import { customerRows, customerTotals } from './support/register.js'

const PER = 10
export const SORTS: Record<string, string> = {
  name: 'name',
  orders: 'purchases_count',
  total_spent: 'purchases_total',
  last_order: 'last_purchase_at',
  points: 'points',
}
export async function filter(r: X.Reading, q: Record<string, unknown>) {
  const term = searchTerm(q)
  const like = `%${term}%`
  const missing = X.text(q, 'missing')
  const review = missing === 'phone' ? await reviewIds(r.bid) : null
  return sql`from customers where business_id = ${r.bid} and deleted_at is null${when(
    truthy(term),
    () =>
      sql` and (name ilike ${like} or name_en ilike ${like} or phone ilike ${like} or email ilike ${like})`
  )}${when(missing === 'language', () => raw(' and language is null'))}${when(
    review,
    () => sql` and id = any(${review}::bigint[])`
  )}`
}
function listRow(c: Row) {
  const last = lastPurchase(c)
  return {
    id: c.id,
    name: c.name,
    name_en: c.name_en,
    label: c.name,
    phone: c.phone,
    email: c.email,
    orders: purchasesCount(c),
    total_spent: purchasesTotal(c),
    last_order: last?.date ?? '—',
    last_purchase: last,
    points: c.points,
    language: c.language,
    phone_status: status(c.phone, c.contact_phone, c.name),
  }
}
const number = async (r: X.Reading, f: Frag): Promise<number> => (await X.row(r, f))!.n as number

export async function index(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const r = X.reading(c)
  const l = r.locale
  const q = X.queryOf(request)
  const from = await filter(r, q)
  const total = await number(r, sql`select count(*) as n ${from}`)
  const shown = await X.rows(
    r,
    sql`select customers.*, ${PURCHASES} ${from} order by ${raw(X.sortSql(q, SORTS, 'id desc'))}, id desc
      limit ${raw(String(PER))} offset ${(X.pageNumber(q) - 1) * PER}`
  )
  const period = X.period(r, q, 'month')
  const mine = sql`from customers where business_id = ${r.bid} and deleted_at is null`
  const fresh = await number(r, sql`select count(*) as n ${mine}${period.bound('created_at')}`)
  const everyone = await number(r, sql`select count(*) as n ${mine}`)
  const spent = await storeTotal(r)
  const money = await X.moneyOf(r)
  const current = t(l, 'الإجمالي الحالي')
  const always = period.start === null && period.end === null
  return {
    page: 'Admin/Customers/Index',
    props: {
      customers: shown.map(listRow),
      pagination: X.pagination(r, q, total, PER, shown.length),
      filters: { ...period.params, ...X.sortParams(q, SORTS), ...X.only(q, ['q', 'missing']) },
      period: await period.screen(r, C.EVERYTHING),
      unlanguaged: await number(r, sql`select count(*) as n ${mine} and language is null`),
      phoneReview: await reviewCount(r.bid),
      sorts: Object.keys(SORTS),
      stats: [
        {
          label: t(l, 'إجمالي العملاء'),
          value: String(everyone),
          icon: 'users',
          color: 'primary',
          hint: t(l, 'رصيد حالي'),
        },
        {
          label: t(l, period.range() === 'month' ? 'عملاء جدد هذا الشهر' : 'عملاء جدد في الفترة'),
          value: String(fresh),
          icon: 'user-plus',
          color: 'success',
          hint: t(l, always ? 'منذ البداية' : 'خلال الفترة'),
        },
        {
          label: t(l, 'إجمالي المشتريات'),
          value: money(spent),
          icon: 'wallet',
          color: 'info',
          hint: current,
        },
        {
          label: t(l, 'متوسط الإنفاق'),
          value: money(everyone > 0 ? spent / everyone : 0),
          icon: 'calculator',
          color: 'primary',
          hint: current,
        },
      ],
      branches: await all(
        'select id::int as id, name, phone, address from branches where business_id = $1 and deleted_at is null order by id',
        [c.bid]
      ),
      currentBranchId: await X.branchNow(r),
      ...((await portal.mayShare(c))
        ? {
            portal: {
              url: C.PORTAL.URL,
              qr: C.PORTAL.QR,
              poster: routeUrl('admin.customers.portal.poster'),
              name: await portal.shopName(c.bid),
            },
          }
        : {}),
    },
  }
}

const FLAGS = {
  alerts: 'customer_alerts_enabled',
  blocking: 'customer_sale_blocking_enabled',
  birthdays: 'customer_birthdays_enabled',
}
/** CustomerFlags::on: مفتوحٌ ما لم يُطفأ بـ‎'0'‎ */
async function flags(bid: number) {
  const saved = new Map(
    (
      await all('select key, value from settings where business_id = $1 and key = any($2)', [
        bid,
        Object.values(FLAGS),
      ])
    ).map((s) => [s.key, s.value])
  )
  return Object.fromEntries(
    Object.entries(FLAGS).map(([name, key]) => [name, (saved.get(key) ?? '1') !== '0'])
  )
}

export async function show(c: Ctx): Promise<Reply> {
  const r = X.reading(c)
  const id = Number(idParam(c.http.params.id))
  const x = await X.row(
    r,
    sql`select customers.*, ${PURCHASES} from customers where business_id = ${r.bid} and id = ${id} and deleted_at is null`
  )
  if (!x) throw new Abort(404)
  const last = lastPurchase(x)
  const got = await collections(r, id)
  const points = await X.rows(
    r,
    sql`select p.*, i.id as invoice_id, i.number as invoice_number, o.number as order_number from point_transactions p
        left join customer_invoices i on i.id = p.customer_invoice_id left join orders o on o.id = p.order_id
      where p.business_id = ${r.bid} and p.customer_id = ${id} order by p.id desc limit 50`
  )
  const customer = {
    ...Object.fromEntries(
      [
        'id',
        'name',
        'name_en',
        'phone',
        'email',
        'tax_number',
        'address',
        'notes',
        'branch_id',
        'language',
        'birth_day',
        'birth_month',
        'birth_year',
        'alert_type',
        'alert_reason',
        'points',
      ].map((k) => [k, x[k]])
    ),
    label: x.name,
    orders: purchasesCount(x),
    total_spent: purchasesTotal(x),
    last_order: last?.date ?? '—',
    last_purchase: last,
    last_invoice: x.last_order_number,
    last_invoice_total: x.last_order_number === null ? null : fl(x.last_order_total),
  }
  const shared = await portal.mayShare(c)
  const person = shared
    ? await first('select * from customers where business_id = $1 and id = $2', [c.bid, id])
    : null
  return {
    page: 'Admin/Customers/Show',
    props: {
      customer,
      customerFlags: await flags(c.bid),
      history: await customerRows(r, id),
      historyTotals: await customerTotals(r, id),
      collections: got,
      collectionTotals: { received: received(got), pending: pending(got) },
      addresses: await all(
        'select id::int as id, label, city, area, street, is_default from customer_addresses where customer_id = $1 order by is_default desc, id',
        [id]
      ),
      branches: await branchList(c.bid),
      paymentLinks: await paymentLinks(r, sql`l.customer_id = ${id}`),
      pointHistory: points.map((p) => ({
        id: p.id,
        type: p.type,
        points: p.points,
        balance_after: p.balance_after,
        note: p.note,
        at: p.created_at === null ? null : p.created_at.slice(0, 16),
        invoice: p.invoice_id === null ? null : { id: p.invoice_id, number: p.invoice_number },
        order: p.order_number,
      })),
      ...(person ? { portalCustomer: await portal.state(c, person) } : {}),
    },
  }
}
