/** C12 — Billing::extend وnextNumber: دورةُ الاشتراك ورقمُ الفاتورة */
import type { DateTime, P } from './ctx.js'
/** شهرٌ أو ستّةٌ أو سنة — بلا تجاوز نهاية الشهر */
export const extend = (from: DateTime, cycle: string | null): DateTime => from.plus(cycle === 'yearly' ? { years: 1 } : { months: cycle === 'semiannual' ? 6 : 1 })
export async function nextNumber(x: P): Promise<string> {
  const last = await x.value(`select number from invoices where number like 'INV-P-%' order by length(number) desc, number desc limit 1`)
  return 'INV-P-' + String((last ? (Number.parseInt(String(last).slice(6)) || 0) : 0) + 1).padStart(4, '0')
}
