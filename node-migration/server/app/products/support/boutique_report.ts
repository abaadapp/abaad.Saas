/** C14 — BoutiqueSales::summary وinvoice: ملخّصُ شهر البوتيكات (على المجموعة، أو على كلّ بندٍ متى فُعِّلت سياستُه)، وتفصيلُ طلبٍ واحد */
import { addMonths, parse as day, ymd } from '../../reports/php.js'
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { duesActive, vatEnabled } from '../../t5/product_view.js'
import { roundN } from '../../t5/round.js'
import { COLLECTED, ORDER_COLLECTED, READY } from './boutique_history.js'
import { baisaRound, commission, rateH, split } from './boutique_money.js'
import { bounds, netted, type Filters } from './boutique_sales.js'
import { SOLD_SQL } from './constants.js'
import { all, exists, first, pool, value, type Row } from './db.js'

const r3 = (v: unknown) => roundN(Number(v ?? 0), 3) + 0
const money = (b: number) => b / 1000 + 0
const sum = <T>(list: readonly T[], f: (x: T) => unknown) => list.reduce((s, x) => s + Number(f(x) ?? 0), 0)
/** AccountingPolicies::on لسياسة «تقريب كلّ بند» — الوحيدةُ المتاحة من سياسات البوتيك */
export async function lineRounding(q: Queryable, bid: number): Promise<boolean> {
  const last = async (where: string, params: unknown[]) => (await first(q, `select value from settings where ${where} order by id desc limit 1`, params))?.value
  const v = await last('business_id = $1 and key = $2', [bid, 'accounting_policy.boutique_line_rounding'])
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(v)) return false
  const plain = v.slice(0, 19), at = new Date(`${plain}Z`)
  if (Number.isNaN(at.getTime()) || at.toISOString().slice(0, 19) !== plain) return false
  return (await last('business_id is null and key = $1', ['accounting_policy_kill.boutique_line_rounding'])) !== '0'
}

// ───────── SQL المال (BoutiqueMoney::sql بما رُدّ قبل الورقة) ─────────
const N = 'order_items_netted', RULED = '(order_items.boutique_vat_rate is not null or order_items.boutique_agreed_price is not null)'
/** $1 المتجر */
const JOIN = `left join (select n.order_item_id as netted_item, sum(round(n.gross * 1000)::bigint)::bigint as netted_gross_b, sum(n.quantity)::bigint as netted_quantity
  from boutique_return_nettings n where n.business_id = $1 and n.status in ('netting', 'netted') group by n.order_item_id) ${N} on ${N}.netted_item = order_items.id`
const S = (() => {
  const gross = `(round(order_items.total * 1000)::bigint - coalesce(${N}.netted_gross_b, 0))`, quantity = `(order_items.quantity::bigint - coalesce(${N}.netted_quantity, 0))`
  const agreed = `(case when order_items.boutique_agreed_price is null then ${gross} else round(order_items.boutique_agreed_price * 1000)::bigint * ${quantity} end)`
  const rate = 'round(coalesce(order_items.boutique_rate, 0) * 100)::bigint', vatRate = 'round(coalesce(order_items.boutique_vat_rate, 0) * 100)::bigint'
  const vat = `((2 * ${agreed} * ${vatRate} + (10000 + ${vatRate})) / (2 * (10000 + ${vatRate})))`, base = `(${agreed} - ${vat})`, cut = `((${base} * ${rate} + 5000) / 10000)`
  return { gross, quantity, rate, commission: cut, net: `(${base} - ${cut})` }
})()
const IS_COLLECTED = `(order_items.boutique_policy is null or order_items.order_id in (select orders.id from orders where orders.business_id = $1 and ${ORDER_COLLECTED}))`
const SOLD = `(select id from orders where business_id = $1 and ${SOLD_SQL} and ordered_at between $2 and $3)`

