/** C11 — ReportingPeriod::screen بقدراته كلّها (EVERYTHING) */
import { C } from '../reports/constants.js'
import type { Ctx } from '../reports/context.js'
import type { Period } from '../reports/period.js'

const EVERYTHING = {
  presets: C.RANGES,
  yesterday: true,
  previous_week: true,
  previous_month: true,
  previous_year: true,
  month: true,
  month_range: true,
  year: true,
  custom: true,
  all: true,
}
export const screenOf = (period: Period, c: Ctx) => period.screen(c, EVERYTHING)
