/** C14 — BoutiqueSales::filters/rows: مبيعاتُ البوتيكات سطرًا سطرًا — بندٌ مستقلّ، وقطعةٌ في باقةٍ أو إضافة، وبندُ فاتورة عميل */
import type { LaravelRequest } from '../../core/validation/index.js'
import { addMonths, parse, stamp, ym } from '../../reports/php.js'
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { roundN } from '../../t5/round.js'
import { ORDER_COLLECTED } from './boutique_history.js'
import { baisaRound, rateH, split } from './boutique_money.js'
import { all, exists, pool, value, type Row } from './db.js'
import { queryText } from './list.js'
import { clock } from './season_cycle.js'

const TYPES = ['standalone', 'invoice', 'bundle', 'addon'], STATES = ['awaiting', 'pending', 'issued', 'paid'], LINE_STATES = ['active', 'partial', 'cancelled']
export type Filters = { period: string; boutique: number | null; type: string | null; settle: string | null; state: string | null; q: string; page: number }
/** Boutiques::period(?string): مصفوفةٌ خطأُ نوعٍ في PHP (500) */
export function periodOf(raw: unknown): string {
  if (raw !== null && typeof raw === 'object') throw new TypeError('Boutiques::period(): ?string')
  return typeof raw === 'string' && /^\d{4}-(0[1-9]|1[0-2])\n?$/.test(raw) ? raw : ym(clock())
}
export async function filters(c: Ctx, request: LaravelRequest): Promise<Filters> {
  const get = (k: string): unknown => request.input(k), one = (k: string, list: string[]) => { const v = get(k); return typeof v === 'string' && list.includes(v) ? v : null }
  const digits = (v: unknown): v is string => typeof v === 'string' && /^\d+$/.test(v)
  const boutique = get('boutique'), page = get('page')
  return {
    period: periodOf(get('period')),
    boutique: digits(boutique) && (await exists(pool(c), 'select 1 from boutiques where business_id = $1 and id::numeric = $2::numeric', [c.bid, boutique])) ? Number(boutique) : null,
    type: one('type', TYPES), settle: one('settle', STATES), state: one('state', LINE_STATES),
    q: [...queryText(request, 'q').replaceAll('%', '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')].slice(0, 80).join(''),
    page: digits(page) && Number(page) > 0 ? Math.min(Number(page), 100000) : 1,
  }
}
/** أوّلُ الشهر وآخرُ ثانيةٍ منه */
export const bounds = (period: string): [string, string] => {
  const from = parse(`${period.slice(0, 7)}-01`)
  return [stamp(from), stamp(addMonths(from, 1) - 1000)]
}
const REDUCED = "select 1 from order_edits oe where oe.order_id = r.order_id and oe.kind in ('بند', 'إضافة', 'صنف مستبدل') and oe.qty_after < oe.qty_before"
const LINE_STATE: Record<string, string> = {
  cancelled: "((r.order_id is not null and r.order_status = 'ملغي') or r.line_state = 'cancelled')",
  partial: `((r.order_id is not null and r.order_status <> 'ملغي' and exists (${REDUCED})) or r.line_state in ('partial', 'returned'))`,
  active: `((r.order_id is not null and r.order_status <> 'ملغي' and not exists (${REDUCED})) or r.line_state = 'active')`,
}
/** $1 المتجر، $2 أوّلُ الشهر، $3 آخرُه، $4 البوتيك أو null */
function union(type: string | null): string {
  const orders = 'select id from orders where business_id = $1 and is_held = false and ordered_at between $2 and $3', mine = (column: string) => `($4::bigint is null or ${column} = $4)`
  const standalone = `select 'standalone' as type, oi.id as ref_id, o.id as order_id, o.number as order_number, o.ordered_at, o.status as order_status, o.channel as channel,
      oi.boutique_id, oi.boutique_name, oi.name as product_name, oi.variant_name as variant, null::text as parent_name, null::text as parent_variant, null::numeric as parent_total, null::text as addon_name,
      oi.quantity::numeric as quantity, oi.price as unit_price, oi.total as amount, oi.boutique_rate as rate, oi.boutique_vat_rate as vat_rate, oi.boutique_agreed_price as agreed_price,
      0::numeric as credited, null::text as kept_state, bs.number as settlement_number, null::bigint as invoice_id, null::text as line_state, null::text as form_token,
      case when oi.boutique_settlement_id is null then (case when oi.boutique_policy is not null and not ${ORDER_COLLECTED.replace(/\borders\./g, 'o.')} then 'awaiting' else 'pending' end)
           when e.status = 'مدفوع' then 'paid' else 'issued' end as settle_state
    from order_items oi join orders o on o.id = oi.order_id left join boutique_settlements bs on bs.id = oi.boutique_settlement_id left join expenses e on e.id = bs.expense_id
    where o.business_id = $1 and oi.order_id in (${orders}) and oi.boutique_id is not null and ${mine('oi.boutique_id')}`
  const moved = "d.kind in ('due', 'reversal')", source = type === 'bundle' ? "and d.source = 'recipe'" : type === 'addon' ? "and d.source = 'addon'" : ''
  const pieces = `select case when g.source = 'recipe' then 'bundle' else 'addon' end, g.ref_id, o.id, o.number, o.ordered_at, o.status, o.channel,
      g.boutique_id, g.boutique_name, g.product_name, null, oi.name, oi.variant_name, oi.total, a.name, g.quantity, g.unit_price, g.amount, null::numeric, null::numeric, null::numeric,
      g.credited, g.kept_state, bs.number, null::bigint, null, null,
      case when g.settlement_id is null or g.unsettled <> 0 then 'pending' when bs.components_paid_at is not null or bs.components_due <= 0 then 'paid' else 'issued' end
    from (select min(d.id) as ref_id, d.order_id, d.order_item_id, d.order_item_addon_id, d.source, d.product_id, d.unit_price, d.boutique_id, max(d.boutique_name) as boutique_name, max(d.product_name) as product_name,
        sum(case when ${moved} then d.quantity else 0 end) as quantity, sum(case when ${moved} then d.amount else 0 end) as amount,
        sum(case when ${moved} and d.boutique_settlement_id is null then d.amount else 0 end) as unsettled, 0 - sum(case when d.kind = 'credit' then d.amount else 0 end) as credited,
        max(case when d.kind = 'due' then d.boutique_settlement_id end) as settlement_id, max(d.kept_state) as kept_state
      from boutique_component_dues d where d.business_id = $1 and d.order_id in (${orders}) and ${mine('d.boutique_id')} ${source}
      group by d.order_id, d.order_item_id, d.order_item_addon_id, d.source, d.product_id, d.unit_price, d.boutique_id) g
    join orders o on o.id = g.order_id left join order_items oi on oi.id = g.order_item_id left join order_item_addons a on a.id = g.order_item_addon_id left join boutique_settlements bs on bs.id = g.settlement_id
    where o.business_id = $1`
  const only = type === null ? '' : type === 'invoice' ? "and bil.kind = 'line'" : type === 'bundle' ? "and bil.kind = 'piece' and bil.source = 'recipe'" : type === 'addon' ? "and bil.kind = 'piece' and bil.source = 'addon'" : 'and 1 = 0'
  const invoiced = `select case when bil.kind = 'piece' then (case when bil.source = 'recipe' then 'bundle' else 'addon' end) else 'invoice' end, bil.id, null::bigint, ci.number, bil.issued_at, ci.status, null,
      bil.boutique_id, bil.boutique_name, bil.name, null, bil.parent_name, null, null::numeric, null, bil.quantity - bil.returned_quantity, bil.unit_price, bil.gross - bil.returned_gross, bil.rate, null::numeric, bil.agreed_price,
      0, null, bs.number, ci.id,
      case when bil.voided_at is not null then 'cancelled' when bil.returned_quantity >= bil.quantity then 'returned' when bil.returned_quantity > 0 then 'partial' else 'active' end, ci.form_token,
      case when bil.boutique_settlement_id is not null then case when e.status = 'مدفوع' then 'paid' else 'issued' end when bil.collected_at is null then 'awaiting' else 'pending' end
    from boutique_invoice_lines bil join customer_invoices ci on ci.id = bil.customer_invoice_id left join boutique_settlements bs on bs.id = bil.boutique_settlement_id left join expenses e on e.id = bs.expense_id
    where bil.business_id = $1 and coalesce(bil.collected_at, bil.issued_at) between $2 and $3 and ${mine('bil.boutique_id')} ${only}`
  // الأوّلُ يُسمّي الأعمدةَ وأنواعَها؛ وحين لا يُسأل عنه يبقى بلا صفوف
  return [type === null || type === 'standalone' ? standalone : `${standalone} and 1 = 0`, ...(type === null || type === 'bundle' || type === 'addon' ? [pieces] : []), invoiced].join(' union all ')
}
/** BoutiqueMoney::netted — ما رُدّ من بند البيع قبل ورقته */
export async function netted(q: Queryable, bid: number, ids: unknown[]): Promise<Map<number, { quantity: number; gross: number }>> {
  const rows = ids.length
    ? await all(q, `select order_item_id, sum(round(gross * 1000)::bigint)::bigint as gross, sum(quantity)::bigint as quantity from boutique_return_nettings
        where business_id = $1 and status in ('netting', 'netted') and order_item_id = any($2::bigint[]) group by order_item_id`, [bid, ids])
    : []
  return new Map(rows.map((r) => [Number(r.order_item_id), { quantity: Number(r.quantity), gross: Number(r.gross) }]))
}
const r3 = (v: unknown) => roundN(Number(v ?? 0), 3) + 0
const PAGE = 25
export async function rows(c: Ctx, f: Filters) {
  const q = pool(c), term = f.q !== '', params = [c.bid, ...bounds(f.period), f.boutique, ...(term ? [`%${f.q}%`] : [])]
  const where = [
    ...(f.settle !== null ? [`r.settle_state = '${f.settle}'`] : []),
    ...(f.state !== null ? [LINE_STATE[f.state]] : []),
    ...(term ? ['(r.order_number ilike $5 or r.product_name ilike $5 or r.parent_name ilike $5)'] : []),
  ]
  const from = `from (${union(f.type)}) r${where.length ? ` where ${where.join(' and ')}` : ''}`
  const total = Number(await value(q, `select count(*) ${from}`, params))
  const page = total
    ? await all(q, `select r.*, to_char(r.ordered_at, 'YYYY-MM-DD HH24:MI') as minute ${from} order by r.ordered_at desc, r.order_id desc, r.type asc, r.ref_id asc limit ${PAGE} offset ${(f.page - 1) * PAGE}`, params)
    : []
  const orders = [...new Set(page.filter((r) => r.order_id !== null).map((r) => r.order_id))]
  const reduced = new Set((await all(q, `select distinct order_id from order_edits where order_id = any($1::bigint[]) and kind in ('بند', 'إضافة', 'صنف مستبدل') and qty_after < qty_before`, [orders])).map((r) => Number(r.order_id)))
  const lines = new Map((await all(q, 'select * from boutique_invoice_lines where id = any($1::bigint[])', [page.filter((r) => r.invoice_id !== null).map((r) => r.ref_id)])).map((l) => [Number(l.id), l]))
  const back = await netted(q, c.bid, page.filter((r) => r.type === 'standalone').map((r) => r.ref_id))
  return {
    rows: page.map((r) => {
      const state = r.order_status === 'ملغي' ? 'cancelled' : reduced.has(Number(r.order_id)) ? 'partial' : 'active'
      return r.invoice_id !== null ? presentInvoice(c, r, lines.get(Number(r.ref_id))!) : present(c, r, state, r.type === 'standalone' ? back.get(Number(r.ref_id)) : undefined)
    }),
    page: f.page, last_page: Math.max(1, Math.ceil(total / PAGE)), total, per_page: PAGE,
  }
}
function present(c: Ctx, r: Row, state: string, gone?: { quantity: number; gross: number }) {
  const quantity = Number(r.quantity) - (gone?.quantity ?? 0), amountB = baisaRound(r.amount) - (gone?.gross ?? 0), alone = r.type === 'standalone', rate = alone ? rateH(r.rate) : 0
  const part = split(amountB, rate, alone ? rateH(r.vat_rate) : 0, alone && r.agreed_price !== null ? Math.round((baisaRound(quantity) * baisaRound(r.agreed_price)) / 1000) : null)
  const empty = alone && state === 'cancelled' && r.settle_state === 'pending'
  return {
    key: `${r.type}:${r.ref_id}`, type: r.type, order_id: Number(r.order_id), order_number: r.order_number, ordered_at: r.minute, order_status: r.order_status,
    channel: c.t(r.channel === 'pos' ? 'نقطة البيع' : r.channel === 'website' ? 'الموقع الإلكتروني' : 'غير محدّدة'), invoice_state: state, void: empty,
    boutique_id: Number(r.boutique_id), boutique: r.boutique_name ?? '', product: r.product_name, variant: r.variant, parent: r.parent_name, parent_variant: r.parent_variant,
    parent_total: r.parent_total === null ? null : r3(r.parent_total), addon: r.addon_name, quantity: r3(quantity), unit_price: r3(r.unit_price), amount: amountB / 1000 + 0,
    rate: alone ? rate / 100 : null, commission: empty ? 0 : part.commission / 1000 + 0, net: empty ? 0 : part.net / 1000 + 0, credited: r3(r.credited), kept_state: r.kept_state,
    settle_state: r.settle_state, settlement: r.settlement_number,
  }
}
function presentInvoice(c: Ctx, r: Row, l: Row) {
  const empty = r.line_state === 'cancelled', left = (k: string) => roundN(Number(l[k]) - Number(l[`returned_${k}`]), 3) + 0
  return {
    key: `invoice:${r.ref_id}`, type: r.type, order_id: null, invoice_id: Number(r.invoice_id), order_number: r.order_number ?? '', ordered_at: r.minute, order_status: r.order_status,
    channel: c.t(String(r.form_token ?? '').startsWith('whatsapp-order:') ? 'طلب واتساب' : 'فاتورة عميل'), invoice_state: r.line_state, void: empty,
    boutique_id: Number(r.boutique_id), boutique: r.boutique_name, product: r.product_name, variant: null, parent: r.parent_name, parent_variant: null, parent_total: null, addon: null,
    quantity: r3(r.quantity), unit_price: r3(r.unit_price), amount: left('gross'), rate: roundN(Number(r.rate), 2), commission: empty ? 0 : left('commission'), net: empty ? 0 : left('net'),
    credited: 0, kept_state: null, settle_state: r.settle_state, settlement: r.settlement_number,
  }
}
