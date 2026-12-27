/** النسخةُ الواحدة لـC9 وC15 وC16 (وحّدها C13: كانت ثلاثًا بإصلاحاتٍ متفرّقة). قيمُ PHP في TypeScript: المصفوفة المرتّبة، والصدق، والمقارنة، والتحويل إلى نصّ. كلّ ما هنا سلوكُ PHP 8.4 موثَّقًا بالمتّجهات (c15/runtime.mjs). */
export type Key = string | number
export const NEXT = Symbol('next')
const INT_KEY = /^(0|-?[1-9]\d{0,14})$/
export const normKey = (k: any): Key => {
  if (typeof k === 'number') return Math.trunc(k)
  if (typeof k === 'string') return INT_KEY.test(k) ? Number(k) : k
  if (k === null || k === undefined) return ''
  if (typeof k === 'boolean') return k ? 1 : 0
  return String(k)
}
/** مصفوفةُ PHP: مرتّبةٌ بمفاتيح، وقيمةٌ لا مرجع (النسخُ عند الإسناد يكتبه المولِّد: R.cp) */
export class PArr {
  m = new Map<Key, any>()
  /** المفتاحُ الرقميُّ التالي؛ وأوّلُ مفتاحٍ سالبٍ ‎-3‎ يتلوه ‎-2‎ (PHP 8.3) */
  n = 0
  ints = false
  set(k: any, v: any): this {
    if (k === NEXT) {
      this.m.set(this.n++, v)
      this.ints = true
    }
    else {
      const x = normKey(k)
      this.m.set(x, v)
      if (typeof x === 'number') {
        if (x >= this.n || !this.ints) this.n = x + 1
        this.ints = true
      }
    }
    return this
  }
  get(k: any): any {
    return this.m.get(normKey(k))
  }
  has(k: any): boolean {
    return this.m.has(normKey(k))
  }
  del(k: any): void {
    this.m.delete(normKey(k))
  }
  get size() {
    return this.m.size
  }
  vals(): any[] {
    return [...this.m.values()]
  }
  keys(): Key[] {
    return [...this.m.keys()]
  }
  copy(): PArr {
    const a = new PArr()
    a.m = new Map(this.m)
    a.n = this.n
    a.ints = this.ints
    return a
  }
  isList(): boolean {
    let i = 0
    for (const k of this.m.keys()) if (k !== i++) return false
    return true
  }
  [Symbol.iterator]() {
    return this.m.entries()
  }
}
export const l = (...v: any[]): PArr => {
  const a = new PArr()
  for (const x of v) a.m.set(a.n++, x ?? null)
  a.ints = a.n > 0
  return a
}
export const list = (v: Iterable<any>): PArr => l(...v)
class Spread {
  constructor(public x: any) {}
}
export const spread = (x: any) => new Spread(x)
export const m = (...items: any[]): PArr => {
  const a = new PArr()
  for (const it of items) {
    if (it instanceof Spread)
      for (const [k, v] of each(it.x)) a.set(typeof k === 'number' ? NEXT : k, v)
    else a.set(it[0], it[1] ?? null)
  }
  return a
}
/** كائنُ JS أو مصفوفتُه ← مصفوفةُ PHP (عميقًا) */
export function fromJs(x: any): any {
  if (Array.isArray(x)) return list(x.map(fromJs))
  if (x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype)
    return m(...Object.entries(x).map(([k, v]) => [k, fromJs(v)]))
  return x ?? null
}
export function toJs(x: any): any {
  if (x instanceof PArr)
    return x.isList()
      ? x.vals().map(toJs)
      : Object.fromEntries([...x].map(([k, v]) => [k, toJs(v)]))
  return x
}
/** من قرأ وعدًا لم يُنتظَر فخطؤه في المولِّد — يُقال لا يُطبع */
const guard = (x: any) => {
  if (x instanceof Promise) throw new Unsupported('C15: وعدٌ لم يُنتظَر')
}
export const cp = (x: any): any => (x instanceof PArr ? x.copy() : x)
export const vals = (x: any): any[] =>
  x instanceof PArr ? x.vals() : x == null ? [] : [...each(x)].map(([, v]) => v)

