/** C7 — أعمدةُ الكشف وقيمُها: الدوالُّ الخاصّة في BankStatementController */
import { trim } from '../../core/validation/php.js'
import { round3 } from '../../t3/money.js'
import { carbon } from './dates.js'

const ALIASES: Record<string, string[]> = {
  date: ['التاريخ', 'تاريخ', 'date', 'value date', 'تاريخ العملية'],
  desc: ['البيان', 'الوصف', 'التفاصيل', 'description', 'details', 'narrative'],
  ref: ['المرجع', 'رقم المرجع', 'reference', 'ref'],
  amount: ['المبلغ', 'القيمة', 'amount', 'value'],
  debit: ['مدين', 'المدين', 'سحب', 'منصرف', 'debit', 'withdrawal', 'debit amount'],
  credit: ['دائن', 'الدائن', 'إيداع', 'وارد', 'credit', 'deposit', 'credit amount'],
}
export function detectColumns(header: (string | null)[]): Record<string, number | null> {
  const found: Record<string, number | null> = Object.fromEntries(Object.keys(ALIASES).map((k) => [k, null]))
  header.forEach((cell, i) => {
    const key = trim(cell ?? '').toLowerCase()
    for (const [field, names] of Object.entries(ALIASES)) if (found[field] === null && names.includes(key)) found[field] = i
  })
  return found
}
const NUMBER = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
function amountOf(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || trim(raw) === '') return null
  const s = raw.replace(/[, \u00a0]/g, '')
  return NUMBER.test(s) ? Number(s) : null
}
export function rowAmount(row: (string | null)[], cols: Record<string, number | null>): number | null {
  if (cols.amount !== null) return amountOf(row[cols.amount])
  const credit = cols.credit === null ? null : amountOf(row[cols.credit])
  const debit = cols.debit === null ? null : amountOf(row[cols.debit])
  return credit === null && debit === null ? null : Math.abs(credit ?? 0) - Math.abs(debit ?? 0)
}
/** تاريخُ الخليّة: عددٌ = يومُ إكسل، وما سواه كما يقرؤه Carbon */
export function parseDate(raw: string): string | null {
  if (NUMBER.test(raw)) {
    const at = Number(raw)
    // يومُ إكسل من ‎1899-12-30‎ (وقبل يومه الستّين الوهميّ من ‎31‎، ودون الواحد من ‎1970‎)
    return civil(Math.floor(at) + (at < 1 ? 0 : at < 60 ? -25568 : -25569))
  }
  try {
    return carbon(raw).toFormat('yyyy-MM-dd')
  } catch {
    return null
  }
}
/** أيّامٌ منذ ‎1970-01-01‎ → تاريخٌ ميلاديّ، بلا سقف Date */
function civil(days: number): string {
  const z = days + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365)
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const m = mp < 10 ? mp + 3 : mp - 9
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0)
  const pad = (v: number, n: number) => String(v).padStart(n, '0')
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(doy - Math.floor((153 * mp + 2) / 5) + 1, 2)}`
}
const fixed = (v: number) => {
  const r = round3(Math.abs(v))
  return (v < 0 && r !== 0 ? '-' : '') + r.toFixed(3)
}
export const fingerprint = (date: string, amount: number, reference: string | null, description: string | null) =>
  `${date}|${fixed(amount)}|${trim(reference ?? '')}|${trim(description ?? '')}`
