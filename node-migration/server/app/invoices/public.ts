/** C6 — الصفحاتُ العامّة برمزها: عرضُ السعر ‎/q‎ وفاتورةُ المنصّة ‎/pi‎ وتوقيعُ المستندات ‎/sign‎ وبابُ الرأي ‎/r‎. الجلسةُ والكعكاتُ والحدُّ من سلسلة C10، والأفعالُ مولَّدة */
import type { HttpContext } from '@adonisjs/core/http'
import { encryptLaravelCookie } from '../t4/laravel_cookie.js'
import { appKey, K } from '../t4/env.js'
import { web, type Reply, type Web } from '../shell/web.js'
import { ContractSigningController } from './generated/classes/ContractSigningController.js'
import { PlatformDocument } from './generated/classes/PlatformDocument.js'
import { PublicDocumentController } from './generated/classes/PublicDocumentController.js'
import { PublicPlatformInvoiceController } from './generated/classes/PublicPlatformInvoiceController.js'
import { PublicSignupQuoteController } from './generated/classes/PublicSignupQuoteController.js'
import { ReviewInviteController } from './generated/classes/ReviewInviteController.js'
import { acting, raw } from './render/bridge.js'
import type { Input } from './render/request.js'
import { ErrorBag, F, Redirect, Response, View, type Cookie } from './render/runtime.js'

function set(w: Web, { name, value, minutes, path, secure }: Cookie): void {
  const { domain } = K.SESSION_ATTRS, age = minutes * 60
  const parts = [`${name}=${encryptLaravelCookie(name, value, appKey)}`, `expires=${new Date(Date.now() + age * 1000).toUTCString()}`, `Max-Age=${age}`, `path=${path}`, ...(domain ? [`domain=${domain}`] : []), ...(secure ? ['secure'] : []), 'httponly', 'samesite=lax']
  w.http.response.append('Set-Cookie', parts.join('; '))
}
/** ‎419‎ (وسيطُ CSRF) و‎429‎ (‎throttle‎) يُردّان في Laravel قبل وسيط الترويسات، فلا يحملانها؛ و`web` ‏(C10) يكتبها أوّلًا */
const EARLY = [419, 429], SECURE = ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'strict-transport-security']
const visit = (work: (request: Input, token: string) => Promise<unknown>) => {
  const served = serve(work)
  return async (ctx: HttpContext): Promise<unknown> => {
    const out = await served(ctx)
    if (EARLY.includes(ctx.response.getStatus())) for (const h of SECURE) ctx.response.removeHeader(h)
    return out
  }
}
const serve = (work: (request: Input, token: string) => Promise<unknown>) =>
  web(async (w: Web): Promise<Reply> => {
    const session = w.session.data(), copy = w.cookies.get(PlatformDocument.COPY_COOKIE)
    const errors = new ErrorBag(Object.fromEntries(Object.entries(session.errors?.default?.messages ?? {})) as Record<string, string[]>)
    const drawn = async (view: View) => (await view.with('errors', errors)).render()
    let flashed: Record<string, unknown> = {}
    const answer = async (out: unknown): Promise<Reply> => {
      const cookies = (out as { cookies?: Cookie[] }).cookies ?? []
      for (const c of cookies) set(w, c)
      if (out instanceof View) return { raw: await drawn(out), headers: { 'content-type': 'text/html; charset=utf-8' } }
      if (out instanceof Response) {
        for (const [k, v] of Object.entries(flashed)) w.session.flash(k, v)
        const { raw: body, type, status, headers } = await raw(out, drawn)
        return { raw: body, status, headers: { ...headers, 'content-type': type } }
      }
      if (!(out instanceof Redirect)) throw new Error('فعلٌ لم يردّ جوابًا معروفًا')
      const messages = out.errors && new Map(Object.entries(out.errors).map(([k, v]) => [k, [v].flat()]))
      const kept = { ...flashed, ...out.flash, ...(out.input && { _old_input: out.input === true ? w.request.oldInput() : JSON.parse(F.json_encode(out.input)) }), ...(messages && { errors: { default: { format: ':message', messages } } }) }
      return out.to === null ? { back: true, with: kept } : { to: out.to, with: kept }
    }
    const asker = { http: w.http, locale: w.locale, session, user: w.user?.id ?? null, cookies: copy === null ? {} : { [PlatformDocument.COPY_COOKIE]: copy }, wrote: () => w.wrote() }
    const out = await acting(asker, w.request, async (request) => {
      const made = await work(request, w.http.params.token)
      flashed = request.flashed ?? {}
      return answer(made)
    })
    return out instanceof Redirect || out instanceof Response ? answer(out) : out
  })

export default class PublicPages {
  paper = visit((_, token) => new PublicDocumentController().show(token))
  quote = visit((_, token) => new PublicSignupQuoteController().show(token))
  invoice = visit((_, token) => new PublicPlatformInvoiceController().show(token))
  signPage = visit((request, token) => new ContractSigningController().show(request, token))
  sign = visit((request, token) => new ContractSigningController().sign(request, token))
  review = visit((_, token) => new ReviewInviteController().show(token))
  reviewStore = visit((request, token) => new ReviewInviteController().store(request, token))
}
