/** C16 — متحكّمُ مسارات واتساب وإنستقرام (start/routes_c16.ts): كلُّ مسارٍ يناديه متحكّمُه المولَّد من Laravel، خلف سلسلته كما في المانيفست */
import type { HttpContext } from '@adonisjs/core/http'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { merchant } from '../../settings/http.js'
import { pocRoot } from '../../t4/env.js'
import { planned } from '../../website/base.js'
import { throttled } from '../../website/throttle.js'
import { generated, Sent } from './admin.js'
import { injected, serve } from './serve.js'

type Entry = { method: string; name: string; action: string; middleware_resolved: string[]; parameters: { name: string }[] }
const byName = new Map((JSON.parse(readFileSync(resolve(pocRoot, 'manifest/routes.json'), 'utf8')).routes as Entry[]).filter((e) => e.name).map((e) => [e.name, e]))
const of = (ctx: HttpContext) => { const e = byName.get(ctx.route!.name!)!; const [cls, method] = e.action.split('@'); return { e, cls, method, params: e.parameters.map((p) => p.name) } }

export default class C16Controller {
  /** مسارُ تاجر: throttle ← السلسلة ← الباقة و`may:` ← المتحكّم */
  async panel(ctx: HttpContext) {
    const { cls, method, params } = of(ctx)
    return throttled(ctx, () => merchant(ctx, planned(generated(cls, method, params))).catch((err) => { if (!(err instanceof Sent)) throw err }))
  }
  /** بابٌ عامّ: إشعاراتُ Meta وصفحاتُ الزائر */
  async open(ctx: HttpContext) {
    const { e, cls, method, params } = of(ctx)
    return serve(ctx, { cls, method, route: e.name, middleware: e.middleware_resolved, args: (r) => injected(cls, method, r, params.map((p) => ctx.params[p])) })
  }
}
