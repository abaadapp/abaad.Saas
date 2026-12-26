/**
 * ط0 — تسجيل المسارات من المانيفست. المتحكّم يصرّح بمعالجاته باسم مسار Laravel، والطريقة والمسار ومعاملاته وقيودها (where)
 * وسلسلة الوسائط تأتي من manifest/routes.json المولَّد من Laravel نفسه — فلا يُكتب المسار بيدٍ ولا ينحرف عن المرجع.
 *
 *   registerFromManifest({
 *     'admin.addons.index': [T5aController, 'addons'],
 *   })
 *
 * ما لا يُسجَّل هنا يبقى عند Laravel كما هو (خلف nginx). اسم المسار يُضبط (.as) فتستطيع المعالجات قراءته من ctx.route.name بدل تثبيته داخلها.
 * سلسلة الوسائط: كلّ وسيط في المانيفست يجب أن يكون له مقابل معلَن في MIDDLEWARE_EQUIVALENT (وإلّا فشل الإقلاع بوضوح) — لا مسار يُسجَّل
 * بوسيطٍ لا يُعرف مَن ينفّذه. تنفيذها الفعليّ اليوم داخل guard() (app/t4)؛ وحين تُنقل ط1 تتحوّل القيم إلى وسائط Adonis حقيقيّة بلا تغيير هنا.
 */
import router from '@adonisjs/core/services/router'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { audit } from './registered.js'
export { type Registered, registeredFromManifest } from './registered.js'

type ManifestRoute = {
  method: string; uri: string; name: string | null; domain: string | null; middleware: string[]; middleware_resolved: string[]
  parameters: { name: string; optional: boolean; where: string | null }[]; ref_patch?: boolean
}
type Handler = [() => Promise<any>, string]

/** مقابل كلّ وسيط Laravel في Node. 'guard' = يُنفَّذ اليوم داخل t4/guard (حسب اسم المسار)؛ 'adonis' = وسيط الإطار نفسه؛ 'none' = لا شيء مطلوب في Node. */
export const MIDDLEWARE_EQUIVALENT: Record<string, 'guard' | 'adonis' | 'none'> = {
  web: 'adonis', auth: 'guard', 'export.tenant': 'guard', tenant: 'guard', business: 'guard', panel: 'guard', ability: 'guard', plan: 'guard',
  role: 'guard', may: 'guard', 'pos.branch': 'guard', guest: 'guard', throttle: 'none', verified: 'none', signed: 'none',
}
const base = (m: string) => m.split(':')[0]

let cache: ManifestRoute[] | null = null
function manifest(): ManifestRoute[] {
  if (cache) return cache
  // build/manifest/routes.json (ينسخه scripts/prepare-manifest.mjs في البناء) ثمّ المسار المصدريّ node-migration/manifest/routes.json
  const here = import.meta.dirname
  const candidates = [process.env.MANIFEST_ROUTES, resolve(here, '../../manifest/routes.json'), resolve(here, '../../../manifest/routes.json'), resolve(process.cwd(), 'manifest/routes.json')].filter(Boolean) as string[]
  const file = candidates.find((f) => existsSync(f))
  if (!file) throw new Error('manifest/routes.json غير موجود — شغّل node manifest/generate.mjs أو scripts/prepare-manifest.mjs')
  cache = JSON.parse(readFileSync(file, 'utf8')).routes as ManifestRoute[]
  return cache
}

const trimmed = (uri: string) => uri.replace(/^\/+/, '')
let behindLogin: Set<string> | null = null
/** أوراءَ `auth` هذا المسار؟ (بطريقته ونمطه كما في جدول Laravel: الاسمُ يختلف في ما سُجّل يدويًّا) */
export function needsLogin(method: string, pattern: string | undefined): boolean {
  behindLogin ??= new Set(manifest().filter((r) => !r.domain && r.middleware.some((m) => base(m) === 'auth')).map((r) => `${r.method} ${trimmed(toAdonis(r.uri))}`))
  return behindLogin.has(`${method === 'HEAD' ? 'GET' : method} ${trimmed(pattern ?? '')}`)
}

const toAdonis = (uri: string) => uri.replace(/\{([^}?]+)\?\}/g, ':$1?').replace(/\{([^}]+)\}/g, ':$1')

export function registerFromManifest(declared: Record<string, Handler>, opts: { onlyMethods?: string[] } = {}) {
  const routes = manifest().filter((r) => !r.ref_patch && !r.domain)
  for (const [name, handler] of Object.entries(declared)) {
    const rows = routes.filter((r) => r.name === name && (!opts.onlyMethods || opts.onlyMethods.includes(r.method)))
    if (!rows.length) throw new Error(`manifest: لا مسار باسم «${name}» في routes.json`)
    for (const r of rows) {
      const eq: Record<string, string> = {}
      for (const m of r.middleware) {
        const b = base(m)
        if (!(b in MIDDLEWARE_EQUIVALENT)) throw new Error(`manifest: الوسيط «${m}» في مسار «${name}» بلا مقابل معلَن في MIDDLEWARE_EQUIVALENT`)
        if (b in MIDDLEWARE_EQUIVALENT) eq[m] = MIDDLEWARE_EQUIVALENT[b]
      }
      const pattern = toAdonis(r.uri)
      const route = router.route(pattern, (r.method === 'GET' ? ['GET', 'HEAD'] : [r.method]) as any, handler as any).as(name) // ‏Laravel يسجّل HEAD مع كلّ GET (Router::get)؛ وبدونه 404 لأدوات المراقبة ومعاينة الروابط
      for (const p of r.parameters) if (p.where) route.where(p.name, new RegExp(`^(?:${p.where})$`))
      audit.push({ name, method: r.method, pattern, laravelMiddleware: r.middleware, nodeEquivalent: eq })
    }
  }
}
