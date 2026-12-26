/** C8 — لوحةُ التجهيز: ما عليها من طلباتٍ ومهامّ فواتير، وعدّاداتُها، وبطاقاتُها (PreparationController) */
import { C } from '../constants.js'
import { C as R } from '../../reports/constants.js'
import { ln } from '../../reports/context.js'
import { addDays, endOfDay, fl, parse, r3, stamp, startOfDay } from '../../reports/php.js'
import { list, NONE, raw, sql, type Frag, type Row } from '../../reports/sql.js'
import { routeUrl } from '../../settings/http.js'
import { offer } from './collect_offer.js'
import { row, rows, type Reading } from './ctx.js'
import { productImage } from './image.js'
import { ISSUED, OUTSTANDING_SQL, PAID_SQL } from './invoice_sql.js'
import type { PayState } from './payment_state.js'
import { isFilled } from './php.js'
import * as Jobs from './print_jobs.js'
import { DELIVERY, PICKUP } from './sale_cells.js'
import { inScope, type Scope } from './scope.js'
import { view } from './arrangement.js'

export type Window = string | null
/** ما ينتظر التجهيز من الطلبات: مكتملٌ لا معلَّق، بموعدٍ أو نوع تنفيذ، لم يُغلق */
export const TO_PREPARE = raw(
  'is_held = false and (scheduled_for is not null or fulfillment_type is not null)'
)
const orders = (r: Reading, scope: Scope): Frag => sql`from orders where business_id = ${r.bid}${inScope(scope)}
  and ${TO_PREPARE} and status not in (${list(C.STATUS.CLOSED)})`
const tasks = (r: Reading, scope: Scope): Frag => sql`from customer_invoice_preparations where business_id = ${r.bid}
  and activated_at is not null and status not in (${list(C.BOARD.TASK_CLOSED)})${inScope(scope)}`
/** الاثنان في مصدرٍ واحد؛ والمهامُّ متى فُتحت الميزة */
export const board = (r: Reading, scope: Scope, invoices: boolean): Frag => sql`(select 'o' as kind, id, status, fulfillment_type, scheduled_for, branch_id,
    coalesce(scheduled_for, ordered_at, created_at) as board_at ${orders(r, scope)}${
      invoices
        ? sql` union all select 't', id, status, fulfillment_type, scheduled_for, branch_id, coalesce(scheduled_for, activated_at) ${tasks(r, scope)}`
        : NONE
    }) as b`
function between(r: Reading, day: number): [string, string] {
  const at = addDays(r.now, day)
  return [stamp(startOfDay(at)), stamp(endOfDay(at))]
}
export function inWindow(r: Reading, w: Window): Frag {
  const days = (n: number) => {
    const [from, to] = between(r, n)
    return sql` and scheduled_for between ${from} and ${to}`
  }
  if (w === 'overdue') return sql` and scheduled_for < ${stamp(r.now)}`
  if (w === 'today') return days(0)
  if (w === 'tomorrow') return days(1)
  return w === 'upcoming' ? sql` and scheduled_for > ${between(r, 1)[1]}` : NONE
}
export const ofType = (type: string | null): Frag =>
  type === null ? NONE : sql` and fulfillment_type = ${type}`

export async function windowCounts(r: Reading, from: Frag, type: string | null) {
  const [a, b] = between(r, 0)
  const [x, y] = between(r, 1)
  const n = (await row(
    r,
    sql`select count(*) as "all", count(*) filter (where scheduled_for < ${stamp(r.now)}) as overdue,
      count(*) filter (where scheduled_for between ${a} and ${b}) as today,
      count(*) filter (where scheduled_for between ${x} and ${y}) as tomorrow from ${from} where true${ofType(type)}`
  ))!
  return n
}
export const typeCounts = async (r: Reading, from: Frag, w: Window) =>
  (await row(
    r,
    sql`select count(*) as "all", count(*) filter (where fulfillment_type = ${DELIVERY}) as delivery,
      count(*) filter (where fulfillment_type = ${PICKUP}) as pickup from ${from} where true${inWindow(r, w)}`
  ))!
