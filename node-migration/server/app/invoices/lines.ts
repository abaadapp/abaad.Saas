/** C6 — بنودُ الورقة: ‎CustomerInvoices::compute‎ و‎assertLinesBelong‎ بالبيسات كما تحسبها PHP */
import { baisa, lineTax, round3 } from '../t3/money.js'
import { num, type Ctx as Books, type Row } from '../console/ctx.js'
import { empty, Refused } from './pure.js'

export type Line = Row
export type Item = {
  product_id: number | null; addon_id: number | null; order_item_id: number | null; description: string
  quantity: number; unit_price: number; discount: number; loyalty_discount: number; tax_rate: number; tax_amount: number
  line_total: number; sort_order: number; details: unknown; group?: unknown; parent?: unknown
}
export type Totals = { items: Item[]; subtotal: number; discount: number; tax: number; total: number }

/** سعرٌ في كمّيّة، كلاهما بأجزاء الألف: نصفٌ إلى أعلى */
const gross = (qty: number, price: number): number => Number((BigInt(baisa(qty)) * BigInt(baisa(price)) * 2n + 1000n) / 2000n)
const money = (b: number): number => b / 1000

/** `rate` و`inclusive` مقروءان لمتجر الورقة (أو ليوم إصدارها) */
export function compute(lines: Line[], rate: number, inclusive: boolean): Totals {
  const items: Item[] = []
  let subtotal = 0, discount = 0, tax = 0
  for (const line of lines) {
    const qty = round3(num(line.quantity ?? 1))
    const price = round3(num(line.unit_price ?? 0))
    if (qty <= 0) continue
    const grossB = gross(qty, price)
    // المحتسَبُ ما وقع من الخصم لا ما طُلب
    const cutB = Math.min(baisa(round3(num(line.discount ?? 0))), grossB)
    const netB = grossB - cutB
    const lineRate = Object.hasOwn(line, 'tax_rate') ? num(line.tax_rate) : rate
    const taxB = lineTax(netB, lineRate, inclusive)
    subtotal += grossB
    discount += cutB
    tax += taxB
    items.push({
      product_id: line.product_id ?? null,
      addon_id: empty(line.addon_id) ? null : Math.trunc(num(line.addon_id)),
      order_item_id: line.order_item_id ?? null,
      description: String(line.description ?? ''),
      quantity: qty,
      unit_price: price,
      discount: money(cutB),
      loyalty_discount: round3(Math.min(Math.max(0, num(line.loyalty_discount ?? 0)), money(cutB))),
      tax_rate: lineRate,
      tax_amount: money(taxB),
      line_total: inclusive ? money(netB) : money(netB + taxB),
      sort_order: items.length,
      details: empty(line.details) ? null : line.details,
      ...((line.group ?? null) === null ? {} : { group: line.group }),
      ...((line.parent ?? null) === null ? {} : { parent: line.parent }),
    })
  }
  if (inclusive) subtotal -= tax
  return { items, subtotal: money(subtotal), discount: money(discount), tax: money(tax), total: money(subtotal - discount + tax) }
}

export async function assertLinesBelong(x: Books, bid: number, lines: Line[]): Promise<void> {
  const mine = async (table: string, id: unknown, more = '') => (await x.one(`select 1 from ${table} where business_id = $1 and id = $2${more} limit 1`, [bid, id])) !== null
  for (const line of lines) {
    if (!empty(line.product_id) && !empty(line.addon_id)) throw new Refused(x.__('البند منتجٌ أو إضافة — لا الاثنان معًا.'))
    if (!empty(line.product_id) && !(await mine('products', line.product_id, ' and deleted_at is null'))) throw new Refused(x.__('هذا الصنف ليس من أصناف متجرك.'))
    if (!empty(line.addon_id) && !(await mine('addons', line.addon_id))) throw new Refused(x.__('هذه الإضافة ليست من إضافات متجرك.'))
  }
}
