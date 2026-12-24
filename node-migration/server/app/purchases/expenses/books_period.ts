/** C11 — BooksPeriod لتصحيح المصروف: أيعبر حدَّ شهر، وأين يُسجَّل */
import { type DateTime, day, now, parse } from '../../console/clock.js'
import { booksClosedThrough, filedThrough } from '../../console/support/ledger.js'
import * as P from '../../settings/permissions.js'
import { phpTrim, type Tx } from '../ctx.js'

export type Context = { closed: DateTime | null; declared: boolean; owner: boolean }
export async function context(x: Tx): Promise<Context> {
  const [books, filed] = [await booksClosedThrough(x, x.bid), await filedThrough(x, x.bid)]
  return { closed: books && filed ? (books > filed ? books : filed) : (books ?? filed), declared: books !== null, owner: P.isOwner(x.user) }
}
export const status = (c: Context, date: DateTime): 'open' | 'closed' | 'unknown' =>
  c.closed && date <= c.closed ? 'closed' : date >= now().startOf('month') || c.declared ? 'open' : 'unknown'
export const crosses = (entryDate: DateTime): boolean => entryDate.toFormat('yyyy-MM') !== now().toFormat('yyyy-MM')

/** ما تعرضه الشاشةُ قبل أن يُسأل التاجر */
export function describe(c: Context, entryDate: string | null) {
  const at = entryDate === null ? null : parse(entryDate)
  const closed_through = c.closed ? day(c.closed) : null
  if (at === null || !crosses(at)) return { crosses: false, entry_date: at ? day(at) : null, status: null, original_allowed: false, closed_through }
  const s = status(c, at)
  return { crosses: true, entry_date: day(at), status: s, original_allowed: s === 'open' && c.owner, closed_through }
}

export type Correction = { mode: string | null; reason: string | null }
/** BooksPeriod::resolve — يومُ العكس: null في الشهر نفسه، وإلّا ما اختاره التاجرُ بسببه */
export async function resolve(x: Tx, entryDate: DateTime, c: Correction): Promise<DateTime | null> {
  if (!crosses(entryDate)) return null
  const at = await context(x)
  const date = day(entryDate)
  const no = (field: string, message: string, vars = {}): never => {
    throw new Invalid(field, x.__(message, vars))
  }
  if (c.mode !== 'current' && c.mode !== 'original') return no('correction', 'قيدُ هذا المصروف بتاريخ :date، في شهرٍ غير الشهر الجاري. اختر أين يُسجَّل التصحيح، واكتب سببه.', { date })
  if (phpTrim(c.reason) === '') return no('correction_reason', 'اكتب سبب تصحيح الفترة السابقة — يُحفظ مع القيد.')
  if (c.mode === 'current') return now()
  if (!at.owner) return no('correction', 'التصحيح بتاريخ فترةٍ سابقة لصاحب النشاط وحده.')
  const s = status(at, entryDate)
  if (s === 'closed') return no('correction', 'الدفاتر مقفلة حتى :closed، فلا يُكتب في فترة :date شيء. سجّل التصحيح في الفترة الحاليّة.', { closed: day(at.closed!), date })
  if (s === 'unknown') return no('correction', 'لم يُحدَّد تاريخ إقفال الدفاتر في الإعدادات، فلا يُفترض أنّ شهرًا مضى مفتوح. سجّل التصحيح في الفترة الحاليّة، أو حدّد تاريخ الإقفال أوّلًا.')
  return entryDate
}
/** ما يُكتب مع القيد وفي السجلّ حين يعبر التصحيحُ حدَّ شهر */
export const reason = (x: Tx, action: string, entryDate: DateTime | null, at: DateTime | null, why: string | null): string =>
  at === null || entryDate === null ? action : `${action} — ${x.__('تصحيح فترة سابقة (القيد :entry، التصحيح :at): :why', { entry: day(entryDate), at: day(at), why: phpTrim(why) })}`
/** يُقصَّر الصدرُ ويبقى السبب */
export function fit(head: string, tail: string | null, max = 255): string {
  const t = tail ? [...` — ${tail}`] : []
  return [...[...head].slice(0, Math.max(0, max - t.length)), ...t].slice(0, max).join('')
}
/** ValidationException من داخل المعاملة */
export class Invalid extends Error {
  constructor(
    readonly field: string,
    message: string
  ) {
    super(message)
  }
}
