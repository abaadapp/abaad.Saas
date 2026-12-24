/** C14 — App\Support\BoutiqueMoney: عمولةُ البوتيك وصافيه بالبيسة أعدادًا صحيحة */
import { lineTax } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'
import { phpFloat } from './db.js'

/** BoutiqueMoney::baisa — ‎(int) round((float) $x * 1000)‎ */
export const baisaRound = (v: unknown): number => roundN(phpFloat(v) * 1000, 0) + 0
/** BoutiqueMoney::rate — النسبةُ بأجزاء المئة */
export const rateH = (v: unknown): number => roundN(phpFloat(v) * 100, 0) + 0
/** نصفٌ إلى أعلى، والسالبُ مرآتُه */
export function commission(amountB: number, rate: number): number {
  const x = BigInt(amountB) * BigInt(rate)
  return Number(x >= 0n ? (x + 5000n) / 10000n : -((-x + 5000n) / 10000n))
}
export type Split = { gross: number; agreed: number; adjustment: number; vat: number; base: number; commission: number; net: number }
export function split(grossB: number, rate: number, vatH = 0, agreedB: number | null = null): Split {
  const from = agreedB ?? grossB
  const vat = vatH > 0 ? lineTax(from, vatH / 100, true) : 0
  const base = from - vat
  const cut = commission(base, rate)
  return { gross: grossB, agreed: from, adjustment: grossB - from, vat, base, commission: cut, net: base - cut }
}
