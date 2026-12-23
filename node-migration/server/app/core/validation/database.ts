/** C1 — ‎DatabasePresenceVerifier‎: استعلاما exists/unique كما يبنيهما Laravel على PostgreSQL، بارتباطات نصّيّة كما يرسلها PDO */
import { PhpError, isArr, isObj, str, type PhpValue } from './php.js'
import type { Where } from './rule.js'

/** pg.Pool أو PoolClient (داخل معاملة المتحكّم) */
export type DbClient = { query(sql: string, params?: any[]): Promise<{ rows: any[] }> }
const wrap = (column: string) =>
  column
    .split('.')
    .map((part) => `"${part.replaceAll('"', '""')}"`)
    .join('.')
/** ما يربطه Laravel: ‎bool⇒int‎، والباقي نصّ */
const bind = (v: any): string | null =>
  v === null ? null : typeof v === 'boolean' ? (v ? '1' : '0') : str(v)
class Sql {
  readonly params: Array<string | null> = []
  readonly parts: string[] = []
  p(v: any) {
    this.params.push(bind(v))
    return `$${this.params.length}`
  }
  add(b: 'and' | 'or', s: string) {
    this.parts.push(this.parts.length ? `${b} ${s}` : s)
  }
  /** where(col, op, value): القيمة المصفوفة يؤخذ أوّل عناصرها، وnull تصير is null */
  cmp(col: string, op: string, v: PhpValue, b: 'and' | 'or' = 'and') {
    // head(Arr::flatten($value)): أوّل ورقة، وfalse لمصفوفةٍ بلا أوراق
    const leaves = (x: PhpValue): PhpValue[] => (isArr(x) ? x.values().flatMap(leaves) : [x])
    const first = (x: PhpValue): PhpValue =>
      isArr(x) ? (leaves(x)[0] ?? (leaves(x).length ? null : false)) : x
    if (isObj(v)) v = (v as any).phpString?.() ?? v
    if (v === null) return this.add(b, `${wrap(col)} is ${op === '=' ? '' : 'not '}null`)
    this.add(b, `${wrap(col)} ${op} ${this.p(first(v))}`)
  }
  extra(list: Array<[string, string]>, using: Where[][]) {
    for (const [k, v] of list) {
      if (v === 'NULL') this.add('and', `${wrap(k)} is null`)
      else if (v === 'NOT_NULL') this.add('and', `${wrap(k)} is not null`)
      else if (v.startsWith('!')) this.cmp(k, '!=', [...v].slice(1).join(''))
      else this.cmp(k, '=', v)
    }
    for (const w of using) if (w.length) this.add('and', this.nested(w))
  }
  private nested(ws: Where[]): string {
    return (
      '(' +
      ws
        .map((w, i) => {
          const lead = i ? `${w.b} ` : ''
          switch (w.t) {
            case 'null':
              return `${lead}${wrap(w.c)} is null`
            case 'notnull':
              return `${lead}${wrap(w.c)} is not null`
            case 'in':
              return (
                lead +
                (w.v.length ? `${wrap(w.c)} in (${w.v.map((x) => this.p(x)).join(', ')})` : '0 = 1')
              )
            case 'notin':
              return (
                lead +
                (w.v.length
                  ? `${wrap(w.c)} not in (${w.v.map((x) => this.p(x)).join(', ')})`
                  : '1 = 1')
              )
            case 'nested':
              return lead + this.nested(w.w)
            case 'basic': {
              if (!/^(=|<|>|<=|>=|<>|!=|like|ilike)$/i.test(w.o))
                throw new Error(`where operator ${w.o}`)
              return `${lead}${wrap(w.c)} ${w.o} ${this.p(w.v)}`
            }
          }
        })
        .join(' ') +
      ')'
    )
  }
}
export async function getCount(
  db: DbClient,
  table: string,
  column: string,
  value: PhpValue,
  excludeId: string | null,
  idColumn: string | null,
  extra: Array<[string, string]>,
  using: Where[][]
): Promise<number> {
  const q = new Sql()
  q.cmp(column, '=', value)
  if (excludeId !== null) q.cmp(idColumn || 'id', '<>', excludeId)
  q.extra(extra, using)
  const { rows } = await db.query(
    `select count(*) as aggregate from ${wrap(table)} where ${q.parts.join(' ')}`,
    q.params
  )
  return Number(rows[0].aggregate)
}
export async function getMultiCount(
  db: DbClient,
  table: string,
  column: string,
  values: PhpValue[],
  extra: Array<[string, string]>,
  using: Where[][]
): Promise<number> {
  // Laravel يقارن العدد بعد تسطيح مستوًى واحد: [['a']] تمرّ، ثمّ تُسطَّح عند الربط
  const flat = (v: PhpValue): PhpValue[] => (isArr(v) ? v.values().flatMap(flat) : [v])
  if (values.flatMap((v) => (isArr(v) ? v.values() : [v])).length !== values.length)
    throw new PhpError(
      'InvalidArgumentException',
      'Nested arrays may not be passed to whereIn method.'
    )
  const q = new Sql()
  q.add(
    'and',
    values.length
      ? `${wrap(column)} in (${values
          .flatMap(flat)
          .map((v) => q.p(v))
          .join(', ')})`
      : '0 = 1'
  )
  q.extra(extra, using)
  const { rows } = await db.query(
    `select count(distinct ${wrap(column)}) as aggregate from ${wrap(table)} where ${q.parts.join(' ')}`,
    q.params
  )
  return Number(rows[0].aggregate)
}
