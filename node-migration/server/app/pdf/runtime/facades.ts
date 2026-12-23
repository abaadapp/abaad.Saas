/** C15 — واجهاتُ Laravel التي تلمسها الأوراق */
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { arr, each, fn, int, m, num, PArr, PhpError, s, setResolver, t } from './core.js'
import { ctx, clock } from './ctx.js'
import * as F from './lib.js'
import { Carbon } from './carbon.js'
import { Collection } from './collection.js'
import { snake, studly, query } from './eloquent.js'
import { conf } from '../conf.js'

export class HtmlString {
  static phpName = 'HtmlString'
  constructor(public h: any) {}
  toHtml() {
    return s(this.h)
  }
  __toString() {
    return s(this.h)
  }
}
export class HttpException extends PhpError {
  static phpName = 'HttpException'
  constructor(
    public status: number,
    msg: string
  ) {
    super('Symfony\\Component\\HttpKernel\\Exception\\HttpException', msg)
  }
  getStatusCode() {
    return this.status
  }
}
export const mkErr = (kind: string) =>
  class extends PhpError {
    constructor(msg: any = '', extra: any = null) {
      super(kind, s(msg), extra)
    }
    static withMessages(a: any) {
      return new PhpError(kind, '', a)
    }
  }
export const RuntimeException = mkErr('RuntimeException')
export const InvalidArgumentException = mkErr('InvalidArgumentException')
export const LogicException = mkErr('LogicException')
export const Exception = mkErr('Exception')
export const ValidationException = mkErr('Illuminate\\Validation\\ValidationException') as any
export class NotFoundHttpException extends HttpException {
  constructor(msg: any = '') {
    super(404, s(msg))
  }
}
export class Attribute {
  constructor(public get_: any) {}
  static make(a: any) {
    return new Attribute(a)
  }
}
export class PhpWeakMap {
  x = new WeakMap()
  offsetGet(k: any) {
    return this.x.get(k) ?? null
  }
  offsetSet(k: any, v: any) {
    this.x.set(k, v)
  }
  offsetUnset(k: any) {
    this.x.delete(k)
  }
  has(k: any) {
    return this.x.has(k)
  }
}

