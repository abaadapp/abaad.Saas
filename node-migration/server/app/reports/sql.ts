/**
 * C2 — طبقة الاستعلام لخدمات التقارير: قطع SQL قابلة للتركيب بمعاملات مرقّمة، وقراءةٌ بالأنواع كما يعطيها PDO
 * (العشريّ والتاريخ نصٌّ، والصحيح عدد، والمنطقيّ منطقيّ) — لا تحويل تواريخ إلى Date يمرّ بمنطقة العمليّة الزمنيّة.
 */
import type { Pool, PoolClient } from 'pg'

export class Frag {
  readonly text: readonly string[]
  readonly vals: readonly unknown[]
  constructor(text: readonly string[], vals: readonly unknown[]) {
    this.text = text
    this.vals = vals
  }
}
export const raw = (t: string) => new Frag([t], [])
export const NONE = raw('')
export function sql(text: TemplateStringsArray, ...vals: unknown[]): Frag {
  return new Frag(text, vals)
}
/** شرطٌ يُضاف متى صحّ */
export const when = (on: unknown, f: () => Frag): Frag => (on ? f() : NONE)
/**
 * قائمةٌ في ‎in (…)‎، مسطّحةً: المتداخلةُ عمقُها عددُ عناصرها فيطفح مكدسُ compile في متجرٍ له آلافُ الطلبات.
 * وما جاوز الألفَ من أعدادٍ صحيحة يُكتب في النصّ كما تفعل ‎whereIntegerInRaw‎ في Laravel: PostgreSQL يقبل 65,535 معاملًا لا غير.
 */
export const list = (vals: readonly unknown[]): Frag => {
  if (!vals.length) return NONE
  if (vals.length > 1000 && vals.every((v) => Number.isSafeInteger(v))) return raw(vals.join(', '))
  return new Frag(['', ...Array<string>(vals.length - 1).fill(', '), ''], vals)
}

export function compile(f: Frag): { text: string; values: unknown[] } {
  const values: unknown[] = []
  const walk = (x: Frag): string =>
    x.text.reduce((s, t, i) => {
      if (i === 0) return t
      const v = x.vals[i - 1]
      if (v instanceof Frag) return s + walk(v) + t
      values.push(v)
      return s + '$' + values.length + t
    }, '')
  return { text: walk(f), values }
}

const num = (v: string) => Number(v)
const bool = (v: string) => v === 't'
const str = (v: string) => v
const PARSERS: Record<number, (v: string) => unknown> = {
  16: bool,
  20: num,
  21: num,
  23: num,
  700: num,
  701: num,
}
export const types = { getTypeParser: (oid: number) => PARSERS[oid] ?? str } as any

export type Db = Pick<Pool | PoolClient, 'query'>
export type Row = Record<string, any>
export async function run(db: Db, f: Frag): Promise<Row[]> {
  const { text, values } = compile(f)
  return await pluck(db.query({ text, values: values as any[], types }), 'rows')
}
/** عمودٌ واحدٌ من صفٍّ يأتي لاحقًا — وما لا صفَّ له undefined */
export async function pluck<X, K extends keyof NonNullable<X>>(
  row: Promise<X>,
  key: K
): Promise<NonNullable<X>[K]> {
  const found = await row
  return (found as any)?.[key]
}
