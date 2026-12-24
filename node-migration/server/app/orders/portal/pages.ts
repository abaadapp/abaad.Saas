/**
 * C8 — صفحتا «بوّابة عملاء RIBBON»: ‎RibbonPortalController::index‎ و‎paper‎ وقوالبُهما، مولَّدةً من Laravel فوق شجرة C9،
 * فترويسةُ المتجر وتذييلُه حولهما من ‎RibbonController::portalChrome‎ نفسِه. البابُ (الجلسةُ والعدّادُ والترويسات) في customer_portal.ts.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { localeFor } from '../../controllers/t4_controller.js'
import { appKey } from '../../t4/env.js'
import { decryptLaravelCookie, encryptLaravelCookie } from '../../t4/laravel_cookie.js'
import { answer, context, refused, reqOf } from '../../website/front/serve.js'
import { views as theirs } from '../../website/front/generated/views/index.js'
import { withCtx } from '../../website/front/runtime/ctx.js'
import { Redirect } from '../../website/front/runtime/ext.js'
import type { Visit } from '../customer_portal.js'
import { RibbonPortalController } from './generated/classes/RibbonPortalController.js'
import './generated/models.js'
import { views } from './generated/views/index.js'
import { jars, type Cookie } from './runtime.js'

Object.assign(theirs, views)
const READ = ['__Host-rb_my', 'rb_my', 'rb_my_lang', 'rb_lang']
function write(v: Visit, { name, value, until, path, secure }: Cookie): void {
  const parts = [`${name}=${encryptLaravelCookie(name, value, appKey)}`, `expires=${new Date(until * 1000).toUTCString()}`, `Max-Age=${Math.max(0, until - Math.floor(Date.now() / 1000))}`, `path=${path}`, ...(secure ? ['secure'] : []), 'httponly', 'samesite=lax']
  v.ctx.response.append('Set-Cookie', parts.join('; '))
}
/** ‎RibbonPortalGate‎ بعد ‎$next‎: ترويسةُ تخزينه فوق ما كتبته الصفحة، وسياستُه تسمّي ‎frame-ancestors‎ فلا تُكتب معها X-Frame-Options */
const sealed = ({ response }: HttpContext) => void response.header('Cache-Control', 'no-store, private, max-age=0').removeHeader('X-Frame-Options')
const page = (method: 'index' | 'paper', route: string) => async (v: Visit): Promise<void> => {
  const { ctx: http, web } = v
  const request = await reqOf(http, v.request, route)
  for (const name of READ) {
    const value = decryptLaravelCookie(name, v.cookies[name], appKey)
    if (value !== null) request.cookies[name] = value
  }
  request.attributes.set('portal_business', v.bid)
  request.attributes.set('portal_nonce', v.nonce)
  const c = context(http, request, { locale: await localeFor(web.user, web.session), user: web.user, session: web.session })
  await withCtx(c, async () => {
    try {
      const { kind, id } = http.params
      const portal = new RibbonPortalController()
      const out = method === 'index' ? await portal.index(request) : await portal.paper(request, kind, Number(id))
      for (const cookie of jars.get(out) ?? []) write(v, cookie)
      await answer(http, web, out)
    } catch (e) {
      await refused(http, web, e, c.locale)
    }
  })
  sealed(http)
  if (c.wrote!.size) v.touched()
}
/** التحويلُ بصفحته (Symfony RedirectResponse) */
export async function leave(v: Visit, to: string): Promise<void> {
  const out = new Redirect('', 303)
  out.headers.set('location', to)
  await answer(v.ctx, null, out)
  sealed(v.ctx)
}
export const index = page('index', 'my.index')
export const paper = page('paper', 'my.paper')
