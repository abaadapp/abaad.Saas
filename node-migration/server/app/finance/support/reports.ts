/** C7 — سياقُ قراءة C2 من سياق الطلب، والفترةُ كما تقرؤها ReportingPeriod من الرابط */
import { PhpArray, isArr } from '../../core/validation/php.js'
import { appNow, type Ctx } from '../../reports/context.js'
import { displayMoney } from '../../reports/money.js'
import { Period, type Query } from '../../reports/period.js'
import { Abort as ReportAbort, type Locale } from '../../reports/php.js'
import { C } from '../../reports/constants.js'
import { Abort } from '../../settings/http.js'
import { db } from '../../t4/env.js'
import { PERIOD_EVERYTHING as EVERYTHING } from '../constants.js'
import type { F } from '../core.js'

export const reading = (f: F): Ctx => ({ db, bid: f.bid, locale: f.c.locale as Locale, user: f.c.user as any, now: appNow(), cap: C.LIMIT })
export const queryOf = (f: F): Query => Object.fromEntries([...f.r.all.entries()].map(([k, v]) => [String(k), isArr(v) ? (v as PhpArray).values() : v]))

/** ReportingPeriod::fromQuery — والرفضُ 422 */
export function periodOf(f: F, fallback: string | ((c: Ctx) => Period), legacy: string[] = []): Period {
  const c = reading(f)
  try {
    return Period.fromQuery(c, queryOf(f), typeof fallback === 'string' ? fallback : fallback(c), legacy)
  } catch (e) {
    if (e instanceof ReportAbort) throw new Abort(e.status, e.message)
    throw e
  }
}
/** ReportingPeriod::screen بقدراته كلّها */
export const screen = (f: F, p: Period) => p.screen(reading(f), EVERYTHING)
/** ReportingPeriod::params — فارغُها ‎[]‎ في JSON */
export const params = (p: Period) => (Object.keys(p.params).length ? p.params : [])
/** Demo::money بعملة العرض في الجلسة */
export const money = (f: F) => displayMoney(reading(f), f.c.session.display_currency ?? null)
