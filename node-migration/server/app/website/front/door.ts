/**
 * C9 — أبوابُ الواجهة العامّة من المانيفست: ما قُيِّد بمضيفٍ ({slug}.النطاق ونطاقُ التاجر) يلتقطه وسيطُ الخادم `Host` قبل جدول المسارات — كما
 * يقدّم Laravel المسارَ المقيَّد بنطاق على المطلق — وما بقي يُسجَّل بـregisterFromManifest ويمرّ من `door`.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../../t4/env.js'
import { canonical, pinnedBusiness } from '../domains.js'
import * as storefront from '../storefront.js'
import { serve } from './serve.js'
import { X } from './runtime/ext.js'
import type { Req } from './runtime/request.js'

type Entry = { method: string; uri: string; name: string; domain: string | null; action: string; middleware_resolved: string[]; parameters: { name: string; where: string | null }[] }
const all: Entry[] = JSON.parse(readFileSync(resolve(pocRoot, 'manifest/routes.json'), 'utf8')).routes
/** أفعالٌ أوّلُ وسائطها الطلب */
const TAKES_REQUEST = new Set(['quote', 'place', 'giftCard', 'quoteByHost', 'placeByHost', 'giftCardByHost', 'platform', 'store', 'preview'])
const action = (e: Entry) => { const [cls, m] = e.action.split('@'); return { cls, method: m ?? '__invoke' } }
const run = (ctx: HttpContext, e: Entry, params: Record<string, string>) => {
  const { cls, method } = action(e)
  const first = TAKES_REQUEST.has(method) || cls.endsWith('StoreOldCartBridgeController')
  return serve(ctx, { cls, method, route: e.name, domain: e.domain ?? '', args: (r: Req) => { Object.assign(r.params, params); return [...(first ? [r] : []), ...e.parameters.map((p) => params[p.name]).filter((x) => x !== undefined)] } })
}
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
  if (to !== null) return serve(ctx, { make: () => X.redirect().away(to, 302), route: e.name })
  return run(ctx, e, params)
}

// ── بالمضيف
/** ومعها مسارا /s/ اللذان لا يكتبهما جدولُ Adonis: قيدٌ عربيّ (u) بمقطعين، ومعاملٌ داخل المقطع */
const INLINE = ['store.show.page', 'store.show.sitemap.part']
const compiled = all.filter((e) => (e.domain ? /^(\{slug\}|\{host\})/.test(e.domain) : INLINE.includes(e.name))).map((e) => {
  const where = (n: string) => e.parameters.find((p) => p.name === n)?.where ?? '[^/]+'
  const re = (t: string) => t.split(/(\{\w+\})/).map((x) => (/^\{\w+\}$/.test(x) ? `(?<${x.slice(1, -1)}>${where(x.slice(1, -1))})` : x.replace(/[.\\+*?^${}()|[\]]/g, '\\$&'))).join('')
  // قيودُ المانيفست بصيغة PCRE: الشرطةُ المهرَّبة خارج الأقواس لا يقبلها علَمُ u
  const js = (x: string) => x.replace(/super\\-admin/g, 'super-admin').replace(/\\p\{Arabic\}/g, '\\p{Script=Arabic}')
  return { e, host: e.domain ? new RegExp(`^${js(re(e.domain))}$`, 'iu') : null, path: new RegExp(`^${js(re(e.uri))}$`, 'u') }
})
const decode = (p: string) => { try { return decodeURIComponent(p) } catch { return p } }
export default class Host {
  async handle(ctx: HttpContext, next: () => Promise<void>) {
    const host = String(ctx.request.header('host') ?? '').toLowerCase().replace(/:\d+$/, '')
    const method = ctx.request.method() === 'HEAD' ? 'GET' : ctx.request.method()
    const path = decode(ctx.request.url())
    for (const c of compiled) {
      if (c.e.method !== method) continue
      const h = c.host ? c.host.exec(host) : null
      const p = c.host && !h ? null : c.path.exec(path)
      if (!p) continue
      if (method !== 'GET' && !/^multipart\//i.test(ctx.request.header('content-type') ?? '')) await body(ctx)
      const params = { ...h?.groups, ...p.groups } as Record<string, string>
      const to = await moved(ctx, c.e, params)
      return to !== null ? serve(ctx, { make: () => X.redirect().away(to, 302), route: c.e.name }) : run(ctx, c.e, params)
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
