/** C11 — App\Support\PurchaseOrderTotals، بترتيب عمليّات PHP نفسه (double ثمّ round إلى ثلاث خانات) */
import { round3 } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'
import { float } from '../ctx.js'

export type Item = { cost?: unknown; quantity?: unknown; discount?: unknown }
export type Totals = {
  items_subtotal: number
  supplier_discount: number
  shipping_cost: number
  taxable: number
  tax: number
  tax_rate: number
  total: number
}
export function line(item: Item): number {
  const gross = round3(float(item.cost) * float(item.quantity))
  const discount = Math.min(gross, round3(Math.max(0, float(item.discount))))
  return round3(gross - discount)
}
export function compute(items: Item[], discount: number, shipping: number, taxRate: number): Totals {
  let subtotal = 0
  for (const item of items) subtotal += line(item)
  subtotal = round3(subtotal)
  const less = Math.min(round3(Math.max(0, discount)), subtotal)
  const freight = round3(Math.max(0, shipping))
  const taxable = round3(subtotal - less + freight)
  const tax = round3(taxable * (Math.max(0, taxRate) / 100))
  return {
    items_subtotal: subtotal,
    supplier_discount: less,
    shipping_cost: freight,
    taxable,
    tax,
    tax_rate: roundN(Math.max(0, taxRate), 2),
    total: round3(taxable + tax),
  }
}
export function netUnitCost(cost: number, quantity: number, discount: number | null): number {
  if (discount === null || discount <= 0 || quantity <= 0) return cost
  return round3(line({ cost, quantity, discount }) / quantity)
}
export function baseQuantity(quantity: number, unitsPer: number | null): number {
  return round3(quantity * (unitsPer !== null && unitsPer > 0 ? unitsPer : 1))
}
