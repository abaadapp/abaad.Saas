/** إشعاراتُ المحادثات — الجهازُ الذي يسأل: حالُه، وتفعيلُه، وتجربتُه، وإيقافُه. خلف سلسلة لوحة المنصّة لمن يفتح المحادثات */
import { randomBytes } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import { type Handler, platform, type Reply } from '../platform_accounts/http.js'
import { K } from '../t4/env.js'
import { COOKIE, deviceIn, deviceOf, forgetDevice, keysOrNew, ready, save, send } from './push.js'
import { goodKeys, knownService } from './web_push.js'

const device = (ctx: HttpContext) => deviceIn(ctx.request.header('cookie'))
const remember = (ctx: HttpContext, value: string, seconds: number) => {
  const secure = K.SESSION_ATTRS.secure ?? ctx.request.secure()
  ctx.response.append('Set-Cookie', `${COOKIE}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`)
}
const no = (message: string, status = 422): Reply => ({ json: { ok: false, message }, status })

const show: Handler = async (x, _r, ctx) => {
  if (!(await ready(x.plain))) return { json: { ready: false } }
  const keys = await x.tx(() => keysOrNew(x.plain))
  const d = await deviceOf(x.plain, x.user!.id, device(ctx))
  return { json: { ready: true, key: keys.publicKey, endpoint: d?.endpoint ?? null } }
}
const store: Handler = async (x, r, ctx) => {
  if (!(await ready(x.plain))) return no(x.__('الإشعارات غير متاحة الآن.'), 503)
  const [endpoint, p256dh, auth] = ['endpoint', 'p256dh', 'auth'].map((n) => { const v = r.input(n); return typeof v === 'string' ? v : '' })
  if (endpoint.length > 2000 || p256dh.length > 120 || auth.length > 40 || !knownService(endpoint) || !goodKeys(p256dh, auth)) return no(x.__('هذا المتصفح لا يدعم الإشعارات.'))
  const id = device(ctx) ?? randomBytes(32).toString('hex')
  await x.tx(() => save(x.plain, x.user!.id, id, { endpoint, p256dh, auth }))
  remember(ctx, id, 400 * 86400)
  return { json: { ok: true } }
}
const test: Handler = async (x, _r, ctx) => {
  const d = (await ready(x.plain)) ? await deviceOf(x.plain, x.user!.id, device(ctx)) : null
  if (!d) return no(x.__('الإشعارات غير مفعّلة على هذا الجهاز.'), 409)
  const keys = await x.tx(() => keysOrNew(x.plain))
  const said = await send(x.plain, keys, d, { title: x.__('أبعاد'), body: x.__('الإشعارات تعمل على هذا الجهاز.'), tag: 'test', url: '/super-admin/crm/conversations' }, 4000)
  return said === 'sent' ? { json: { ok: true } } : no(x.__('لم يصل الإشعار. أوقف الإشعارات ثم فعّلها من جديد.'), 502)
}
const destroy: Handler = async (x, _r, ctx) => {
  await forgetDevice(x.plain, device(ctx))
  remember(ctx, '', 0)
  return { json: { ok: true } }
}
export default class PushController {
  show(ctx: HttpContext) { return platform(ctx, show, 'sales') }
  store(ctx: HttpContext) { return platform(ctx, store, 'sales') }
  test(ctx: HttpContext) { return platform(ctx, test, 'sales') }
  destroy(ctx: HttpContext) { return platform(ctx, destroy, 'sales') }
}
