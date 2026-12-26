/** C6 — ‎App\Support\Vat‎: نسبةُ المتجر، وهل السعرُ شاملٌ لها، وهل هي مفعّلة */
import { dateOf, empty, num, type Books, type Row } from './kit.js'

const OFF_FROM = '2026-10-25 00:00:00'
const setting = async (x: Books, bid: number | null, key: string): Promise<string | null> =>
  (await x.one(`select value from settings where business_id ${bid === null ? 'is null' : '= ' + Number(bid)} and key = $1 limit 1`, [key]))?.value ?? null

export async function enabled(x: Books, bid: number): Promise<boolean> {
  const value = await setting(x, bid, 'vat_enabled')
  if (value !== null) return value === '1'
  const created = (await x.one('select created_at from businesses where id = $1', [bid]))?.created_at ?? null
  return created !== null && created < OFF_FROM
}
export const inclusive = async (x: Books, bid: number): Promise<boolean> => ((await setting(x, bid, 'tax_mode')) ?? (await setting(x, null, 'tax_mode'))) === 'inclusive'
export async function rate(x: Books, bid: number): Promise<number> {
  if (!(await enabled(x, bid))) return 0
  return Math.max(0, num((await setting(x, bid, 'vat_rate')) ?? (await setting(x, null, 'vat_rate')) ?? 5))
}
/** ‎Vat::rateForEach‎ مع ‎Product::taxRate‎ */
export async function rateForEach(x: Books, bid: number): Promise<(product: Row | null) => number> {
  if (!(await enabled(x, bid))) return () => 0
  const dflt = await rate(x, bid)
  return (product) => (product === null || product.tax === null ? dflt : Math.max(0, Math.min(100, num(product.tax))))
}
/** ‎Vat::filedThrough‎ — يومُ آخر إقرارٍ قُدّم */
export async function filedThroughDay(x: Books, bid: number): Promise<string | null> {
  const value = await setting(x, bid, 'vat_filed_through')
  return empty(value) ? null : dateOf(value)
}
