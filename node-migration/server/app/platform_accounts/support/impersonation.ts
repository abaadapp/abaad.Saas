/**
 * C12 — ‎ImpersonationController::enter‎: البابُ الواحد لـ«دخول كتاجر» و«دخول كمستخدم».
 * جلسةٌ جديدةٌ برقمٍ ورمزٍ جديدين لا تحمل من جلسة المدير إلّا اللغة، ومعها رقمُه وبصمتُه (‎#470‎).
 * صفُّ جلسة المدير القديمة يبقى كما يتركه Laravel (regenerate بلا حذف)، ويفقد المتصفّح كعكتها. ومن يناديها كتب سطرَ السجلّ قبلها.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, laravelBase } from '../../t4/env.js'
import { createSession } from '../../t4/session_write.js'
import { supportFingerprint } from '../../t4/tenancy.js'
import { homeOf } from '../../t12/users.js'
import type { Reply, Req } from '../http.js'
import { routeUrl, type P, type Row } from './ctx.js'

export async function enter(ctx: HttpContext, x: P, r: Req, session: Record<string, any>, target: Row, fallback: string): Promise<Reply> {
  const from = r.previous(), home = await homeOf(target), admin = (await x.find('users', x.user!.id))!
  ctx.response.removeHeader('set-cookie')
  const made = await createSession(ctx, target as any)
  const payload = {
    ...(Object.hasOwn(session, 'locale') ? { locale: session.locale } : {}), ...made.session, inertia: { clear_history: true }, impersonator_id: Number(admin.id), impersonator_fp: supportFingerprint(admin.id, admin.remember_token),
    impersonate_return: from.startsWith(laravelBase + '/super-admin') ? from : fallback, toast: { msg: x.__('تدخل الآن باسم :name', { name: target.name }), type: 'info' }, _flash: { old: ['toast'], new: [] },
  }
  await db.query('update sessions set payload = $2 where id = $1', [made.sid, Buffer.from(JSON.stringify(payload)).toString('base64')])
  return { to: routeUrl(home) }
}