export function* each(x: any): Iterable<[any, any]> {
  guard(x)
  if (x == null) return
  if (x instanceof PArr) yield* [...x.m]
  else if (typeof x.entries === 'function') yield* [...x.entries()]
  else if (typeof x[Symbol.iterator] === 'function') {
    let i = 0
    for (const v of x) yield [i++, v]
  } else throw new Unsupported('foreach on ' + typeof x)
}
export function at(x: any, k: any): any {
  guard(x)
  if (x instanceof PArr) return x.get(k) ?? null
  if (x == null || typeof x === 'number' || typeof x === 'boolean') return null
  if (typeof x === 'string') {
    if (typeof k === 'string' && !/^-?\d+$/.test(k)) return null // ‎$text['body'] ?? …‎ على نصّ: غيرُ موجود
    const b = Buffer.from(x)
    const i = Math.trunc(num(k)) + (num(k) < 0 ? b.length : 0)
    return i < 0 ? null : b.subarray(i, i + 1).toString('latin1') || null
  }
  if (typeof x.offsetGet === 'function') return x.offsetGet(k) ?? null
  throw new Unsupported('at() on ' + cls(x))
}
/** $b[k1][k2] = v — ينسخ المستويات الداخليّة (قيمٌ لا مراجع) */
export function put(b: any, keys: any[], v: any): any {
  if (b == null || b === '') b = new PArr()
  if (!(b instanceof PArr)) {
    if (keys.length === 1 && typeof b.offsetSet === 'function') {
      b.offsetSet(keys[0], v)
      return b
    }
    throw new Unsupported('put() on ' + cls(b))
  }
  if (keys.length === 1) b.set(keys[0], v ?? null)
  else {
    const cur = keys[0] === NEXT ? null : b.get(keys[0])
    b.set(keys[0], put(cp(cur ?? null), keys.slice(1), v))
  }
  return b
}
/** ‎&$b[$k]‎ — المصفوفةُ الداخليّةُ نفسُها، منسوخةً عن غيرها أوّلًا */
export function ref(b: PArr, k: any): PArr {
  const v = cp(b.get(k)) ?? new PArr()
  b.set(k, v)
  return v
}
export function unset(b: any, keys: any[]): void {
  if (b == null) return
  if (keys.length === 1) return b instanceof PArr ? b.del(keys[0]) : b.offsetUnset(keys[0])
  const cur = cp(b.get(keys[0]))
  if (cur == null) return
  unset(cur, keys.slice(1))
  b.set(keys[0], cur)
}

// ── التحويلات
export const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
/** عائمٌ ← نصّ بدقّة 14 كما تطبعه PHP (echo و(string)) */
export function numStr(n: number): string {
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return Object.is(n, -0) ? '-0' : String(n)
  if (Number.isNaN(n)) return 'NAN'
  if (!Number.isFinite(n)) return n > 0 ? 'INF' : '-INF'
  const [man, ex] = n.toExponential(13).split('e')
  const e = Number(ex)
  const digits = man.replace('.', '').replace(/0+$/, '')
  const sign = digits.startsWith('-') ? '-' : ''
  const d = digits.replace('-', '')
  if (e < -4 || e >= 14)
    return `${sign}${d[0]}.${d.slice(1) || '0'}E${e < 0 ? '-' : '+'}${Math.abs(e)}`
  if (e < 0) return `${sign}0.${'0'.repeat(-e - 1)}${d}`
  return (
    sign + (d.length <= e + 1 ? d.padEnd(e + 1, '0') : `${d.slice(0, e + 1)}.${d.slice(e + 1)}`)
  )
}
export function s(x: any): string {
  if (typeof x === 'string') return x
  if (x === null || x === undefined || x === false) return ''
  if (x === true) return '1'
  if (typeof x === 'number') return numStr(x)
  guard(x)
  if (Buffer.isBuffer(x)) return x as any // نصٌّ ثنائيّ (ملفّ PDF) يبقى بايتاته
  if (x instanceof PArr) throw new PhpError('ErrorException', 'Array to string conversion') // Laravel يرفع التحذيرَ استثناءً
  if (typeof x.__toString === 'function') return x.__toString()
  throw new Unsupported(`Object of class ${cls(x)} could not be converted to string`)
}
export function num(x: any): number {
  if (typeof x === 'number') return x
  if (x === null || x === undefined || x === false || x === '') return 0
  if (x === true) return 1
  if (typeof x === 'string') {
    const r = /^[ \t\n\r\v\f]*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/.exec(x)
    return r ? Number(r[1]) : 0
  }
  guard(x)
  if (x instanceof PArr) return x.size ? 1 : 0
  throw new Unsupported('num() on ' + cls(x))
}
export const int = (x: any): number => {
  const n = Math.trunc(num(x))
  if (Math.abs(n) >= 2 ** 63 && typeof x === 'string') return n > 0 ? Number.MAX_SAFE_INTEGER : -Number.MAX_SAFE_INTEGER // ‎(int) '99999999999999999999'‎ = PHP_INT_MAX
  return Number.isFinite(n) ? n + 0 : 0
}
export function t(x: any): boolean {
  if (typeof x === 'boolean') return x
  if (x === null || x === undefined || x === '' || x === '0' || x === 0) return false
  guard(x)
  if (x instanceof PArr) return x.size > 0
  return typeof x === 'number'
    ? !Number.isNaN(x) || true
    : x.constructor?.name === 'Optional'
      ? true
      : true
}
export const arr = (x: any): PArr => {
  guard(x)
  if (x == null) return new PArr()
  if (x instanceof PArr) return x
  if (typeof x === 'object' && typeof x.toArr === 'function') return x.toArr()
  return l(x)
}
export const obj = (x: any): any => {
  const o = new StdClass()
  for (const [k, v] of each(arr(x))) o.f.set(String(k), v)
  return o
}
export const add = (a: any, b: any): any => {
  if (a instanceof PArr && b instanceof PArr) {
    const r = a.copy()
    for (const [k, v] of b.m) if (!r.m.has(k)) r.set(k, v)
    return r
  }
  return num(a) + num(b)
}
export const div = (a: number, b: number): number => {
  if (b === 0) throw new PhpError('DivisionByZeroError', 'Division by zero')
  return a / b
}

