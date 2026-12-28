import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { asking, ONE_SHOP, type Mode } from '../t4/one_shop.js'
import { resolveLaravelAuth } from '../t4/session.js'
/** المرحلة 2: من الطالب، وماذا يحقّ له (t4/one_shop.ts) */
export default class OneShopMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    if (ONE_SHOP === null) return next()
    const store: { mode: Mode } = { mode: 'view' }
    return asking.run(store, async () => {
      const { user } = await resolveLaravelAuth(ctx.request.request.headers.cookie)
      store.mode = !user ? 'guest' : Number(user.business_id) === ONE_SHOP ? 'shop' : 'view'
      const url = (ctx.request.request.url ?? '').split('?')[0]
      if (store.mode === 'view' && !['GET', 'HEAD'].includes(ctx.request.request.method ?? '') && url !== '/logout') return ctx.response.status(503).send('view only')
      return next()
    })
  }
}
