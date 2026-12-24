/** C8 — ما تكتبه أفعالُ القسم من Eloquent ولا تعرفه مكتبةُ C15: ‎increment/decrement/fromRaw‎ (بمنطق نقل C9 ‏website/front/runtime) و‎attach‎ و‎syncOriginalAttribute(s)‎ */
import { Builder, exec, Raw, Relation } from '../../pdf/runtime/eloquent.js'
import { R } from '../../pdf/runtime/index.js'
import { Model } from '../../invoices/render/runtime.js'

const NUMERIC = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i
const amount = (x: any): number => {
  if (!NUMERIC.test(R.s(x))) throw new R.PhpError('InvalidArgumentException', 'Non-numeric value passed to increment method.')
  return R.num(x)
}
const column = (c: any): string => `"${R.s(c).replaceAll('.', '"."')}"`
Object.assign(Builder.prototype, {
  increment(this: any, c: any, by: any = 1, extra: any = null): Promise<number> {
    return this.update(R.m([R.s(c), new Raw(`${column(c)} + ${amount(by)}`)], ...R.arr(extra)))
  },
  decrement(this: any, c: any, by: any = 1, extra: any = null): Promise<number> {
    return this.update(R.m([R.s(c), new Raw(`${column(c)} - ${amount(by)}`)], ...R.arr(extra)))
  },
  fromRaw(this: any, text: any, values: any = null) {
    this.subFrom = { t: R.s(text), v: R.vals(R.arr(values)) }
    return this
  },
})
/** ‎Model::incrementOrDecrement‎: الصفُّ يُزاد في القاعدة ولو كان محذوفًا (بلا نطاقات)، والنموذجُ في الذاكرة معه */
async function step(model: any, c: string, by: number, extra: any): Promise<number> {
  model.setAttribute(c, R.num(model.getAttribute(c)) + by)
  if (extra) model.forceFill(extra)
  const query = model.newQuery()
  const n = await (model.constructor.meta.softDeletes ? query.withTrashed() : query).whereKey(model.getKey()).increment(c, by, extra)
  model.original[c] = model.attributes[c]
  return n
}
Object.assign(Model.prototype, {
  increment(this: any, c: any, by: any = 1, extra: any = null): Promise<number> {
    return step(this, R.s(c), R.num(by), extra)
  },
  decrement(this: any, c: any, by: any = 1, extra: any = null): Promise<number> {
    return step(this, R.s(c), -R.num(by), extra)
  },
  syncOriginalAttribute(this: any, name: any) {
    this.original[R.s(name)] = this.attributes[R.s(name)]
    return this
  },
  syncOriginalAttributes(this: any, names: any) {
    for (const name of R.vals(R.arr(names))) this.syncOriginalAttribute(name)
    return this
  },
})
/** ‎BelongsToMany::attach‎ بمعرّفٍ أو قائمةٍ بلا أعمدةٍ زائدة: جملةُ إدراجٍ واحدة */
Object.assign(Relation.prototype, {
  async attach(this: any, ids: any): Promise<void> {
    const rows = R.vals(R.arr(ids))
    const { table, fk, rk, cols } = this.pivot
    if (cols.length) throw new Error(`attach: أعمدةُ ${table} الزائدةُ لم تُنقل`)
    if (!rows.length) return
    const places = rows.map((_: any, i: number) => `($${2 * i + 1}, $${2 * i + 2})`).join(', ')
    await exec(`insert into "${table}" ("${rk}", "${fk}") values ${places}`, rows.flatMap((id: any) => [id, this.parent.raw(this.lk)]))
  },
})