// ── المقارنة
export const strcmp = (a: string, b: string): number =>
  a === b ? 0 : Math.sign(Buffer.compare(Buffer.from(a), Buffer.from(b)))
export function cmp(a: any, b: any): number {
  guard(a)
  guard(b)
  a ??= null
  b ??= null
  if (typeof a === 'number' && typeof b === 'number')
    return a < b ? -1 : a > b ? 1 : a === b ? 0 : 1
  if (typeof a === 'string' && typeof b === 'string')
    return NUMERIC.test(a) && NUMERIC.test(b) ? cmp(Number(a), Number(b)) : strcmp(a, b)
  if (typeof a === 'boolean' || typeof b === 'boolean') return Number(t(a)) - Number(t(b))
  if (a === null && b === null) return 0
  if (a === null) return typeof b === 'string' ? strcmp('', b) : 0 - Number(t(b))
  if (b === null) return typeof a === 'string' ? strcmp(a, '') : Number(t(a))
  if (typeof a === 'number' && typeof b === 'string')
    return NUMERIC.test(b) ? cmp(a, Number(b)) : strcmp(numStr(a), b)
  if (typeof a === 'string' && typeof b === 'number') return -cmp(b, a) + 0
  if (a instanceof PArr && b instanceof PArr) {
    if (a.size !== b.size) return a.size < b.size ? -1 : 1
    for (const [k, v] of a.m) {
      if (!b.m.has(k)) return 1
      const c = cmp(v, b.m.get(k))
      if (c) return c
    }
    return 0
  }
  if (a instanceof PArr) return 1
  if (b instanceof PArr) return -1
  if (typeof a.valueOf() === 'number' && typeof b.valueOf() === 'number')
    return cmp(a.valueOf(), b.valueOf())
  if (typeof a.__toString === 'function' && typeof b === 'string') return strcmp(a.__toString(), b)
  if (typeof b.__toString === 'function' && typeof a === 'string') return strcmp(a, b.__toString())
  if (a === b) return 0
  throw new Unsupported(`cmp ${cls(a)} ${cls(b)}`)
}
export function eq(a: any, b: any): boolean {
  if (a instanceof PArr && b instanceof PArr)
    return a.size === b.size && [...a.m].every(([k, v]) => b.m.has(k) && eq(v, b.m.get(k)))
  if (a && b && typeof a === 'object' && typeof b === 'object' && a === b) return true
  return cmp(a, b) === 0
}
export function same(a: any, b: any): boolean {
  guard(a)
  guard(b)
  a ??= null
  b ??= null
  if (a === b) return true
  if (!(a instanceof PArr) || !(b instanceof PArr) || a.size !== b.size) return false
  const x = [...a.m]
  const y = [...b.m]
  return x.every(([k, v], i) => k === y[i][0] && same(v, y[i][1]))
}

