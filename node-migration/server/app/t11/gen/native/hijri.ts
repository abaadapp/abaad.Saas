/** C9 — App\Support\Hijri: أمّ القرى من ICU نفسِها (Intl) بحساب C2 المقارَن */
import { fromGregorian, toGregorian } from '../../../reports/seasons.js'
import { int, m } from '../runtime/core.js'
import { Carbon } from '../runtime/carbon.js'
const ms = (c: any): any => Date.parse(`${c.format('Y-m-d')}T00:00:00Z`)
export class Hijri {
  static available() { return true }
  static fromGregorian(d: any) { const h = fromGregorian(ms(d)); return m(['year', h.year], ['month', h.month], ['day', h.day]) }
  static toGregorian(y: any, mo: any, d: any) { return Carbon.parse(new Date(Number(toGregorian(int(y), int(mo), int(d)))).toISOString().slice(0, 10)).startOfDay() }
  static daysInMonth(y: any, mo: any) { const n = int(mo) === 12 ? [int(y) + 1, 1] : [int(y), int(mo) + 1]; return Math.round((Number(toGregorian(n[0], n[1], 1)) - Number(toGregorian(int(y), int(mo), 1))) / 86400000) }
}
