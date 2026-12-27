import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { READ_ONLY } from '../t4/read_only.js'
/** الظلّ: لا يصله إلّا ما يقرأ (t4/read_only.ts) */
export default class ReadOnlyMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    if (READ_ONLY && !['GET', 'HEAD'].includes(ctx.request.request.method ?? '')) return ctx.response.status(503).send('read only')
    return next()
  }
}