// ── الكائنات
/** ما لا تعرفه هذه المكتبة من PHP: عيبٌ في النقل لا استثناءٌ في Laravel، فلا يلتقطه ‎catch (\\Throwable)‎ مولَّد */
export class Unsupported extends Error {}
/** اسمُه عند C15 */
export { Unsupported as Gap }
/**
 * أوّلُ سطرٍ في كلّ ‎catch‎ تولّده C15: عجزُ المترجم وعطبُ شيفرتنا يمضيان، وما يرميه PHP والقاعدةُ والقرصُ ومحرّكُ الورق يُلتقط كما في Laravel. ونظيرُه عند C9: ‎fatal‎
 */
export const caught = (e: any): any => {
  if (e instanceof Unsupported || e instanceof TypeError || e instanceof ReferenceError || e instanceof SyntaxError || e instanceof RangeError) throw e
  return e
}
const ENGINE = new Set<any>([Error, TypeError, ReferenceError, RangeError, SyntaxError, Unsupported])
/**
 * أوّلُ سطرٍ في كلّ ‎catch‎ مولَّد: عطبُ JS نفسِه (دالّةٌ غائبة، صيغةٌ لا تُفهم) يمضي بصوته. كان ‎AccountingPolicies::parse‎ يبتلعه فتُقرأ كلُّ
 * سياسةٍ محاسبيّة «مطفأة» بصمت. وما له رمزٌ أو سبب (القاعدة، الشبكة، القرص) يبقى كما يلتقطه Laravel.
 */
export function fatal(e: any): void {
  if (e instanceof Error && ENGINE.has(e.constructor) && (e as any).code === undefined && (e as any).cause === undefined) throw e
}
export class PhpError extends Error {
  constructor(
    public kind: string,
    message = '',
    public extra: any = null
  ) {
    super(message)
  }
  /** ‎Throwable::getPrevious‎: ما رُميت بسببه (‎cause‎)، أو null */
  getPrevious() {
    return (this as Error).cause ?? null
  }
  getMessage() {
    return this.message
  }
  /** ‎parent::__construct($message)‎ */
  __construct(message: any = '', code: any = 0) {
    this.message = s(message)
    this.code_ = int(code)
  }
  private code_ = 0
  getCode() {
    return this.code_
  }
}
/** سلسلةُ بايتاتٍ ليست UTF-8 */
export const bin = (x: string): any => Buffer.from(x, 'latin1')
/** stdClass وصفوفُ DB */
export class StdClass {
  f = new Map<string, any>()
  static of(o: Record<string, any>): StdClass {
    const x = new StdClass()
    for (const k of Object.keys(o)) x.f.set(k, o[k])
    return x
  }
  toArr() {
    return m(...this.f)
  }
}
/** optional($x) */
export class Optional {
  constructor(public v: any) {}
}
/** خطأُ PostgreSQL (رمزُه خمسةُ محارف) باسم ما يرميه Laravel */
const dbError = (x: any) => (x instanceof Error && /^[0-9A-Z]{5}$/.test((x as any).code ?? '') ? ((x as any).code === '23505' ? 'Illuminate\\Database\\UniqueConstraintViolationException' : 'Illuminate\\Database\\QueryException') : null)
export const cls = (x: any): string =>
  x?.constructor?.fqcn ?? dbError(x) ?? (x instanceof PhpError ? x.kind : (x?.constructor?.name ?? typeof x))
