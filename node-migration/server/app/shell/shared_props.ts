/**
 * C13 — ما تحمله كلُّ شاشةٍ لمن دخل: سياقُ المتجر (العملةُ والفرعُ والاشتراكُ والجهاز)، والكاشيرُ، وصفحاتُ التقارير، والجرسُ وشاراتُه، وختمُ التغيّر.
 * مولَّدٌ من `HandleInertiaRequests::share` نفسِه (c16/gen/roots.php). كان دَينًا في auto/known-gaps.json بلا مالك، فكانت شاشاتُ التاجر لا تُعرض في المتصفّح بلا Laravel.
 * والقيمُ دوالُّ كما في Laravel: لا تُحسب إن حمل المتحكّمُ مفتاحَها، أو طلبت الشاشةُ غيرَها (partial reload).
 */
import { amendSession } from '../settings/session.js'
import type { HttpContext } from '@adonisjs/core/http'
import { PhpArray } from '../core/validation/php.js'
import { resolveLaravelAuth } from '../t4/session.js'

const CASHIER = 'pos_cashier_id'
export const SHARED = ['context', 'posCashier', 'reportPages', 'notifications', 'supportBadge', 'crmBadge', 'crmLeadsBadge', 'whatsappInboxBadge', 'liveStamp'] as const

export function sharedProps(ctx: HttpContext, locale: string): Record<string, () => Promise<unknown>> {
  let made: Promise<(key: string) => Promise<unknown>> | null = null
  const make = async () => {
    const [{ context, reqOf }, { withCtx }, { classOf }, { json_encode }, { row }] = await Promise.all([
      import('../t11/gen/serve.js'), import('../t11/gen/runtime/ctx.js'), import('../t11/gen/runtime/eloquent.js'), import('../t11/gen/runtime/lib.js'), import('../website/base.js'),
    ])
    const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
    const user = auth.user ? await row('select * from users where id = $1', [auth.user.id]) : null
    const req = await reqOf(ctx, { all: new PhpArray() } as any, ctx.route?.name ?? '')
    if ((ctx as any).tillBranch) req.attributes.set('abaad.till_branch', (ctx as any).tillBranch) // ‎Demo::TILL_BRANCH‎: فرعُ الصندوق في طلبه
    const x = context(ctx, req, { locale, user, session: auth.session })
    const share = await withCtx(x, async () => { const M = classOf('App\\Http\\Middleware\\HandleInertiaRequests') as any; return new M().share(req) })
    return (key: string) => withCtx(x, async () => {
      const v = share.get(key), out = JSON.parse(json_encode(typeof v === 'function' ? await v() : v) as string)
      // موظّفُ صندوقٍ زال: ‎PosCashier::current‎ يُنسيه الجلسةَ عند أوّل صفحة
      if (key === 'posCashier' && auth.sid && auth.session[CASHIER] && !x.session?.has(CASHIER)) await amendSession(auth.sid, { forget: [CASHIER] })
      return out
    })
  }
  return Object.fromEntries(SHARED.map((k) => [k, async () => (await (made ??= make()))(k)]))
}
