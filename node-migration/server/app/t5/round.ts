/**
 * T5-0 — تقريب المخزون والتكلفة والسعر كما تحسبه PHP في Product/RecipeItem/Recipe/GoodsReceipts.
 * كلّ دالّة تُطابَق بمتّجهات ولّدتها دوالّ Laravel نفسها (t5/data/vectors.json) — انظر t5/vectors.mjs.
 */
import { digits, round3 } from '../t3/money.js'

/** round($x, $n) في PHP 8.4 لعدد خاناتٍ n ≥ 0: نصف-بعيدًا-عن-الصفر على القيمة العشريّة التي يكتبها العدد */
export function roundN(x: number, n: number): number {
  if (!Number.isFinite(x) || x === 0) return x
  const [neg, num, scale] = digits(x)
  if (scale <= n) return x
  const den = 10n ** BigInt(scale - n)
  const q = (num * 2n + den) / (den * 2n)
  const v = Number(q) / 10 ** n
  return neg ? -v : v
}

/** Product::sellingPrice — round(price × (1 − discountRate/100), 3)، والخصم مقيَّد بين 0 و100 */
export function sellingPrice(price: number, discount: number): number {
  const rate = Math.max(0, Math.min(100, discount))
  return round3(price * (1 - rate / 100))
}

export const OUT = 'نفد المخزون'
export const LOW = 'منخفض'
export const OK = 'متوفر'
export const UNTRACKED = 'غير مرتبط بالمخزون'
/** Product::statusFor */
export const statusFor = (qty: number, alert: number) => (qty <= 0 ? OUT : qty < alert ? LOW : OK)
/** Product::stockStatusAt — غير المرتبط بالمخزون لا حالة مخزون له */
export const statusAt = (tracked: boolean, qty: number, alert: number) => (tracked ? statusFor(qty, alert) : UNTRACKED)

/** RecipeItem::effectiveQuantity — round(quantity × (1 + wastage/100), 4)؛ العمودان يمرّان بتحويلَي decimal:3 وdecimal:2 قبل الحساب (RecipeItem::$casts) */
export const effectiveQuantity = (quantity: number, wastage: number) => roundN(roundN(quantity, 3) * (1 + roundN(wastage, 2) / 100), 4)
/** Recipe::units — (int) ceil(round(consumed, 4)) */
export const units = (consumed: number) => Math.ceil(roundN(consumed, 4))

/** GoodsReceipts::shelve — المتوسّط المرجّح للتكلفة؛ رصيدٌ صفرٌ أو سالب بدايةٌ جديدة. round(…, 3) */
export function weightedCost(onHand: number, currentCost: number, qty: number, lineCost: number): number {
  const next = onHand > 0 ? (onHand * currentCost + qty * lineCost) / (onHand + qty) : lineCost
  return round3(next)
}

/** GoodsReceipts: تحويل وحدة الشراء — الكمّيّة (int) round(qty × per) والتكلفة round(cost ÷ per, 3)؛ per ≤ 0 تُعدّ 1 */
export function purchaseUnit(qty: number, cost: number, perRaw: number): { qty: number; cost: number } {
  const per = perRaw > 0 ? perRaw : 1
  return { qty: Math.trunc(roundN(qty * per, 0)), cost: round3(cost / per) }
}
