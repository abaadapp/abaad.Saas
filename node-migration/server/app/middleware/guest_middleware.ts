import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { needsLogin } from '../manifest/register.js'
import { closeAsGuest } from '../shell/web.js'
import { laravelBase } from '../t4/env.js'
import { whoAsked } from '../t4/session.js'

/**
 * من طلب صفحةً وراء الدخول ولم يدخل: حرّاسُ الأقسام يردّونه، وهذا يكتب جلستَه كما في Laravel، وفيها وجهتُه.
 * لا يعمل إلّا إن قال الحارسُ نفسُه إنّ لا أحدَ وراء الطلب: من أُخرج (متجرٌ موقوف) له رسالتُه وجلستُه.
 */
export default class GuestMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    if (!needsLogin(ctx.request.method(), ctx.route?.pattern)) return next()
    const asked: { user?: boolean } = {}
    const out = await whoAsked.run(asked, () => next())
    if (asked.user !== false) return out
    const status = ctx.response.getStatus()
    const to = String(ctx.response.getHeader('location') ?? '').replace(/\/$/, '')
    if (status === 401 || (status === 302 && to === laravelBase.replace(/\/$/, ''))) await closeAsGuest(ctx)
    return out
  }
}