export async function columnCounts(r: Reading, from: Frag, w: Window, type: string | null) {
  const found = await rows(
    r,
    sql`select status, count(*) as n from ${from} where true${ofType(type)}${inWindow(r, w)} group by status`
  )
  const left = new Map(found.map((x) => [x.status as string, Number(x.n)]))
  const out: Record<string, number> = {}
  for (const [key, statuses] of Object.entries(C.BOARD.COLUMNS)) {
    out[key] = 0
    for (const s of statuses) {
      out[key] += left.get(s) ?? 0
      left.delete(s)
    }
  }
  return { ...out, other: [...left.values()].reduce((a, b) => a + b, 0) }
}
/** صفحةُ اللوحة: بموعدها ثمّ نوعها (طلبٌ قبل مهمّة) ثمّ معرّفها، وما لا موعدَ له آخرًا */
export async function pageKeys(r: Reading, from: Frag, where: Frag, offset: number, limit: number) {
  return rows(
    r,
    sql`select kind, id from ${from} where true${where} order by board_at asc nulls last, kind, id limit ${limit} offset ${offset}`
  )
}

// ───── البطاقات ─────
const day = (r: Reading, at: number) =>
  startOfDay(at) === startOfDay(r.now)
    ? 'today'
    : startOfDay(at) === startOfDay(addDays(r.now, 1))
      ? 'tomorrow'
      : startOfDay(at) === startOfDay(addDays(r.now, -1))
        ? 'yesterday'
        : null
function schedule(r: Reading, v: string | null) {
  if (v === null) return null
  const at = parse(v)
  const minutes = (at - r.now) / 60000
  return {
    date: v.slice(0, 10),
    time: v.slice(11, 16),
    day: day(r, at),
    minutes_left: Math.sign(minutes) * Math.round(Math.abs(minutes)),
  }
}
export function occasion(r: Reading, o: Row): string | null {
  const t = r.http.t
  if (o.occasion_type === 'other' && isFilled(o.occasion_text))
    return `${t('أخرى')}: ${o.occasion_text}`
  if (!isFilled(o.occasion_type)) return null
  const label = (C.OCCASIONS as Record<string, string>)[o.occasion_type]
  return label ? t(label) : o.occasion_type
}
function location(r: Reading, o: Row): string | null {
  const mode = o.recipient_location_mode
  if (mode === 'provided') return r.http.t('سأدخل الموقع الآن')
  if (mode !== 'contact_recipient') return null
  return r.http.t(
    o.is_gift && o.fulfillment_type === DELIVERY && !isFilled(o.delivery_address)
      ? 'الموقع: بانتظار التواصل مع المستلم'
      : 'تواصلوا مع المستلم للحصول على الموقع'
  )
}
/** GiftCardProduct::cardLine: صنفُ بطاقة الهديّة، أو سطرٌ قديمٌ نصُّه في رسالة البطاقة */
function cardLine(i: Row, o: Row): boolean {
  if (i.is_gift_card) return true
  const note = String(i.note ?? '').trim()
  const message = String(o.card_message ?? '').trim()
  if (note === '' || message === '' || o.channel !== R.SALE.WEBSITE) return false
  const whole =
    message === note ||
    message.startsWith(`${note}\n\n`) ||
    message.endsWith(`\n\n${note}`) ||
    message.includes(`\n\n${note}\n\n`)
  return whole && (!i.has_product || !(i.tracks_stock ?? true))
}
const NOT_FOR = C.BOARD.NOT_FOR as Record<string, string[]>
export const statusFrom = (status: string | null): string[] =>
  (C.STATUS.NEXT as Record<string, string[]>)[status ?? ''] ?? C.STATUS.ALL
export const notFor = (type: string | null): string[] => NOT_FOR[type ?? ''] ?? []
const grouped = (list_: Row[], key: string) => Map.groupBy(list_, (x) => Number(x[key]))

