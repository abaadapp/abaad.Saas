/** C2 — العملة وكتابةُ المبلغ (Money وDemo::money): عددُ الخانات من إعداد المتجر، ولا تُخفى بيسةٌ موجودة. */
import { C } from './constants.js'
import { fl, numberFormat, round, t, truthy } from './php.js'
import { one, q, type Ctx } from './context.js'
import { sql } from './sql.js'

export type Currency = {
  code: string
  symbol: string
  rate: number
  is_base: boolean
  decimals: number
  before: boolean
}
async function currency(c: Ctx, display: string | null): Promise<Currency> {
  const set = new Map(
    await q(c, sql`select value, key from settings where business_id = ${c.bid}`).then((found) =>
      found.map((r) => [r.key, r.value])
    )
  )
  const by = async (code: string | null) =>
    one(
      c,
      sql`select *
    from currencies
    where business_id = ${c.bid}${code === null ? sql` and is_base = true` : sql` and code = ${code} and active = true`}
    limit 1`
    )
  const row = (truthy(display) ? await by(display) : undefined) ?? (await by(null))
  let cur
  if (row)
    cur = {
      code: row.code,
      symbol: truthy(row.symbol) ? row.symbol : row.code,
      rate: fl(row.rate),
      is_base: Boolean(row.is_base),
    }
  else {
    const s = String(set.get('currency') ?? '')
      .trim()
      .toUpperCase()
    const code = /^[A-Z]{3}$/.test(s) ? s : 'OMR'
    cur = {
      code,
      symbol: (C.SYMBOLS as Record<string, string>)[code] ?? code,
      rate: 1,
      is_base: true,
    }
  }
  const d = set.get('decimals')
  return {
    ...cur,
    decimals:
      d === undefined || d === null || d === ''
        ? ['OMR', 'KWD', 'BHD'].includes(cur.code)
          ? 3
          : 2
        : Math.max(0, Math.min(4, Number.parseInt(d) || 0)),
    before: (set.get('symbol_pos') ?? 'after') === 'before',
  }
}
export const baseCurrency = (c: Ctx) => currency(c, null)
/** Demo::displayCurrency — عملةُ العرض من الجلسة إن كانت مفعَّلة */
export const displayCurrency = (c: Ctx, code: string | null) => currency(c, code)

export function amount(value: number, cur: Currency): string {
  let d = cur.decimals
  if (d < 3) {
    const stored = round(value, 3)
    while (d < 3 && Math.abs(round(value, d) - stored) >= 0.0005) d++
  }
  return numberFormat(value, d)
}
export const format = (c: Ctx, value: number, cur: Currency) => {
  const s = t(c.locale, cur.symbol)
  const a = amount(value, cur)
  return cur.before ? `${s} ${a}` : `${a} ${s}`
}
/** Money::format بعملة المتجر الأساس */
export async function moneyOf(c: Ctx): Promise<(v: number) => string> {
  const cur = await baseCurrency(c)
  return (v) => format(c, v, cur)
}
/** Demo::money — بعملة العرض وسعرها */
export async function displayMoney(c: Ctx, code: string | null): Promise<(v: number) => string> {
  const cur = await displayCurrency(c, code)
  return (v) => format(c, v * cur.rate, cur)
}
