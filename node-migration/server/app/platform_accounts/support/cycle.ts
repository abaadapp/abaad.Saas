/** C12 — Billing::extend وnextNumber: دورةُ الاشتراك ورقمُ الفاتورة */
import type { DateTime, P } from './ctx.js'
/** شهرٌ أو ستّةٌ أو سنة — بلا تجاوز نهاية الشهر */
export const extend = (from: DateTime, cycle: string | null): DateTime => from.plus(cycle === 'yearly' ? { years: 1 } : { months: cycle === 'semiannual' ? 6 : 1 })
/** السلسلةُ واحدةٌ للمنصّة: صفُّ المتجر يُقفل ثمّ السلسلةُ باسمها حتى الإيداع (#491) — والاسمُ هو نفسُه عند Laravel وC16 فينتظر بعضُهم بعضًا. تُنادى داخل معاملة الفاتورة */
export async function nextNumber(x: P, businessId: any): Promise<string> {
  await x.lock('businesses', businessId)
  await x.q(`select pg_advisory_xact_lock(hashtext('platform-invoice-number'))::text`)
  const last = await x.value(`select number from invoices where number like 'INV-P-%' order by length(number) desc, number desc limit 1`)
  return 'INV-P-' + String((last ? (Number.parseInt(String(last).slice(6)) || 0) : 0) + 1).padStart(4, '0')
}
