/** C7 — حسابُ الرواتب بالبيسة الصحيحة: PayrollMoney وPenaltyRules وSocialProtection::compute وEndOfService::accrual — دوالُّ صرفة */
import { roundN } from '../../t5/round.js'
import { num, type Row } from '../../console/ctx.js'
import { trim } from '../../core/validation/php.js'

const fixed3 = (v: number) => {
  const r = roundN(Math.abs(v), 3)
  return (v < 0 && r !== 0 ? '-' : '') + r.toFixed(3)
}
/** PayrollMoney::of — نصٌّ عشريّ إلى بيسةٍ صحيحة، نصفُها يُجبر بعيدًا عن الصفر */
export function of(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0
  let s = typeof value === 'string' ? trim(value) : fixed3(Number(value))
  if (/e/i.test(s) || !/^[+-]?\d*(?:\.\d*)?$/.test(s) || s === '' || s === '.') s = fixed3(num(s))
  const negative = s.startsWith('-')
  const [whole, frac = ''] = s.replace(/^[+-]+/, '').split('.')
  const baisa = Number(whole || '0') * 1000 + Number(frac.slice(0, 3).padEnd(3, '0')) + (frac.length > 3 && Number(frac[3]) >= 5 ? 1 : 0)
  return negative && baisa !== 0 ? -baisa : baisa
}
/** PayrollMoney::dec */
export const dec = (baisa: number): string => {
  const abs = Math.abs(baisa)
  return `${baisa < 0 ? '-' : ''}${Math.trunc(abs / 1000)}.${String(abs % 1000).padStart(3, '0')}`
}
/** PayrollMoney::amount */
export const amount = (baisa: number): number => Number(dec(baisa))
/** PayrollMoney::percent — النسبةُ بأجزاء الألف، والنصفُ إلى أعلى */
export const percent = (baisa: number, rate: string): number => Number((BigInt(baisa) * BigInt(of(rate)) + 50000n) / 100000n)
/** PayrollMoney::divide */
export const divide = (baisa: number, by: number): number => Math.trunc((baisa * 2 + by) / (by * 2))
/** EndOfService::accrual — شهرٌ عن كلّ سنة */
export const eosbAccrual = (basic: number): number => (basic > 0 ? divide(basic, 12) : 0)

/** SocialProtection::compute */
export function socialProtection(rows: Row[], basic: number, allowances: number): { employer: number; employee: number } {
  const out: Record<string, number> = { employer: 0, employee: 0 }
  for (const r of rows) {
    let base = r.wage_basis === 'basic' ? basic : basic + allowances
    if (r.ceiling !== null) base = Math.min(base, of(r.ceiling))
    out[r.party] += percent(Math.max(0, base), String(r.rate_percent))
  }
  return out as { employer: number; employee: number }
}

type T = (text: string, replace?: Record<string, string | number>) => string
const empty = (v: unknown) => v === null || v === undefined || v === '' || v === '0' || v === 0 || v === false
/** PenaltyRules::problem — ‎[الحقل، السبب]‎ أو null */
export function penaltyProblem(t: T, item: Row, basic: number, daysInMonth: number): [string, string] | null {
  for (const field of ['penalty_notice_on', 'penalty_hearing_on', 'penalty_days'])
    if (empty(item[field])) return [field, t('الجزاء يتطلّب تاريخ الإخطار الكتابيّ وتاريخ سماع العامل وأيام الجزاء.')]
  if (String(item.penalty_hearing_on).slice(0, 10) < String(item.penalty_notice_on).slice(0, 10)) return ['penalty_hearing_on', t('لا يسبق السماعُ الإخطارَ الكتابيّ.')]
  const days100 = Math.trunc(of(item.penalty_days) / 10)
  if (days100 <= 0 || days100 > 500) return ['penalty_days', t('أيام الجزاء لا تزيد على 5 أيام في الشهر.')]
  const cap = Math.trunc((basic * days100) / (100 * Math.max(1, daysInMonth)))
  if (of(item.amount) > cap) return ['amount', t('مبلغ الجزاء أكبر من أيامه × الأجر الأساسي اليوميّ (:cap).', { cap: dec(cap) })]
  return null
}