/** BoutiqueInvoiceDues::totals */
export async function lineTotals(q: Queryable, where: string, params: unknown[]) {
  const part = (k: string) => `coalesce(sum(l.${k} - l.returned_${k}), 0) as ${k}`
  const r = (await first(q, `select count(*) as lines, count(distinct l.customer_invoice_id) as invoices, ${['quantity', 'gross', 'commission', 'net'].map(part).join(', ')} from boutique_invoice_lines l where l.business_id = $1 and ${where}`, params))!
  return { lines: Number(r.lines), invoices: Number(r.invoices), quantity: r3(r.quantity), gross: r3(r.gross), commission: r3(r.commission), net: r3(r.net) }
}
const LEFT = 'l.quantity > l.returned_quantity'
/** BoutiqueDues::statement — ما بقي من مستحقّ القطع في الشهر وما يُخصم منه من رصيد المتجر */
async function duesStatement(q: Queryable, bid: number, boutique: number, [from, to]: [string, string]) {
  const due = r3(await value(q, `select sum(amount) from boutique_component_dues where business_id = $1 and boutique_id = $4 and boutique_settlement_id is null and kind in ('due', 'reversal')
    and period_at between $2 and $3 and (waits = false or order_id in (select id from orders where business_id = $1 and ${ORDER_COLLECTED}))`, [bid, from, to, boutique]))
  const credits = await all(q, `select -d.amount as amount, coalesce((select sum(o.amount) from boutique_credit_offsets o where o.credit_id = d.id), 0) as used
    from boutique_component_dues d where d.business_id = $1 and d.boutique_id = $2 and d.kind = 'credit' and d.period_at <= $3 order by d.period_at, d.id`, [bid, boutique, to])
  let credit = 0
  for (const c of credits) {
    const left = roundN(Number(c.amount) - Number(c.used), 3)
    if (left <= 0) continue
    const take = roundN(Math.min(left, due - credit), 3)
    if (take <= 0) break
    credit = roundN(credit + take, 3)
  }
  return { net: roundN(due - credit, 3) + 0, credit: credit + 0 }
}