export async function orderCards(
  r: Reading,
  ids: number[],
  paid: Map<number, PayState>,
  opt: { mayCancel: boolean; thermal: boolean }
) {
  if (!ids.length) return []
  const found = await rows(
    r,
    sql`select o.*, c.phone as customer_phone from orders o left join customers c on c.id = o.customer_id and c.deleted_at is null
      where o.business_id = ${r.bid} and o.id in (${list(ids)})`
  )
  const items = await rows(
    r,
    sql`select i.id, i.order_id, i.name, i.variant_name, i.quantity, i.note, i.product_id, i.custom_details::text as custom_details, i.price, i.total,
        p.id is not null as has_product, p.is_gift_card, p.tracks_stock, (select coalesce(q.image, '') from products q where q.id = i.product_id and q.deleted_at is null) as image
      from order_items i left join products p on p.id = i.product_id and p.business_id = ${r.bid}
      where i.order_id in (${list(ids)}) order by i.id`
  )
  const lines = items.length ? items.map((i) => Number(i.id)) : [0]
  const addons = grouped(
    await rows(r, sql`select * from order_item_addons where order_item_id in (${list(lines)}) order by id`),
    'order_item_id'
  )
  const parts = grouped(
    await rows(r, sql`select * from order_item_components where order_item_id in (${list(lines)}) order by id`),
    'order_item_id'
  )
  const checks = grouped(
    await rows(r, sql`select * from order_prep_checks where order_id in (${list(ids)}) order by id`),
    'order_id'
  )
  const byOrder = grouped(items, 'order_id')
  const itemCard = (i: Row, o: Row) => {
    const custom = i.product_id === null ? (JSON.parse(i.custom_details ?? 'null') as Row | null) : null
    return {
      id: i.id,
      name: isFilled(i.variant_name) ? `${i.name} — ${i.variant_name}` : i.name,
      qty: i.quantity,
      price: r3(fl(i.price)),
      total: r3(fl(i.total)),
      note: i.note,
      card_line: cardLine(i, o),
      image: i.image === null ? null : productImage(i.image),
      addons: (addons.get(i.id) ?? []).map((a) => ({
        id: a.id,
        name: ln(r.locale, a.name, a.name_en),
        qty: a.quantity,
      })),
      components: (parts.get(i.id) ?? []).map((p) => ({ name: p.name, qty: fl(p.quantity) })),
      custom: custom !== null && typeof custom === 'object' ? view(r.locale, custom) : null,
    }
  }
  const out = []
  for (const o of found) {
    const id = Number(o.id)
    const pay = paid.get(id)!
    const hidden = new Set([...notFor(o.fulfillment_type), ...(opt.mayCancel ? [] : [R.STR.CANCELLED])])
    const done = (checks.get(id) ?? []).map((x) => [
      x.key,
      { by: x.user_name, at: x.created_at === null ? null : x.created_at.slice(0, 16) },
    ])
    out.push({
      id,
      card: {
        key: `order:${o.number}`,
        kind: 'order',
        number: o.number,
        status: o.status,
        channel: o.channel,
        delivery_paper: o.channel === R.SALE.WEBSITE && opt.thermal ? 'thermal' : 'a4',
        customer: o.customer_name,
        customer_phone: o.customer_phone,
        total: r3(fl(o.total)),
        payment_status: o.payment_status,
        pay_state: pay,
        collect_on_delivery: await offer(r, o, pay),
        payment_method: o.payment_method,
        fulfillment: o.fulfillment_type,
        scheduled_for: o.scheduled_for?.slice(0, 16) ?? null,
        scheduled: schedule(r, o.scheduled_for),
        overdue: o.scheduled_for !== null && o.scheduled_for < stamp(r.now),
        recipient: o.recipient_name,
        recipient_phone: o.recipient_phone,
        address: o.delivery_address,
        is_gift: o.is_gift,
        location_label: location(r, o),
        occasion: occasion(r, o),
        card_message: o.card_message,
        card_align: o.card_align,
        card_file: isFilled(o.card_file) ? routeUrl('admin.preparation.giftcard', { id }) : null,
        card_file_name: o.card_file_name,
        sender: o.sender_name,
        hide_sender: o.hide_sender,
        delivery_notes: o.delivery_notes,
        internal_notes: o.internal_notes,
        order_notes: o.notes,
        branch: o.branch,
        items: (byOrder.get(id) ?? []).map((i) => itemCard(i, o)),
        next: statusFrom(o.status).filter((s) => !hidden.has(s)),
        checks: done.length ? Object.fromEntries(done) : [],
      },
    })
  }
  return out
}

