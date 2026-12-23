/**
 * C3 — serialize()/unserialize() كما في PHP، بقدر ما تحمله المهامّ: قيمٌ أوّليّة، ومصفوفات، وكائناتٌ بصنفها وترتيب خصائصها ورؤيتها.
 * العددُ الصحيحُ في JS يُكتب i: والكسرُ d:؛ ومن أراد 5.0 عائمةً يكتب new PhpFloat(5).
 */
export class PhpFloat { constructor(readonly value: number) {} }
export class PhpObject {
  /** props: أزواجٌ بالترتيب. المحميّةُ مفتاحُها '\0*\0اسم' والخاصّةُ '\0الصنف\0اسم' */
  constructor(readonly cls: string, readonly props: [string, unknown][]) {}
  get(name: string): any { return this.props.find(([k]) => k === name || k === `\0*\0${name}` || k === `\0${this.cls}\0${name}`)?.[1] }
}
const str = (s: string) => `s:${Buffer.byteLength(s)}:"${s}";`
/** مفتاحُ مصفوفةٍ نصُّه عددٌ صحيحٌ قانونيّ يصير عددًا في PHP */
const isIntKey = (k: string) => /^(0|-?[1-9]\d*)$/.test(k) && Number.isSafeInteger(Number(k))
/** نصُّ الـdouble بـserialize_precision=-1 (serialize وjson_encode): أقصرُ أرقامٍ تعيده، وأُسّيٌّ من 1e17 فصاعدًا وتحت 1e-4 */
export const phpDouble = (n: number, e = 'E') => {
  if (Object.is(n, -0)) return '-0'
  const a = Math.abs(n)
  if (a !== 0 && (a >= 1e17 || a < 1e-4)) { const [m, x] = n.toExponential().split('e'); return `${m.includes('.') ? m : m + '.0'}${e}${x}` }
  return a >= 1e15 ? BigInt(n).toString() : String(n)
}
const flt = (n: number) => (Number.isNaN(n) ? 'NAN' : n === Infinity ? 'INF' : n === -Infinity ? '-INF' : phpDouble(n))

export function serialize(v: unknown): string {
  if (v === null || v === undefined) return 'N;'
  if (typeof v === 'boolean') return `b:${v ? 1 : 0};`
  if (v instanceof PhpFloat) return `d:${flt(v.value)};`
  if (typeof v === 'number') return Number.isInteger(v) ? `i:${v};` : `d:${flt(v)};`
  if (typeof v === 'string') return str(v)
  if (v instanceof PhpObject) return `O:${Buffer.byteLength(v.cls)}:"${v.cls}":${v.props.length}:{${v.props.map(([k, x]) => str(k) + serialize(x)).join('')}}`
  if (Array.isArray(v)) return `a:${v.length}:{${v.map((x, i) => `i:${i};${serialize(x)}`).join('')}}`
  if (v instanceof Map || typeof v === 'object') {
    const e = v instanceof Map ? [...v.entries()] : Object.entries(v as object)
    return `a:${e.length}:{${e.map(([k, x]) => (typeof k === 'number' || isIntKey(k) ? `i:${k};` : str(k)) + serialize(x)).join('')}}`
  }
  throw new Error(`cannot serialize a ${typeof v}`)
}

/** يعيد القيمة، ويرمي على كلّ مشوَّه. لا يُنشئ صنفًا: الكائنُ PhpObject لا أكثر. المصفوفةُ المتسلسلةُ من الصفر Array وما عداها كائن */
export function unserialize(input: string): any {
  const b = Buffer.from(input, 'utf8'); let i = 0
  const fail = (): never => { throw new Error(`unserialize(): Error at offset ${i} of ${b.length} bytes`) }
  const until = (ch: string) => { const j = b.indexOf(ch, i); if (j < 0) fail(); const s = b.toString('utf8', i, j); i = j + 1; return s }
  const eat = (s: string) => { if (b.toString('latin1', i, i + s.length) !== s) fail(); i += s.length }
  const quoted = () => { const n = Number(until(':')); if (!Number.isInteger(n) || n < 0) fail(); eat('"'); if (i + n > b.length) fail(); const s = b.toString('utf8', i, i + n); i += n; eat('"'); return s }
  const value = (): any => {
    const t = String.fromCharCode(b[i] ?? 0); i++
    if (t === 'N') { eat(';'); return null }
    eat(':')
    switch (t) {
      case 'b': { const s = until(';'); return s === '1' ? true : s === '0' ? false : fail() }
      case 'i': { const s = until(';'); return /^-?\d+$/.test(s) ? Number(s) : fail() }
      case 'd': { const s = until(';'); return new PhpFloat(s === 'NAN' ? NaN : s === 'INF' ? Infinity : s === '-INF' ? -Infinity : Number(s)) }
      case 's': { const s = quoted(); eat(';'); return s }
      case 'a': case 'O': {
        const cls = t === 'O' ? quoted() : ''; if (t === 'O') eat(':')
        const n = Number(until(':')); if (!Number.isInteger(n) || n < 0) fail(); eat('{')
        const e: [any, any][] = []; for (let k = 0; k < n; k++) { const key = value(); if (typeof key !== 'string' && typeof key !== 'number') fail(); e.push([key, value()]) }
        eat('}')
        if (t === 'O') return new PhpObject(cls, e.map(([k, v]) => [String(k), v]))
        return e.every(([k], j) => k === j) ? e.map(([, v]) => v) : Object.fromEntries(e)
      }
    }
    return fail()
  }
  const out = value(); if (i !== b.length) fail(); return out
}
