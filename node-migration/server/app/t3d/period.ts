/**
 * T3D — الفترة المقفلة، منقولةً من Laravel:
 *   BooksPeriod::assertOpen (داخل Ledger::post) ← ClosedPeriod (LedgerRefused) برسالتين: الدفاتر المقفلة أو إقرار الضريبة المقدَّم،
 *   وVat::isFiled للإلغاء (OrderCorrection::assertNotFiled). التاريخ يُقارَن يومًا بيوم، والحدّ مقفلٌ معه.
 */
import { ClosedPeriod, NotPorted, type Q } from '../t3/sale.js'
import { D } from './consts.js'

export { ClosedPeriod }
/** RuntimeException تُعرض رسالتُه كما هي (إلغاءٌ مرفوض لإقرارٍ مقدَّم أو فاتورةٍ لا تتّسع) */
export class Danger extends Error {}

const localeOf = new WeakMap<object, string>()
/** اللغة التي تُكتب بها رسالة الرفض — تُضبط عند أخذ الاتّصال من الطلب */
export function setLocale(c: Q, locale: string) { localeOf.set(c, locale === 'en' ? 'en' : 'ar') }
export const loc = (c: Q) => localeOf.get(c) ?? 'ar'

const fill = (t: string, vars: Record<string, string>) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(':' + k, v), t)

/** Carbon::parse لقيمةٍ بصيغة التاريخ؛ غيرها لم يُنقل */
function dateOf(v: string | null | undefined): string | null {
  if (v === null || v === undefined || v === '') return null
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T].*)?$/.exec(String(v))
  if (!m) throw new NotPorted('period setting in a format other than YYYY-MM-DD')
  return m[1]
}

export async function limits(c: Q, bid: number): Promise<{ books: string | null; filed: string | null }> {
  const rows = (await c.query(`select key, value from settings where business_id = $1 and key = any($2)`, [bid, ['books_closed_through', 'vat_filed_through']])).rows
  const get = (k: string) => rows.find((r: any) => r.key === k)?.value
  return { books: dateOf(get('books_closed_through')), filed: dateOf(get('vat_filed_through')) }
}

/** BooksPeriod::assertOpen — لا قيدَ بتاريخٍ في فترةٍ مقفلة */
export async function assertOpen(c: Q, bid: number, date: string): Promise<void> {
  const { books, filed } = await limits(c, bid)
  const day = String(date).slice(0, 10)
  const byVat = filed !== null && (books === null || filed >= books)
  const closed = byVat ? filed : books
  if (closed === null || day > closed) return
  throw new ClosedPeriod(fill(D.MESSAGES[loc(c)][byVat ? 'closed_vat' : 'closed_books'], { through: closed, date: day }))
}

/** Vat::isFiled(business, date) — الإقرارُ المقدَّم يشمل هذا اليوم؟ يعيد تاريخ الحدّ أو null */
export async function filedCovering(c: Q, bid: number, date: string): Promise<string | null> {
  const { filed } = await limits(c, bid)
  return filed !== null && String(date).slice(0, 10) <= filed ? filed : null
}
