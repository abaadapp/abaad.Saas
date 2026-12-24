/** C8 — app/Support/Lists/SalesRegister.php بقدر ما يقرؤه ملفُّ العميل: طلباتُه وفواتيرُه في سجلٍّ واحد ومجاميعُها */
import { C } from '../constants.js'
import { customerLabel } from '../../reports/context.js'
import { fl, r3, t } from '../../reports/php.js'
import { raw, sql, type Frag, type Row } from '../../reports/sql.js'
import { row, rows, type Reading } from './ctx.js'
import {
  CREDITED_SQL,
  DEBITED_SQL,
  DRAFT,
  ISSUED,
  JOIN_COVER,
  OUTSTANDING_SQL,
  PAID_SQL,
} from './invoice_sql.js'
import { STATE_SQL } from './payment_state.js'
import { C as R } from '../../reports/constants.js'
import { isFilled } from './php.js'

const REG = C.REGISTER
const VOIDED = REG.CANCELLED as string[]
const VOID_SQL = VOIDED.map((s) => `'${s}'`).join(', ')
const CANCELLED = `'${R.STR.CANCELLED}'`
const LIVE = `customer_invoices.status = '${ISSUED}'`
const UNPAID = `o.payment_status = 'غير مدفوع'`

const orders = (bid: number, customer: number): Frag => sql`select 'order' as kind, o.id as id, o.number as number,
    coalesce(o.channel, 'unknown') as source, o.customer_name as customer, o.user_id as seller_id, o.employee_name as seller,
    o.branch as branch, o.ordered_at as sold_at, o.total as amount, o.status as status,
    customer_invoices.id as cover_id, customer_invoices.number as cover_number, ${raw(STATE_SQL)} as pay_state,
    case when o.scheduled_for is null and o.fulfillment_type is null then null else o.status end as prep, null::bigint as prep_id,
    ${raw(`case when o.status = ${CANCELLED} then 0 when ${LIVE} then null when ${UNPAID} then 0 else o.total - coalesce(o.balance_due, 0) end as paid,
    case when o.status = ${CANCELLED} then 0 when ${LIVE} then null when ${UNPAID} then o.total else coalesce(o.balance_due, 0) end as due,
    case when ${LIVE} and o.status <> ${CANCELLED} then null else 0 end as credited, 0 as debited`)}
  from orders as o ${raw(JOIN_COVER)}
  where o.business_id = ${bid} and o.is_held = false and o.customer_id = ${customer}`

const invoices = (
  bid: number,
  customer: number
): Frag => sql`select 'invoice', customer_invoices.id, customer_invoices.number,
    'invoice', coalesce(c.name, customer_invoices.customer_name), customer_invoices.created_by, u.name,
    b.name, cast(customer_invoices.issued_at as timestamp), customer_invoices.total, customer_invoices.status,
    customer_invoices.id, customer_invoices.number,
    ${raw(`case when not (${LIVE}) then '${REG.VOID}' when ${OUTSTANDING_SQL} <= 0.0005 then '${REG.PAID}' when ${PAID_SQL} > 0 then '${REG.PARTIAL}' else '${REG.UNPAID}' end,
    case when p.id is null then null when p.activated_at is null then '${REG.AWAITING}' else p.status end, p.id,
    case when ${LIVE} then ${PAID_SQL} else 0 end,
    case when ${LIVE} and ${OUTSTANDING_SQL} > 0 then ${OUTSTANDING_SQL} else 0 end,
    case when ${LIVE} then ${CREDITED_SQL} else 0 end, case when ${LIVE} then ${DEBITED_SQL} else 0 end`)}
  from customer_invoices left join customers as c on c.id = customer_invoices.customer_id
    left join users as u on u.id = customer_invoices.created_by left join branches as b on b.id = customer_invoices.branch_id
    left join customer_invoice_preparations as p on p.customer_invoice_id = customer_invoices.id
  where customer_invoices.business_id = ${bid} and customer_invoices.status <> ${DRAFT}
    and not exists (select 1 from customer_invoice_orders as l where l.customer_invoice_id = customer_invoices.id)
    and customer_invoices.customer_id = ${customer}`

/** SalesRegister::forCustomer — مصدرٌ باسم r */
export const forCustomer = (bid: number, customer: number): Frag =>
  sql`(${orders(bid, customer)} union all ${invoices(bid, customer)}) as r`

export function stage(prep: string | null): string {
  if (prep === null) return 'none'
  const found = Object.entries(REG.STAGES).find(([, list]) => (list as string[]).includes(prep))
  return found ? found[0] : 'waiting'
}
const TYPES: Record<string, string> = { pos: 'بيع نقطة البيع', website: 'طلب موقع' }
export const channelLabel = (r: Reading, channel: string | null): string =>
  t(
    r.locale,
    channel === 'pos'
      ? 'نقطة البيع'
      : channel === 'website'
        ? 'الموقع الإلكتروني'
        : 'غير محدّدة'
  )