class Stringable {
  constructor(public v: string) {}
  __toString() {
    return this.v
  }
  toString() {
    return this.v
  }
  value() {
    return this.v
  }
  __call(n: string, a: any[]): any {
    const r = (Str as any)[n](this.v, ...a)
    return typeof r === 'string' ? new Stringable(r) : r
  }
  trim(c?: any) {
    return new Stringable(F.trim(this.v, c))
  }
  append(...x: any[]) {
    return new Stringable(this.v + x.map(s).join(''))
  }
  prepend(...x: any[]) {
    return new Stringable(x.map(s).join('') + this.v)
  }
  isEmpty() {
    return this.v === ''
  }
  isNotEmpty() {
    return this.v !== ''
  }
  explode(d: any, l?: any) {
    return new Collection(F.explode(d, this.v, l ?? null))
  }
  replaceMatches(p: any, r: any) {
    return new Stringable(
      typeof r === 'function' ? F.preg_replace_callback(p, r, this.v) : F.preg_replace(p, r, this.v)
    )
  }
}
const many = (x: any) => (x instanceof PArr || x instanceof Collection ? arr(x).vals() : [x]).map(s)
let rnd: ((n: number) => string) | null = null
/** للمقارنة وحدها: رموزٌ محدّدة بدل العشوائيّة (يقابلها Str::createRandomStringsUsing في الأوراكل) */
export const setRandom = (f: typeof rnd) => (rnd = f)
export const Str = {
  of: (x: any) => new Stringable(s(x)),
  random: (n: any = 16) => {
    if (rnd) return rnd(int(n))
    let o = ''
    while (o.length < int(n)) o += randomBytes(int(n)).toString('base64').replace(/[/+=]/g, '')
    return o.slice(0, int(n))
  },
  uuid: () => crypto.randomUUID(),
  snake: (x: any) => snake(s(x)),
  studly: (x: any) => studly(s(x)),
  camel: (x: any) => F.lcfirst(studly(s(x))),
  lower: (x: any) => F.mb_strtolower(x),
  upper: (x: any) => F.mb_strtoupper(x),
  ucfirst: (x: any) => {
    const c = [...s(x)]
    return (c[0] ?? '').toUpperCase() + c.slice(1).join('')
  },
  length: (x: any) => F.mb_strlen(x),
  substr: (x: any, a: any, n: any = null) => F.mb_substr(x, a, n),
  contains: (h: any, n: any, ic: any = false) =>
    many(n).some(
      (k) => k !== '' && (t(ic) ? s(h).toLowerCase().includes(k.toLowerCase()) : s(h).includes(k))
    ),
  startsWith: (h: any, n: any) => many(n).some((k) => k !== '' && s(h).startsWith(k)),
  endsWith: (h: any, n: any) => many(n).some((k) => k !== '' && s(h).endsWith(k)),
  after: (x: any, k: any) => {
    const i = s(x).indexOf(s(k))
    return s(k) === '' || i < 0 ? s(x) : s(x).slice(i + s(k).length)
  },
  afterLast: (x: any, k: any) => {
    const i = s(x).lastIndexOf(s(k))
    return s(k) === '' || i < 0 ? s(x) : s(x).slice(i + s(k).length)
  },
  before: (x: any, k: any) => {
    const i = s(x).indexOf(s(k))
    return s(k) === '' || i < 0 ? s(x) : s(x).slice(0, i)
  },
  beforeLast: (x: any, k: any) => {
    const i = s(x).lastIndexOf(s(k))
    return s(k) === '' || i < 0 ? s(x) : s(x).slice(0, i)
  },
  squish: (x: any) =>
    F.preg_replace(
      '~(\\s|\\x{3164}|\\x{1160})+~u',
      ' ',
      F.preg_replace('~^[\\s\\x{FEFF}]+|[\\s\\x{FEFF}]+$~u', '', x)
    ),
  limit: (x: any, n: any = 100, end: any = '...') => {
    const v = s(x)
    if (F.mb_strwidth(v) <= int(n)) return v
    let o = ''
    let w = 0
    for (const c of v) {
      const k = F.mb_strwidth(c)
      if (w + k > int(n)) break
      w += k
      o += c
    }
    return F.rtrim(o) + s(end)
  },
  slug: (x: any, sep: any = '-', _l: any = 'en') => {
    const d = s(sep)
    return F.trim(
      s(x)
        .replace(/_/g, d)
        .replace(/@/g, `${d}at${d}`)
        .toLowerCase()
        .replace(new RegExp(`[^${d === '-' ? '\\-' : d}\\p{L}\\p{N}\\s]+`, 'gu'), '')
        .replace(new RegExp(`[${d === '-' ? '\\-' : d}\\s]+`, 'gu'), d),
      d
    )
  },
  replaceFirst: (a: any, b: any, x: any) => s(x).replace(s(a), () => s(b)),
  is: (p: any, x: any) =>
    many(p).some((k) =>
      new RegExp(
        '^' + k.replace(/[.+?^${}()|[\]\\/]/g, '\\$&').replace(/\*/g, '.*') + '$',
        'su'
      ).test(s(x))
    ),
  mask: (x: any, c: any, i: any, n: any = null) => {
    const v = [...s(x)]
    const a = int(i) < 0 ? Math.max(0, v.length + int(i)) : int(i)
    const seg = F.mb_substr(x, i, n)
    if (seg === '') return s(x)
    const l = [...seg].length
    return v.slice(0, a).join('') + s(c)[0].repeat(l) + v.slice(a + l).join('')
  },
  padLeft: (x: any, n: any, p: any = ' ') => F.str_pad(x, n, p, 0),
  words: (x: any, n: any = 100, end: any = '...') => {
    const r = new RegExp(`^\\s*(?:\\S+\\s*){1,${int(n)}}`, 'u').exec(s(x))
    return !r || [...s(x)].length === [...r[0]].length ? s(x) : F.rtrim(r[0]) + s(end)
  },
  plural: (x: any) => s(x) + 's',
  headline: (x: any) =>
    s(x)
      .split(/[_\-\s]+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' '),
  finish: (x: any, c: any) => (s(x).endsWith(s(c)) ? s(x) : s(x) + s(c)),
}
export const Arr = {
  get: (a: any, k: any, d: any = null) =>
    k === null ? a : a instanceof PArr && a.has(k) ? a.get(k) : F.data_get(a, k, d),
  has: (a: any, k: any) => F.data_get(a, k) !== null,
  only: (a: any, k: any) => F.array_intersect_key(a, F.array_flip(arr(k))),
  except: (a: any, k: any) => F.array_diff_key(a, F.array_flip(arr(k))),
  first: (a: any, f: any = null, d: any = null) => new Collection(arr(a)).first(f, d),
  last: (a: any, f: any = null, d: any = null) => new Collection(arr(a)).last(f, d),
  wrap: (x: any) => (x === null ? new PArr() : arr(x)),
  pluck: (a: any, v: any, k: any = null) => new Collection(arr(a)).pluck(v, k).a,
  flatten: (a: any, d: any = Infinity) => new Collection(arr(a)).flatten(d).a,
  where: (a: any, f: any) => F.array_filter(a, f, 1),
  join: (a: any, g: any, f: any = '') => new Collection(arr(a)).join(g, f),
  isAssoc: (a: any) => !a.isList(),
  toCssClasses: (a: any) =>
    [...arr(a)]
      .filter(([k, v]) => typeof k === 'number' || t(v))
      .map(([k, v]) => (typeof k === 'number' ? s(v) : k))
      .join(' '),
  toCssStyles: (a: any) =>
    [...arr(a)]
      .filter(([k, v]) => typeof k === 'number' || t(v))
      .map(([k, v]) => F.rtrim(typeof k === 'number' ? s(v) : k, ';') + ';')
      .join(' '),
}
export const Auth = {
  user: () => ctx().user ?? null,
  id: () => ctx().user?.getKey() ?? null,
  check: () => ctx().user != null,
  guard: () => Auth,
}
export const Log = { info() {}, warning() {}, error() {}, debug() {} }
const MIME: [RegExp, string][] = [
  [/^\x89PNG/, 'image/png'],
  [/^\xff\xd8\xff/, 'image/jpeg'],
  [/^GIF8/, 'image/gif'],
  [/^RIFF....WEBP/s, 'image/webp'],
  [/^%PDF/, 'application/pdf'],
  [/^(\s*<\?xml[^>]*>)?\s*(<!--.*?-->\s*)*<svg/s, 'image/svg+xml'],
]
/** القرصُ العامّ والمحلّيّ — القراءةُ من نظام الملفّات كما في Laravel */
const disk = (name: string) => {
  const root = conf.storage(name)
  const p = (x: any) => resolve(root, s(x).replace(/^\/+/, ''))
  return {
    exists: (x: any) => existsSync(p(x)),
    size: (x: any) => statSync(p(x)).size,
    get: (x: any) => (existsSync(p(x)) ? readFileSync(p(x)) : null),
    mimeType: (x: any) => {
      const h = readFileSync(p(x)).subarray(0, 512).toString('latin1')
      return (
        MIME.find(([r]) => r.test(h))?.[1] ??
        (/^[\x09\x0a\x0d\x20-\x7e]*$/.test(h) ? 'text/plain' : 'application/octet-stream')
      )
    },
    url: (x: any) => `${conf.appUrl()}/storage/${s(x).replace(/^\/+/, '')}`,
    path: (x: any) => p(x),
  }
}
export const Storage = {
  disk: (n: any = null) => disk(s(n ?? 'local')),
  url: (x: any) => disk('public').url(x),
}
export const File = {
  exists: (x: any) => existsSync(s(x)),
  get: (x: any) => readFileSync(s(x), 'utf8'),
}
/** ذاكرةُ التطبيق المؤقّتة: القيمةُ تُحسب كلّ مرّة (لا أثر على الورقة، والمحسوبُ من القاعدة) */
export const Cache = {
  remember: async (_k: any, _t: any, f: any) => f(),
  rememberForever: async (_k: any, f: any) => f(),
  get: (_k: any, d: any = null) => F.value(d),
  put: () => true,
  forget: () => true,
  has: () => false,
}
const cols = new Map<string, Set<string>>()
const colsOf = async (x: string) => {
  if (!cols.has(x))
    cols.set(
      x,
      new Set(
        (
          await query(
            'select column_name from information_schema.columns where table_schema = current_schema() and table_name = $1',
            [x]
          )
        ).map((r) => r.column_name)
      )
    )
  return cols.get(x)!
}
export const Schema = {
  hasTable: async (x: any) => (await colsOf(s(x))).size > 0,
  hasColumn: async (x: any, c: any) => (await colsOf(s(x))).has(s(c)),
  hasColumns: async (x: any, c: any) => {
    const k = await colsOf(s(x))
    return arr(c)
      .vals()
      .every((y) => k.has(s(y)))
  },
}
export const route_ = (n: string, p: any, abs = true): string => {
  const r = conf.routes()[n]
  if (!r)
    throw new PhpError(
      'Symfony\\Component\\Routing\\Exception\\RouteNotFoundException',
      `Route [${n}] not defined.`
    )
  const given = p instanceof PArr ? [...p] : p === null ? [] : ([[0, p]] as [any, any][])
  const used = new Set<any>()
  const val = (x: any) =>
    F.rawurlencode(
      x && typeof x === 'object' && 'getKey' in x
        ? x.getKey()
        : x === true
          ? 1
          : x === false
            ? 0
            : x
    ).replace(/%(2F|40|3A|3B|2C|3D|2B|21|2A|7C)/gi, (z: string) => decodeURIComponent(z))
  let uri = r.uri.replace(/\{(\w+)\??\}/g, (_: string, k: string) => {
    const hit =
      given.find(([a]) => a === k) ?? given.find(([a]) => typeof a === 'number' && !used.has(a))
    if (!hit || hit[1] == null) return ''
    used.add(hit[0])
    return val(hit[1])
  })
  uri = uri.replace(/\/+$/, '')
  const rest = given.filter(([a, v]) => !used.has(a) && v !== null)
  const qs = rest.length ? '?' + F.http_build_query(m(...rest)).replace(/\+/g, '%20') : ''
  return (
    (abs ? ctx().baseUrl : '') + (uri === '' ? (abs ? '' : '/') : '/' + uri.replace(/^\//, '')) + qs
  )
}
export const url_ = (p: any = null): any => {
  if (p === null)
    return { to: (x: any) => url_(s(x)), current: () => ctx().request?.url?.() ?? ctx().baseUrl }
  const x = s(p)
  if (/^(#|\/\/|https?:\/\/|(mailto|tel|sms):)/.test(x)) return x
  return ctx().baseUrl + (x === '' || x === '/' ? '' : '/' + x.replace(/^\/+|\/+$/g, ''))
}
export const Route = { has: (n: any) => s(n) in conf.routes() }
export const URL = {
  to: url_,
  route: route_,
  signedRoute: () => {
    throw new Error('signedRoute')
  },
}
export const config_ = (k: string, d: any) => {
  const v = conf.config(k)
  return v === undefined ? d : v
}
export const Lang = {
  get: (...a: [any?, any?, any?]) => F.__(...a),
  has: (k: any, l: any = null) => F.__(k, null, l) !== s(k),
}
export const Http = new Proxy(
  {},
  {
    get: () => {
      throw new Error('C15: لا شبكة في رسم الأوراق')
    },
  }
) as any
export const Crypt = new Proxy(
  {},
  {
    get: () => {
      throw new Error('C15: Crypt')
    },
  }
) as any
export const Js = { from: (x: any) => new HtmlString(jsFrom(x)) }
const jsFrom = (x: any): string =>
  typeof x === 'string'
    ? `'${F.json_encode(x, 15 | 4194304).slice(1, -1)}'`
    : typeof x === 'number' || typeof x === 'boolean' || x === null
      ? F.json_encode(x)
      : `JSON.parse('${F.json_encode(x, 15).slice(0).replace(/\\/g, '\\\\').replace(/"/g, '\\u0022')}')`

/** view('name', data) */
export class View {
  constructor(
    public name: string,
    public data: PArr
  ) {}
  with(k: any, v: any = null) {
    if (k instanceof PArr) for (const [a, b] of k) this.data.set(a, b)
    else this.data.set(k, v)
    return this
  }
  async render(): Promise<string> {
    const { renderView } = await import('./env.js')
    return renderView(this.name, this.data)
  }
  static exists(n: any) {
    void n
    return true
  }
}
export class Response {
  constructor(
    public body: any = '',
    public status: any = 200,
    public headers: any = new PArr()
  ) {}
  getContent() {
    return this.body
  }
}
/** بلا طلبٍ (رسمٌ في طابور) كلُّ سؤالٍ عنه null */
export const RequestFacade: any = new Proxy(
  {},
  {
    get:
      (_, k: string) =>
      (...a: any[]) => {
        const r = ctx().request
        return r ? r[k](...a) : null
      },
  }
)
export class BigInteger {
  static phpName = 'BigInteger'
  static fqcn = 'Brick\\Math\\BigInteger'
  constructor(public n: bigint) {}
  static of(x: any) {
    return x instanceof BigInteger ? x : new BigInteger(BigInt(typeof x === 'number' ? x : s(x)))
  }
  static zero() {
    return new BigInteger(0n)
  }
  static one() {
    return new BigInteger(1n)
  }
  static ten() {
    return new BigInteger(10n)
  }
  static min(...x: any[]) {
    return x.map((y) => this.of(y)).reduce((a, b) => (b.n < a.n ? b : a))
  }
  private v(x: any) {
    return BigInteger.of(x).n
  }
  plus(x: any) {
    return new BigInteger(this.n + this.v(x))
  }
  minus(x: any) {
    return new BigInteger(this.n - this.v(x))
  }
  multipliedBy(x: any) {
    return new BigInteger(this.n * this.v(x))
  }
  quotient(x: any) {
    return new BigInteger(this.n / this.v(x))
  }
  power(x: any) {
    return new BigInteger(this.n ** BigInt(int(x)))
  }
  negated() {
    return new BigInteger(-this.n)
  }
  isZero() {
    return this.n === 0n
  }
  isPositive() {
    return this.n > 0n
  }
  isNegative() {
    return this.n < 0n
  }
  isLessThan(x: any) {
    return this.n < this.v(x)
  }
  isGreaterThan(x: any) {
    return this.n > this.v(x)
  }
  isLessThanOrEqualTo(x: any) {
    return this.n <= this.v(x)
  }
  isGreaterThanOrEqualTo(x: any) {
    return this.n >= this.v(x)
  }
  isEqualTo(x: any) {
    return this.n === this.v(x)
  }
  toInt() {
    return Number(this.n)
  }
  __toString() {
    return this.n.toString()
  }
}
setResolver((n) => {
  const k = n.replace(/^\\/, '')
  return (F as any)[k] ?? (F as any)[k + '_']
})
export const sha256 = (x: string) => createHash('sha256').update(x).digest('hex')
export { clock, fn, num, each, Carbon }
