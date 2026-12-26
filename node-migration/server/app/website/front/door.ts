/**
 * C9 — أبوابُ الواجهة العامّة من المانيفست: ما قُيِّد بمضيفٍ ({slug}.النطاق ونطاقُ التاجر) يلتقطه وسيطُ الخادم `Host` قبل جدول المسارات — كما
 * يقدّم Laravel المسارَ المقيَّد بنطاق على المطلق — وما بقي يُسجَّل بـregisterFromManifest ويمرّ من `door`.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { note } from '../../middleware/evidence_middleware.js'
import { canonical, pinnedBusiness } from '../domains.js'
import { K } from '../constants.js'
import * as storefront from '../storefront.js'
import { crashed, injected, serve } from './serve.js'
import { expectsJson } from '../../core/validation/http.js'
import { laravelErrorPage } from '../../t12/error_page.js'
import { classOf } from './runtime/eloquent.js'
import { HttpException, Response } from './runtime/facades.js'
import { X } from './runtime/ext.js'
import type { Req } from './runtime/request.js'

type Entry = { method: string; uri: string; name: string; domain: string | null; action: string; middleware_resolved: string[]; parameters: { name: string; where: string | null }[] }
// الأماكنُ نفسُها وبترتيبها كما في app/manifest/register.ts: مانيفستُ البناء (build/manifest) ثمّ المصدر (node-migration/manifest)
const here = import.meta.dirname
const file = [process.env.MANIFEST_ROUTES, resolve(here, '../../../manifest/routes.json'), resolve(here, '../../../../manifest/routes.json'), resolve(process.cwd(), 'manifest/routes.json')].find((f) => f && existsSync(f))
if (!file) throw new Error('manifest/routes.json غير موجود — شغّل node manifest/generate.mjs أو scripts/prepare-manifest.mjs')
const all: Entry[] = JSON.parse(readFileSync(file, 'utf8')).routes
const action = (e: Entry) => { const [cls, m] = e.action.split('@'); return { cls, method: m ?? '__invoke' } }
const run = (ctx: HttpContext, e: Entry, params: Record<string, string>) => {
  const { cls, method } = action(e)
  return serve(ctx, { cls, method, route: e.name, bare: e.name === BARE, middleware: e.middleware_resolved, domain: e.domain ?? '', args: (r: Req) => { Object.assign(r.params, params); return injected(cls, method, r, e.parameters.map((p) => params[p.name])) } })
}
/** ‎withoutMiddleware([StartSession, ShareErrors, PreventRequestForgery, HandleInertia])‎ في routes/web.php — وحيدٌ في التطبيق، ولا يذكره المانيفست */
const BARE = 'website.contact'
const byName = new Map(all.filter((e) => e.name).map((e) => [e.name, e]))
/** ‎StoreLivesOnItsSubdomain‎: متجرٌ نُقل إلى نطاقه يُحوَّل إليه من /s/ */
async function moved(ctx: HttpContext, e: Entry, params: Record<string, string>): Promise<string | null> {
  if (!e.middleware_resolved.some((m) => m.endsWith('StoreLivesOnItsSubdomain'))) return null
  const s = storefront.slug(params.slug)
  const id = s === null ? null : await pinnedBusiness(s)
  const root = id === null ? null : await canonical(id, s)
  if (root === null || !root.startsWith('https://')) return null
  const rest = e.name === 'store.show.sitemap' ? '/sitemap.xml' : e.name === 'store.show.sitemap.part' ? `/sitemap-${params.part}.xml` : e.name === 'store.show.page' ? '/' + params.path.split('/').map(raw).join('/') : '/'
  const q = ctx.request.url(true).split('?').slice(1).join('?')
  return root.replace(/\/+$/, '') + rest + (q === '' ? '' : '?' + q)
}
const raw = (x: string) => encodeURIComponent(x).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
/** معالجُ المسارات المسجَّلة بالمسار */
export async function door(ctx: HttpContext): Promise<unknown> {
  const e = byName.get(ctx.route!.name!)!
  const params: Record<string, string> = {}
  for (const p of e.parameters) if (ctx.params[p.name] !== undefined) params[p.name] = String(ctx.params[p.name])
  const to = await moved(ctx, e, params)
  // ‎storefront.subdomain_redirect_status‎ ثابتٌ في الإعداد: 302
  if (to !== null) return serve(ctx, { make: () => X.redirect().away(to, 302), route: e.name, middleware: e.middleware_resolved })
  return run(ctx, e, params)
}