/** SalesRegister::row (بلا حسابٍ ولا وسمِ سدادٍ: ملفُّ العميل لا يمرّرهما) */
function shape(r: Reading, x: Row) {
  const order = x.kind === 'order'
  const website = x.source === 'website'
  const debited = r3(fl(x.debited))
  return {
    key: `${x.kind}:${x.id}`,
    kind: x.kind,
    id: Number(x.id),
    number: x.number,
    type: order ? (TYPES[x.source] ?? 'طلب بيع') : 'فاتورة عميل',
    source: x.source,
    source_label: order ? channelLabel(r, x.source) : 'فاتورة عميل',
    customer: order ? customerLabel(r.locale, x.customer) : x.customer || '—',
    seller_kind: website ? 'website' : isFilled(x.seller) ? 'person' : 'unknown',
    seller: !website && isFilled(x.seller) ? x.seller : null,
    seller_id: x.seller_id ? Number(x.seller_id) : null,
    account: null,
    branch: x.branch || null,
    date: x.sold_at === null ? '—' : String(x.sold_at).slice(0, order ? 16 : 10),
    amount: r3(fl(x.amount)),
    credited: x.credited === null ? null : r3(fl(x.credited)),
    ...(debited > 0 ? { debited } : {}),
    pay_state: x.pay_state,
    pay: null,
    cover: order && x.cover_id ? { id: Number(x.cover_id), number: x.cover_number } : null,
    prep: x.prep,
    prep_stage: stage(x.prep),
    status: x.status,
    cancelled: VOIDED.includes(x.status),
    prep_id: x.prep_id ? Number(x.prep_id) : null,
  }
}
export async function customerRows(r: Reading, customer: number) {
  const found = await rows(
    r,
    sql`select r.* from ${forCustomer(r.bid, customer)} order by r.sold_at desc, r.kind asc, r.id desc`
  )
  return found.map((x) => shape(r, x))
}

type Share = { paid: number; credited: number; due: number }
/** نصيبُ كلّ طلبٍ مغطًّى من تحصيل فاتورته وإشعاراتها: بترتيب الطلبات حتّى ينفد */
async function coveredShares(r: Reading, customer: number): Promise<Map<number, Share>> {
  const covered = sql`select r.id from ${forCustomer(r.bid, customer)} where r.kind = 'order' and r.paid is null`
  const pools = await rows(
    r,
    sql`select id, ${raw(PAID_SQL)} as paid, (select coalesce(sum(n.amount), 0) from customer_credit_notes n
        where n.customer_invoice_id = customer_invoices.id and n.source = ${R.STR.NOTE_MANUAL}) as credited
      from customer_invoices where id in (select l.customer_invoice_id from customer_invoice_orders l
        join customer_invoices x on x.id = l.customer_invoice_id where l.order_id in (${covered}) and x.status = ${ISSUED})`
  )
  const left = new Map(
    pools.map((p) => [Number(p.id), { paid: fl(p.paid), credit: fl(p.credited) }])
  )
  const members = await rows(
    r,
    sql`select l.customer_invoice_id, o.id, o.total from customer_invoice_orders as l join orders as o on o.id = l.order_id
      where l.customer_invoice_id = any(${[...left.keys()]}::bigint[]) and o.status <> ${R.STR.CANCELLED} order by o.ordered_at, o.id`
  )
  const shares = new Map<number, Share>()
  for (const o of members) {
    const pool = left.get(Number(o.customer_invoice_id))!
    const total = fl(o.total)
    const credited = Math.min(pool.credit, total)
    pool.credit -= credited
    const paid = Math.min(pool.paid, total - credited)
    pool.paid -= paid
    shares.set(Number(o.id), {
      paid: r3(paid),
      credited: r3(credited),
      due: r3(total - credited - paid),
    })
  }
  return shares
}
export async function customerTotals(r: Reading, customer: number) {
  const base = forCustomer(r.bid, customer)
  const gross = raw(`sum(case when r.status in (${VOID_SQL}) then 0 else r.amount end)`)
  const all = (await row(
    r,
    sql`select count(*) as n, ${gross} as gross, sum(coalesce(r.credited, 0)) as credited, sum(coalesce(r.debited, 0)) as debited,
      sum(coalesce(r.paid, 0)) as paid, sum(coalesce(r.due, 0)) as due,
      sum(case when r.status in (${raw(VOID_SQL)}) then 1 else 0 end) as voided from ${base}`
  ))!
  const covered = new Map(
    (
      await rows(
        r,
        sql`select r.id, r.source from ${base} where r.kind = 'order' and r.paid is null and r.status not in (${raw(VOID_SQL)})`
      )
    ).map((x) => [Number(x.id), String(x.source)])
  )
  const bySource: Record<string, { count: number; sales: number }> = {
    pos: { count: 0, sales: 0 },
    website: { count: 0, sales: 0 },
    invoice: { count: 0, sales: 0 },
    unknown: { count: 0, sales: 0 },
  }
  const door = (source: string) => bySource[source] ?? bySource.unknown
  const groups = await rows(
    r,
    sql`select r.source as source, sum(case when r.status in (${raw(VOID_SQL)}) then 0 else 1 end) as live, ${gross} as gross,
      sum(coalesce(r.credited, 0)) as credited, sum(coalesce(r.debited, 0)) as debited from ${base} group by r.source`
  )
  for (const g of groups) {
    const at = door(String(g.source))
    at.count += Number(g.live)
    at.sales += fl(g.gross) - fl(g.credited) + fl(g.debited)
  }
  let credited = fl(all.credited)
  let paid = fl(all.paid)
  let due = fl(all.due)
  if (covered.size)
    for (const [id, share] of await coveredShares(r, customer)) {
      const source = covered.get(id)
      if (source === undefined) continue
      credited += share.credited
      paid += share.paid
      due += share.due
      door(source).sales -= share.credited
    }
  for (const s of Object.values(bySource)) s.sales = r3(s.sales)
  const sales = r3(fl(all.gross) - credited + fl(all.debited))
  const live = Number(all.n) - Number(all.voided ?? 0)
  return {
    count: Number(all.n),
    live_count: live,
    average: live > 0 ? r3(sales / live) : 0,
    by_source: bySource,
    sales,
    collected: r3(paid),
    outstanding: r3(due),
    cancelled: Number(all.voided ?? 0),
  }
}
