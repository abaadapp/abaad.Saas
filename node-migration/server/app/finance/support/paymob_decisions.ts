/** ما ينتظر قرارَ التاجر من استرجاعات Paymob، وتواريخُ كلٍّ منها ومستنداتُه: للعرض وحدَه، ولا تُكتب من هنا */
import { num, type Row } from '../../console/ctx.js'
import { round3 } from '../../t3/money.js'
import type { F } from '../core.js'
import { offsets, undecided } from './paymob_entries.js'
import type { Paid } from './paymob_position.js'
import { enabled as vatOn } from '../../invoices/vat.js'

export async function decisions(f: F, log: Row[], of: (r: Row) => Paid | undefined) {
  const { x, bid } = f
  const done = await x.q(`select t.*, n.number as note, u.name as by from paymob_refund_treatments t left join customer_credit_notes n on n.id = t.customer_credit_note_id left join users u on u.id = t.created_by where t.business_id = $1 and t.paymob_refund_id = any($2) order by t.id`, [bid, log.map((r) => r.id)])
  const settled = new Map((await x.q(`select i.paymob_refund_id as id, s.settled_on from paymob_settlement_items i join paymob_settlements s on s.id = i.paymob_settlement_id where s.business_id = $1 and s.status = 'posted' and i.paymob_refund_id = any($2)`, [bid, log.map((r) => r.id)])).map((r) => [Number(r.id), String(r.settled_on).slice(0, 10)]))
  const off = await offsets(x, bid), vat = await vatOn(x, bid), orders = new Map((await x.q(`select i.id, o.id as order_id, o.subtotal, o.discount, o.tax, o.balance_due, o.status, coalesce(o.ordered_at, o.created_at)::date = (now() at time zone 'Asia/Muscat')::date as today, coalesce(o.ordered_at, o.created_at)::date <= (select nullif(value, '')::date from settings where business_id = $1 and key = 'vat_filed_through' limit 1) as filed from store_payment_intents i join orders o on o.id = i.order_id where i.business_id = $1`, [bid])).map((o) => [Number(o.id), o]))
  const invoices = new Map((await x.q('select id, total, tax_total from customer_invoices where business_id = $1 and id = any($2)', [bid, log.map((r) => of(r)?.invoice_id).filter((v) => v)])).map((i) => [Number(i.id), i]))
  // قطعُ الطلب الذي أُقفل تصحيحُه: تُسمّى في الإشعار. وما يُصحَّح من صفحته لا تُعرض قطعُه هنا، فلا بابان لقطعة
  const closed = [...orders.values()].filter((o) => !(o.today && !o.filed) && o.status !== 'ملغي' && log.some((r) => orders.get(Number(r.store_payment_intent_id)) === o)).map((o) => o.order_id)
  const pieces = closed.length ? await x.q(`select i.id, i.order_id, i.name, i.quantity - coalesce((select sum((p->>'quantity')::int) from paymob_refund_treatments t cross join lateral jsonb_array_elements(t.items) p where t.business_id = $1 and t.undone_at is null and t.items is not null and (p->>'id')::bigint = i.id), 0) as left from order_items i where i.order_id = any($2) and i.boutique_id is null order by i.id`, [bid, closed]) : []
  const consigned = new Set(closed.length ? (await x.q('select distinct order_id as id from order_items where order_id = any($1) and boutique_id is not null', [closed])).map((i) => Number(i.id)) : [])
  /** اقتراحٌ يُعرض ولا يُكتب: حصّةُ المبلغ من ضريبة أصله */
  const suggested = (p: Paid, amount: number) => {
    if (!vat) return null
    const o = p.type === 'intent' ? orders.get(p.id) : undefined, i = p.invoice_id ? invoices.get(p.invoice_id) : undefined
    const base = o ? num(o.subtotal) - num(o.discount) + num(o.tax) : i ? num(i.total) : 0, tax = o ? num(o.tax) : i ? num(i.tax_total) : 0
    return base > 0 ? round3(Math.min(tax, (amount * tax) / base)) : 0
  }
  const open = new Map<string, number>()
  return (r: Row) => {
    const p = of(r), mine = done.filter((t) => Number(t.paymob_refund_id) === Number(r.id))
    if (p && !open.has(p.key)) open.set(p.key, undecided(p, off.get(p.key) ?? 0))
    const live = round3(mine.filter((t) => t.undone_at === null).reduce((s, t) => s + num(t.amount), 0)), left = p && r.amount !== null ? round3(Math.min(open.get(p.key)!, Math.max(0, num(r.amount) - live))) : 0
    const o = p?.type === 'intent' ? orders.get(p.id) : undefined
    return {
      dates: { refunded: r.refunded_at?.slice(0, 10) ?? null, entered: r.entered_on === null || r.entered_on === undefined ? null : String(r.entered_on).slice(0, 10), settled: settled.get(Number(r.id)) ?? null },
      treatments: mine.map((t) => ({ id: Number(t.id), kind: t.kind, ...(t.items ? { goods: true } : {}), amount: num(t.amount), tax: num(t.tax), number: t.number ?? t.note ?? null, on: String(t.treated_on).slice(0, 10), reason: t.reason, by: t.by ?? null, undone: t.undone_at !== null, undo: t.undone_at === null && (t.kind === 'compensation' || t.kind === 'reduction' || (t.kind === 'debt' && p?.type === 'intent')),
        // ما زال على العميل منه شيء: بابُ تحصيله هنا
        ...(t.undone_at === null && t.kind === 'debt' && o && num(o.balance_due) > 0 && o.status !== 'ملغي' ? { owes: num(o.balance_due) } : {}) })),
      ...(left > 0.0005 && f.may('paymob.settle') ? { decide: { left, type: p!.type, invoice: p!.invoice_id !== null, debt: true, order: p!.type === 'intent' ? p!.number : null, ...(o && closed.includes(o.order_id) ? { consigned: consigned.has(Number(o.order_id)), pieces: pieces.filter((i) => Number(i.order_id) === Number(o.order_id) && num(i.left) > 0).map((i) => ({ id: Number(i.id), name: i.name, left: num(i.left) })) } : {}), tax: suggested(p!, left) } } : {}),
      // وُجد قبل فتح الإثبات ولم يُعالَج: لا يُكتب له قيدٌ إلّا بطلب صاحبه
      ...(p && p.why === 'refund_not_handled' && r.source === 'backfill' && !r.recognise && f.may('paymob.settle') ? { recognise: true } : {}),
    }
  }
}
