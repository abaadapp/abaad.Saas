/**
 * C5 — ‎Pos\PageController::lock‎: قفلُ الصندوق خروجٌ يهدم الجلسة، وفي جلسة الدعم عودةٌ إلى حساب المنصّة. الجلسةُ تُملك هنا بطبقة C10 (shell/web.ts):
 * سلسلةُ الصندوق تحكم أوّلًا (http.ts)، ثمّ تُفتح الجلسةُ مالكةً فتُهدم وتُنشأ وتُكتب كعكاتُها كما يفعل Laravel.
 */
import { stopImpersonating } from '../shell/auth.js'
import { Cookies } from '../shell/cookies.js'
import { SessionStore } from '../shell/store.js'
import { Web } from '../shell/web.js'
import { K } from '../t4/env.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { routeUrl, type Ctx, type Reply } from './http.js'
import { C } from './constants.js'
import { revokeSession } from './support/ticket.js'

export async function lock(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const w = new Web(c.http, await SessionStore.open(new Cookies(c.http).get(K.SESSION_COOKIE)))
  await w.resolveUser()
  w.locale = c.locale
  w.request = request
  c.owner = w
  if (w.supporting) return (await stopImpersonating(w)) as Reply
  await w.log('logout', 'قفل شاشة نقطة البيع')
  await revokeSession(c, 'cashier_switch')
  w.session.forget(C.CASHIER_KEY)
  await w.logout()
  await w.session.invalidate()
  w.session.regenerateToken()
  return { to: routeUrl('login') }
}
