/** C7 — ما لم يُحصَّل بعد: Admin\UncollectedController وApp\Support\UncollectedList */
import { num, type Row } from '../console/ctx.js'
import { diffDays, now, parse, stamp } from '../console/clock.js'
import { round3 } from '../t3/money.js'
import { spaceship } from '../reports/php.js'
import { routeUrl, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { BUCKETS, PAYMENT_CREATE, INVOICE_ISSUE, UNCOLLECTED } from './constants.js'
import { branchId, type F } from './core.js'
import * as R from './support/receivables.js'

const { STATUSES, SOURCES } = UNCOLLECTED
type Line = {
  key: string; kind: 'invoice' | 'order'; id: number; number: string; customer_id: number | null; customer: string; branch_id: number | null
  date: string | null; due_at: string | null; age_days: number; days_overdue: number; bucket: string; total: number; paid: number; credited: number
  remaining: number; cheque_pending: number; status: string; source: string; orders: string[]; link_pending: number | null
}
const ageDays = (at: string | null) => (at === null ? 0 : Math.max(0, diffDays(parse(at), now())))
const sum = (rows: Line[], of: (r: Line) => number) => round3(rows.reduce((t, r) => t + of(r), 0))

async function build(f: F, branch: number | null) {
  const { x, bid } = f
  const cheques = new Map(
    (
      await x.q(
        `select a.customer_invoice_id as id, sum(a.amount) as amount from customer_payments p join customer_payment_allocations a on a.customer_payment_id = p.id
          where p.business_id = $1 and p.method = 'شيك' and p.cancelled_at is null and p.cheque_status = 'تحت التحصيل' group by a.customer_invoice_id`,
        [bid]
      )
    ).map((r) => [Number(r.id), round3(num(r.amount))])
  )
  const open = (await R.openInvoices(x, bid)).filter((i) => branch === null || i.branch_id === branch)
  const seen = new Set(open.map((i) => i.id))
  // فاتورةٌ غطّاها شيكٌ لم يُصرف بعد: لا باقيَ عليها ومالُها لم يصل
  const waiting = (
    await R.invoices(x, `i.business_id = $1 and i.status = '${R.ISSUED}' and i.id = any($2)${branch === null ? '' : ' and i.branch_id = $3'}`, branch === null ? [bid, [...cheques.keys()]] : [bid, [...cheques.keys()], branch], 'i.id asc')
  ).filter((i) => !seen.has(i.id))
  const invoices = [...open, ...waiting]
  const ids = invoices.map((i) => i.id)
  const covered = await x.q(
    'select l.customer_invoice_id as invoice, o.number, o.channel from customer_invoice_orders l join orders o on o.id = l.order_id where l.customer_invoice_id = any($1) and o.business_id = $2 order by o.ordered_at asc, o.id asc',
    [ids, bid]
  )
  const whatsapp = new Set((await x.q('select customer_invoice_id as id from whatsapp_order_sessions where business_id = $1 and customer_invoice_id = any($2)', [bid, ids])).map((r) => Number(r.id)))
  const links = new Map(
    (await x.q(`select customer_invoice_id as id, sum(amount) as amount from customer_payment_links where ${PENDING_LINK} and customer_invoice_id = any($3) group by 1`, [bid, stamp(), ids])).map((r) => [Number(r.id), round3(num(r.amount))])
  )
  const rows: Line[] = invoices.map((i) => {
    const orders = covered.filter((o) => o.invoice === i.id)
    const cheque = cheques.get(i.id) ?? 0
    const link = links.get(i.id) ?? 0
    const byWhatsapp = whatsapp.has(i.id) || String(i.form_token ?? '').startsWith('whatsapp-order:')
    return {
      key: `invoice:${i.id}`,
      kind: 'invoice',
      id: i.id,
      number: String(i.number ?? ''),
      customer_id: i.customer_id,
      customer: i.customer ?? i.customer_name ?? '—',
      branch_id: i.branch_id,
      date: i.issued_at,
      due_at: i.due_at,
      age_days: ageDays(i.issued_at ?? i.created_at),
      days_overdue: i.overdue,
      bucket: R.bucketOf(i.overdue),
      total: round3(num(i.total)),
      paid: i.paid,
      credited: i.credited,
      remaining: i.outstanding,
      cheque_pending: cheque,
      status: cheque > 0.0005 ? 'cheque_pending' : i.paid > 0.0005 ? 'partial' : 'unpaid',
      source: byWhatsapp ? 'whatsapp_order' : !orders.length ? 'manual_invoice' : orders.length === 1 && orders[0].channel === 'pos' ? 'pos_credit' : 'invoice_from_orders',
      orders: orders.map((o) => String(o.number)),
      link_pending: link > 0.0005 ? round3(Math.min(link, i.outstanding)) : null,
    }
  })
  for (const o of await R.uninvoicedOrders(x, bid, { branch })) rows.push(orderRow(o, num(o.total), 0))
  for (const o of await R.orderBalanceRows(x, bid, { branch })) {
    const due = round3(num(o.balance_due))
    rows.push(orderRow(o, due, round3(num(o.total) - due), 'order_balance'))
  }
  return rows.sort((a, b) => b.days_overdue - a.days_overdue || b.age_days - a.age_days || spaceship(a.key, b.key))
}
const PENDING_LINK = `business_id = $1 and is_live = true and status = 'pending' and (expires_at is null or expires_at > $2)`
function orderRow(o: Row, remaining: number, paid: number, source?: string): Line {
  const cod = o.payment_method === 'نقدي' && o.channel === 'website' && o.payment_status === 'غير مدفوع'
  return {
    key: `order:${o.id}`,
    kind: 'order',
    id: o.id,
    number: String(o.number),
    customer_id: o.customer_id,
    customer: o.customer ?? o.customer_name ?? '—',
    branch_id: o.branch_id,
    date: (o.ordered_at ?? o.created_at)?.slice(0, 10) ?? null,
    due_at: null,
    age_days: ageDays(o.ordered_at ?? o.created_at),
    days_overdue: 0,
    bucket: R.bucketOf(0),
    total: round3(num(o.total)),
    paid,
    credited: 0,
    remaining: round3(remaining),
    cheque_pending: 0,
    status: cod ? 'cod_awaiting' : paid > 0.0005 ? 'partial' : 'unpaid',
    source: source ?? (o.channel === 'pos' ? 'pos_credit' : cod ? 'website_cod' : o.channel === 'website' ? 'website' : 'order'),
    orders: [],
    link_pending: null,
  }
}
/** ما ينبّه عليه: رابطُ دفعٍ مفتوحٌ على فاتورةٍ سُدّدت، ورابطٌ دُفع بعد أجله وتجهيزُه لم يبدأ */
async function flags(f: F, branch: number | null) {
  const { x, bid } = f
  const list = async (where: string, values: unknown[], keep: (i: R.Invoice) => boolean) => {
    const links = await x.q(`select * from customer_payment_links where ${where} order by id asc`, values as any[])
    const invoices = new Map((await R.invoices(x, 'i.id = any($1)', [links.map((l) => l.customer_invoice_id)], 'i.id asc')).map((i) => [i.id, i]))
    return links.flatMap((l) => {
      const i = invoices.get(l.customer_invoice_id)
      if (!i || (branch !== null && i.branch_id !== branch) || !keep(i)) return []
      return [{ invoice_id: i.id, invoice: String(i.number ?? ''), customer: i.customer ?? i.customer_name ?? '—', reference: String(l.reference ?? ''), amount: round3(num(l.amount)) }]
    })
  }
  const waiting = (await x.q('select customer_invoice_id as id from customer_invoice_preparations where business_id = $1 and activated_at is null', [bid])).map((r) => r.id)
  return {
    open_link_on_paid: await list(`${PENDING_LINK} and customer_invoice_id is not null`, [bid, stamp()], (i) => i.status === R.ISSUED && i.outstanding <= 0),
    late_paid_link_unprepared: waiting.length
      ? await list(`business_id = $1 and status = 'paid' and cancelled_at is null and expires_at is not null and paid_at is not null and paid_at > expires_at and customer_invoice_id = any($2)`, [bid, waiting], () => true)
      : [],
  }
}
/** ما يملكه القارئ على كلّ صفّ: الرابطُ أو null */
async function actionsFor(f: F) {
  const { x, bid, uid } = f
  const u = f.c.user
  const orders = P.allows(u, 'orders')
  const finance = P.allows(u, 'finance')
  const collect = f.may(PAYMENT_CREATE)
  const issue = f.may(INVOICE_ISSUE)
  const creditNote = f.may(UNCOLLECTED.CREDIT_NOTE)
  const cancelInvoice = f.may(UNCOLLECTED.INVOICE_CANCEL)
  const editOrder = f.may('order.edit')
  const cancelOrder = f.may(UNCOLLECTED.PREPARATION_CANCEL)
  const lineEdits = editOrder && Boolean(await x.value('select order_notes_and_edits_enabled from businesses where id = $1', [bid]))
  const mine = (await x.q('select b.id, b.deleted_at, b.business_id from branch_user p join branches b on b.id = p.branch_id where p.user_id = $1', [uid])).map((b) => b)
  const allowed = new Set(mine.filter((b) => b.deleted_at === null && b.business_id === bid).map((b) => b.id))
  const worksAt = (branch: number | null) => branch === null || !mine.length || allowed.has(branch)
  return (r: Line) => {
    if (r.kind === 'invoice') {
      const page = routeUrl('admin.customerInvoices.show', { id: r.id })
      return {
        open: orders ? page : null,
        collect: !collect ? null : r.remaining > 0.0005 ? (orders && worksAt(r.branch_id) ? page : null) : r.cheque_pending > 0.0005 && finance ? routeUrl('admin.finance.cheques') : null,
        edit: orders && creditNote ? page : null,
        cancel: orders && cancelInvoice ? page : null,
      }
    }
    const page = routeUrl('admin.orders.show', { number: r.number })
    return {
      open: orders ? page : null,
      collect: r.source === 'order_balance' ? (orders && lineEdits ? page : null) : orders && finance && collect && issue && r.customer_id !== null ? routeUrl('admin.finance.customerStatement', { customer: r.customer_id }) : null,
      edit: orders && editOrder ? page : null,
      cancel: orders && cancelOrder ? page : null,
    }
  }
}
export async function index(f: F): Promise<Reply> {
  const { x, bid } = f
  const branch = await branchId(f)
  const rows = await build(f, branch)
  const actions = await actionsFor(f)
  const labels = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f.t(v)]))
  return {
    page: 'Admin/Finance/Uncollected',
    props: {
      rows: rows.map((r) => ({ ...r, actions: actions(r) })),
      totals: {
        remaining: sum(rows, (r) => r.remaining),
        cheques: sum(rows, (r) => r.cheque_pending),
        count: rows.length,
        by_status: Object.fromEntries(
          Object.keys(STATUSES).map((s) => {
            const own = rows.filter((r) => r.status === s)
            return [s, { count: own.length, remaining: sum(own, (r) => r.remaining) }]
          })
        ),
        credit: branch === null ? await R.credit(x, bid) : null,
      },
      flags: await flags(f, branch),
      statuses: labels(STATUSES),
      sources: labels(SOURCES),
      buckets: Object.fromEntries(BUCKETS.map((b) => [b.key, f.t(b.label)])),
      scope: branch !== null ? await x.value('select name from branches where id = $1', [branch]) : null,
    },
  }
}
