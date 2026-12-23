/** C6 — مكتبةُ C15 (`pdf/runtime`) وما تزيده صفحاتُ القسم عليها: ‎Inertia::render‎ و‎@csrf‎ و‎old()‎ */
import * as base from '../../pdf/runtime/index.js'
import { ctx } from '../../pdf/runtime/ctx.js'
export * from '../../pdf/runtime/index.js'

/** ما يردّه ‎Inertia::render‎: يُرسله باب المتجر */
export class Page {
  constructor(
    readonly component: string,
    readonly props: any
  ) {}
}
export class Inertia {
  static render(component: any, props: any): Page {
    return new Page(base.R.s(component), props)
  }
}
const digits = (v: any) =>
  base.R.s(v)
    .replace(/^v/i, '')
    .split('.')
    .map((x: string) => Number(x) || 0)
export const F = {
  ...base.F,
  /** العمقُ (ثالثُ المعاملات) لا يُبلغ */
  json_encode: (x: any, flags: any = 0, _depth: any = 512): any => base.F.json_encode(x, flags),
  csrf_field: (): string => `<input type="hidden" name="_token" value="${base.F.e(ctx().session?.get('_token') ?? '')}" autocomplete="off">`,
  old: (key: any, fallback: any = null): any => base.F.data_get(ctx().session?.get('_old_input') ?? null, key, fallback) ?? fallback,
  /** لأرقام الإصدارات وحدها (‎v22.0‎) — وهي كلُّ ما يُسأل عنه */
  version_compare(a: any, b: any, op: any): boolean {
    const [x, y] = [digits(a), digits(b)]
    let d = 0
    for (let i = 0; i < Math.max(x.length, y.length) && d === 0; i++) d = Math.sign((x[i] ?? 0) - (y[i] ?? 0))
    const answers: Record<string, boolean> = { '>=': d >= 0, '>': d > 0, '<=': d <= 0, '<': d < 0, '==': d === 0 }
    return answers[base.R.s(op)]
  },
}