const PARENTS: Record<string, string[]> = {
  'Illuminate\\Database\\Eloquent\\Collection': ['EloquentCollection'],
  'Illuminate\\Support\\Collection': ['Collection'],
  'Illuminate\\Database\\Eloquent\\Model': ['Model'],
  'DateTimeInterface': ['Carbon'],
  'Carbon\\CarbonInterface': ['Carbon'],
  'Illuminate\\Support\\Carbon': ['Carbon'],
  'Carbon\\Carbon': ['Carbon'],
  'Closure': ['Function'],
  'Illuminate\\Http\\UploadedFile': [],
  'Illuminate\\Contracts\\Support\\Htmlable': ['HtmlString'],
  'Symfony\\Component\\HttpKernel\\Exception\\HttpExceptionInterface': ['HttpException'],
}
/** ‎ModelNotFoundException‎ من RuntimeException في Laravel، و‎BadMethodCallException‎ من LogicException في PHP (رصدهما C6) */
export function isA(x: any, c: string): boolean {
  guard(x)
  if (x == null || typeof x !== 'object') return c === 'Closure' && typeof x === 'function'
  if (x instanceof PhpError) for (let p: any = x.constructor; p && p !== PhpError; p = Object.getPrototypeOf(p)) if (Object.hasOwn(p, 'fqcn') && p.fqcn === c) return true
  if (x instanceof PhpError)
    return (
      x.kind === c ||
      c === 'Throwable' ||
      (c === 'RuntimeException' && /RuntimeException|QueryException|HttpException|ModelNotFoundException|DecryptException/.test(x.kind)) ||
      (c === 'Exception' && !/Error$/.test(x.kind))
    )
  if (x instanceof Error) {
    const gone = (x as any).dbGone === true // انقطاعُ القاعدة (t4/db_gone.ts)
    const db = gone || (/^[0-9A-Z]{5}$/.test((x as any).code ?? '') && 'severity' in x) // خطأُ PostgreSQL
    return (
      c === 'Throwable' ||
      c === 'Exception' ||
      (gone && c === 'Illuminate\\Database\\LostConnectionException') ||
      (db && (c === 'RuntimeException' || c === 'PDOException' || c === 'Illuminate\\Database\\QueryException' || (c === 'Illuminate\\Database\\UniqueConstraintViolationException' && (x as any).code === '23505')))
    )
  }
  const short = PARENTS[c]
  for (let p = x.constructor; p && p !== Object; p = Object.getPrototypeOf(p)) {
    if (Object.hasOwn(p, 'fqcn') && p.fqcn === c) return true
    if (short?.includes(p.phpName ?? p.name)) return true
  }
  return false
}
export function prop(x: any, k: string): any {
  if (x === null || x === undefined) return null
  guard(x)
  if (x instanceof Optional) return prop(x.v, k)
  if (typeof x.getAttribute === 'function') return x.getAttribute(k) ?? null
  if (x instanceof StdClass) return x.f.get(k) ?? null
  if (x instanceof PArr || typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean')
    return null
  if ('p$' + k in x) return x['p$' + k] ?? null
  if (k in x) return x[k] ?? null
  if (typeof x.__get === 'function') return x.__get(k) ?? null
  return null
}
/** ‎$x->{$k}‎ — الاسمُ متغيّر، فقد يكون علاقةً */
export const propd = async (x: any, k: any): Promise<any> => prop(x, s(k))
export function setProp(x: any, k: string, v: any): any {
  if (typeof x.setAttribute === 'function') x.setAttribute(k, v)
  else if (x instanceof StdClass) x.f.set(k, v ?? null)
  else x['p$' + k in x ? 'p$' + k : k] = v
  return v
}
export function call(x: any, name: string, args: any[] = [], nullsafe = false): any {
  if (x === null || x === undefined) {
    if (nullsafe) return null
    throw new PhpError('Error', `Call to a member function ${name}() on null`)
  }
  guard(x)
  if (x instanceof Optional) return x.v == null ? null : call(x.v, name, args)
  if (typeof x[name] === 'function') return x[name](...args)
  if (typeof x.__call === 'function') return x.__call(name, args)
  if (x instanceof Error && !(x instanceof PhpError) && name === 'getPrevious') return x.cause ?? null
  if (x instanceof Error && !(x instanceof PhpError) && name === 'getMessage')
    // خطأُ القاعدة يبدأ كما يبدؤه PDO: منه تعرف PaidIntents ما يُعاد من تلقائه
    return 'severity' in x ? `SQLSTATE[${(x as any).code}]: ${(x as any).severity}:  ${x.message}` : (x as any).dbGone ? `SQLSTATE[08006] [7] ${x.message}` : x.message
  // رمزُ PDO: ‏SQLSTATE لخطأ القاعدة، و7 لاتصالٍ لم يقم؛ وخطأُ JavaScript كخطأ PHP الداخليّ بلا رمز
  if (x instanceof Error && !(x instanceof PhpError) && name === 'getCode') return 'severity' in x ? ((x as any).code ?? 0) : (x as any).dbGone ? 7 : 0
  throw new PhpError('Error', `Call to undefined method ${cls(x)}::${name}()`)
}
export const calld = async (x: any, name: any, args: any[]) => call(x, s(name), args)
export const clone = (x: any): any =>
  typeof x?.__clone === 'function'
    ? x.__clone()
    : x instanceof PArr
      ? x.copy()
      : Object.assign(Object.create(Object.getPrototypeOf(x)), x)
export const raise = (e: any): never => {
  throw e
}
export const unmatched = (): never =>
  raise(new PhpError('UnhandledMatchError', 'Unhandled match case'))
let resolver: (name: string) => any = () => undefined
export const setResolver = (f: (name: string) => any) => (resolver = f)
/** callable: دالّةٌ، أو اسمُ دالّة PHP، أو [صنف، دالّة] */
export function fn(f: any): (...a: any[]) => any {
  if (typeof f === 'function') return f
  if (typeof f === 'string') return resolver(f) ?? raise(new Error('callable? ' + f))
  if (f instanceof PArr) {
    const [o, name] = f.vals()
    const target = typeof o === 'string' ? resolver(o) : o
    return (...a) => target[name](...a)
  }
  if (typeof f?.__invoke === 'function') return (...a) => f.__invoke(...a)
  throw new Unsupported('callable? ' + cls(f))
}
/** يقود مولِّدًا: متزامنٌ ما لم يَرِد وعد، فإن ورد صار وعدًا — به تعمل array_map وusort وCollection بدوالَّ تبلغ القاعدة */
export function run<A>(g: Generator<any, A, any>): any {
  let r = g.next()
  while (!r.done) {
    if (r.value instanceof Promise) {
      const rest = async (p: Promise<any>): Promise<A> => {
        let step: IteratorResult<any, A> = g.next(await p)
        while (!step.done) step = g.next(await step.value)
        return step.value
      }
      return rest(r.value)
    }
    r = g.next(r.value)
  }
  return r.value
}
/** ترتيبٌ ثابتٌ بمقارِنٍ قد يكون غير متزامن */
export function* sorted<A>(xs: A[], f: (a: A, b: A) => any): Generator<any, A[], any> {
  if (xs.length < 2) return xs
  const mid = xs.length >> 1
  const a: A[] = yield* sorted(xs.slice(0, mid), f)
  const b: A[] = yield* sorted(xs.slice(mid), f)
  const out: A[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) out.push(num(yield f(a[i], b[j])) <= 0 ? a[i++] : b[j++])
  return out.concat(a.slice(i), b.slice(j))
}
const ONCE = new WeakMap<any, Map<string, any>>()
/** ثابتُ صنفٍ يُحسب مرّةً */
export function once(owner: any, k: string, f: () => any): any {
  let o = ONCE.get(owner)
  if (!o) ONCE.set(owner, (o = new Map()))
  if (!o.has(k)) o.set(k, f())
  return cp(o.get(k))
}
export const byref = (f: any): any => Object.assign(f, { ref: true })
export const unsavable = (x: any): any => {
  x.save = () => { throw new PhpError('LogicException', 'موضوعُ سند التسليم في الذاكرة لا يُحفظ — ليس بيعًا.') }
  return x
}
export const enumCase = (c: any, name: string, value: any): any => {
  let o = ONCE.get(c)
  if (!o) ONCE.set(c, (o = new Map()))
  if (!o.has('case ' + name)) o.set('case ' + name, Object.assign(new c(), { name, value }))
  return o.get('case ' + name)
}
/** وسائطُ مسمّاة لدالّةٍ في هذه المكتبة */
export class Named {
  constructor(public a: [string, any][]) {}
}
export const named = (...a: [string, any][]) => new Named(a)
/** نسخةُ الطفرات فقط: يقلب الشرطَ رقم MUT */
let MUT = -1
const HIT = new Set<number>()
export const setMut = (n: number) => (MUT = n)
export const hits = HIT
export const mut = (id: number, x: any): boolean => {
  HIT.add(id)
  return id === MUT ? !t(x) : t(x)
}
