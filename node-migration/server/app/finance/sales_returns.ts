/**
 * مردوداتُ المبيعات مستقلّةً: كلُّ ما نقص من بيعٍ بعد أن كُتب، منسوبًا إلى فاتورته الأصليّة. قراءةٌ من الدفتر وحدَه، ولا حسابَ جديدًا:
 *   الطلب     ما نقص من إيراده بعد قيده الأوّل (إلغاءٌ أو إرجاعُ قطعةٍ أو تعديل)، صافيًا ممّا أُعيد قيدُه
 *   الفاتورة  إشعاراتُها الدائنة، وتخفيضُ سعر الطلب (4900 مردودات المبيعات)
 */
import { num, type Ctx as X, type Row } from '../console/ctx.js'
import { now } from '../console/clock.js'
import { Abort, type Reply } from '../settings/http.js'
import { round3 } from '../t3/money.js'
import { carbon, given, query, type F } from './core.js'
import { enabled, ENTRY } from './support/paymob_refunds.js'

const ORDER = 'App\\Models\\Order', NOTE = 'App\\Models\\CustomerCreditNote'
const LINES = `join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.business_id = $1 and e.posted = true and e.entry_date >= $2 and e.entry_date <= $3`
const NET = `coalesce(sum(l.debit - l.credit) filter (where a.system_key in ('sales', 'sales_website', 'sales_returns')), 0)`, TAX = `coalesce(sum(l.debit - l.credit) filter (where a.system_key = 'tax_payable'), 0)`
export type Return = { on: string; original: string; order: string | null; invoice_id: number | null; document: string | null; net: number; tax: number; total: number; refund: string | null; reason: string | null }

export async function returnsOf(x: X, bid: number, from: string, to: string): Promise<Return[]> {
  const orders = await x.q(
    `with first as (select sourceable_id as id, min(id) as entry from journal_entries where business_id = $1 and sourceable_type = '${ORDER}' and reverses_id is null and posted = true group by 1)
     select o.id, o.number, max(e.entry_date) as on, ${NET} as net, ${TAX} as tax, (select string_agg(r.provider_refund_id, '، ' order by r.id) from paymob_refunds r join store_payment_intents i on i.id = r.store_payment_intent_id where i.order_id = o.id) as refund, o.status
       from journal_entries e join first f on f.id = e.sourceable_id and e.id <> f.entry join orders o on o.id = e.sourceable_id and o.business_id = $1 ${LINES} and e.sourceable_type = '${ORDER}' group by o.id, o.number, o.status having ${NET} > 0.0005 or ${TAX} > 0.0005`,
    [bid, from, to]
  )
  const notes = await x.q(
    `select n.number, n.reason, i.number as original, i.id as invoice_id, e.entry_date as on, ${NET} as net, ${TAX} as tax, (select r.provider_refund_id from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id where t.customer_credit_note_id = n.id limit 1) as refund
       from journal_entries e join customer_credit_notes n on n.id = e.sourceable_id and n.business_id = $1 join customer_invoices i on i.id = n.customer_invoice_id ${LINES} and e.sourceable_type = '${NOTE}' group by n.id, n.number, n.reason, i.number, i.id, e.entry_date`,
    [bid, from, to]
  )
  // من قيودها لا من صفوفها: التراجعُ عنها يُكتب في يومه، ولا يغيّر شهرًا مضى
  const cuts = await x.q(
    `select t.number, t.reason, e.reverses_id, o.number as original, e.entry_date as on, ${NET} as net, ${TAX} as tax, r.provider_refund_id as refund
       from journal_entries e join paymob_refund_treatments t on t.journal_entry_id = coalesce(e.reverses_id, e.id) and t.kind = 'reduction' and t.business_id = $1 left join paymob_refunds r on r.id = t.paymob_refund_id left join store_payment_intents i on i.id = r.store_payment_intent_id left join orders o on o.id = i.order_id ${LINES}
      group by t.id, t.number, t.reason, e.id, e.reverses_id, o.number, e.entry_date, r.provider_refund_id`,
    [bid, from, to]
  )
  const row = (r: Row, net: number, tax: number, more: Partial<Return>): Return => ({ on: String(r.on).slice(0, 10), original: r.original ?? r.number, order: null, invoice_id: null, document: null, net: round3(net), tax: round3(tax), total: round3(net + tax), refund: r.refund ?? null, reason: r.reason ?? null, ...more })
  return [
    ...orders.map((r) => row(r, num(r.net), num(r.tax), { order: r.number, reason: r.status === 'ملغي' ? 'إلغاء' : 'إرجاع أو تعديل' })),
    ...notes.map((r) => row(r, num(r.net), num(r.tax), { document: r.number, invoice_id: Number(r.invoice_id) })),
    ...cuts.map((r) => row(r, num(r.net), num(r.tax), { document: r.number, order: r.original, ...(r.reverses_id === null ? {} : { reason: 'أُلغي الإشعار' }) })),
  ].sort((a, b) => b.on.localeCompare(a.on) || b.original.localeCompare(a.original))
}
/** إجماليُّ المبيعات قبل المردودات، والمردودات، والصافي: الصافي هو إيرادُ الدفتر كما في كلّ تقرير */
export async function salesAndReturns(x: X, bid: number, from: string, to: string) {
  const rows = await returnsOf(x, bid, from, to), sum = (of: (r: Return) => number) => round3(rows.reduce((t, r) => t + of(r), 0))
  const net = round3(num((await x.one(`select sum(l.credit - l.debit) as v from journal_entries e ${LINES} and a.system_key in ('sales', 'sales_website', 'sales_returns')`, [bid, from, to]))!.v))
  return { rows, returns: sum((r) => r.net), tax: sum((r) => r.tax), net, gross: round3(net + sum((r) => r.net)) }
}
export async function page(f: F): Promise<Reply> {
  if (!enabled(ENTRY, f.bid)) throw new Abort(404)
  const day = (k: string, other: string) => { const v = query(f, k); return given(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) ? carbon(v).toFormat('yyyy-MM-dd') : other }
  const from = day('from', now().startOf('month').toFormat('yyyy-MM-dd')), to = day('to', now().toFormat('yyyy-MM-dd')), { rows, ...totals } = await salesAndReturns(f.x, f.bid, from, to)
  return { page: 'Admin/Finance/SalesReturns', props: { from, to, totals, rows: rows.slice(0, 500), more: Math.max(0, rows.length - 500) } }
}
