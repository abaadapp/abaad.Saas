/** C3 — دوالُّ صغيرة يُطابَق ناتجُها بـPHP على متّجهات (c3/fn.mjs) */
import { type Currency, format, numberFormat, shown } from '../server/app/console/support/money.js'
import { translate } from '../server/app/console/ctx.js'
import { strLimit } from '../server/app/console/support/str.js'
import { floor6 } from '../server/app/console/support/loyalty.js'
import { roundN } from '../server/app/t5/round.js'
import { share } from '../server/app/console/support/payroll.js'
import { parse } from '../server/app/console/clock.js'
export const amount = (v: number, c: Currency) => numberFormat(v, shown(v, c))
export const limit = (s: string, n: number, end: string) => strLimit(s, n, end)
export const say = (line: string, replace: Record<string, any>) => translate(line, replace)
export const round6 = (v: number) => roundN(v, 6)
export const portion = (hired: string | null, left: string | null, month: string) => { const s = share(hired, left, parse(month)); return [s.share, s.days, s.total] }
export { floor6, format }
