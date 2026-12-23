/** C5 — json_encode برايات PHP التي تستعملها ردود الصندوق. ‎PhpFloat‎ عددٌ عشريّ في PHP: يُكتب ‎5.0‎ مع PRESERVE_ZERO_FRACTION وحدها */
import { PhpFloat } from '../../core/validation/php.js'
export { PhpFloat }
export type JsonFlags = { unicode?: boolean; slashes?: boolean; zero?: boolean }
export const float = (n: number) => new PhpFloat(n)

/** serialize_precision=-1: أقصرُ نصٍّ يعيد العدد، والأسّيّةُ من 1e15 وما دون 1e-4 (وJS من 1e21 و1e-7) */
const num = (n: number): string => {
  const a = Math.abs(n)
  if (a === 0 || (a >= 1e-4 && a < 1e15)) return Object.is(n, -0) ? '-0' : String(n)
  const [m, x] = n.toExponential().split('e')
  return `${m.includes('.') ? m : m + '.0'}e${x}`
}
const text = (s: string, f: JsonFlags): string => {
  let o = JSON.stringify(s)
  if (!f.slashes) o = o.replace(/\//g, '\\/')
  return f.unicode ? o.replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16)) : o.replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
}
export function json(v: unknown, f: JsonFlags = {}): string {
  if (v === null || v === undefined) return 'null'
  if (v instanceof PhpFloat) {
    const s = num(v.value)
    return f.zero && /^-?\d+$/.test(s) ? s + '.0' : s
  }
  if (typeof v === 'number') return Number.isInteger(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER ? (Object.is(v, -0) ? '-0' : String(v)) : num(v)
  if (typeof v === 'string') return text(v, f)
  if (typeof v === 'boolean' || typeof v === 'bigint') return String(v)
  if (Array.isArray(v)) return '[' + v.map((x) => json(x, f)).join(',') + ']'
  if (v instanceof Map) return '{' + [...v].map(([k, x]) => text(String(k), f) + ':' + json(x, f)).join(',') + '}'
  return '{' + Object.entries(v as object).filter(([, x]) => x !== undefined).map(([k, x]) => text(k, f) + ':' + json(x, f)).join(',') + '}'
}