export async function summary(c: Ctx, f: Filters) {
  const q = pool(c), byLine = await lineRounding(q, c.bid), span = bounds(f.period), P = [c.bid, ...span]
  const ids = (await all(q, 'select id from boutiques where business_id = $1 and ($2::bigint is null or id = $2) order by id', [c.bid, f.boutique])).map((b) => Number(b.id)), mine = [...P, ids]
  const cut = byLine ? S.commission : `(case when ${RULED} then ${S.commission} else (${S.gross} * ${S.rate} + 5000) / 10000 end)`
  const net = byLine ? S.net : `(case when ${RULED} then ${S.net} else ${S.gross} - (${cut}) end)`
  const per = await all(q, `select order_items.boutique_id, coalesce(sum(${S.gross}), 0) as gross, coalesce(sum(${cut}), 0) as commission, coalesce(sum(${net}), 0) as net,
      coalesce(sum(case when order_items.boutique_settlement_id is null and ${IS_COLLECTED} then ${net} else 0 end), 0) as pending,
      coalesce(sum(case when order_items.boutique_settlement_id is null and not ${IS_COLLECTED} then ${net} else 0 end), 0) as awaiting,
      coalesce(sum(case when ${RULED} then ${S.commission} / 1000.0 else (order_items.total - coalesce(${N}.netted_gross_b, 0) / 1000.0) * coalesce(order_items.boutique_rate, 0) / 100.0 end), 0) as report,
      coalesce(sum(${S.quantity}), 0) as quantity, count(*) as lines
    from order_items ${JOIN} where order_items.boutique_id = any($4::bigint[]) and order_items.order_id in ${SOLD} group by order_items.boutique_id`, mine)
  const commB = sum(per, (r) => r.commission), reportB = sum(per, (r) => baisaRound(roundN(Number(r.report), 3)))
  let pendingNetB = sum(per, (r) => r.pending)
  const orders = (extra: string) => value(q, `select count(distinct order_id) from order_items where boutique_id = any($4::bigint[]) and order_id in (select id from orders where business_id = $1 and ${SOLD_SQL} and ordered_at between $2 and $3 ${extra})`, mine)
  const waits = byLine || (await exists(q, `select 1 from order_items where order_id in ${SOLD} and boutique_policy is not null limit 1`, P))
  const standalone = {
    gross: money(sum(per, (r) => r.gross)), commission: money(commB), net: money(sum(per, (r) => r.net)), quantity: r3(sum(per, (r) => r.quantity)), lines: sum(per, (r) => r.lines),
    ...(waits ? { awaiting_net: money(sum(per, (r) => r.awaiting)) } : {}), orders: Number(await orders('')), taxed_orders: Number(await orders('and tax > 0')),
  }
  // ── قطعُ الباقات والإضافات ──
  const DUES = "from boutique_component_dues where business_id = $1 and boutique_id = any($4::bigint[]) and kind in ('due', 'reversal')"
  const dues = await all(q, `select source, sum(amount) as amount, sum(quantity) as quantity ${DUES} and period_at between $2 and $3 group by source`, mine)
  const of = (s: string) => r3(dues.find((d) => d.source === s)?.amount), bundle = of('recipe'), addon = of('addon')
  const components = { bundle, addon, due: r3(bundle + addon), quantity: r3(sum(dues, (d) => d.quantity)) }
  const parents = (await all(q, `select distinct order_item_id ${DUES} and order_id in ${SOLD} and order_item_id is not null`, mine)).map((r) => r.order_item_id)
  const revenue = r3(await value(q, 'select sum(total + coalesce(addons_total, 0)) from order_items where id = any($1::bigint[])', [parents]))
  const allDues = r3(await value(q, "select sum(amount) from boutique_component_dues where order_item_id = any($1::bigint[]) and kind in ('due', 'reversal')", [parents]))
  // ── الأوراق ──
  const sheets = await all(q, `select s.*, e.id as e_id, e.amount as e_amount, e.status as e_status,
      coalesce((select sum(amount) from boutique_returns r where r.boutique_settlement_id = s.id and r.status = 'reduced'), 0) as reduced,
      coalesce((select sum(amount) from boutique_return_recoveries r where r.boutique_settlement_id = s.id and r.kind = 'offset'), 0) as offsets
    from boutique_settlements s left join expenses e on e.id = s.expense_id and e.deleted_at is null
    where s.business_id = $1 and s.boutique_id = any($2::bigint[]) and s.kind = 'settlement' and s.period = $3 order by s.id`, [c.bid, ids, f.period])
  const held = await all(q, `select h.*, case when h.order_item_id is null or h.boutique_invoice_line_id is not null then 0 else coalesce((select sum(amount) from boutique_returns r where r.order_item_id = h.order_item_id and r.status = 'reduced'), 0) end as cut_now
    from boutique_sheet_holds h where h.boutique_settlement_id = any($1::bigint[]) and h.withheld_at is not null and h.paid_at is null`, [sheets.map((s) => s.id)])
  const owedOn = (sheet: unknown, pieces: boolean) =>
    r3(sum(held.filter((h) => Number(h.boutique_settlement_id) === Number(sheet) && (h.boutique_component_due_id !== null) === pieces), (h) => Math.max(0, roundN(Number(h.withheld_amount) - (roundN(Number(h.cut_now), 3) - Number(h.reduced_base)), 3))))
  let issued = 0, paid = 0, unpaid = 0
  for (const s of sheets) {
    issued = r3(issued + Number(s.net) + Number(s.components_net))
    const part = Number(s.lines_count) === 0 || s.e_id === null ? 0 : Math.max(0, roundN(Number(s.e_amount) - roundN(Number(s.reduced) + Number(s.offsets), 3), 3)), hold = owedOn(s.id, false)
    if (Number(s.lines_count) > 0 && s.e_status === 'مدفوع') { paid = r3(paid + part - hold); unpaid = r3(unpaid + hold) } else unpaid = r3(unpaid + part)
    const pieces = r3(s.components_net), kept = byLine ? owedOn(s.id, true) : 0
    if (s.components_paid_at !== null || Number(s.components_due) <= 0) { paid = r3(paid + pieces - kept); unpaid = r3(unpaid + kept) } else unpaid = r3(unpaid + pieces)
  }
  // ── ما لم يُسوَّ ──
  const nets = byLine ? new Map(per.map((r) => [Number(r.boutique_id), money(Number(r.pending))])) : await groupNets(q, mine)
  for (const r of await all(q, `select l.boutique_id, sum(l.net - l.returned_net) as net from boutique_invoice_lines l where ${READY} and l.collected_at between $2 and $3 and l.boutique_id = any($4::bigint[]) group by l.boutique_id`, mine)) {
    nets.set(Number(r.boutique_id), r3((nets.get(Number(r.boutique_id)) ?? 0) + Number(r.net)))
    pendingNetB += baisaRound(r.net)
  }
  const collectedOnly = byLine ? `and (waits = false or order_id in (select id from orders where business_id = $1 and ${ORDER_COLLECTED}))` : ''
  const dueBy = new Map((await all(q, `select boutique_id, sum(amount) as due ${DUES} and boutique_settlement_id is null ${collectedOnly} and period_at between $2 and $3 group by boutique_id`, mine)).map((r) => [Number(r.boutique_id), r3(r.due)]))
  const credited = new Set((await all(q, "select distinct boutique_id from boutique_component_dues where business_id = $1 and boutique_id = any($2::bigint[]) and kind = 'credit'", [c.bid, ids])).map((r) => Number(r.boutique_id)))
  const pending = { standalone: 0, components: 0, credit: 0, total: 0 }
  let sheetNetB = 0
  for (const id of ids) {
    const own = nets.get(id) ?? 0, part = credited.has(id) ? await duesStatement(q, c.bid, id, span) : { net: dueBy.get(id) ?? 0, credit: 0 }
    sheetNetB += baisaRound(own)
    pending.standalone = r3(pending.standalone + own)
    pending.components = r3(pending.components + part.net)
    pending.credit = r3(pending.credit + part.credit)
    pending.total = r3(pending.total + own + part.net)
  }
  // ── فواتيرُ العملاء والمرتجعات ──
  const mineL = 'l.boutique_id = any($2::bigint[])', live = `${mineL} and l.voided_at is null and ${LEFT} and l.collected_at between $3 and $4`, L = [c.bid, ids, ...span]
  const invoices = {
    ...(await lineTotals(q, live, L)),
    awaiting: await lineTotals(q, `${mineL} and l.boutique_settlement_id is null and l.voided_at is null and ${LEFT} and l.collected_at is null`, [c.bid, ids]),
    pieces: await lineTotals(q, `${live} and l.kind = 'piece'`, L),
    reopened: await lineTotals(q, `${mineL} and l.boutique_settlement_id is not null and ${LEFT} and exists (select 1 from customer_invoices where customer_invoices.id = l.customer_invoice_id and customer_invoices.status = 'صادرة' and not ${COLLECTED})`, [c.bid, ids]),
  }
  const used = await exists(q, 'select 1 from boutique_invoice_lines where business_id = $1 limit 1', [c.bid])
  const notes = await all(q, 'select n.*, coalesce((select sum(amount) from boutique_return_recoveries r where r.boutique_return_id = n.id), 0) as done from boutique_returns n where n.business_id = $1 and n.returned_at between $2 and $3 and n.boutique_id = any($4::bigint[])', mine)
  const noted = (s: string) => notes.filter((n) => n.status === s)
  return {
    period: f.period, boutique: f.boutique, standalone, ...(used ? { invoices } : {}), components,
    bundles: { lines: parents.length, revenue, boutiques_due: allDues, shop_remaining: r3(revenue - allDues) },
    uncounted: await uncounted(q, c.bid, f.boutique === null ? null : ids, span),
    pieces: !(await duesActive(c.bid)) ? 'off' : (await vatEnabled(c.bid)) ? 'taxed' : 'on',
    hosting: Boolean(await value(q, 'select boutiques_enabled from businesses where id = $1', [c.bid])),
    pieces_recorded: await exists(q, 'select 1 from boutique_component_dues where business_id = $1 limit 1', [c.bid]),
    owed: r3(standalone.net + invoices.net + components.due),
    ...(byLine
      ? { old_sheets: await oldSheets(q, c.bid, sheets.filter((s) => s.rounding === null && Number(s.lines_count) > 0)) }
      : {
          rounding: {
            lines_commission: money(commB), report_commission: money(reportB), report_difference: money(reportB - commB),
            lines_pending_net: money(pendingNetB), sheet_pending_net: money(sheetNetB), sheet_difference: money(sheetNetB - pendingNetB),
          },
        }),
    settlement: { sheets: sheets.length, issued, paid, unpaid, pending, remaining: r3(pending.total + unpaid) },
    returns: {
      notes: notes.length, amount: r3(sum(notes, (n) => n.amount)), reduced: r3(sum(noted('reduced'), (n) => n.amount)),
      claims_open: r3(sum(noted('claim'), (n) => Math.max(0, roundN(Number(n.amount) - Number(n.done), 3)))),
      review: noted('review').length + noted('awaiting').length, shop: r3(sum(noted('shop'), (n) => n.amount)),
      component_credits: r3(-Number((await value(q, "select sum(amount) from boutique_component_dues where business_id = $1 and boutique_id = any($4::bigint[]) and kind = 'credit' and period_at between $2 and $3", mine)) ?? 0)),
      cancelled_gross: r3(await value(q, "select sum(total) from order_items where boutique_id = any($4::bigint[]) and order_id in (select id from orders where business_id = $1 and is_held = false and status = 'ملغي' and ordered_at between $2 and $3)", mine)),
    },
  }
}
/** BoutiqueSales::pendingNets — الصافي على مجموعة الصنف كما تكتبه ورقةُ main */
async function groupNets(q: Queryable, params: unknown[]): Promise<Map<number, number>> {
  const from = `from order_items ${JOIN} where order_items.boutique_id = any($4::bigint[]) and order_items.boutique_settlement_id is null and order_items.order_id in ${SOLD} and ${IS_COLLECTED}`, nets = new Map<number, number>()
  const add = (id: unknown, x: number) => nets.set(Number(id), r3((nets.get(Number(id)) ?? 0) + x))
  for (const g of await all(q, `select order_items.boutique_id, coalesce(order_items.boutique_rate, 0) as rate, sum(order_items.total - coalesce(${N}.netted_gross_b, 0) / 1000.0) as gross ${from} and not ${RULED}
      group by order_items.boutique_id, order_items.product_id, order_items.name, order_items.variant_name, order_items.boutique_rate`, params)) {
    const gross = baisaRound(roundN(Number(g.gross), 3))
    add(g.boutique_id, money(gross - commission(gross, rateH(roundN(Number(g.rate), 2)))))
  }
  for (const g of await all(q, `select order_items.boutique_id, coalesce(sum(${S.net}), 0) as net ${from} and ${RULED} group by order_items.boutique_id`, params)) add(g.boutique_id, money(Number(g.net)))
  return nets
}
/** أوراقٌ صدرت قبل سياسة «كلّ بند»: فرقُ صافيها عن مجموع بنودها */
async function oldSheets(q: Queryable, bid: number, old: Row[]) {
  const ids = old.map((s) => s.id)
  const lines = new Map((await all(q, `select order_items.boutique_settlement_id as id, sum(${S.net}) as net from order_items ${JOIN} where order_items.boutique_settlement_id = any($2::bigint[]) group by order_items.boutique_settlement_id`, [bid, ids])).map((r) => [Number(r.id), Number(r.net)]))
  const back = new Map((await all(q, "select boutique_settlement_id as id, sum(amount) as amount from boutique_returns where boutique_settlement_id = any($1::bigint[]) and source = 'quantity' group by boutique_settlement_id", [ids])).map((r) => [Number(r.id), baisaRound(r.amount)]))
  const diff = old.map((s) => baisaRound(s.net) - (lines.get(Number(s.id)) ?? 0) - (back.get(Number(s.id)) ?? 0)).filter(Boolean)
  return { count: diff.length, difference: money(sum(diff, (d) => d)) }
}
/** بنودُ بوتيكٍ في فواتير عملاء لم يُكتب لها مستحقّ */
async function uncounted(q: Queryable, bid: number, ids: number[] | null, [from]: [string, string]) {
  const r = (await first(q, `select count(*) as lines, count(distinct ci.id) as invoices, coalesce(sum(cii.line_total), 0) as amount
    from customer_invoice_items cii join customer_invoices ci on ci.id = cii.customer_invoice_id join products p on p.id = cii.product_id
    where ci.business_id = $1 and p.business_id = $1 and ci.status = 'صادرة' and cii.order_item_id is null
      and not exists (select 1 from boutique_invoice_lines bil where bil.customer_invoice_item_id = cii.id) and not exists (select 1 from customer_invoice_orders cio where cio.customer_invoice_id = ci.id)
      and ${ids === null ? '$4::bigint[] is null and p.boutique_id is not null' : 'p.boutique_id = any($4::bigint[])'} and ci.issued_at >= $2 and ci.issued_at < $3`, [bid, from.slice(0, 10), ymd(addMonths(day(from.slice(0, 10)), 1)), ids]))!
  return { lines: Number(r.lines), invoices: Number(r.invoices), amount: r3(r.amount) }
}

