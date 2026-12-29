/** C15 — باني الاستعلام والنموذج بما تقرؤه الأوراق. SQL بالشكل الذي يكتبه Laravel (الترتيبُ بلا ORDER BY يتبع الخطّة نفسها)، والأنواعُ كما يعطيها PDO. */
import { permissionList } from '../../../shell/permission_list.js'
import {
  arr,
  cmp,
  cp,
  each,
  eq,
  int,
  m,
  NEXT,
  num,
  NUMERIC,
  PArr,
  PhpError,
  run,
  s,
  same,
  StdClass,
  t,
} from './core.js'
import { Carbon } from './carbon.js'
import { Collection, dig } from './collection.js'
import { ctx } from './ctx.js'
import { json_decode, json_encode } from './lib.js'
import { decrypt, encrypt } from '../../../console/laravel_queue.js'
import { roundN } from '../../../t5/round.js'
import { hashPassword } from '../../../settings/password.js'

const N = (v: string) => Number(v)
const PARSE: Record<number, (v: string) => unknown> = {
  16: (v) => v === 't',
  20: N,
  21: N,
  23: N,
  26: N,
  700: N,
  701: N,
}
const types = { getTypeParser: (oid: number) => PARSE[oid] ?? ((v: string) => v) } as any
const bind = (v: any): any =>
  v instanceof Carbon
    ? v.toDateTimeString()
    : v instanceof PArr
      ? json_encode(v)
      : v && typeof v === 'object' && 'value' in v
        ? v.value
        : (v ?? null)
const WRITES = /^\s*(?:insert\s+(?:or\s+\w+\s+)?into|update|delete\s+from)\s+[`"[]?(\w+)/i
/** ‎LiveStamp::observe‎ يسمع كلَّ كتابةٍ بجدولها */
const heard = (sql: string) => {
  const w = WRITES.exec(sql)
  if (w) ctx().wrote?.add(w[1].toLowerCase())
}
export async function query(text: string, vals: any[] = []): Promise<any[]> {
  const r = await ctx().db.query({ text, values: vals.map(bind), types } as any)
  heard(text) // بعد نجاحها: ما ردّته القاعدةُ لا يُسمع
  return r.rows
}
export async function exec(text: string, vals: any[] = []): Promise<number> {
  const r = await ctx().db.query({ text, values: vals.map(bind), types } as any)
  heard(text)
  return r.rowCount ?? 0
}
const numLit = (x: any) => {
  if (!NUMERIC.test(s(x))) throw new PhpError('InvalidArgumentException', 'Non-numeric value passed to increment method.')
  return num(x)
}
export class Raw {
  constructor(
    public sql: string,
    public vals: any[] = []
  ) {}
}
/** ؟ ← قيمٌ متراكمة؛ تُرقَّم مرّةً عند الإرسال */
type Sql = { t: string; v: any[] }
const q = (tx: string, ...v: any[]): Sql => ({ t: tx, v })
const jn = (xs: Sql[], sep: string): Sql => ({
  t: xs.map((x) => x.t).join(sep),
  v: xs.flatMap((x) => x.v),
})
const numbered = (x: Sql) => {
  let i = 0
  return x.t.replace(/'(?:[^']|'')*'|\?\?|\?/g, (c) =>
    c === '?' ? `$${++i}` : c === '??' ? '?' : c
  )
}
const id = (x: string) => (x === '*' ? '*' : `"${x.replace(/"/g, '""')}"`)
export const wrap = (c: any): string => {
  if (c instanceof Raw) return c.sql
  const x = s(c)
  const as = /^(.*?)\s+as\s+(.*)$/i.exec(x)
  if (as) return `${wrap(as[1])} as ${id(as[2])}`
  if (x.includes('->')) {
    const [h, ...p] = x.split('->')
    const k = p.map((y) => `'${y.replace(/'/g, "''")}'`)
    return `${wrap(h)}${k
      .slice(0, -1)
      .map((y) => '->' + y)
      .join('')}->>${k.at(-1)}`
  }
  return x.split('.').map(id).join('.')
}
export const snake = (x: string) =>
  /^[a-z]+$/.test(x)
    ? x
    : x
        .replace(/\s+/g, '')
        .replace(/(.)(?=[A-Z])/g, '$1_')
        .toLowerCase()
