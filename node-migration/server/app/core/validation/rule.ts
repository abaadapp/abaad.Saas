/** C1 — ‎Illuminate\Validation\Rule‎: القواعد التي تُكتب كائنات. تُقرأ في المتحكّم كما تُقرأ في Laravel */
import type { Validator } from './validator.js'
import type { PhpValue } from './php.js'

export type Fail = (message: string) => void
export type ClosureRule = (
  attribute: string,
  value: any,
  fail: Fail,
  validator: Validator
) => void | Promise<void>
export type RuleItem = string | null | undefined | ClosureRule | RuleObject | DbRule | Conditional
export type RuleSpec = RuleItem | RuleItem[]
export type Rules = Record<string, RuleSpec> | Array<[string, RuleSpec]> | Map<string, RuleSpec>

/** صنف قاعدةٍ مخصّصة (Contracts\Validation\ValidationRule). `php` اسمُ الصنف في Laravel: به تُبحث رسالته المخصّصة */
export abstract class RuleObject {
  abstract readonly php: string
  readonly implicit: boolean = false
  abstract validate(
    attribute: string,
    value: PhpValue,
    fail: Fail,
    validator: Validator
  ): void | Promise<void>
}
/** شرطٌ في استعلام exists/unique كما يكتبه إغلاق where(fn ($q) => …) */
export type Where =
  | { t: 'basic'; c: string; o: string; v: unknown; b: 'and' | 'or' }
  | { t: 'null' | 'notnull'; c: string; b: 'and' | 'or' }
  | { t: 'in' | 'notin'; c: string; v: unknown[]; b: 'and' | 'or' }
  | { t: 'nested'; w: Where[]; b: 'and' | 'or' }
/** ما يُحتاج من Query\Builder داخل ذلك الإغلاق */
export class WhereQuery {
  readonly wheres: Where[] = []
  private add(
    b: 'and' | 'or',
    col: string | ((q: WhereQuery) => void),
    a?: unknown,
    v?: unknown,
    n = 0
  ): this {
    if (typeof col === 'function') {
      const q = new WhereQuery()
      col(q)
      if (q.wheres.length) this.wheres.push({ t: 'nested', w: q.wheres, b })
      return this
    }
    const [o, val] = n > 2 ? [String(a), v] : ['=', a]
    if (val === null || val === undefined)
      this.wheres.push({ t: o === '=' ? 'null' : 'notnull', c: col, b })
    else this.wheres.push({ t: 'basic', c: col, o, v: val, b })
    return this
  }
  where(...x: [col: string | ((q: WhereQuery) => void), a?: unknown, v?: unknown]) {
    return this.add('and', x[0], x[1], x[2], x.length)
  }
  orWhere(...x: [col: string | ((q: WhereQuery) => void), a?: unknown, v?: unknown]) {
    return this.add('or', x[0], x[1], x[2], x.length)
  }
  whereNull(c: string) {
    this.wheres.push({ t: 'null', c, b: 'and' })
    return this
  }
  orWhereNull(c: string) {
    this.wheres.push({ t: 'null', c, b: 'or' })
    return this
  }
  whereNotNull(c: string) {
    this.wheres.push({ t: 'notnull', c, b: 'and' })
    return this
  }
  whereIn(c: string, v: unknown[]) {
    this.wheres.push({ t: 'in', c, v, b: 'and' })
    return this
  }
  whereNotIn(c: string, v: unknown[]) {
    this.wheres.push({ t: 'notin', c, v, b: 'and' })
    return this
  }
}
const text = (v: unknown) => (v === true ? '1' : v === false ? '' : String(v))
/** Rule::exists / Rule::unique — تُسلسَل نصًّا كما في Laravel، والإغلاقات تبقى معها */
export class DbRule {
  private wheres: Array<[string, string]> = []
  readonly using: Where[][] = []
  private ignored: unknown = null
  private idColumn = 'id'
  constructor(
    readonly kind: 'exists' | 'unique',
    private readonly table: string,
    private readonly column = 'NULL'
  ) {}
  where(column: string | ((q: WhereQuery) => void), value?: unknown): this {
    if (typeof column === 'function') {
      const q = new WhereQuery()
      column(q)
      this.using.push(q.wheres)
      return this
    }
    if (Array.isArray(value)) return this.whereIn(column, value)
    this.wheres.push([column, value === null || value === undefined ? 'NULL' : text(value)])
    return this
  }
  whereNot(column: string, value: unknown): this {
    return Array.isArray(value)
      ? this.whereNotIn(column, value)
      : this.where(column, `!${text(value)}`)
  }
  whereNull(column: string) {
    return this.where(column, 'NULL')
  }
  whereNotNull(column: string) {
    return this.where(column, 'NOT_NULL')
  }
  whereIn(column: string, values: unknown[]) {
    return this.where((q) => q.whereIn(column, values))
  }
  whereNotIn(column: string, values: unknown[]) {
    return this.where((q) => q.whereNotIn(column, values))
  }
  withoutTrashed(column = 'deleted_at') {
    return this.whereNull(column)
  }
  onlyTrashed(column = 'deleted_at') {
    return this.whereNotNull(column)
  }
  ignore(id: unknown, idColumn = 'id'): this {
    this.ignored = id
    this.idColumn = idColumn
    return this
  }
  /** قاعدةٌ من نصّها الجاهز ومعها شروط إغلاقاتها (ما يولَّد من الجرد) */
  static raw(source: string, using: Where[][]): DbRule {
    const r = new DbRule(source.startsWith('unique') ? 'unique' : 'exists', '')
    r.using.push(...using)
    r.toString = () => source
    return r
  }
  toString(): string {
    const w = this.wheres.map(([c, v]) => `${c},"${v.replaceAll('"', '""')}"`).join(',')
    // ‎$this->ignore ? …‎ : الصفر والفراغ «لا شيء» كما في PHP
    const ig =
      this.ignored === null ||
      this.ignored === undefined ||
      this.ignored === false ||
      this.ignored === 0 ||
      this.ignored === '' ||
      this.ignored === '0'
        ? 'NULL'
        : `"${text(this.ignored)
            .replace(/[\\'"]/g, '\\$&')
            .replaceAll('\0', '\\0')}"`
    return (
      this.kind === 'unique'
        ? `unique:${this.table},${this.column},${ig},${this.idColumn},${w}`
        : `exists:${this.table},${this.column},${w}`
    ).replace(/,+$/, '')
  }
}
export class Conditional {
  constructor(
    readonly condition: boolean | ((data: any) => boolean),
    readonly rules: RuleSpec,
    readonly otherwise: RuleSpec = []
  ) {}
}
const quoted = (name: string, values: Iterable<unknown>) =>
  `${name}:${[...values].map((v) => `"${text(v ?? '').replaceAll('"', '""')}"`).join(',')}`
export const Rule = {
  exists: (table: string, column?: string) => new DbRule('exists', table, column),
  unique: (table: string, column?: string) => new DbRule('unique', table, column),
  in: (values: Iterable<unknown>) => quoted('in', values),
  notIn: (values: Iterable<unknown>) => quoted('not_in', values),
  when: (condition: boolean | ((data: any) => boolean), rules: RuleSpec, otherwise?: RuleSpec) =>
    new Conditional(condition, rules, otherwise),
  requiredIf: (condition: boolean | (() => boolean)) =>
    (typeof condition === 'function' ? condition() : condition) ? 'required' : '',
}
