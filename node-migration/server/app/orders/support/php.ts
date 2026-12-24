/** C8 — تحويلاتُ PHP التي يحتاجها القسم */
import {
  carbonParse,
  createFromFormat,
  formatTime,
  systemNow,
} from '../../core/validation/timelib.js'

/** ‎(bool)‎ لما صدّقته قاعدةُ boolean */
export const phpBool = (v: unknown): boolean =>
  !(v === null || v === undefined || v === false || v === 0 || v === '' || v === '0')
/** ‎filled()‎ لقيمةٍ مفردة */
export const isFilled = (v: unknown): boolean =>
  v !== null && v !== undefined && !(typeof v === 'string' && v.trim() === '')
/** ‎strtoupper‎ في PHP 8: الحروفُ اللاتينيّة وحدها */
export const asciiUpper = (s: string): string => s.replace(/[a-z]/g, (x) => x.toUpperCase())
/** اليومُ بتوقيت التطبيق Y-m-d */
export const today = (): string => formatTime(systemNow(), 'Y-m-d')
/** ‎Model::asDateTime‎ ثمّ ‎fromDateTime‎ لعمودٍ `datetime`: العددُ ختمُ Unix، و‎Y-m-d‎ أوّلُ يومه، وما سواهما يُحلَّل */
export function dateTimeColumn(v: unknown): string | null {
  if (v === null || v === undefined) return null
  const s = String(v)
  if (typeof v === 'number' || /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(s.trim()))
    return formatTime({ sse: Math.floor(Number(s)), us: 0 }, 'Y-m-d H:i:s')
  const day = /^\d{4}-\d{1,2}-\d{1,2}$/.test(s) ? createFromFormat('Y-m-d', s) : null
  if (day) return `${formatTime(day as { sse: number; us: number }, 'Y-m-d')} 00:00:00`
  return formatTime(carbonParse(s)!, 'Y-m-d H:i:s')
}
const WIDE =
  /[\u1100-\u115F\u11A3-\u11A7\u11FA-\u11FF\u2329\u232A\u2E80-\u303E\u3041-\uA4CF\uA960-\uA97C\uAC00-\uD7FB\uF900-\uFAFF\uFE10-\uFE19\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6\u{1F000}-\u{1FAFF}\u{20000}-\u{3FFFD}]/u
/** ‎mb_strwidth‎: عرضُ حروف شرق آسيا اثنان وما عداها واحد */
export const mbStrwidth = (s: string): number =>
  [...s].reduce((n, ch) => n + (WIDE.test(ch) ? 2 : 1), 0)
