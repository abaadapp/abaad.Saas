/** C15 — Collection: ما تستعمله الأوراق. كلُّ دالّةٍ تأخذ نداءً تعمل به متزامنًا أو بوعد (run) */
import { randomInt } from 'node:crypto'
import {
  arr,
  at,
  cmp,
  cp,
  each,
  eq,
  fn,
  l,
  list,
  m,
  NEXT,
  num,
  PArr,
  prop,
  run,
  s,
  same,
  sorted,
  StdClass,
  t,
} from './core.js'
const getter = (k: any): ((v: any, i?: any) => any) =>
  typeof k === 'function'
    ? k
    : k === null || k === undefined
      ? (v: any) => v
      : (v: any) => dig(v, k)
export function dig(v: any, k: any): any {
  let c = v
  for (const p of k instanceof PArr ? k.vals() : typeof k === 'number' ? [k] : s(k).split('.')) {
    if (c === null || c === undefined) return null
    c =
      c instanceof PArr
        ? c.get(p)
        : c instanceof Collection
          ? c.a.get(p)
          : typeof c === 'object'
            ? prop(c, s(p))
            : null
  }
  return c ?? null
}
const OPS: Record<string, (a: any, b: any) => boolean> = {
  '=': eq,
  '==': eq,
  '===': same,
  '!=': (a, b) => !eq(a, b),
  '<>': (a, b) => !eq(a, b),
  '!==': (a, b) => !same(a, b),
  '<': (a, b) => cmp(a, b) < 0,
  '>': (a, b) => cmp(a, b) > 0,
  '<=': (a, b) => cmp(a, b) <= 0,
  '>=': (a, b) => cmp(a, b) >= 0,
}