export const studly = (x: string) =>
  x
    .split(/[_\-\s]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
// ── أحداثُ النماذج: ما يسجّله booted على صنفه، ومراقبُه من AppServiceProvider
const EV = new Map<any, Map<string, any[]>>()
const BOOTED = new WeakSet<any>()
export const on = (C: any, name: string, f: any) => {
  const e = EV.get(C) ?? EV.set(C, new Map()).get(C)!
  e.set(name, [...(e.get(name) ?? []), f])
}
const HOOKS = ['creating', 'created', 'updating', 'updated', 'saving', 'saved', 'deleting', 'deleted']
export const observe = (C: any, O: any) => { for (const n of HOOKS) if (typeof O.prototype[n] === 'function') on(C, n, (m: any) => new O()[n](m)) }
/** يعيد false إن منعه مستمعٌ قبل الكتابة */
async function fire(x: any, name: string): Promise<boolean> {
  const C = x.constructor
  if (!BOOTED.has(C)) { BOOTED.add(C); C.boot$?.() }
  for (const f of EV.get(C)?.get(name) ?? []) if ((await f(x)) === false && name.endsWith('ing')) return false
  return true
}
const REG = new Map<string, any>()
export const register = (c: any) => void REG.set(c.fqcn, c)
export const classOf = (n: any): any => {
  const c = typeof n === 'string' ? REG.get(n.replace(/^\\/, '')) : n
  if (!c) throw new Error('C15: نموذجٌ خارج النطاق ' + n)
  return c
}
/** ‎$model::where(…)‎ والصنفُ في متغيّر */
export const dyn = async (n: any, f: string, a: any[]): Promise<any> => { const c = classOf(s(n)); return typeof c[f] === 'function' ? c[f](...a) : c.query()[f](...a) }
type W = { b: 'and' | 'or'; s: () => Sql }
/** ‎$col => fn‎ أو ‎'a.b:id,name'‎ */
const eagerList = (x: any[]): [string, any][] =>
  x[0] instanceof PArr
    ? [...x[0]].map(
        ([k, v]: any) => (typeof k === 'number' ? [s(v), null] : [s(k), v]) as [string, any]
      )
    : x
        .filter((y) => y != null)
        .map(
          (y, i, a) =>
            (typeof a[i + 1] === 'function'
              ? [s(y), a[i + 1]]
              : typeof y === 'function'
                ? null
                : [s(y), null]) as any
        )
        .filter(Boolean)

export class Builder {
  static fqcn = 'Illuminate\\Database\\Eloquent\\Builder'
  tbl: any = ''
  model: any = null
  w: W[] = []
  j: Sql[] = []
  c: Sql[] | null = null
  o: Sql[] = []
  g: string[] = []
  h: W[] = []
  lim: number | null = null
  off: number | null = null
  dist = false
  lockSql = ''
  eager = new Map<string, any>()
  trashed: 'no' | 'with' | 'only' = 'no'
  subFrom: Sql | null = null
  unions: Builder[] = []
  noScopes = new Set<string>()
  static table(x: any) {
    const b = new Builder()
    if (x instanceof Raw) b.subFrom = q(x.sql, ...x.vals)
    else b.tbl = s(x)
    return b
  }
  static of(c: any) {
    const b = new Builder()
    b.model = c
    b.tbl = c.meta.table
    return b
  }
  alias() {
    return (/\s+as\s+(\S+)$/i.exec(this.tbl)?.[1] ?? this.tbl) as string
  }
  qual(c: any) {
    return c instanceof Raw || s(c).includes('.') ? c : `${this.alias()}.${s(c)}`
  }
  qualifyColumn(c: any) {
    return this.qual(c)
  }
  clone(): this {
    const b = Object.assign(Object.create(Object.getPrototypeOf(this)), this)
    for (const k of ['w', 'j', 'o', 'g', 'h', 'unions'] as const) b[k] = [...this[k]]
    b.c = this.c && [...this.c]
    b.eager = new Map(this.eager)
    b.noScopes = new Set(this.noScopes)
    return b
  }
  __clone() {
    return this.clone()
  }
  toBase() {
    return this
  }
  getQuery() {
    return this
  }
  newQuery() {
    return this.model ? Builder.of(this.model) : new Builder()
  }
  getModel() {
    return new this.model()
  }
  __call(n: string, a: any[]): any {
    const f = this.model?.prototype?.['scope' + n.charAt(0).toUpperCase() + n.slice(1)]
    if (f) {
      const at = this.w.length
      const r = f.call(new this.model(), this, ...a)
      // نطاقٌ فيه «أو» يُقوَّس وحده كما يفعل Laravel (addNewWheresWithinGroup)
      const add = this.w.slice(at)
      if (add.some((x) => x.b === 'or'))
        this.w = [
          ...this.w.slice(0, at),
          {
            b: 'and',
            s: () => {
              const x = this.join(add)
              return q(`(${x.t})`, ...x.v)
            },
          },
        ]
      return r ?? this
    }
    throw new PhpError('BadMethodCallException', `Call to undefined method Builder::${n}()`)
  }
  // ── الشروط
  private join(ws: W[]): Sql {
    const v: any[] = []
    let x = ''
    ws.forEach((y, i) => {
      const z = y.s()
      if (z.t === '') return
      x += (x === '' ? '' : ` ${y.b} `) + z.t
      v.push(...z.v)
      void i
    })
    return { t: x, v }
  }
  private add(b: 'and' | 'or', f: () => Sql): this {
    this.w.push({ b, s: f })
    return this
  }
  private nested(b: 'and' | 'or', f: any, not = false): this {
    const x = this.newQuery()
    x.tbl = this.tbl
    const r = f(x)
    if (r instanceof Promise) throw new Error('C15: شرطٌ غير متزامن')
    return x.w.length
      ? this.add(b, () => {
          const y = x.join(x.w)
          return q(`${not ? 'not ' : ''}(${y.t})`, ...y.v)
        })
      : this
  }
  private cond(b: 'and' | 'or', a: any[], not = false): this {
    let [c, op, v] = a
    if (c instanceof PArr)
      return this.nested(
        b,
        (x: Builder) => {
          for (const [k, y] of c) typeof k === 'number' ? x.where(...arr(y).vals()) : x.where(k, y)
        },
        not
      )
    if (typeof c === 'function') return this.nested(b, c, not)
    if (a.length === 1) throw new Error('where(1)')
    if (
      a.length === 2 ||
      !(
        typeof op === 'string' &&
        /^(=|<|>|<=|>=|<>|!=|like|ilike|not like|not ilike|~|~\*|is|is not)$/i.test(op)
      )
    ) {
      v = op
      op = '='
    }
    if (typeof v === 'function') {
      const x = new Builder()
      v(x)
      return this.add(b, () => {
        const y = x.sql()
        return q(`${wrap(c)} ${op} (${y.t})`, ...y.v)
      })
    }
    if (v instanceof Builder) {
      const x = v
      return this.add(b, () => {
        const y = x.sql()
        return q(`${wrap(c)} ${op} (${y.t})`, ...y.v)
      })
    }
    if (v === null || v === undefined)
      return this.add(b, () => q(`${wrap(c)} is ${op === '=' || op === 'is' ? '' : 'not '}null`))
    if (v instanceof Raw) return this.add(b, () => q(`${wrap(c)} ${op} ${v.sql}`, ...v.vals))
    if (c instanceof Raw) return this.add(b, () => q(`${c.sql} ${op} ?`, ...c.vals, v))
    const like = /like/i.test(op)
    return this.add(b, () =>
      q(`${not ? 'not ' : ''}${wrap(c)}${like ? '::text' : ''} ${s(op).toLowerCase()} ?`, v)
    )
  }
  where(...a: any[]): this {
    return this.cond('and', a)
  }
  orWhere(...a: any[]): this {
    return this.cond('or', a)
  }
  whereNot(...a: any[]): this {
    return this.cond('and', a, true)
  }
  whereRaw(x: any, v: any = null): this {
    return this.add('and', () => q(x instanceof Raw ? x.sql : s(x), ...arr(v).vals()))
  }
  orWhereRaw(x: any, v: any = null): this {
    return this.add('or', () => q(s(x), ...arr(v).vals()))
  }
  private in_(b: 'and' | 'or', c: any, v: any, not: boolean): this {
    if (typeof v === 'function') {
      const x = new Builder()
      v(x)
      v = x
    }
    if (v instanceof Builder) {
      const x = v
      return this.add(b, () => {
        const y = x.sql()
        return q(`${wrap(c)} ${not ? 'not ' : ''}in (${y.t})`, ...y.v)
      })
    }
    const xs = v instanceof Collection ? v.a.vals() : arr(v).vals()
    return this.add(b, () =>
      xs.length
        ? q(`${wrap(c)} ${not ? 'not ' : ''}in (${xs.map(() => '?').join(', ')})`, ...xs)
        : q(not ? '1 = 1' : '0 = 1')
    )
  }
  whereIn(c: any, v: any): this {
    return this.in_('and', c, v, false)
  }
  whereNotIn(c: any, v: any): this {
    return this.in_('and', c, v, true)
  }
  orWhereIn(c: any, v: any): this {
    return this.in_('or', c, v, false)
  }
  orWhereNotIn(c: any, v: any): this {
    return this.in_('or', c, v, true)
  }
  whereIntegerInRaw(c: any, v: any): this {
    return this.in_('and', c, v, false)
  }
  whereNull(c: any): this {
    for (const x of c instanceof PArr ? c.vals() : [c])
      this.add('and', () => q(`${wrap(x)} is null`))
    return this
  }
  whereNotNull(c: any): this {
    for (const x of c instanceof PArr ? c.vals() : [c])
      this.add('and', () => q(`${wrap(x)} is not null`))
    return this
  }
  orWhereNull(c: any): this {
    return this.add('or', () => q(`${wrap(c)} is null`))
  }
  orWhereNotNull(c: any): this {
    return this.add('or', () => q(`${wrap(c)} is not null`))
  }
  whereBetween(c: any, v: any): this {
    const [a, b] = arr(v).vals()
    return this.add('and', () => q(`${wrap(c)} between ? and ?`, a, b))
  }
  whereNotBetween(c: any, v: any): this {
    const [a, b] = arr(v).vals()
    return this.add('and', () => q(`${wrap(c)} not between ? and ?`, a, b))
  }
  private date_(b: 'and' | 'or', c: any, op: any, v: any): this {
    if (v === undefined) {
      v = op
      op = '='
    }
    if (v instanceof Carbon) v = v.toDateString()
    return this.add(b, () => q(`${wrap(c)}::date ${op} ?`, v))
  }
  whereDate(c: any, op: any, v?: any): this {
    return this.date_('and', c, op, v)
  }
  orWhereDate(c: any, op: any, v?: any): this {
    return this.date_('or', c, op, v)
  }
  whereYear(c: any, v: any): this {
    return this.add('and', () => q(`extract(year from ${wrap(c)}) = ?`, v))
  }
  whereMonth(c: any, v: any): this {
    return this.add('and', () => q(`extract(month from ${wrap(c)}) = ?`, v))
  }
  whereColumn(a: any, op: any, b?: any): this {
    if (b === undefined) {
      b = op
      op = '='
    }
    return this.add('and', () => q(`${wrap(a)} ${op} ${wrap(b)}`))
  }
  orWhereColumn(a: any, op: any, b?: any): this {
    if (b === undefined) {
      b = op
      op = '='
    }
    return this.add('or', () => q(`${wrap(a)} ${op} ${wrap(b)}`))
  }
  private ex(b: 'and' | 'or', f: any, not: boolean): this {
    let x = f
    if (typeof f === 'function') {
      x = new Builder()
      f(x)
    }
    return this.add(b, () => {
      const y = x.sql()
      return q(`${not ? 'not ' : ''}exists (${y.t})`, ...y.v)
    })
  }
  whereExists(f: any): this {
    return this.ex('and', f, false)
  }
  orWhereNotExists(f: any): this {
    return this.ex('or', f, true)
  }
  whereNotExists(f: any): this {
    return this.ex('and', f, true)
  }
  orWhereExists(f: any): this {
    return this.ex('or', f, false)
  }
  whereKey(v: any): this {
    const k = this.qual(this.model.meta.key)
    return v instanceof PArr || v instanceof Collection ? this.whereIn(k, v) : this.where(k, '=', v)
  }
  whereKeyNot(v: any): this {
    const k = this.qual(this.model.meta.key)
    return v instanceof PArr || v instanceof Collection
      ? this.whereNotIn(k, v)
      : this.where(k, '!=', v)
  }
  whereMorphedTo(rel: any, model: any): this {
    return this.where(`${s(rel)}_type`, model.getMorphClass()).where(`${s(rel)}_id`, model.getKey())
  }
  // ── العلاقات في الشرط
  private rel(name: string): Relation {
    const r = relationOf(new this.model(), name)
    return r
  }
  private has_(b: 'and' | 'or', name: string, f: any, op: any, n: any, not = false): this {
    const [h, ...rest] = name.split('.')
    const r = this.rel(h)
    const x = r.existence(this.alias())
    if (rest.length) x.has_('and', rest.join('.'), f, '>=', 1)
    else if (f) f(x)
    if ((op === '>=' && n === 1) || (op === '<' && n === 1)) {
      x.c = [q('*')]
      return this.ex(b, x, not || op === '<')
    }
    return this.add(b, () => {
      x.c = [q('count(*)')]
      const y = x.sql()
      return q(`(${y.t}) ${op} ${int(n)}`, ...y.v)
    })
  }
  whereHas(n: any, f: any = null, op: any = '>=', c: any = 1): this {
    return this.has_('and', s(n), f, op, c)
  }
  orWhereHas(n: any, f: any = null): this {
    return this.has_('or', s(n), f, '>=', 1)
  }
  whereDoesntHave(n: any, f: any = null): this {
    return this.has_('and', s(n), f, '<', 1)
  }
  orWhereDoesntHave(n: any, f: any = null): this {
    return this.has_('or', s(n), f, '<', 1)
  }
  has(n: any, op: any = '>=', c: any = 1): this {
    return this.has_('and', s(n), null, op, c)
  }
  doesntHave(n: any): this {
    return this.has_('and', s(n), null, '<', 1)
  }
  with(...x: any[]): this {
    for (const [k, f] of eagerList(x)) this.eager.set(k, f)
    return this
  }
  without(...x: any[]): this {
    for (const k of x[0] instanceof PArr ? x[0].vals() : x) this.eager.delete(s(k))
    return this
  }
  private agg(x: any[], fnSql: string, suffix: string): this {
    this.c ??= [q(`${wrap(this.alias())}.*`)]
    for (const [k, f] of eagerList(x)) {
      const [name, as] = k.split(/\s+as\s+/i)
      const e0 = this.rel(name).existence(this.alias())
      if (f) f(e0)
      e0.c = [q(fnSql.replace('$t', wrap(e0.alias())))]
      e0.o = []
      const y = e0.sql()
      this.c.push(q(`(${y.t}) as ${id(as ?? `${snake(name)}_${suffix}`)}`, ...y.v))
    }
    return this
  }
  withCount(...x: any[]): this {
    return this.agg(x, 'count(*)', 'count')
  }
  withSum(r: any, c: any): this {
    return this.agg([r], `sum($t.${id(s(c))})`, `sum_${s(c)}`)
  }
  withMax(r: any, c: any): this {
    return this.agg([r], `max($t.${id(s(c))})`, `max_${s(c)}`)
  }
  withMin(r: any, c: any): this {
    return this.agg([r], `min($t.${id(s(c))})`, `min_${s(c)}`)
  }
  withExists(...x: any[]): this {
    return this.agg(x, 'count(*) > 0', 'exists')
  }
  withTrashed(): this {
    this.trashed = 'with'
    return this
  }
  onlyTrashed(): this {
    this.trashed = 'only'
    return this
  }
  withoutTrashed(): this {
    this.trashed = 'no'
    return this
  }
  withoutGlobalScope(n: any): this {
    this.noScopes.add(s(n))
    return this
  }
  withoutGlobalScopes(): this {
    this.noScopes.add('*')
    this.trashed = 'with'
    return this
  }
  // ── الشكل
  from(x: any): this {
    if (x instanceof Raw) this.subFrom = q(x.sql, ...x.vals)
    else this.tbl = s(x)
    return this
  }
  select(...c: any[]): this {
    this.c = []
    return this.addSelect(...c)
  }
  addSelect(...c: any[]): this {
    if (!this.c) this.c = c[0] instanceof PArr && [...c[0]].some(([k, x]: any) => typeof k === 'string' && typeof x !== 'string') ? [q(`${wrap(this.alias())}.*`)] : []
    for (const [k, x] of c[0] instanceof PArr
      ? c.flatMap((y) => [...y])
      : c.map((y, i) => [i, y])) {
      if (typeof k === 'string') {
        let b = x
        if (typeof x === 'function') {
          b = new Builder()
          x(b)
        }
        const y = b.sql()
        this.c.push(q(`(${y.t}) as ${id(k)}`, ...y.v))
      } else this.c.push(x instanceof Raw ? q(x.sql, ...x.vals) : q(wrap(x)))
    }
    return this
  }
  selectRaw(x: any, v: any = null): this {
    this.c ??= []
    this.c.push(q(s(x), ...arr(v).vals()))
    return this
  }
  selectSub(f: any, as: any): this {
    this.c ??= []
    return this.addSelect(m([s(as), f]))
  }
  distinct(): this {
    this.dist = true
    return this
  }
  private jo(kind: string, tb: any, a: any, op: any, b: any): this {
    const T = tb instanceof Raw ? tb.sql : wrap(tb)
    if (typeof a === 'function') {
      const x = new JoinClause()
      a(x)
      const y = (x as any).join(x.w)
      this.j.push(q(`${kind} join ${T} on ${y.t}`, ...y.v))
    } else {
      if (b === undefined) {
        b = op
        op = '='
      }
      this.j.push(q(`${kind} join ${T} on ${wrap(a)} ${op} ${wrap(b)}`))
    }
    return this
  }
  join_(tb: any, a: any, op?: any, b?: any) {
    return this.jo('inner', tb, a, op, b)
  }
  leftJoin(tb: any, a: any, op?: any, b?: any): this {
    return this.jo('left', tb, a, op, b)
  }
  joinSub(x: any, as: any, a: any, op?: any, b?: any): this {
    const y = x.sql()
    this.jo('inner', new Raw(`(${y.t}) as ${id(s(as))}`), a, op, b)
    this.j.at(-1)!.v.unshift(...y.v)
    return this
  }
  leftJoinSub(x: any, as: any, a: any, op?: any, b?: any): this {
    const y = x.sql()
    this.jo('left', new Raw(`(${y.t}) as ${id(s(as))}`), a, op, b)
    this.j.at(-1)!.v.unshift(...y.v)
    return this
  }
  orderBy(c: any, d: any = 'asc'): this {
    if (c instanceof Builder || typeof c === 'function') {
      let b = c
      if (typeof c === 'function') {
        b = new Builder()
        c(b)
      }
      const y = b.sql()
      this.o.push(q(`(${y.t}) ${s(d).toLowerCase()}`, ...y.v))
    } else this.o.push(q(`${wrap(c)} ${s(d).toLowerCase()}`, ...(c instanceof Raw ? c.vals : [])))
    return this
  }
  orderByDesc(c: any): this {
    return this.orderBy(c, 'desc')
  }
  orderByRaw(x: any, v: any = null): this {
    this.o.push(q(s(x), ...arr(v).vals()))
    return this
  }
  latest(c: any = 'created_at'): this {
    return this.orderBy(c, 'desc')
  }
  oldest(c: any = 'created_at'): this {
    return this.orderBy(c, 'asc')
  }
  reorder(c: any = null, d: any = 'asc'): this {
    this.o = []
    return c ? this.orderBy(c, d) : this
  }
  groupBy(...c: any[]): this {
    for (const x of c.flatMap((y) => (y instanceof PArr ? y.vals() : [y]))) this.g.push(wrap(x))
    return this
  }
  groupByRaw(x: any): this {
    this.g.push(s(x))
    return this
  }
  having(c: any, op: any, v?: any): this {
    if (v === undefined) {
      v = op
      op = '='
    }
    this.h.push({ b: 'and', s: () => q(`${wrap(c)} ${op} ?`, v) })
    return this
  }
  havingRaw(x: any, v: any = null): this {
    this.h.push({ b: 'and', s: () => q(s(x), ...arr(v).vals()) })
    return this
  }
  limit(n: any): this {
    this.lim = int(n)
    return this
  }
  take(n: any): this {
    return this.limit(n)
  }
  offset(n: any): this {
    this.off = int(n)
    return this
  }
  skip(n: any): this {
    return this.offset(n)
  }
  forPage(p: any, n: any = 15): this {
    return this.offset((int(p) - 1) * int(n)).limit(n)
  }
  lockForUpdate(): this {
    this.lockSql = ' for update'
    return this
  }
  sharedLock(): this {
    this.lockSql = ' for share'
    return this
  }
  when(c: any, f: any, g: any = null): any {
    const v = typeof c === 'function' ? c(this) : c
    return t(v) ? (f(this, v) ?? this) : g ? (g(this, v) ?? this) : this
  }
  unless(c: any, f: any, g: any = null): any {
    return t(c) ? (g ? (g(this, c) ?? this) : this) : (f(this, c) ?? this)
  }
  tap(f: any): this {
    f(this)
    return this
  }
  protected scoped(): W[] {
    const ws = [...this.w]
    const M = this.model
    if (M?.meta.softDeletes && this.trashed !== 'with')
      ws.push({
        b: 'and',
        s: () =>
          q(`${wrap(this.qual('deleted_at'))} is ${this.trashed === 'only' ? 'not ' : ''}null`),
      })
    if (M?.globalScopes && !this.noScopes.has('*'))
      for (const [n, f] of Object.entries(M.globalScopes as Record<string, any>))
        if (!this.noScopes.has(n)) {
          const x = Builder.of(M)
          x.tbl = this.tbl
          f(x)
          ws.push(...x.w)
        }
    // كلُّ «أو» في شروط المستخدم تُقوَّس قبل نطاقٍ عامّ
    return ws.length > this.w.length && this.w.some((x, i) => i && x.b === 'or')
      ? [
          {
            b: 'and',
            s: () => {
              const y = this.join(this.w)
              return q(`(${y.t})`, ...y.v)
            },
          },
          ...ws.slice(this.w.length),
        ]
      : ws
  }
  sql(): Sql {
    if (this.unions.length) {
      // (أ) union all (ب) ثمّ ترتيبُ الكلّ وحدّه — كما يكتبها PostgresGrammar
      const a = this.clone()
      a.unions = []
      const [o, lim, off] = [a.o, a.lim, a.off]
      a.o = []
      a.lim = a.off = null
      const parts = [a, ...this.unions].map((b) => { const y = b.sql(); return q(`(${y.t})`, ...y.v) })
      const all = jn(parts, ' union all ')
      if (o.length) { const z = jn(o, ', '); all.t += ' order by ' + z.t; all.v.push(...z.v) }
      if (lim !== null) all.t += ` limit ${lim}`
      if (off !== null) all.t += ` offset ${off}`
      return all
    }
    const p: Sql[] = [jn(this.c ?? [q('*')], ', ')]
    p[0].t = `select ${this.dist ? 'distinct ' : ''}${p[0].t} from `
    p.push(this.subFrom ?? q(wrap(this.tbl)))
    for (const x of this.j) p.push(q(' ' + x.t, ...x.v))
    const w = this.join(this.scoped())
    if (w.t) p.push(q(' where ' + w.t, ...w.v))
    if (this.g.length) p.push(q(' group by ' + this.g.join(', ')))
    if (this.h.length) {
      const h = this.join(this.h)
      p.push(q(' having ' + h.t, ...h.v))
    }
    if (this.o.length) {
      const o = jn(this.o, ', ')
      p.push(q(' order by ' + o.t, ...o.v))
    }
    if (this.lim !== null) p.push(q(` limit ${this.lim}`))
    if (this.off !== null) p.push(q(` offset ${this.off}`))
    p.push(q(this.lockSql))
    return jn(p, '')
  }
  toSql() {
    return this.sql().t
  }
  getBindings() {
    return m(...this.sql().v.map((x) => [NEXT, x]))
  }
  getConnection() {
    return DB
  }
  getGrammar() {
    return { wrap: (x: any) => wrap(x), wrapTable: (x: any) => wrap(x) }
  }
  fromSub(x: any, as: any): this {
    const y = x.sql()
    this.subFrom = q(`(${y.t}) as ${id(s(as))}`, ...y.v)
    this.tbl = s(as)
    return this
  }
  unionAll(x: any): this {
    this.unions.push(x)
    return this
  }
  protected async rows(): Promise<any[]> {
    const x = this.sql()
    return query(numbered(x), x.v)
  }
  // ── القراءة
  async get(...c: any[]): Promise<Collection> {
    let b: Builder = this
    if (c.length && !this.c) b = this.clone().select(...c)
    const rows = await b.rows()
    if (!this.model) return new Collection(m(...rows.map((r) => [NEXT, StdClass.of(r)])))
    const ms = rows.map((r) => this.model.hydrate(r))
    await eagerLoad(ms, this.eager)
    return new EloquentCollection(m(...ms.map((x) => [NEXT, x])))
  }
  async all() {
    return this.get()
  }
  async first(...c: any[]): Promise<any> {
    const b = this.clone().limit(1)
    return (await b.get(...c)).first()
  }
  async firstOrFail(...c: any[]): Promise<any> {
    return (await this.first(...c)) ?? notFound(this.model)
  }
  async sole(): Promise<any> {
    const r = await this.clone().limit(2).get()
    if (r.count() !== 1) notFound(this.model)
    return r.first()
  }
  async firstOr(f: any): Promise<any> {
    return (await this.first()) ?? f()
  }
  async find(k: any, ...c: any[]): Promise<any> {
    if (k instanceof PArr || k instanceof Collection)
      return this.clone()
        .whereKey(k)
        .get(...c)
    return (this.model ? this.clone().whereKey(k) : this.clone().where('id', '=', k)).first(...c)
  }
  async findOrFail(k: any): Promise<any> {
    return (await this.find(k)) ?? notFound(this.model, k)
  }
  async value(c: any): Promise<any> {
    const r = await this.first(c)
    if (r === null) return null
    const k =
      c instanceof Raw
        ? null
        : s(c)
            .split('.')
            .pop()!
            .split(/\s+as\s+/i)
            .pop()!
    return r instanceof StdClass
      ? ((k ? r.f.get(k) : [...r.f.values()][0]) ?? null)
      : r.getAttribute(k)
  }
  async pluck(v: any, k: any = null): Promise<Collection> {
    const cols = [v, ...(k === null ? [] : [k])]
    const b = this.clone()
    if (!b.c) b.select(...cols)
    const rows = await b.rows()
    const name = (x: any) =>
      s(x)
        .split('.')
        .pop()!
        .split(/\s+as\s+/i)
        .pop()!
    const o = new PArr()
    const M = this.model
    for (const r of rows) {
      let val = v instanceof Raw ? Object.values(r)[0] : r[name(v)]
      if (M && !(v instanceof Raw) && (M.castOf(name(v)) || M.accessor(name(v))))
        val = M.hydrate({ [name(v)]: val }).getAttribute(name(v))
      o.set(k === null ? NEXT : r[name(k)], val)
    }
    return new Collection(o)
  }
  private async one(e0: string): Promise<any> {
    if (this.h.length || this.unions.length) {
      const x = this.sql()
      return (await query(numbered(q(`select ${e0} as aggregate from (${x.t}) as "temp_table"`, ...x.v)), x.v))[0]?.aggregate ?? null
    }
    const b = this.clone()
    b.c = [q(`${e0} as aggregate`)]
    b.dist = false
    b.o = []
    return (await b.rows())[0]?.aggregate ?? null
  }
  async count(c: any = '*'): Promise<number> {
    return num(await this.one(`count(${this.dist && c !== '*' ? 'distinct ' : ''}${wrap(c)})`))
  }
  async sum(c: any): Promise<any> {
    return (await this.one(`sum(${wrap(c)})`)) ?? 0
  }
  async max(c: any): Promise<any> {
    return this.one(`max(${wrap(c)})`)
  }
  async min(c: any): Promise<any> {
    return this.one(`min(${wrap(c)})`)
  }
  async avg(c: any): Promise<any> {
    return this.one(`avg(${wrap(c)})`)
  }
  async exists(): Promise<boolean> {
    const x = this.sql()
    return (await query(numbered(q(`select exists(${x.t}) as "exists"`, ...x.v)), x.v))[0].exists
  }
  async doesntExist(): Promise<boolean> {
    return !(await this.exists())
  }
  async chunk(n: any, f: any): Promise<boolean> {
    for (let p = 1; ; p++) {
      const r = await this.clone().forPage(p, n).get()
      if (r.isEmpty()) break
      if ((await f(r, p)) === false) return false
      if (r.count() < int(n)) break
    }
    return true
  }
  /** ‎chunkById‎: دفعةٌ بعد آخر مفتاحٍ قُرئ، فلا يُتخطّى صفٌّ خرج من الشرط أثناءها */
  async chunkById(n: any, f: any, column: any = 'id'): Promise<boolean> {
    let last: any = null
    for (let p = 1; ; p++) {
      const b = this.clone()
      if (last !== null) b.where(b.qual(column), '>', last)
      b.o = []
      const r = await b.orderBy(b.qual(column)).limit(n).get()
      if (r.isEmpty()) break
      const row = r.last()
      last = row instanceof Model ? row.getAttribute(s(column)) : row[s(column)]
      if ((await f(r, p)) === false) return false
      if (r.count() < int(n)) break
    }
    return true
  }
  /** ‎BuildsQueries::each‎: دفعاتٍ بألفٍ مرتّبةً بالمفتاح إن لم تُرتَّب، و‎false‎ توقف */
  async each(f: any, n: any = 1000): Promise<boolean> {
    const b = this.o.length ? this : this.clone().orderBy(`${this.tbl}.id`)
    return b.chunk(n, async (rows: Collection) => { let i = 0; for (const [, x] of each(rows.a)) if ((await f(x, i++)) === false) return false })
  }
  async cursor(): Promise<Collection> {
    return this.get()
  }
  async lazy(): Promise<Collection> {
    return this.get()
  }
  // ── الكتابة (ما تكتبه مساراتُ الورق نفسها: document_links وسجلّ النشاط وأرشيف المستندات)
  async insertGetId(a: any): Promise<any> {
    const k = [...arr(a)]
    const r = await query(
      numbered(
        q(
          `insert into ${wrap(this.tbl)} (${k.map(([c]) => id(String(c))).join(', ')}) values (${k.map(() => '?').join(', ')}) returning "id"`
        )
      ),
      k.map(([, v]) => v)
    )
    return r[0].id
  }
  async insert(a: any): Promise<boolean> {
    const rows = arr(a)
    for (const r of rows.vals()[0] instanceof PArr ? rows.vals() : [rows]) {
      const k = [...r]
      await exec(
        numbered(
          q(
            `insert into ${wrap(this.tbl)} (${k.map(([c]: any) => id(String(c))).join(', ')}) values (${k.map(() => '?').join(', ')})`
          )
        ),
        k.map(([, v]: any) => v)
      )
    }
    return true
  }
  /** ‎insert … on conflict do nothing‎ — يعيد ما أُدرج */
  async insertOrIgnore(a: any): Promise<number> {
    const rows = arr(a)
    if (!rows.vals().length) return 0
    let n = 0
    for (const r of rows.vals()[0] instanceof PArr ? rows.vals() : [rows]) {
      const k = [...r]
      n += await exec(numbered(q(`insert into ${wrap(this.tbl)} (${k.map(([c]: any) => id(String(c))).join(', ')}) values (${k.map(() => '?').join(', ')}) on conflict do nothing`)), k.map(([, v]: any) => v))
    }
    return n
  }
  async increment(c: any, by: any = 1, extra: any = null): Promise<number> {
    return this.update(m([s(c), new Raw(`${wrap(c)} + ${numLit(by)}`)], ...arr(extra)))
  }
  async decrement(c: any, by: any = 1, extra: any = null): Promise<number> {
    return this.update(m([s(c), new Raw(`${wrap(c)} - ${numLit(by)}`)], ...arr(extra)))
  }
  fromRaw(x: any, v: any = null): this {
    this.subFrom = q(s(x), ...arr(v).vals())
    return this
  }
  async paginate(per: any = 15): Promise<any> {
    const { Paginator } = await import('./paginator.js')
    return Paginator.of(this, int(per))
  }
  async update(a: any): Promise<number> {
    const k = [...arr(a)]
    if (this.model?.meta.timestamps && this.model.meta.stamps[1] && !arr(a).has('updated_at'))
      k.push(['updated_at', Carbon.now().toDateTimeString()])
    const w = this.join(this.scoped())
    const sets = k.map(([c, v]) =>
      v instanceof Raw ? `${id(String(c))} = ${v.sql}` : `${id(String(c))} = ?`
    )
    return exec(
      numbered(q(`update ${wrap(this.tbl)} set ${sets.join(', ')}${w.t ? ` where ${w.t}` : ''}`)),
      [...k.map(([, v]) => v).filter((v) => !(v instanceof Raw)), ...w.v]
    )
  }
  async delete(): Promise<number> {
    if (this.model?.meta.softDeletes)
      return this.update(m(['deleted_at', Carbon.now().toDateTimeString()]))
    const w = this.join(this.scoped())
    return exec(numbered(q(`delete from ${wrap(this.tbl)}${w.t ? ` where ${w.t}` : ''}`)), w.v)
  }
  async create(a: any = null): Promise<any> {
    const x = new this.model(a)
    await x.save()
    return x
  }
  async firstOrNew(a: any, v: any = null): Promise<any> {
    return (
      (await this.clone().where(a).first()) ??
      new this.model(arr(a).copy() && m(...arr(a), ...arr(v)))
    )
  }
  async firstOrCreate(a: any, v: any = null): Promise<any> {
    return (
      (await this.clone().where(a).first()) ??
      this.create(m(...arr(a), ...arr(typeof v === 'function' ? await v() : v)))
    )
  }
  async updateOrCreate(a: any, v: any = null): Promise<any> {
    const x = await this.firstOrNew(a)
    x.fill(v)
    await x.save()
    return x
  }
}
/** join اسمٌ تأخذه أداةُ التركيب الداخليّة؛ واللفظُ العامّ يمرّ من هنا */
const innerJoin = (Builder.prototype as any).join
;(Builder.prototype as any).join = function (this: Builder, a: any, ...r: any[]) {
  return Array.isArray(a) ? innerJoin.call(this, a) : this.join_(a, r[0], r[1], r[2])
}
class JoinClause extends Builder {
  on(a: any, op?: any, b?: any): this {
    return typeof a === 'function' ? (this as any).nested('and', a) : this.whereColumn(a, op, b)
  }
  orOn(a: any, op?: any, b?: any): this {
    return this.orWhereColumn(a, op, b)
  }
  newQuery() {
    return new JoinClause()
  }
}
const notFound = (M: any, id?: any): never => {
  throw new PhpError(
    'Illuminate\\Database\\Eloquent\\ModelNotFoundException',
    `No query results for model [${M?.fqcn}]${id === undefined ? '.' : ` ${s(id)}`}`
  )
}

// ── العلاقات
let method = ''
const MAKERS = new Set([
  'belongsTo',
  'hasMany',
  'hasOne',
  'belongsToMany',
  'morphTo',
  'morphMany',
  'morphOne',
  'hasManyThrough',
  'hasOneThrough',
])
export const noteMethod = (x: any, n: string) => {
  if (x instanceof Model && !MAKERS.has(n)) method = n
}
export const relationOf = (x: any, n: string): Relation => {
  if (typeof x[n] !== 'function')
    throw new PhpError(
      'Illuminate\\Database\\Eloquent\\RelationNotFoundException',
      `Call to undefined relationship [${n}] on model [${x.constructor.fqcn}].`
    )
  method = n
  const was = bare
  bare = true
  try {
    return x[n]()
  } finally {
    bare = was
  }
}
/** يُبنى بلا قيد الأب (للتحميل المسبق وwhereHas) */
let bare = false
export class Relation extends Builder {
  kind = 'hasMany'
  parent: any
  fk = ''
  lk = ''
  ofMany: string | null = null
  morphType: string | null = null
  pivot: { table: string; fk: string; rk: string; cols: string[] } | null = null
  through: { table: string; k1: string; k2: string } | null = null
  def: any = undefined
  many() {
    return !['belongsTo', 'hasOne', 'morphTo', 'morphOne', 'hasOneThrough'].includes(this.kind)
  }
  withPivot(...c: any[]): this {
    this.pivot!.cols.push(...c.flatMap((x) => (x instanceof PArr ? x.vals() : [x])).map(s))
    return this
  }
  withTimestamps(): this {
    this.stamped = true
    return this.withPivot('created_at', 'updated_at')
  }
  private stamped = false
  /** ‎BelongsToMany::sync‎: يُدرج ما غاب ويحذف ما لم يُذكر، ويحدّث ما بقي إن حملت القائمةُ أعمدةً له (وختمَه معها) */
  async sync(ids: any): Promise<PArr> {
    const { table, fk, rk } = this.pivot!
    const mine = () => new Builder().from(table).where(fk, this.parent.getKey())
    const want = new Map<string, PArr>()
    for (const [k, v] of each(ids instanceof Collection ? ids.a : arr(ids))) want.set(s(v instanceof PArr ? k : v), v instanceof PArr ? v : m())
    const now = Carbon.now().toDateTimeString()
    const had = (await mine().pluck(rk)).a.vals().map(s) as string[]
    const gone = had.filter((x) => !want.has(x))
    if (gone.length) await mine().whereIn(rk, m(...gone.map((x, i) => [i, int(x)] as [any, any]))).delete()
    const attached: number[] = []
    const updated: number[] = []
    for (const [x, extra] of want)
      if (!had.includes(x)) {
        await new Builder().from(table).insert(m([fk, this.parent.getKey()], [rk, int(x)], ...(this.stamped ? ([['created_at', now], ['updated_at', now]] as [any, any][]) : []), ...extra))
        attached.push(int(x))
      } else if ([...extra].length && (await mine().where(rk, int(x)).update(m(...extra, ...(this.stamped ? ([['updated_at', now]] as [any, any][]) : []))))) updated.push(int(x))
    const list = (a: number[]) => m(...a.map((x, i) => [i, x] as [any, any]))
    return m(['attached', list(attached)], ['detached', list(gone.map((x) => int(x)))], ['updated', list(updated)])
  }
  withDefault(x: any = true): this {
    this.def = x
    return this
  }
  latestOfMany(c: any = 'id'): this {
    this.ofMany = s(c)
    return this.orderByDesc(this.qual(c))
  }
  oldestOfMany(c: any = 'id'): this {
    this.ofMany = s(c)
    return this.orderBy(this.qual(c))
  }
  newQuery() {
    return Builder.of(this.model)
  }
  /** مفتاحُ المطابقة في صفّ الهدف، ومفتاحُ الأب */
  keyCol() {
    return this.kind === 'belongsTo'
      ? `${this.tbl}.${this.lk}`
      : this.kind === 'belongsToMany'
        ? `${this.pivot!.table}.${this.pivot!.fk}`
        : this.through
          ? `${this.through.table}.${this.through.k1}`
          : `${this.tbl}.${this.fk}`
  }
  parentKey() {
    return this.kind === 'belongsTo' ? this.fk : this.lk
  }
  sql(): Sql {
    if (this.kind === 'belongsToMany' && !this.c) {
      const b = this.clone()
      b.c = [
        q(`${wrap(this.tbl)}.*`),
        ...[this.pivot!.fk, this.pivot!.rk, ...this.pivot!.cols].map((c) =>
          q(`${wrap(this.pivot!.table)}.${id(c)} as ${id('pivot_' + c)}`)
        ),
      ]
      return b.sql()
    }
    if (this.through && !this.c) {
      const b = this.clone()
      b.c = [
        q(`${wrap(this.tbl)}.*`),
        q(`${wrap(this.through.table + '.' + this.through.k1)} as "laravel_through_key"`),
      ]
      return b.sql()
    }
    return super.sql()
  }
  existence(outer: string): Relation {
    const b = this.clone()
    b.whereColumn(`${outer}.${this.parentKey()}`, '=', this.keyCol())
    b.o = []
    return b as any
  }
  async getResults(): Promise<any> {
    const k = this.parent.raw(this.parentKey())
    if (this.kind === 'morphTo')
      return k == null || !this.parent.raw(this.morphType!)
        ? null
        : Builder.of(classOf(this.parent.raw(this.morphType!))).find(k)
    if (this.many()) return k == null ? new EloquentCollection(new PArr()) : this.get()
    return (
      (k == null ? null : await this.first()) ??
      (this.def ? new this.model(this.def instanceof PArr ? this.def : null) : null)
    )
  }
  async first(...c: any[]): Promise<any> {
    return super.first(...c)
  }
  async create(a: any = null): Promise<any> {
    const x = new this.model(a)
    x.setAttribute(this.fk, this.parent.raw(this.lk))
    if (this.morphType) x.setAttribute(this.morphType, this.parent.getMorphClass())
    await x.save()
    return x
  }
}
async function eagerLoad(ms: any[], eager: Map<string, any>): Promise<void> {
  if (!ms.length) return
  const tops = new Map<string, { f: any; cols: string[] | null; sub: Map<string, any> }>()
  for (const [k, f] of eager) {
    const [path, cols] = k.split(':')
    const [h, ...rest] = path.split('.')
    if (!tops.has(h)) tops.set(h, { f: null, cols: null, sub: new Map() })
    const e0 = tops.get(h)!
    if (rest.length) e0.sub.set(rest.join('.') + (cols ? ':' + cols : ''), f)
    else {
      e0.f = f
      e0.cols = cols ? cols.split(',') : null
    }
  }
  for (const [n, { f, cols, sub }] of tops) {
    const r = relationOf(ms[0], n)
    if (r.kind === 'morphTo') {
      for (const x of ms) {
        const v = await relationOfBound(x, n).getResults()
        if (v && sub.size) await eagerLoad([v], sub)
        x.rel.set(n, v)
      }
      continue
    }
    const ks = [...new Set(ms.map((x) => x.raw(r.parentKey())).filter((x) => x != null))]
    const by = new Map<string, any[]>()
    if (ks.length) {
      r.whereIn(r.keyCol(), m(...ks.sort((a, b) => cmp(a, b)).map((x) => [NEXT, x])))
      if (f) f(r)
      if (cols) r.select(...cols.map((c) => `${r.tbl}.${c}`))
      for (const [k, v] of sub) r.eager.set(k, v)
      // ‎shouldSelect‎: أعمدةُ الوصل تُزاد ولو اختيرت أعمدةٌ بعينها
      if (r.c && r.kind === 'belongsToMany') for (const c of [r.pivot!.fk, r.pivot!.rk, ...r.pivot!.cols]) r.c.push(q(`${wrap(r.pivot!.table)}.${id(c)} as ${id('pivot_' + c)}`))
      if (r.c && r.through) r.c.push(q(`${wrap(r.through.table + '.' + r.through.k1)} as "laravel_through_key"`))
      const got = await r.get()
      const back =
        r.kind === 'belongsTo'
          ? r.lk
          : r.kind === 'belongsToMany'
            ? `pivot_${r.pivot!.fk}`
            : r.through
              ? 'laravel_through_key'
              : r.fk
      for (const x of got.a.vals()) {
        const k = String(r.kind === 'belongsToMany' ? x.pivotRaw[r.pivot!.fk] : x.raw(back))
        ;(by.get(k) ?? by.set(k, []).get(k)!).push(x)
      }
    }
    for (const x of ms) {
      const hit = by.get(String(x.raw(r.parentKey()))) ?? []
      x.rel.set(
        n,
        r.many()
          ? new EloquentCollection(m(...hit.map((y) => [NEXT, y])))
          : (hit[r.kind === 'belongsTo' ? hit.length - 1 : 0] ?? (r.def ? new r.model(null) : null))
      )
    }
  }
}
const relationOfBound = (x: any, n: string): Relation => {
  method = n
  const was = bare
  bare = false
  try {
    return x[n]()
  } finally {
    bare = was
  }
}

export class EloquentCollection extends Collection {
  static phpName = 'EloquentCollection'
  static fqcn = 'Illuminate\\Database\\Eloquent\\Collection'
  protected mk(a: PArr): Collection {
    return a.vals().every((x) => x instanceof Model) ? new EloquentCollection(a) : new Collection(a)
  }
  async load(...x: any[]): Promise<this> {
    await eagerLoad(this.a.vals(), new Map(eagerList(x)))
    return this
  }
  async loadMissing(...x: any[]): Promise<this> {
    for (const [k, f] of eagerList(x)) {
      let ms = this.a.vals()
      const [path, cols] = k.split(':')
      const parts = path.split('.')
      for (const [i, p] of parts.entries()) {
        const need = ms.filter((y) => !y.rel.has(p))
        if (need.length)
          await eagerLoad(
            need,
            new Map([
              [
                p + (cols && i === parts.length - 1 ? ':' + cols : ''),
                i === parts.length - 1 ? f : null,
              ],
            ])
          )
        ms = ms.flatMap((y) => {
          const v = y.rel.get(p)
          return v instanceof Collection ? v.a.vals() : v ? [v] : []
        })
      }
    }
    return this
  }
  find(k: any, d: any = null) {
    return this.a.vals().find((x) => eq(x.getKey(), k)) ?? d
  }
  modelKeys() {
    return m(...this.a.vals().map((x) => [NEXT, x.getKey()]))
  }
  toArray() {
    return m(...[...this.a].map(([k, v]) => [k, v.toArray()]))
  }
  jsonable() {
    return this.toArray()
  }
}

// ── النموذج
const BASE = new Set([
  'getKey',
  'save',
  'delete',
  'update',
  'load',
  'fresh',
  'fill',
  'exists',
  'raw',
  'rel',
  'attributes',
])
export class Model {
  static fqcn = 'Illuminate\\Database\\Eloquent\\Model'
  static meta: any
  static globalScopes: Record<string, any> | null = null
  attributes: Record<string, any> = {}
  original: Record<string, any> = {}
  rel = new Map<string, any>()
  exists = false
  wasRecentlyCreated = false
  pivotRaw: Record<string, any> = {}
  constructor(a: any = null) {
    const d = (this.constructor as any).meta.defaults ?? {}
    for (const k of Object.keys(d)) this.attributes[k] = d[k]
    if (a !== null) this.fill(a)
  }
  static query(): any {
    return Builder.of(this)
  }
  static hydrate(r: Record<string, any>): any {
    const x = new (this as any)()
    x.attributes = {}
    for (const k of Object.keys(r))
      if (k.startsWith('pivot_')) x.pivotRaw[k.slice(6)] = r[k]
      else x.attributes[k] = r[k]
    if (Object.keys(x.pivotRaw).length) x.rel.set('pivot', StdClass.of(x.pivotRaw))
    x.original = { ...x.attributes }
    x.exists = true
    return x
  }
  static castOf(k: string): string | null {
    return (
      this.meta.casts[k] ??
      (this.meta.timestamps && (k === 'created_at' || k === 'updated_at') ? 'datetime' : null)
    )
  }
  static accessor(k: string): any {
    const n = `get${studly(k)}Attribute`
    const f = (this.prototype as any)[n]
    return typeof f === 'function' ? f : null
  }
  fill(a: any): this {
    const f = (this.constructor as any).meta.fillable as string[]
    for (const [k, v] of each(a instanceof Collection ? a.a : arr(a)))
      if (!f.length || f.includes(String(k))) this.setAttribute(String(k), v)
    return this
  }
  forceFill(a: any): this {
    for (const [k, v] of each(arr(a))) this.setAttribute(String(k), v)
    return this
  }
  setRawAttributes(a: any, sync: any = false): this {
    this.attributes = Object.fromEntries([...arr(a)].map(([k, v]) => [String(k), v]))
    if (sync) this.original = { ...this.attributes }
    return this
  }
  raw(k: string): any {
    return this.attributes[k] ?? null
  }
  getRawOriginal(k: any = null): any {
    return this.original[s(k)] ?? null
  }
  getOriginal(k: any): any {
    const x = (this.constructor as any).hydrate(this.original)
    return x.getAttribute(s(k))
  }
  getAttributes() {
    return m(...Object.entries(this.attributes))
  }
  isDirty(...ks: any[]): boolean {
    const d = this.dirty()
    return ks.length ? ks.some((k) => s(k) in d) : Object.keys(d).length > 0
  }
  /** ‎originalIsEquivalent‎ */
  private equivalent(k: string): boolean {
    if (!(k in this.original)) return false
    const a = this.attributes[k] ?? null
    const o = this.original[k] ?? null
    if (a === o) return true
    if (a === null || o === null) return false
    const c = ((this.constructor as any).castOf(k) ?? '') as string
    const kind = c.split(':')[0]
    if (/^(date|datetime|custom_datetime|immutable_)/.test(kind)) return Carbon.parse(a).toDateTimeString() === Carbon.parse(o).toDateTimeString()
    if (/^(real|float|double)$/.test(kind)) return Math.abs(num(a) - num(o)) < Number.EPSILON * 4
    if (/^(array|json|object|collection)$/.test(kind)) return same(json_decode(a, true), json_decode(o, true))
    if (kind) return same(this.cast(k, a), this.cast(k, o))
    return NUMERIC.test(s(a)) && NUMERIC.test(s(o)) && typeof a !== 'boolean' && typeof o !== 'boolean' && s(a) === s(o)
  }
  private dirty(): Record<string, any> {
    const o: Record<string, any> = {}
    for (const k of Object.keys(this.attributes)) if (!this.equivalent(k)) o[k] = this.attributes[k]
    return o
  }
  changes: Record<string, any> = {}
  wasChanged(...ks: any[]): boolean {
    return ks.length ? ks.some((k) => s(k) in this.changes) : Object.keys(this.changes).length > 0
  }
  getChanges() {
    return m(...Object.entries(this.changes))
  }
  getAttribute(k: string): any {
    const C = this.constructor as any
    if (k === 'exists') return this.exists
    if (k === 'wasRecentlyCreated') return this.wasRecentlyCreated
    const acc = C.accessor(k)
    if (acc) return acc.call(this, this.attributes[k] ?? null)
    if (k in this.attributes || C.castOf(k)) return this.cast(k, this.attributes[k] ?? null)
    if (this.rel.has(k)) return this.rel.get(k)
    if (BASE.has(k) || typeof (this as any)[k] !== 'function') return null
    const r = relationOfBound(this, k)
    if (!((r as any) instanceof Relation))
      return r && typeof r === 'object' && 'get' in (r as any) && !((r as any) instanceof Builder)
        ? (r as any).get(this.attributes[k] ?? null, m(...Object.entries(this.attributes)))
        : null
    return r.getResults().then((v) => {
      this.rel.set(k, v)
      return v
    })
  }
  private cast(k: string, v: any): any {
    const c = (this.constructor as any).castOf(k)
    if (!c || v === null) return v
    const [kind, arg] = [c.split(':')[0], c.slice(c.indexOf(':') + 1)]
    switch (kind) {
      case 'int':
      case 'integer':
        return int(v)
      case 'float':
      case 'double':
      case 'real':
        return num(v)
      case 'string':
        return s(v)
      case 'bool':
      case 'boolean':
        return t(v)
      case 'decimal':
        return decimal(s(v), int(arg))
      case 'App\\Casts\\PermissionList': // قائمةٌ رمّزتها استعادةٌ قديمةٌ مرّتين تُقرأ كما هي
        return json_decode(JSON.stringify(permissionList(v)), true)
      case 'array':
      case 'json':
        return typeof v === 'string' ? json_decode(v, true) : v
      case 'object':
        return json_decode(v, false)
      case 'collection':
        return new Collection(arr(json_decode(v, true)))
      case 'date':
        return Carbon.parse(v).startOfDay()
      case 'datetime':
      case 'custom_datetime':
        return Carbon.parse(v)
      case 'immutable_date':
        return Carbon.parse(v).startOfDay().toImmutable()
      case 'immutable_datetime':
        return Carbon.parse(v).toImmutable()
      case 'timestamp':
        return Carbon.parse(v).getTimestamp()
      case 'hashed':
        return v
      case 'encrypted':
        return arg === c ? decrypt(v) : json_decode(decrypt(v), true)
    }
    const E = REG.get(c)
    if (E?.from) return E.from(v)
    throw new Error(`C15: cast ${c} (${k})`)
  }
  setAttribute(k: string, v: any): this {
    const c = ((this.constructor as any).castOf(k) ?? '').split(':')[0]
    this.unhashed?.delete(k)
    const mu = (this as any)[`set${studly(k)}Attribute`]
    if (typeof mu === 'function') {
      mu.call(this, v)
      return this
    }
    if (c === 'App\\Casts\\PermissionList') { const list = permissionList(v instanceof PArr ? json_encode(v) : v); v = list === null ? null : JSON.stringify(list) }
    else if (v !== null && ['array', 'json', 'object', 'collection'].includes(c))
      v = json_encode(v instanceof Collection ? v.a : v)
    else if (v !== null && v !== undefined && c === 'encrypted') v = encrypt(v instanceof PArr ? json_encode(v) : s(v))
    else if (v !== null && v !== undefined && c === 'hashed' && !/^\$2[aby]\$\d\d\$.{53}$/.test(s(v))) {
      // ‎Hash::make‎ يأخذ مئاتِ الأجزاء من الثانية فيُؤجَّل إلى الحفظ؛ والنصُّ لا يدخل الصفَّ بحال: إلى أن يُبصَم قيمتُه لا تفتح شيئًا
      ;(this.unhashed ??= new Map()).set(k, s(v))
      v = '!'
    } else if (v !== null && /^(date|datetime|immutable_date|immutable_datetime)$/.test(c))
      v = Carbon.parse(v).toDateTimeString()
    else if (v instanceof Carbon) v = v.toDateTimeString()
    this.attributes[k] = v ?? null
    return this
  }
  offsetGet(k: any) {
    return this.getAttribute(s(k))
  }
  offsetSet(k: any, v: any) {
    this.setAttribute(s(k), v)
  }
  /** ‎SoftDeletes::trashed‎ */
  trashed() {
    return this.getAttribute('deleted_at') != null
  }
  async restore(): Promise<boolean> {
    this.setAttribute('deleted_at', null)
    return this.save()
  }
  /** ‎Authenticatable‎: البصمةُ المحفوظة */
  getAuthPassword() {
    return this.getAttribute('password')
  }
  getKey() {
    return this.getAttribute((this.constructor as any).meta.key)
  }
  getConnection() {
    return DB
  }
  getKeyName() {
    return (this.constructor as any).meta.key
  }
  getTable() {
    return (this.constructor as any).meta.table
  }
  getMorphClass() {
    return (this.constructor as any).meta.morph
  }
  relationLoaded(k: any) {
    return this.rel.has(s(k))
  }
  setRelation(k: any, v: any) {
    this.rel.set(s(k), v ?? null)
    return this
  }
  unsetRelation(k: any) {
    this.rel.delete(s(k))
    return this
  }
  getRelation(k: any) {
    return this.rel.get(s(k)) ?? null
  }
  getRelations() {
    return m(...this.rel)
  }
  is(o: any) {
    return o instanceof Model && eq(this.getKey(), o.getKey()) && o.getTable() === this.getTable()
  }
  only(...k: any[]) {
    return m(
      ...(k[0] instanceof PArr ? k[0].vals() : k).map((x: any) => [x, this.getAttribute(s(x))])
    )
  }
  toArray(): PArr {
    const o = new PArr()
    const C = this.constructor as any
    for (const k of Object.keys(this.attributes)) {
      let v = this.getAttribute(k)
      if (v instanceof Carbon) {
        const c = C.castOf(k) ?? ''
        v = /^(date|datetime|immutable_\w+):/.test(c)
          ? v.format(c.slice(c.indexOf(':') + 1))
          : v.toJSON()
      }
      o.set(k, v)
    }
    for (const [k, v] of this.rel)
      o.set(snake(k), typeof v?.toArray === 'function' ? v.toArray() : v)
    return o
  }
  toArr() {
    return this.toArray()
  }
  newQuery() {
    return Builder.of(this.constructor)
  }
  async load(...x: any[]) {
    await eagerLoad([this], new Map(eagerList(x)))
    return this
  }
  async loadMissing(...x: any[]) {
    await new EloquentCollection(m([0, this])).loadMissing(...x)
    return this
  }
  async fresh(...x: any[]) {
    return this.exists
      ? this.newQuery()
          .withTrashed()
          .with(...x)
          .find(this.getKey())
      : null
  }
  async refresh() {
    const f = await this.fresh()
    this.attributes = f.attributes
    this.original = f.original
    this.rel.clear()
    return this
  }
  replicate() {
    const x = new (this.constructor as any)()
    x.attributes = { ...this.attributes }
    for (const k of ['id', 'created_at', 'updated_at']) delete x.attributes[k]
    return x
  }
  __clone() {
    const x = Object.assign(Object.create(Object.getPrototypeOf(this)), this)
    x.attributes = { ...this.attributes }
    x.rel = new Map(this.rel)
    return x
  }
  /** ‎Model::save‎ بأحداثه وبترتيبها */
  private unhashed: Map<string, string> | null = null
  async save(): Promise<boolean> {
    for (const [k, plain] of this.unhashed ?? []) this.attributes[k] = await hashPassword(plain)
    this.unhashed = null
    if (!(await fire(this, 'saving'))) return false
    const C = this.constructor as any
    const M = C.meta
    const stamp = Carbon.now().toDateTimeString()
    if (this.exists) {
      if (Object.keys(this.dirty()).length) {
        if (!(await fire(this, 'updating'))) return false
        if (M.timestamps && M.stamps[1] && !('updated_at' in this.dirty())) this.attributes.updated_at = stamp
        const d = this.dirty()
        const k = Object.keys(d)
        if (k.length) {
          await exec(
            numbered(q(`update ${wrap(M.table)} set ${k.map((c) => `${id(c)} = ?`).join(', ')} where ${id(M.key)} = ?`)),
            [...k.map((c) => d[c]), this.original[M.key] ?? this.attributes[M.key]]
          )
          this.changes = d
          await fire(this, 'updated')
        }
      }
    } else {
      if (!(await fire(this, 'creating'))) return false
      if (M.timestamps) {
        if (M.stamps[1]) this.attributes.updated_at ??= stamp
        if (M.stamps[0]) this.attributes.created_at ??= stamp
      }
      const k = Object.keys(this.attributes)
      const r = await query(
        numbered(
          q(`insert into ${wrap(M.table)} (${k.map(id).join(', ')}) values (${k.map(() => '?').join(', ')})${M.incrementing ? ` returning ${id(M.key)}` : ''}`)
        ),
        k.map((c) => this.attributes[c])
      )
      if (M.incrementing) this.attributes[M.key] = r[0][M.key]
      this.exists = true
      this.wasRecentlyCreated = true
      await fire(this, 'created')
    }
    await fire(this, 'saved')
    this.original = { ...this.attributes }
    return true
  }
  async update(a: any): Promise<boolean> {
    this.fill(a)
    return this.save()
  }
  private async step(c: string, by: number, extra: any): Promise<any> {
    if (!this.exists) return this.newQueryWithoutScopes().increment(c, by, extra)
    this.setAttribute(c, num(this.getAttribute(c)) + by)
    this.forceFill(extra)
    if (!(await fire(this, 'updating'))) return false
    const n = await this.newQueryWithoutScopes().whereKey(this.getKey()).increment(c, by, extra)
    this.changes = this.dirty()
    await fire(this, 'updated')
    this.original[c] = this.attributes[c]
    return n
  }
  async increment(c: any, by: any = 1, extra: any = null) {
    return this.step(s(c), num(by), extra)
  }
  async decrement(c: any, by: any = 1, extra: any = null) {
    return this.step(s(c), -num(by), extra)
  }
  newQueryWithoutScopes() {
    return Builder.of(this.constructor).withoutGlobalScopes()
  }
  syncOriginalAttribute(k: any) {
    return this.syncOriginalAttributes(k)
  }
  getDirty() {
    return m(...Object.entries(this.dirty()))
  }
  syncOriginalAttributes(x: any) {
    for (const k of arr(x).vals()) this.original[s(k)] = this.attributes[s(k)] ?? null
    return this
  }
  async delete(): Promise<boolean> {
    if (!(await fire(this, 'deleting'))) return false
    await this.newQuery().whereKey(this.getKey()).delete()
    this.exists = false
    await fire(this, 'deleted')
    return true
  }
  // ── صانعاتُ العلاقات
  private mkRel(kind: string, c: any): Relation {
    const M = classOf(c)
    const r = new Relation()
    r.model = M
    r.tbl = M.meta.table
    r.kind = kind
    r.parent = this
    for (const x of M.meta.with ?? []) r.eager.set(x, null)
    return r
  }
  private seal(r: Relation, col = r.keyCol(), v: any = undefined): Relation {
    if (!bare) {
      r.where(col, '=', v === undefined ? this.raw(r.parentKey()) : v)
      if (r.kind !== 'belongsTo' && !r.pivot) r.whereNotNull(col)
    }
    return r
  }
  belongsTo(c: any, fk: any = null, ok: any = null): Relation {
    const r = this.mkRel('belongsTo', c)
    r.fk = fk ?? `${snake(method)}_${r.model.meta.key}`
    r.lk = ok ?? r.model.meta.key
    return this.seal(r)
  }
  hasMany(c: any, fk: any = null, lk: any = null): Relation {
    const r = this.mkRel('hasMany', c)
    r.fk = fk ?? (this.constructor as any).meta.foreign
    r.lk = lk ?? this.getKeyName()
    return this.seal(r)
  }
  hasOne(c: any, fk: any = null, lk: any = null): Relation {
    const r = this.hasMany(c, fk, lk)
    r.kind = 'hasOne'
    return r
  }
  morphMany(c: any, name: any, _t: any = null, _i: any = null): Relation {
    const r = this.mkRel('morphMany', c)
    r.fk = `${s(name)}_id`
    r.lk = this.getKeyName()
    r.morphType = `${s(name)}_type`
    r.where(`${r.tbl}.${r.morphType}`, '=', this.getMorphClass())
    return this.seal(r)
  }
  morphOne(c: any, name: any): Relation {
    const r = this.morphMany(c, name)
    r.kind = 'morphOne'
    return r
  }
  morphTo(name: any = null): Relation {
    const n = name === null ? snake(method) : s(name)
    const r = new Relation()
    r.kind = 'morphTo'
    r.parent = this
    r.fk = r.lk = `${n}_id`
    r.morphType = `${n}_type`
    return r
  }
  belongsToMany(c: any, table: any = null, fk: any = null, rk: any = null): Relation {
    const r = this.mkRel('belongsToMany', c)
    const me = snake((this.constructor as any).fqcn.split('\\').pop())
    const it = snake(r.model.fqcn.split('\\').pop())
    r.lk = this.getKeyName()
    r.pivot = {
      table: table ?? [me, it].sort().join('_'),
      fk: fk ?? (this.constructor as any).meta.foreign,
      rk: rk ?? r.model.meta.foreign,
      cols: [],
    }
    r.join_(r.pivot.table, `${r.tbl}.${r.model.meta.key}`, '=', `${r.pivot.table}.${r.pivot.rk}`)
    return this.seal(r)
  }
  hasManyThrough(
    c: any,
    th: any,
    k1: any = null,
    k2: any = null,
    lk: any = null,
    lk2: any = null
  ): Relation {
    const r = this.mkRel('hasManyThrough', c)
    const T = classOf(th)
    r.lk = lk ?? this.getKeyName()
    r.through = {
      table: T.meta.table,
      k1: k1 ?? (this.constructor as any).meta.foreign,
      k2: k2 ?? T.meta.foreign,
    }
    r.join_(T.meta.table, `${T.meta.table}.${lk2 ?? T.meta.key}`, '=', `${r.tbl}.${r.through.k2}`)
    return this.seal(r)
  }
  dig(k: any) {
    return dig(this, k)
  }
}
/** decimal:n — تقريبُ النصّ نصفًا بعيدًا عن الصفر (BigDecimal HALF_UP) */
export function decimal(v: string, n: number): string {
  const r = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(v.trim())
  if (!r) return roundN(num(v), n).toFixed(n)
  let [, sg, w, f = ''] = r
  w = w.replace(/^0+(?=\d)/, '') || '0'
  let d = BigInt(w + f.slice(0, n).padEnd(n, '0'))
  if ((f[n] ?? '0') >= '5') d += 1n
  const x = d.toString().padStart(n + 1, '0')
  return (sg === '-' && d !== 0n ? '-' : '') + (n ? `${x.slice(0, -n)}.${x.slice(-n)}` : x)
}
export const DB = {
  table: (x: any) => Builder.table(x),
  query: () => new Builder(),
  raw: (x: any) => new Raw(s(x)),
  select: async (x: any, v: any = null) =>
    m(...(await query(numbered(q(s(x))), arr(v).vals())).map((r) => [NEXT, StdClass.of(r)])),
  selectOne: async (x: any, v: any = null) => {
    const r = await query(numbered(q(s(x))), arr(v).vals())
    return r[0] ? StdClass.of(r[0]) : null
  },
  scalar: async (x: any, v: any = null) =>
    Object.values((await query(numbered(q(s(x))), arr(v).vals()))[0] ?? {})[0] ?? null,
  statement: async (x: any, v: any = null) => {
    await exec(numbered(q(s(x))), arr(v).vals())
    return true
  },
  /** معاملةٌ على وصلةٍ واحدة؛ والمتداخلةُ نقطةُ حفظ */
  transaction: async (f: any, _attempts: any = 1): Promise<any> => {
    const c = ctx()
    if (c.tx) {
      const n = `c15_${++sp}`
      const held = c.after!.length
      await exec(`savepoint ${n}`)
      try {
        const r = await f()
        await exec(`release savepoint ${n}`)
        return r
      } catch (e) {
        await exec(`rollback to savepoint ${n}`)
        c.after!.length = held
        throw e
      }
    }
    const pool = c.db as any
    const client = await pool.connect()
    c.db = client
    c.tx = true
    c.after = []
    let r: any
    try {
      await exec('begin')
      r = await f()
      await exec('commit')
    } catch (e) {
      await exec('rollback')
      throw e
    } finally {
      c.db = pool
      c.tx = false
      client.release()
    }
    for (const g of c.after.splice(0)) await g()
    return r
  },
  transactionLevel: () => (ctx().tx ? 1 : 0),
  /** بعد التثبيت الأخير، أو الآن إن لم تكن معاملة؛ وما تراجعت نقطتُه لا يقع */
  afterCommit: async (f: any): Promise<any> => void (ctx().tx ? ctx().after!.push(f) : await f()),
  getDriverName: () => 'pgsql',
  getName: () => 'pgsql',
  getDatabaseName: () => '',
  connection: (_: any = null): any => DB,
}
let sp = 0
export { run, cp }