// ── بالمضيف
/** ومعها مسارا /s/ اللذان لا يكتبهما جدولُ Adonis: قيدٌ عربيّ (u) بمقطعين، ومعاملٌ داخل المقطع */
const INLINE = ['store.show.page', 'store.show.sitemap.part']
const compile = (e: Entry) => {
  const where = (n: string) => e.parameters.find((p) => p.name === n)?.where ?? '[^/]+'
  const re = (t: string) => t.split(/(\{\w+\})/).map((x) => (/^\{\w+\}$/.test(x) ? `(?<${x.slice(1, -1)}>${where(x.slice(1, -1))})` : x.replace(/[.\\+*?^${}()|[\]]/g, '\\$&'))).join('')
  // قيودُ المانيفست بصيغة PCRE: الشرطةُ المهرَّبة خارج الأقواس لا يقبلها علَمُ u
  const js = (x: string) => x.replace(/super\\-admin/g, 'super-admin').replace(/\\p\{Arabic\}/g, '\\p{Script=Arabic}')
  return { e, host: e.domain ? new RegExp(`^${js(re(e.domain))}$`, 'iu') : null, path: new RegExp(`^${js(re(e.uri))}$`, 'u') }
}
const open = (e: Entry) => /^(\{slug\}|\{host\})/.test(e.domain ?? '')
const compiled = all.filter((e) => (e.domain ? open(e) : INLINE.includes(e.name))).map(compile)
/** ما قُيِّد بمضيفٍ بعينه (بوّابة عملاء RIBBON: /my على نطاقها) سُجِّل في Laravel قبل {slug} فيسبقه: يُترك لصاحبه */
const named = all.filter((e) => e.domain && !open(e)).map(compile)
/** وصفحتا البوّابة بواجهة المتجر منّا (C8 الدخولُ والبيانات، وC15 الورقةُ وPDF): الفعلُ خلف حارسه كما في Laravel */
const PORTAL = ['my.index', 'my.paper']
const portal = (ctx: HttpContext, e: Entry, params: Record<string, string>) => {
  const { cls, method } = action(e)
  return serve(ctx, { route: e.name, middleware: e.middleware_resolved, domain: e.domain ?? '', make: (r: Req) => {
    Object.assign(r.params, params)
    // ما يرميه الفعلُ يصير ردًّا قبل أن يعود إلى الحارس، فيحمل ترويساتِه (Illuminate\\Routing\\Pipeline)
    const act = async () => {
      try { return await new (classOf(cls))()[method](...injected(cls, method, r, e.parameters.map((p) => params[p.name]))) } catch (x) {
        if (!(x instanceof HttpException) || expectsJson((n) => ctx.request.header(n))) throw x
        return new Response(laravelErrorPage(x.status), x.status, null)
      }
    }
    return new (classOf('App\\Http\\Middleware\\RibbonPortalGate'))().handle(r, act)
  } })
}
const decode = (p: string) => { try { return decodeURIComponent(p) } catch { return p } }
/** ‎HandleCors‎ بإعداد config/cors.php: مسارٌ واحدٌ لأصلٍ واحد، بلا كعكات. نموذجُ «تواصل معنا» في https://abaadapp.om */
const CORS = K.cors as { paths: string[]; allowed_methods: string[]; allowed_origins: string[]; allowed_headers: string[]; exposed_headers: string[]; max_age: number }
function cors(ctx: HttpContext): boolean {
  const { request, response } = ctx
  if (!CORS.paths.includes(request.url().replace(/^\/+/, ''))) return false
  response.header('Access-Control-Allow-Origin', CORS.allowed_origins[0])
  if (request.method() === 'OPTIONS') response.header('Vary', 'Access-Control-Request-Method')
  if (request.method() !== 'OPTIONS' || !request.header('access-control-request-method')) { response.header('Access-Control-Expose-Headers', CORS.exposed_headers.join(', ')); return false }
  response.header('Cache-Control', 'no-cache, private').header('Access-Control-Allow-Methods', CORS.allowed_methods.join(', ')).header('Access-Control-Allow-Headers', CORS.allowed_headers.join(', ').toLowerCase()).header('Access-Control-Max-Age', String(CORS.max_age))
  response.status(204).send(null)
  return true
}
export default class Host {
  async handle(ctx: HttpContext, next: () => Promise<void>) {
    let served: Entry | undefined
    try { await this.answer(ctx, next, (e) => (served = e)) } finally { if (served) note(ctx, (served.domain ?? '') + served.uri) }
  }
  /** `mine`: المدخلُ الذي أجاب هنا، لسجلّ الأدلّة */
  private async answer(ctx: HttpContext, next: () => Promise<void>, mine: (e: Entry) => void) {
    if (cors(ctx)) return
    const host = String(ctx.request.header('host') ?? '').toLowerCase().replace(/:\d+$/, '')
    const method = ctx.request.method() === 'HEAD' ? 'GET' : ctx.request.method()
    const path = decode(ctx.request.url())
    const owned = named.find((c) => c.e.method === method && c.host!.test(host) && c.path.test(path))
    if (owned) mine(owned.e)
    if (owned && !PORTAL.includes(owned.e.name)) return next()
    if (owned) {
      try { return await portal(ctx, owned.e, { ...owned.path.exec(path)!.groups } as Record<string, string>) } catch (e) { return crashed(ctx, e) }
    }
    for (const c of compiled) {
      if (c.e.method !== method) continue
      const h = c.host ? c.host.exec(host) : null
      const p = c.host && !h ? null : c.path.exec(path)
      if (!p) continue
      mine(c.e)
      try {
        if (method !== 'GET' && !/^multipart\//i.test(ctx.request.header('content-type') ?? '')) await body(ctx)
        const params = { ...h?.groups, ...p.groups } as Record<string, string>
        const to = await moved(ctx, c.e, params)
        return await (to !== null ? serve(ctx, { make: () => X.redirect().away(to, 302), route: c.e.name, middleware: c.e.middleware_resolved }) : run(ctx, c.e, params))
      } catch (e) { return crashed(ctx, e) }
    }
    return next()
  }
}
/** الوسيطُ يسبق قارئَ الجسم: يُقرأ هنا خامًا، ومنه رمزُ CSRF */
async function body(ctx: HttpContext): Promise<void> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const c of ctx.request.request) { size += (c as Buffer).length; if (size > 1024 * 1024 * 8) throw new Error('POST data is too large.'); chunks.push(c as Buffer) }
  const text = Buffer.concat(chunks).toString('utf8')
  ctx.request.updateRawBody(text)
  const type = ctx.request.header('content-type') ?? ''
  let o: any = {}
  try { o = /json/i.test(type) ? JSON.parse(text || '{}') : Object.fromEntries(new URLSearchParams(text)) } catch {}
  ctx.request.setInitialBody(o && typeof o === 'object' && !Array.isArray(o) ? o : {})
}
