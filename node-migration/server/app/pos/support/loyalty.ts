/** C5 — ما يخصّ الصندوقَ من الولاء فوق quote (T3B): الصرفُ والاكتساب، وبيعةُ الطابور التي استُبدلت نقاطُها بلا اتّصال */
import { isNumeric } from '../../core/validation/php.js'
import { fl, r3 } from '../../reports/php.js'
import { baisa } from '../../t3/money.js'
import { quote, type Rules } from '../../t3/loyalty.js'
import { phpInt } from '../../t5/php.js'
import type { Row, Work } from './work.js'

const NOW = `date_trunc('second', now() at time zone 'Asia/Muscat')`
const cut = (s: string) => [...s].slice(0, 250).join('')
/** ينقص الرصيدَ إن كفى في الجملة نفسها — الرصيدُ بعدها أو null */
async function take(x: Work, customer: Row, points: number): Promise<number | null> {
  const [r] = await x.q(`update customers set points = points - $3, updated_at = ${NOW} where id = $1 and business_id = $2 and points >= $3 returning points`, [customer.id, customer.business_id, points])
  return r ? r.points : null
}
const redeemed = (x: Work, customer: Row, points: number, balance: number, note: string, orderId: number) =>
  x.insert('point_transactions', { business_id: customer.business_id, customer_id: customer.id, type: 'redeem', points: -points, balance_after: balance, note: cut(note), order_id: orderId })
/** Loyalty::spend — false إن لم يعد الرصيدُ يكفي */
export async function spend(x: Work, customer: Row, points: number, note: string, orderId: number): Promise<boolean> {
  const left = await take(x, customer, points)
  if (left === null) return false
  await redeemed(x, customer, points, left, note, orderId)
  return true
}
/** Loyalty::spendUpTo — ما أمكن من المطلوب */
export async function spendUpTo(x: Work, customer: Row, points: number, note: string, orderId: number): Promise<number> {
  for (let i = 0; i < 5; i++) {
    const have = (await x.one('select points from customers where id = $1 and business_id = $2 and deleted_at is null', [customer.id, customer.business_id]))?.points ?? 0
    const want = Math.max(0, Math.min(points, have))
    if (want === 0) return 0
    const left = await take(x, customer, want)
    if (left !== null) { await redeemed(x, customer, want, left, note, orderId); return want }
  }
  return 0
}
export async function earn(x: Work, customer: Row, points: number, note: string, orderId: number): Promise<void> {
  const [{ points: balance }] = await x.q(`update customers set points = points + $2, updated_at = ${NOW} where id = $1 returning points`, [customer.id, points])
  await x.insert('point_transactions', { business_id: customer.business_id, customer_id: customer.id, order_id: orderId, type: 'earn', points, balance_after: balance, note })
}

/** Loyalty::cap — سقفُ الخصم اليوم: أصغرُ الثلاثة (الباقي، نسبةُ الأصل، المبلغ) */
export function cap(r: Rules, base: number, remaining: number): number {
  // السقفُ بالبيسة كما تحسبه capBaisa: قسمةٌ صحيحة تُسقط الباقي
  const frac = (v: number): [bigint, bigint] => { const [w, f = ''] = String(Math.max(0, v)).split('.'); return [BigInt(w + f), 10n ** BigInt(f.length)] }
  const baseB = BigInt(baisa(Math.max(0, base)))
  let out = BigInt(baisa(Math.max(0, remaining)))
  if (r.max_pct !== null) { const [n, d] = frac(r.max_pct); const x = (baseB * n) / (d * 100n); if (x < out) out = x }
  if (r.max_amount !== null) { const [n, d] = frac(r.max_amount); const x = (n * 1000n) / d; if (x < out) out = x }
  return Number(out < 0n ? 0n : out) / 1000
}
/** القواعدُ التي قالت الشاشةُ إنّها حسبت بها — أو null */
export function claimedRules(raw: unknown): Rules | null {
  if (raw === null || typeof raw !== 'object') return null
  const a = raw as Row
  if ((a.points ?? null) === null) return null
  const num = (v: any): number | null => (isNumeric(v ?? null) ? fl(v) : null)
  const on = (a.on ?? true) !== false
  const pct = num(a.max_pct), amount = num(a.max_amount)
  return {
    on, redeem: on && (a.redeem ?? true) !== false, earn_rate: 0, min_points: Math.max(0, phpInt(num(a.min_points ?? 0) ?? 0)), mode: (a.mode ?? 'fixed') === 'percent' ? 'percent' : 'fixed',
    points: Math.max(1, phpInt(num(a.points) ?? 1)), value: Math.max(0, num(a.value ?? 0) ?? 0), percent: Math.min(100, Math.max(0, num(a.percent ?? 0) ?? 0)), min_invoice: Math.max(0, num(a.min_invoice ?? 0) ?? 0),
    max_pct: pct === null ? null : Math.min(100, Math.max(0, pct)), max_amount: amount === null ? null : Math.max(0, amount),
  }
}
/** أتبعت الشاشةُ قواعدَها؟ */
export function follows(r: Rules, points: number, discount: number, base: number, other: number): boolean {
  const q = quote(r, points, base, other, points)
  return q.points === points && Math.abs(q.discount - r3(discount)) <= 0.0005
}
export const sameRules = (a: Rules, b: Rules): boolean =>
  (['redeem', 'min_points', 'mode', 'points', 'value', 'percent', 'min_invoice', 'max_pct', 'max_amount'] as const).every((k) => {
    const p = a[k], q = b[k]
    return typeof p === 'number' && typeof q === 'number' ? Math.abs(p - q) <= 1e-9 : p === q
  })
