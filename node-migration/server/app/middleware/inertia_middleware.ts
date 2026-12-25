import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { sharedProps } from '../shell/shared_props.js'
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'

/** T4 — الخصائص المشتركة تُحسب من جلسة Laravel (انظر t4_controller). غير المنقول لا يُختلق. وما تحمله كلُّ شاشةٍ لمن دخل: shell/shared_props */
export default class InertiaMiddleware extends BaseInertiaMiddleware {
  share(ctx: HttpContext) {
    const t4 = (ctx as any).t4
    if (!t4) return { errors: ctx.inertia.always({}) }
    const { passthrough, ...own } = t4
    return { ...(own.auth ? sharedProps(ctx, own.locale) : {}), ...(passthrough ?? {}), ...own, errors: ctx.inertia.always(own.errors ?? {}), auth: { ...(passthrough?.auth ? { planFeatures: passthrough.auth.planFeatures } : {}), ...own.auth } }
  }

  async handle(ctx: HttpContext, next: NextFn) {
    await this.init(ctx)
    const output = await next()
    this.dispose(ctx)
    return output
  }
}
