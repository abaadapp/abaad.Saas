/** C5 — Demo::heldOrders وDemo::receipts وما يبحثان به (Search وCustomers::idsByPhone)، وReceiptVisibility */
import { trim } from '../../core/validation/php.js'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { customerLabel, ln } from '../../reports/context.js'
import { filled, fl, r3 } from '../../reports/php.js'
import { all, column } from '../../settings/rows.js'
import * as P from '../../settings/permissions.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'

const FROM = 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'
const TO = 'اااايهوي01234567890123456789'
const DROP = [...Array.from({ length: 21 }, (_, i) => 0x064b + i), 0x0670, 0x0640].map((n) => String.fromCodePoint(n)).join('')
const PAIRS = new Map([...FROM].map((ch, i) => [ch, [...TO][i]]))
/** Search::fold */
export function fold(text: string | null): string {
  const s = [...String(text ?? '').toLowerCase()].filter((ch) => !DROP.includes(ch)).map((ch) => PAIRS.get(ch) ?? ch).join('')
  return trim(s.replace(/[ \t\n\v\f\r\u0085\u00a0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/gu, ' '))
}
export const words = (text: string | null): string[] => { const f = fold(text); return f === '' ? [] : f.split(' ').slice(0, 8) }
const likeWord = (w: string) => '%' + w.replace(/[!%_]/g, '!$&') + '%'
const folded = (col: string) => `translate(${col}, '${FROM + DROP}', '${TO}')`

const western = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
/** Customers::phoneNeedle */
export function phoneNeedle(term: string): string | null {
  const w = western(trim(term))
  if (!/^[\d \t\n\v\f\r+().\/-]+\n?$/.test(w)) return null
  let d = w.replace(/\D+/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  return d.length >= 3 ? d : null
}
/** Customers::phoneKeys */
export function phoneKeys(...phones: (string | null)[]): string[] {
  const keys: (string | null)[] = []
  for (const raw of phones) if (filled(raw)) keys.push(whatsappPhone(raw), western(raw).replace(/\D+/g, ''))
  return [...new Set(keys.filter((k): k is string => k !== null && k !== ''))]
}
export async function idsByPhone(bid: number, term: string): Promise<number[]> {
  const needle = phoneNeedle(term)
  if (needle === null) return []
  const rows = await all(
    `select id, phone, contact_phone from customers where business_id = $1 and ((phone is not null and phone != '') or (contact_phone is not null and contact_phone != '')) and deleted_at is null`,
    [bid]
  )
  return rows.filter((r) => phoneKeys(r.phone, r.contact_phone).some((k) => k.includes(needle))).map((r) => Number(r.id))
}

/** Order::sellerForViewer */
export const sellerFor = (c: Pick<Ctx, 'user' | 't'>, o: { attribution: string | null; employee_name: string | null }): string | null =>
  o.attribution !== C.TICKET.UNVERIFIED ? o.employee_name : P.isOwner(c.user) ? c.t('بائع غير معروف — للمراجعة') : null
export const displayName = (it: { name: string | null; variant_name: string | null }) => (filled(it.variant_name) ? `${it.name ?? ''} — ${it.variant_name}` : String(it.name ?? ''))
/** (bool) لنصّ PHP: الفارغُ و«0» كاذبان */
const orElse = (v: string | null, other: string) => (v === null || v === '' || v === '0' ? other : v)

export async function held(c: Ctx) {
  const rows = await all(
    `select id, number, customer_name, total, employee_name, status, to_char(ordered_at, 'HH24:MI') as time, (select count(*)::int from order_items i where i.order_id = orders.id) as items
       from orders where business_id = $1 and is_held = true and ($2::bigint is null or branch_id = $2) order by id desc`,
    [c.bid, c.branchId]
  )
  return rows.map((o) => ({
    order_id: Number(o.id), id: o.number, customer: customerLabel(c.locale, o.customer_name), items: o.items, total: fl(o.total), time: o.time ?? '—',
    employee: orElse(o.employee_name, c.t('غير محدّد')), status: o.status ?? 'معلّق', saved: (o.status ?? '') === 'محفوظ',
  }))
}

export async function receipts(c: Ctx, { search = null, limit = 30, today = false }: { search?: string | null; limit?: number; today?: boolean } = {}) {
  const phones = new Map((await all('select phone, name from customers where business_id = $1 and phone is not null and deleted_at is null', [c.bid])).map((r) => [r.name, r.phone]))
  const args: unknown[] = [c.bid, C.CANCELLED]
  const bind = (v: unknown) => `$${args.push(v)}`
  let where = 'business_id = $1 and is_held = false and status != $2'
  if (c.branchId) where += ` and branch_id = ${bind(c.branchId)}`
  if (today) where += ` and ordered_at::date = (now() at time zone 'Asia/Muscat')::date`
  const term = search !== null ? trim(search) : ''
  if (term !== '') {
    const ids = await idsByPhone(c.bid, term)
    const names = ids.length ? await column('select name from customers where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, ids]) : []
    const each = words(term).map((w) => { const p = bind(likeWord(w)); return `(${folded('number')} ilike ${p} escape '!' or ${folded('customer_name')} ilike ${p} escape '!')` })
    const any = [each.length ? each.join(' and ') : null, names.length ? `customer_name = any(${bind(names)})` : null].filter(Boolean)
    // بحثٌ لا كلمةَ فيه بعد الطيّ لا يُضيّق شيئًا
    if (each.length) where += ` and (${any.join(' or ')})`
    else if (names.length) where += ` and (${any.join('')})`
  }
  const orders = await all(
    `select id, number, customer_name, total, subtotal, discount, tax, delivery_fee, payment_method, employee_name, attribution, to_char(ordered_at, 'YYYY-MM-DD HH24:MI') as time
       from orders where ${where} order by ordered_at desc limit ${limit}`,
    args
  )
  const items = await all('select id, order_id, name, variant_name, quantity, price, total, addons_total, note from order_items where order_id = any($1) order by id', [orders.map((o) => o.id)])
  const addons = await all('select order_item_id, name, name_en, quantity, total from order_item_addons where order_item_id = any($1)', [items.map((i) => i.id)])
  const of = <R extends Record<string, any>>(rows: R[], key: string) => { const m = new Map<string, R[]>(); for (const r of rows) (m.get(String(r[key])) ?? m.set(String(r[key]), []).get(String(r[key]))!).push(r); return m }
  const byOrder = of(items, 'order_id')
  const byItem = of(addons, 'order_item_id')
  return orders.map((o) => ({
    number: o.number, customer: customerLabel(c.locale, o.customer_name), phone: phones.get(o.customer_name ?? '') ?? '',
    total: fl(o.total), subtotal: fl(o.subtotal), discount: fl(o.discount), tax: fl(o.tax), delivery_fee: fl(o.delivery_fee),
    payment: o.payment_method, time: o.time ?? '—', employee: sellerFor(c, o as any) ?? '—',
    lines: (byOrder.get(String(o.id)) ?? []).map((it) => ({
      name: displayName(it as any), qty: it.quantity, price: fl(it.price), total: r3(fl(it.total) + fl(it.addons_total)), note: it.note,
      addons: (byItem.get(String(it.id)) ?? []).map((a) => ({ name: ln(c.locale, a.name, a.name_en), qty: Number(a.quantity), total: fl(a.total) })),
    })),
  }))
}
const MONEY = ['total', 'subtotal', 'discount', 'tax', 'delivery_fee', 'lines']
export const showsAmounts = (c: Ctx) => P.allows(c.user, 'finance')
/** المبالغُ تُنزع من الحمولة نفسها لمن لا يرى المالية */
export const visible = (c: Ctx, rows: Record<string, any>[]) => (showsAmounts(c) ? rows : rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !MONEY.includes(k)))))
