/** C7 — تواريخُ المدخل كما يقرؤها Carbon وكما يكتبها Eloquent في عمود `date` */
import { APP_TZ, DateTime, now } from '../../console/clock.js'
import { str, type PhpValue } from '../../core/validation/php.js'
import { carbonParse, formatTime } from '../../core/validation/timelib.js'

const local = (n: { sse: number }) => formatTime({ sse: n.sse, us: 0 }, 'Y-m-d H:i:s')
/** ‎Carbon::parse($v)‎ بساعة التطبيق */
export function carbon(v: unknown): DateTime {
  const got = carbonParse(str(v as PhpValue))
  if (!got) throw new Error(`Could not parse '${v}'`)
  return DateTime.fromSQL(local(got), { zone: APP_TZ })
}
/** ما يكتبه Eloquent في عمود `date`: العددُ ختمُ ثوانٍ (لا تاريخٌ مرصوص)، وما سواه كما يقرؤه Carbon */
export function dateColumn(v: unknown): string | null {
  if (v === null || v === undefined) return null
  const s = str(v as PhpValue)
  if (/^\s*[+-]?\d+(\.\d+)?\s*$/.test(s))
    return DateTime.fromSeconds(Math.trunc(Number(s)), { zone: APP_TZ }).toFormat('yyyy-MM-dd')
  return carbon(s).toFormat('yyyy-MM-dd')
}
export const today = () => now().toFormat('yyyy-MM-dd')