// ───────── تفصيلُ طلب ─────────
const TIME = (column: string) => `to_char(${column}, 'YYYY-MM-DD HH24:MI')`
/** BoutiqueSales::invoice. ‎`full = false`‎ لمن لا يفتح الطلبات: حصّةُ البوتيكات وحدها بلا مال المتجر */
export async function order(c: Ctx, id: string, full: boolean) {
  const q = pool(c), o = await first(q, `select *, ${TIME('ordered_at')} as at from orders where business_id = $1 and is_held = false and id = $2`, [c.bid, id])
  if (!o) return null
  const dues = await all(q, 'select * from boutique_component_dues where order_id = $1 and business_id = $2 order by id', [o.id, c.bid]), items = await all(q, 'select * from order_items where order_id = $1 order by id', [o.id])
  if (!dues.length && items.every((i) => i.boutique_id === null)) return null
  const back = await netted(q, c.bid, items.map((i) => i.id))
  const shareOf = (i: Row) => {
    const gone = back.get(Number(i.id)), agreed = i.boutique_agreed_price
    return split(baisaRound(i.total) - (gone?.gross ?? 0), rateH(i.boutique_rate), rateH(i.boutique_vat_rate), agreed === null ? null : (Number(i.quantity) - (gone?.quantity ?? 0)) * baisaRound(agreed))
  }
  const addons = await all(q, 'select id, name from order_item_addons where order_item_id = any($1::bigint[])', [items.map((i) => i.id)])
  const agreements = await all(q, `select id, reference, price, to_char(starts_on, 'YYYY-MM-DD') as starts_on, to_char(ends_on, 'YYYY-MM-DD') as ends_on from boutique_price_agreements where business_id = $1 and id = any($2::bigint[])`, [c.bid, items.map((i) => i.boutique_price_agreement_id).filter((x) => x !== null)])
  const sheets = await all(q, 'select s.id, s.number, s.components_paid_at, s.components_due, e.status from boutique_settlements s left join expenses e on e.id = s.expense_id and e.deleted_at is null where s.business_id = $1 and s.id = any($2::bigint[])', [c.bid, [...items, ...dues].map((x) => x.boutique_settlement_id).filter((x) => x !== null)])
  const same = (list: Row[], key: unknown) => (key === null || key === undefined ? undefined : list.find((x) => Number(x.id) === Number(key))), owes = (d: Row) => d.kind === 'due' || d.kind === 'reversal'
  const lines = items.map((i) => {
    const mine = dues.filter((d) => d.order_item_id !== null && Number(d.order_item_id) === Number(i.id)), total = r3(i.total), extra = r3(i.addons_total)
    let boutique: Row | null = null
    if (i.boutique_id !== null) {
      const part = shareOf(i), sheet = same(sheets, i.boutique_settlement_id), deal = same(agreements, i.boutique_price_agreement_id)
      boutique = {
        name: i.boutique_name ?? '', rate: rateH(i.boutique_rate) / 100, commission: money(part.commission), net: money(part.net), settlement: sheet?.number ?? null, settle_state: !sheet ? 'pending' : sheet.status === 'مدفوع' ? 'paid' : 'issued',
        ...(deal ? { agreement: { reference: deal.reference, price: r3(deal.price), starts_on: deal.starts_on, ends_on: deal.ends_on } } : {}),
      }
    }
    const pieces = [...Map.groupBy(mine, (d) => [d.order_item_addon_id, d.source, d.product_id, d.unit_price, d.boutique_id].join('|')).values()].map((g) => {
      const owed = g.filter(owes), sheet = same(sheets, g.filter((d) => d.kind === 'due' && d.boutique_settlement_id !== null).at(-1)?.boutique_settlement_id), open = r3(sum(owed.filter((d) => d.boutique_settlement_id === null), (d) => d.amount))
      return {
        boutique: g[0].boutique_name ?? '', product: g[0].product_name, type: g[0].source === 'recipe' ? 'bundle' : 'addon', addon: same(addons, g[0].order_item_addon_id)?.name ?? null,
        quantity: r3(sum(owed, (d) => d.quantity)), unit_price: r3(g[0].unit_price), amount: r3(sum(owed, (d) => d.amount)), credited: r3(-sum(g.filter((d) => d.kind === 'credit'), (d) => d.amount)),
        kept_state: g.find((d) => d.kept_state)?.kept_state ?? null, settlement: sheet?.number ?? null, settle_state: !sheet || open !== 0 ? 'pending' : sheet.components_paid_at !== null || Number(sheet.components_due) <= 0 ? 'paid' : 'issued',
      }
    })
    const owed = pieces.length ? r3(sum(mine.filter(owes), (d) => d.amount)) : 0
    return {
      id: Number(i.id), name: i.name, variant: i.variant_name, quantity: Number(i.quantity), price: r3(i.price), total, addons_total: extra, boutique, pieces, dues: owed,
      shop_remaining: pieces.length ? r3(total + extra - owed) : null, shop_share: money(baisaRound(total) + baisaRound(extra) - baisaRound(owed) - baisaRound(boutique?.net ?? 0)),
    }
  })
  // ── حصّةُ كلّ بوتيك ──
  const parties = new Map<number, { name: string; gross: number; commission: number; net: number; components: number }>()
  const party = (x: Row) => { const k = Number(x.boutique_id); if (!parties.has(k)) parties.set(k, { name: x.boutique_name ?? '', gross: 0, commission: 0, net: 0, components: 0 }); return parties.get(k)! }
  for (const i of items) if (i.boutique_id !== null) { const p = party(i), s = shareOf(i); p.gross += s.gross; p.commission += s.commission; p.net += s.net }
  for (const d of dues.filter(owes)) party(d).components += baisaRound(d.amount)
  const empty = o.status === 'ملغي', live = (b: number) => (empty ? 0 : b), list = [...parties].sort(([a], [b]) => a - b), owedB = live(sum(list, ([, p]) => p.net + p.components))
  const boutiques = list.map(([k, p]) => ({ id: k, name: p.name, standalone_gross: money(live(p.gross)), commission: money(live(p.commission)), standalone_net: money(live(p.net)), components_due: money(live(p.components)), owed: money(live(p.net + p.components)) }))
  const all3 = (f: (p: (typeof list)[number][1]) => number) => money(live(sum(list, ([, p]) => f(p))))
  const totals = { standalone_gross: all3((p) => p.gross), commission: all3((p) => p.commission), standalone_net: all3((p) => p.net), components_due: all3((p) => p.components), owed: money(owedB) }
  const edits = await all(q, `select kind, subject, qty_before, qty_after, reason, ${TIME('created_at')} as at from order_edits where order_id = $1 and kind in ('بند', 'إضافة', 'صنف مستبدل', 'إلغاء') order by id`, [o.id])
  const reduced = await exists(q, "select 1 from order_edits where order_id = $1 and kind in ('بند', 'إضافة', 'صنف مستبدل') and qty_after < qty_before", [o.id])
  const head = {
    id: Number(o.id), number: o.number, ordered_at: o.at, status: o.status, channel: c.t(o.channel === 'pos' ? 'نقطة البيع' : o.channel === 'website' ? 'الموقع الإلكتروني' : 'غير محدّدة'), invoice_state: empty ? 'cancelled' : reduced ? 'partial' : 'active',
  }
  if (!full)
    return {
      full: false, order: { ...head, subtotal: null, discount: null, tax: null, delivery_fee: null, total: null, tax_basis: null },
      lines: lines.filter((l) => l.boutique !== null || l.pieces.length).map((l) => ({ ...l, shop_share: null, shop_remaining: null, addons_total: null, ...(l.boutique === null ? { price: null, total: null } : {}) })),
      money: null, shares: { boutiques, shop: null, void: empty, lines_total: null, reconciles: true }, totals, edits: [],
    }
  const linesB = sum(lines, (l) => baisaRound(l.total) + baisaRound(l.addons_total)), tax = r3(o.tax), fee = r3(o.delivery_fee), total = r3(o.total), discount = r3(o.discount), balance = r3(o.balance_due), unpaid = o.payment_status === 'غير مدفوع'
  const inside = linesB - baisaRound(discount) + baisaRound(fee) === baisaRound(total), added = linesB - baisaRound(discount) + baisaRound(tax) + baisaRound(fee) === baisaRound(total)
  const basis = tax <= 0 ? (inside ? 'none' : 'unknown') : inside ? 'inside' : added ? 'added' : 'unknown'
  const afterB = live(linesB - owedB - baisaRound(discount))
  return {
    full: true, order: { ...head, subtotal: r3(o.subtotal), discount, tax, delivery_fee: fee, total, tax_basis: basis }, lines,
    money: {
      lines: money(linesB), discount, discount_coupon: Math.min(discount, r3(o.coupon_discount)), discount_points: Number(o.redeemed_points) <= 0 ? 0 : r3(Math.max(0, Number(o.discount) - Number(o.coupon_discount))),
      after_discount: money(linesB - baisaRound(discount)), tax, tax_basis: basis, delivery_fee: fee, total, paid: empty || unpaid ? 0 : money(baisaRound(total) - baisaRound(balance)), balance: empty ? 0 : unpaid ? total : balance,
      boutiques_owed: money(owedB), shop_after_discount: money(afterB), shop_after_tax: money(live(afterB - (basis === 'inside' ? baisaRound(tax) : 0))),
    },
    shares: { boutiques, shop: money(live(linesB - owedB)), void: empty, lines_total: money(linesB), reconciles: basis !== 'unknown' }, totals,
    edits: edits.map((e) => ({ kind: e.kind, subject: e.subject, qty_before: e.qty_before === null ? null : Number(e.qty_before), qty_after: e.qty_after === null ? null : Number(e.qty_after), reason: e.reason, at: e.at })),
  }
}
