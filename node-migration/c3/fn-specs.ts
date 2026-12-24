/** C3 — دوالُّ صغيرة يُطابَق ناتجُها بـPHP على متّجهات (c3/fn.mjs) */
const dir = `../server/app/${process.env.C3_CONSOLE ?? 'console'}`
const { format, numberFormat, shown } = await import(`${dir}/support/money.js`), { translate } = await import(`${dir}/ctx.js`), { strLimit, charWidth } = await import(`${dir}/support/str.js`)
const { floor6 } = await import(`${dir}/support/loyalty.js`), { share } = await import(`${dir}/support/payroll.js`), { parse } = await import(`${dir}/clock.js`)
type Currency = { code: string; symbol: string; decimals: number; before: boolean }
import { roundN } from '../server/app/t5/round.js'
export const amount = (v: number, c: Currency) => numberFormat(v, shown(v, c))
/** عروضُ 1024 رمزًا من أوّلها، رقمٌ لكلٍّ (ونصفُ الزوج البديل ليس رمزًا) */
export const widths = (from: number) => Array.from({ length: 1024 }, (_, i) => (from + i >= 0xd800 && from + i <= 0xdfff ? '-' : charWidth(from + i))).join('')
export const limit = (s: string, n: number, end: string) => strLimit(s, n, end)
export const say = (line: string, replace: Record<string, any>) => translate(line, replace)
export const round6 = (v: number) => roundN(v, 6)
export const portion = (hired: string | null, left: string | null, month: string) => { const s = share(hired, left, parse(month)); return [s.share, s.days, s.total] }
export { floor6, format }
