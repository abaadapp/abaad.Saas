/** C11 — ‎Carbon::parse‎ بمنطقة النصّ. في ملفٍّ وحدَه كي يُستعمل قارئُ الجداول خارج الخادم (متّجهاتُ C7) بلا سياق الطلب */
import { APP_TZ, DateTime } from '../../console/clock.js'
import { str, type PhpValue } from '../../core/validation/php.js'
import { carbonParse, parseTime, tzOffset } from '../../core/validation/timelib.js'

const wall = (sse: number, input: string): DateTime => {
  const t = parseTime(input)
  if (!t || !t.haveZone) return DateTime.fromSeconds(sse, { zone: APP_TZ })
  const offset = t.zone === 3 && t.tz ? tzOffset(t.tz, sse) : t.z + (t.zone === 2 ? t.dst * 3600 : 0)
  return DateTime.fromSeconds(sse, { zone: `UTC${offset < 0 ? '-' : '+'}${Math.floor(Math.abs(offset) / 3600)}:${String(Math.floor((Math.abs(offset) % 3600) / 60)).padStart(2, '0')}` })
}
/** ‎Carbon::parse($v)‎ — والوقتُ يبقى بمنطقة النصّ إن كتبها، فيومُه يومُها */
export function parseDate(v: unknown): DateTime {
  const s = str(v as PhpValue)
  const at = carbonParse(s)
  if (!at) throw new Error(`Could not parse '${s}'`)
  return wall(at.sse, s)
}
