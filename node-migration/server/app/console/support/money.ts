/** C3 — App\Support\Money وعملةُ المتجر (Demo::currencyFor) لما يُكتب في البريد */
import { type Ctx, num } from '../ctx.js'
import { roundN } from '../../t5/round.js'

export const SYMBOLS: Record<string, string> = { OMR: 'ر.ع', AED: 'د.إ', SAR: 'ر.س', KWD: 'د.ك', BHD: 'د.ب', QAR: 'ر.ق', JOD: 'د.أ', EGP: 'ج.م', USD: '$', EUR: '€', GBP: '£' }
export type Currency = { code: string; symbol: string; decimals: number; before: boolean }

export async function currencyFor(x: Ctx, bid: number): Promise<Currency> {
  const s: Record<string, string | null> = {}
  for (const r of await x.q('select key, value from settings where business_id = $1', [bid])) s[r.key] = r.value
  const row = await x.one('select code, symbol from currencies where business_id = $1 and is_base = true limit 1', [bid])
  let code: string, symbol: string
  if (row) { code = row.code; symbol = row.symbol && row.symbol !== '0' ? row.symbol : row.code } else {
    const c = (s.currency ?? '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '').toUpperCase()
    code = /^[A-Z]{3}$/.test(c) ? c : 'OMR'; symbol = SYMBOLS[code] ?? code
  }
  const set = s.decimals ?? null
  return { code, symbol, decimals: set === null || set === '' ? (['OMR', 'KWD', 'BHD'].includes(code) ? 3 : 2) : Math.max(0, Math.min(4, Math.trunc(num(set)))), before: (s.symbol_pos ?? 'after') === 'before' }
}
/** number_format($v, $d, '.', ',') */
export function numberFormat(v: number, d: number): string {
  const r = roundN(Math.abs(v), d), [whole, frac = ''] = r.toFixed(d).split('.')
  return (v < 0 && r !== 0 ? '-' : '') + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + frac : '')
}
/** Money::shown — لا تُخفى خانةٌ فيها قيمة: ما اختاره التاجر، ويُزاد حتى ثلاثٍ إن كان المحفوظ أدقّ */
export function shown(v: number, c: Currency): number {
  if (c.decimals >= 3) return c.decimals
  const stored = roundN(v, 3)
  for (let d = c.decimals; d < 3; d++) if (Math.abs(roundN(v, d) - stored) < 0.0005) return d
  return 3
}
export const format = (x: Ctx, v: number, c: Currency) => { const symbol = x.__(c.symbol), a = numberFormat(v, shown(v, c)); return c.before ? `${symbol} ${a}` : `${a} ${symbol}` }
