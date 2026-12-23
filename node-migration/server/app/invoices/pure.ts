/** C6 — ما لا يحتاج طلبًا ولا قاعدة: الأخطاءُ المعروضة، والفراغُ كما تراه PHP، والتقريب، والبحثُ المطويّ (تُطابَق بمتّجهات PHP في c6/vectors.mjs) */
import { createHash } from 'node:crypto'
import { digits, round3 } from '../t3/money.js'
import { phpTrim } from '../t5/php.js'

/** ‎RuntimeException‎ — رسالةٌ يعرضها المتحكّم تحت حقلها */
export class Refused extends Error {}
/** ‎ModelNotFoundException‎ — وهي RuntimeException كذلك: داخل try المتحكّم رسالةٌ، وخارجها 404 */
export class Missing extends Refused {
  constructor(model: string, id?: unknown) {
    super(`No query results for model [App\\Models\\${model}]${id === undefined ? '.' : ' ' + id}`)
  }
}
/** ‎ValidationException::withMessages‎ من الخدمة: يحمل حقلَه، ولا يلتقطه ‎catch (RuntimeException)‎ */
export class Invalid extends Error {
  constructor(readonly field: string, message: string) {
    super(message)
  }
}
/** ‎BooksPeriod::fit‎ — يُقصَّر الرأسُ لا الذيل */
export const fit = (head: string, tail: string | null): string => {
  const end = tail ? ' — ' + tail : ''
  return [...[...head].slice(0, Math.max(0, 255 - [...end].length)).join('') + end].slice(0, 255).join('')
}
/** ‎hash('sha256', json_encode($v, JSON_UNESCAPED_UNICODE))‎ */
export const sha = (v: unknown): string => createHash('sha256').update(JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16))).digest('hex')
export const blank = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'string' && phpTrim(v) === '')
export const filled = (v: unknown): boolean => !blank(v)
/** ‎empty()‎ */
export const empty = (v: unknown): boolean => !v || v === '0' || (Array.isArray(v) && !v.length)

/** يومٌ بعد يومٍ بأيّامٍ تقويميّة */
export const plusDays = (day: string, n: number): string => {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** ‎round($x, $n)‎ — نصفٌ إلى أعلى على ما يكتبه العدد */
export function roundTo(v: number, places: number): number {
  const [neg, n, scale] = digits(v)
  if (!Number.isFinite(v) || scale <= places) return v
  const den = 10n ** BigInt(scale - places)
  const out = Number((n * 2n + den) / (den * 2n)) / 10 ** places
  return neg ? -out : out
}
/** ‎DocumentPaper::qty‎ — بلا أصفارٍ زائدة */
export const qty = (n: number): string => String(round3(n))

// ── البحثُ المطويّ (Search): الهمزاتُ والتشكيلُ والأرقامُ الهنديّة سواء
const FROM = [...'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹']
const TO = [...'اااايهوي01234567890123456789']
const DROPPED = [...Array.from({ length: 21 }, (_, i) => 0x064b + i), 0x0670, 0x0640].map((n) => String.fromCodePoint(n))
/** ‎Search::fold‎ — و‎\s‎ مع ‎/u‎ في PHP تشمل فواصل يونيكود */
export function fold(s: string): string {
  const mapped = [...s.toLowerCase()].map((ch) => { const i = FROM.indexOf(ch); return i < 0 ? ch : TO[i] }).filter((ch) => !DROPPED.includes(ch)).join('')
  return phpTrim(mapped.replace(/[\t\n\v\f\r\u0085\u180e\p{Z}]+/gu, ' '))
}
/** ‎Search::words‎ */
export const wordsOf = (s: string): string[] => {
  const folded = fold(s)
  return folded === '' ? [] : folded.split(' ').slice(0, 8)
}
/** ‎Search::any‎ — شرطٌ واحد؛ `p` يضيف معاملًا ويعيد موضعه */
export const any = (columns: string[], word: string, p: Bind): string => {
  const at = p('%' + word.replace(/[!%_]/g, '!$&') + '%')
  return columns.map((col) => `translate(${col}, '${FROM.join('')}${DROPPED.join('')}', '${TO.join('')}') ilike ${at} escape '!'`).join(' or ')
}
export type Bind = (v: unknown) => string
/** جامعُ معاملات: `const [p, values] = binds()` */
export function binds(): [Bind, unknown[]] {
  const values: unknown[] = []
  return [(v) => '$' + values.push(v), values]
}
