/**
 * C1 — مسارٌ للاختبار وحده: يتحقّق بقواعد أيّ موضعٍ في الجرد ويردّ بجواب Laravel عند الفشل (c1/http.mjs --live).
 * لا يُسجَّل إلّا بـ C1_TEST_ROUTES=1، ولا يكتب شيئًا سوى وميض الجلسة عند الفشل.
 */
import router from '@adonisjs/core/services/router'
import { handle, type RuleSet } from '../app/core/validation/index.js'
import { SITES } from '../app/core/validation/generated/index.js'
import { localeFor } from '../app/controllers/t4_controller.js'
import { db, laravelBase } from '../app/t4/env.js'
import { resolveLaravelAuth } from '../app/t4/session.js'

if (process.env.C1_TEST_ROUTES === '1' && process.env.NODE_ENV !== 'production') {
  router.any('/__c1/validate/:site/:context', async (ctx) => {
    const { user, session, sid } = await resolveLaravelAuth(ctx.request.header('cookie'))
    if (!user) return ctx.response.status(401).send('')
    const [load, name] = SITES[decodeURIComponent(ctx.params.site)]
    const module = await load()
    const set: RuleSet = module[name]({
      bid: user.business_id,
      userId: user.id,
      id: 0,
      today: new Date().toISOString().slice(0, 10),
      context: ctx.params.context,
    })
    return handle(
      ctx,
      {
        locale: await localeFor(user, session),
        db,
        base: laravelBase,
        session: { sid, data: session },
        currentPassword: () => false,
      },
      async (request) => ctx.response.json({ accepted: await request.validateSet(set) })
    )
  })
}