// ───── مهامُّ الفواتير ─────
export const nextTask = (p: Row): string[] => {
  const hidden = [...C.BOARD.NEVER, ...notFor(p.fulfillment_type)]
  return p.activated_at === null || p.status === null
    ? []
    : statusFrom(p.status).filter((s) => !hidden.includes(s))
}
const SOURCES: Record<string, string> = {
  paymob: 'عبر رابط الدفع',
  reconcile: 'عبر رابط الدفع',
  payment: 'بتحصيل مسجَّل',
  manual: 'أرسلها موظف بعد السداد',
}
/** CustomerInvoice::paymentState */
function invoiceState(r: Reading, i: Row): string {
  if (i.status !== ISSUED) return i.status
  if (r3(Math.max(0, fl(i.outstanding))) <= 0) return 'مدفوعة'
  if (i.due_at !== null && i.due_at.slice(0, 10) < stamp(r.now).slice(0, 10)) return 'متأخرة'
  return r3(fl(i.paid)) > 0 ? 'مدفوعة جزئيًا' : 'غير مدفوعة'
}
const formData = (p: Row) => ({
  branch_id: p.branch_id,
  branch: p.branch_name,
  fulfillment_type: p.fulfillment_type,
  scheduled_for: p.scheduled_for?.slice(0, 16).replace(' ', 'T') ?? null,
  recipient_name: p.recipient_name,
  recipient_phone: p.recipient_phone,
  delivery_address: p.delivery_address,
  delivery_notes: p.delivery_notes,
  internal_notes: p.internal_notes,
  is_gift: p.is_gift,
  occasion_type: p.occasion_type,
  occasion_text: p.occasion_text,
  card_message: p.card_message,
  sender_name: p.sender_name,
  hide_sender: p.hide_sender,
  card_identity_confirmed: p.card_identity_confirmed_at !== null,
})
export async function taskCards(r: Reading, ids: number[], mayEdit: boolean) {
  if (!ids.length) return []
  const t = r.http.t
  const found = await rows(
    r,
    sql`select p.*, b.name as branch_name from customer_invoice_preparations p left join branches b on b.id = p.branch_id and b.deleted_at is null
      where p.business_id = ${r.bid} and p.id in (${list(ids)})`
  )
  const invoices = new Map(
    (
      await rows(
        r,
        sql`select customer_invoices.*, ${raw(OUTSTANDING_SQL)} as outstanding, ${raw(PAID_SQL)} as paid, c.phone as customer_phone
          from customer_invoices left join customers c on c.id = customer_invoices.customer_id and c.deleted_at is null
          where customer_invoices.id in (${list(found.map((p) => p.customer_invoice_id))})`
      )
    ).map((i) => [Number(i.id), i])
  )
  const items = grouped(
    await rows(
      r,
      sql`select * from customer_invoice_items where customer_invoice_id in (${list([...invoices.keys()])}) order by sort_order, id`
    ),
    'customer_invoice_id'
  )
  await Jobs.expireClaims(r.http)
  const jobs = new Map((await Jobs.jobsOf(r.http, ids)).map((j) => [Number(j.subject_id), j]))
  return found.flatMap((p) => {
    const i = invoices.get(Number(p.customer_invoice_id))
    if (!i) return []
    const paid = i.status === ISSUED && fl(i.outstanding) <= 0.0005
    const card = {
      key: `customer-invoice:${p.id}`,
      kind: 'invoice',
      prep_id: p.id,
      source_label: t('فاتورة عميل'),
      number: String(i.number ?? ''),
      status: p.status,
      channel: 'customer_invoice',
      delivery_paper: 'thermal',
      customer: i.customer_name,
      customer_phone: i.customer_phone,
      total: r3(fl(i.total)),
      payment_status: t(paid ? 'مدفوعة' : invoiceState(r, i)),
      payment_method: null,
      payment_verified: paid,
      payment_source: SOURCES[p.activation_source] ? t(SOURCES[p.activation_source]) : null,
      fulfillment: p.fulfillment_type,
      scheduled_for: p.scheduled_for?.slice(0, 16) ?? null,
      scheduled: schedule(r, p.scheduled_for),
      overdue: p.scheduled_for !== null && p.scheduled_for < stamp(r.now),
      recipient: p.recipient_name,
      recipient_phone: p.recipient_phone,
      address: p.delivery_address,
      is_gift: p.is_gift,
      location_label: null,
      occasion: occasion(r, p),
      card_message: p.card_message,
      card_align: null,
      card_file: null,
      card_file_name: null,
      sender: p.sender_name,
      hide_sender: p.hide_sender,
      delivery_notes: p.delivery_notes,
      internal_notes: p.internal_notes,
      order_notes: i.notes,
      branch: p.branch_name,
      items: (items.get(Number(i.id)) ?? []).map((x) => ({
        id: x.id,
        name: String(x.description ?? ''),
        qty: fl(x.quantity),
        price: r3(fl(x.unit_price)),
        total: r3(fl(x.line_total)),
        note: null,
        card_line: false,
        image: null,
        addons: [],
        components: [],
        custom: null,
      })),
      next: nextTask(p),
      details: mayEdit ? formData(p) : null,
      checks: [],
      print: Jobs.jobCard(r.http, jobs.get(Number(p.id)) ?? null),
    }
    return [{ id: Number(p.id), card }]
  })
}