export class Collection {
  static phpName = 'Collection'
  static fqcn = 'Illuminate\\Support\\Collection'
  a: PArr
  constructor(x: any = null) {
    this.a = x instanceof PArr ? x : x instanceof Collection ? x.a : arr(x)
  }
  static make(x: any = null) {
    return new Collection(arr(x))
  }
  static times(n: any, f: any) {
    return new Collection(list(Array.from({ length: num(n) }, (_, i) => fn(f)(i + 1))))
  }
  protected mk(a: PArr): Collection {
    return new Collection(a)
  }
  protected same(a: PArr): this {
    return new (this.constructor as any)(a)
  }
  entries() {
    return this.a.m.entries()
  }
  offsetGet(k: any) {
    return this.a.get(k)
  }
  offsetSet(k: any, v: any) {
    this.a.set(k, v)
  }
  offsetUnset(k: any) {
    this.a.del(k)
  }
  all() {
    return this.a
  }
  toArr(): PArr {
    return this.a
  }
  jsonable(): PArr {
    return this.a
  }
  toArray(): PArr {
    const o = new PArr()
    for (const [k, v] of this.a)
      o.set(
        k,
        v instanceof Collection ? v.toArray() : typeof v?.toArray === 'function' ? v.toArray() : v
      )
    return o
  }
  count() {
    return this.a.size
  }
  isEmpty() {
    return this.a.size === 0
  }
  whenNotEmpty(f: any, g: any = null): any {
    return this.isNotEmpty() ? (f(this) ?? this) : g ? (g(this) ?? this) : this
  }
  isNotEmpty() {
    return this.a.size > 0
  }
  get(k: any, d: any = null) {
    return this.a.has(k) ? this.a.get(k) : typeof d === 'function' ? d() : d
  }
  has(k: any) {
    return k instanceof PArr ? k.vals().every((x) => this.a.has(x)) : this.a.has(k)
  }
  keys() {
    return this.mk(list(this.a.keys()))
  }
  values() {
    return this.same(list(this.a.vals()))
  }
  first(f: any = null, d: any = null): any {
    return run(this.find_(f, d))
  }
  private *find_(f: any, d: any): Generator<any, any, any> {
    for (const [k, v] of this.a) if (!f || t(yield f(v, k))) return v
    return typeof d === 'function' ? d() : d
  }
  last(f: any = null, d: any = null): any {
    return run(this.last_(f, d))
  }
  private *last_(f: any, d: any): Generator<any, any, any> {
    let r = d
    for (const [k, v] of this.a) if (!f || t(yield f(v, k))) r = v
    return r
  }
  firstWhere(...x: any[]) {
    return this.where(x[0], x[1], x[2]).first()
  }
  map(f: any): any {
    const self = this
    return run(
      (function* (): any {
        const o = new PArr()
        for (const [k, v] of self.a) o.set(k, yield fn(f)(v, k))
        return self.mk(o)
      })()
    )
  }
  mapWithKeys(f: any): any {
    const self = this
    return run(
      (function* (): any {
        const o = new PArr()
        for (const [k, v] of self.a) for (const [x, y] of each(yield fn(f)(v, k))) o.set(x, y)
        return self.mk(o)
      })()
    )
  }
  flatMap(f: any): any {
    const r = this.map(f)
    return r instanceof Promise ? r.then((x) => x.collapse()) : r.collapse()
  }
  each(f: any): any {
    const self = this
    return run(
      (function* (): any {
        for (const [k, v] of self.a) if ((yield fn(f)(v, k)) === false) break
        return self
      })()
    )
  }
  tap(f: any): any {
    const r = f(this)
    return r instanceof Promise ? r.then(() => this) : this
  }
  pipe(f: any): any {
    return f(this)
  }
  when(c: any, f: any, g: any = null): any {
    return t(c) ? (f(this, c) ?? this) : g ? (g(this, c) ?? this) : this
  }
  filter(f: any = null): any {
    const self = this
    return run(
      (function* (): any {
        const o = new PArr()
        for (const [k, v] of self.a) if (t(f ? yield f(v, k) : v)) o.set(k, v)
        return self.same(o)
      })()
    )
  }
  reject(f: any): any {
    const self = this
    return run(
      (function* (): any {
        const o = new PArr()
        for (const [k, v] of self.a)
          if (!(typeof f === 'function' ? t(yield f(v, k)) : eq(v, f))) o.set(k, v)
        return self.same(o)
      })()
    )
  }
  partition(f: any): any {
    const a = this.filter(f)
    return new Collection(l(a, this.same(m(...[...this.a].filter(([k]) => !a.a.has(k))))))
  }
  where(k: any, op: any = undefined, v: any = undefined): this {
    if (typeof k === 'function') return this.filter(k)
    if (op === undefined) {
      op = '='
      v = true
    } else if (v === undefined) {
      v = op
      op = '='
    }
    return this.filter((x: any) => OPS[op](dig(x, k), v))
  }
  whereNull(k: any) {
    return this.filter((x: any) => dig(x, k) == null)
  }
  whereNotNull(k: any) {
    return this.filter((x: any) => dig(x, k) != null)
  }
  whereIn(k: any, vs: any) {
    const x = arr(vs).vals()
    return this.filter((r: any) => x.some((y) => eq(dig(r, k), y)))
  }
  whereNotIn(k: any, vs: any) {
    const x = arr(vs).vals()
    return this.filter((r: any) => !x.some((y) => eq(dig(r, k), y)))
  }
  contains(k: any, op: any = undefined, v: any = undefined): any {
    if (op !== undefined) return this.where(k, op, v).count() > 0
    if (typeof k !== 'function') return this.a.vals().some((x) => eq(x, k))
    const self = this
    return run(
      (function* (): any {
        for (const [i, x] of self.a) if (t(yield k(x, i))) return true
        return false
      })()
    )
  }
  some(...x: any[]): any {
    return this.contains(x[0], x[1], x[2])
  }
  doesntContain(...x: any[]): any {
    return !this.contains(x[0], x[1], x[2])
  }
  every(f: any): any {
    const self = this
    return run(
      (function* (): any {
        for (const [i, x] of self.a) if (!t(yield f(x, i))) return false
        return true
      })()
    )
  }
  pluck(v: any, k: any = null) {
    const o = new PArr()
    for (const x of this.a.vals()) o.set(k === null ? NEXT : dig(x, k), dig(x, v))
    return new Collection(o)
  }
  sum(f: any = null): any {
    const self = this
    const g = getter(f)
    return run(
      (function* (): any {
        let n = 0
        for (const [k, v] of self.a) n += num(yield g(v, k))
        return n
      })()
    )
  }
  avg(f: any = null): any {
    const x = this.a
      .vals()
      .map((v) => getter(f)(v))
      .filter((v) => v !== null)
    return x.length ? x.reduce((a, b) => a + num(b), 0) / x.length : null
  }
  max(f: any = null): any {
    const x = this.a
      .vals()
      .map((v) => getter(f)(v))
      .filter((v) => v != null)
    return x.length ? x.reduce((a, b) => (cmp(b, a) > 0 ? b : a)) : null
  }
  min(f: any = null): any {
    const x = this.a
      .vals()
      .map((v) => getter(f)(v))
      .filter((v) => v != null)
    return x.length ? x.reduce((a, b) => (cmp(b, a) < 0 ? b : a)) : null
  }
  reduce(f: any, i: any = null): any {
    const self = this
    return run(
      (function* (): any {
        let r = i
        for (const [k, v] of self.a) r = yield f(r, v, k)
        return r
      })()
    )
  }
  implode(k: any, g: any = null): string {
    return g === null
      ? this.a.vals().map(s).join(s(k))
      : this.a
          .vals()
          .map((v) => s(getter(k)(v)))
          .join(s(g))
  }
  join(g: any, fin: any = ''): string {
    const x = this.a.vals().map(s)
    return s(fin) === '' || x.length < 2
      ? x.join(s(g))
      : x.slice(0, -1).join(s(g)) + s(fin) + x.at(-1)
  }
  groupBy(k: any, keepKeys: any = false): any {
    const self = this
    const g = getter(k)
    return run(
      (function* (): any {
        const o = new PArr()
        for (const [i, v] of self.a) {
          const gs = yield g(v, i)
          for (const y of gs instanceof PArr ? gs.vals() : [gs]) {
            if (!o.has(y))
              o.set(typeof y === 'boolean' ? Number(y) : (y ?? ''), self.same(new PArr()))
            o.get(y).a.set(t(keepKeys) ? i : NEXT, v)
          }
        }
        return self.mk(o)
      })()
    )
  }
  keyBy(k: any): any {
    const self = this
    const g = getter(k)
    return run(
      (function* (): any {
        const o = new PArr()
        for (const [i, v] of self.a) o.set(yield g(v, i), v)
        return self.same(o)
      })()
    )
  }
  unique(k: any = null) {
    const seen: any[] = []
    return this.filter((v: any) => {
      const x = getter(k)(v)
      if (seen.some((y) => eq(y, x))) return false
      seen.push(x)
      return true
    })
  }
  duplicates() {
    const seen: any[] = []
    return this.filter((v: any) => {
      if (seen.some((y) => eq(y, v))) return true
      seen.push(v)
      return false
    })
  }
  private ord(cb: any, desc: boolean, byKey = false): any {
    const self = this
    return run(
      (function* (): any {
        const e0: [any, any, any][] = []
        const multi = cb instanceof PArr
        for (const [k, v] of self.a)
          e0.push([k, v, multi ? null : byKey ? k : yield getter(cb)(v, k)])
        const rules = multi
          ? cb.vals().map((r: any) =>
              typeof r === 'function'
                ? r
                : (a: any, b: any) => {
                    const [p, d] = r instanceof PArr ? r.vals() : [r, 'asc']
                    const c = cmp(getter(p)(a), getter(p)(b))
                    return d === 'desc' || d === false ? -c : c
                  }
            )
          : []
        const r: any[] = yield* sorted(e0, (a, b) => {
          if (multi) {
            for (const f of rules) {
              const c = f(a[1], b[1])
              if (c) return c
            }
            return 0
          }
          return desc ? cmp(b[2], a[2]) : cmp(a[2], b[2])
        })
        return self.same(m(...r))
      })()
    )
  }
  sortBy(k: any, _o: any = 0, desc: any = false) {
    return this.ord(k, t(desc))
  }
  sortByDesc(k: any) {
    return this.ord(k, true)
  }
  sortKeys() {
    return this.ord(null, false, true)
  }
  sortKeysDesc() {
    return this.ord(null, true, true)
  }
  sort(f: any = null): any {
    if (typeof f !== 'function') return this.ord(null, false)
    const self = this
    return run(
      (function* (): any {
        return self.same(m(...(yield* sorted([...self.a] as any[], (a, b) => f(a[1], b[1])))))
      })()
    )
  }
  sortDesc() {
    return this.ord(null, true)
  }
  /** ‎Arr::shuffle‎: عشوائيٌّ حقًّا (‎Randomizer‎) — والبذرةُ التي تُمرَّر إليه يهملها Laravel */
  shuffle() {
    const v = this.a.vals()
    for (let i = v.length - 1; i > 0; i--) { const k = randomInt(i + 1); [v[i], v[k]] = [v[k], v[i]] }
    return this.mk(l(...v))
  }
  reverse() {
    return this.same(m(...[...this.a].reverse()))
  }
  take(n: any) {
    const e0 = [...this.a]
    const k = num(n)
    return this.same(m(...(k < 0 ? e0.slice(k) : e0.slice(0, k))))
  }
  skip(n: any) {
    return this.same(m(...[...this.a].slice(num(n))))
  }
  slice(n: any, len: any = null) {
    const e0 = [...this.a]
    return this.same(m(...e0.slice(num(n), len === null ? undefined : num(n) + num(len))))
  }
  chunk(n: any) {
    const e0 = [...this.a]
    const o: any[] = []
    for (let i = 0; i < e0.length; i += num(n)) o.push(this.same(m(...e0.slice(i, i + num(n)))))
    return this.mk(list(o))
  }
  collapse() {
    const o = new PArr()
    for (const v of this.a.vals())
      if (v instanceof PArr || v instanceof Collection)
        for (const [k, x] of each(v)) o.set(typeof k === 'number' ? NEXT : k, x)
    return this.mk(o)
  }
  flatten(depth: any = Infinity) {
    const o = new PArr()
    const w = (x: any, d: number) => {
      for (const [, v] of each(x))
        if ((v instanceof PArr || v instanceof Collection) && d > 0) w(v, d - 1)
        else o.set(NEXT, v)
    }
    w(this.a, num(depth))
    return this.mk(o)
  }
  flip() {
    const o = new PArr()
    for (const [k, v] of this.a) o.set(v, k)
    return this.mk(o)
  }
  merge(x: any) {
    const o = this.a.isList()
      ? list(this.a.vals())
      : m(...[...this.a].map(([k, v]) => [typeof k === 'number' ? NEXT : k, v]))
    for (const [k, v] of each(x)) o.set(typeof k === 'number' ? NEXT : k, v)
    return this.same(o)
  }
  concat(x: any) {
    const o = this.a.copy()
    for (const [, v] of each(x)) o.set(NEXT, v)
    return this.same(o)
  }
  union(x: any) {
    const o = this.a.copy()
    for (const [k, v] of each(x)) if (!o.has(k)) o.set(k, v)
    return this.same(o)
  }
  diff(x: any) {
    const y = arr(x).vals().map(s)
    return this.filter((v: any) => !y.includes(s(v)))
  }
  intersect(x: any) {
    const y = arr(x).vals().map(s)
    return this.filter((v: any) => y.includes(s(v)))
  }
  only(...k: any[]) {
    const ks = (k[0] instanceof PArr ? k[0].vals() : k).map(String)
    return this.same(m(...[...this.a].filter(([x]) => ks.includes(String(x)))))
  }
  except(...k: any[]) {
    const ks = (k[0] instanceof PArr ? k[0].vals() : k).map(String)
    return this.same(m(...[...this.a].filter(([x]) => !ks.includes(String(x)))))
  }
  push(...v: any[]) {
    for (const x of v) this.a.set(NEXT, x)
    return this
  }
  add(v: any) {
    return this.push(v)
  }
  prepend(v: any, k: any = undefined) {
    const e0 = [...this.a]
    this.a.m = new Map()
    this.a.n = 0
    this.a.set(k === undefined ? NEXT : k, v)
    for (const [x, y] of e0) this.a.set(typeof x === 'number' ? NEXT : x, y)
    return this
  }
  put(k: any, v: any) {
    this.a.set(k, v)
    return this
  }
  forget(k: any) {
    for (const x of k instanceof PArr ? k.vals() : [k]) this.a.del(x)
    return this
  }
  pull(k: any, d: any = null) {
    const v = this.a.get(k) ?? d
    this.a.del(k)
    return v
  }
  shift() {
    const k = this.a.keys()[0]
    if (k === undefined) return null
    const v = this.a.get(k)
    this.a.del(k)
    if (this.a.keys().every((x) => typeof x === 'number')) this.a = list(this.a.vals())
    return v
  }
  pop() {
    const k = this.a.keys().at(-1)
    if (k === undefined) return null
    const v = this.a.get(k)
    this.a.del(k)
    return v
  }
  search(v: any, strict: any = false) {
    for (const [k, x] of this.a)
      if (typeof v === 'function' ? t(v(x, k)) : t(strict) ? same(x, v) : eq(x, v)) return k
    return false
  }
  collect() {
    return new Collection(this.a)
  }
  toBase() {
    return new Collection(this.a)
  }
  __clone() {
    return this.same(cp(this.a))
  }
  dig(k: any) {
    return at(this.a, k)
  }
  row(x: any) {
    return x instanceof StdClass ? x.toArr() : x
  }
}
