/** C9 — ما تقرؤه الواجهةُ المولَّدة من بيئتها: المساراتُ بأسمائها، وconfig المولَّد (يقرأ ‎.env‎ وقتَ التشغيل)، ومجلّداتُ القرص والأصول */
import { resolve } from 'node:path'
import { laravelBase, pocRoot, ziggy } from '../../t4/env.js'
import { configs } from './generated/config.js'
import { resources } from './generated/resources.js'
import { ctx } from './runtime/ctx.js'

/** مجلّدُ Laravel: بجانب ملفّ بيئته على الخادم، وlaravel-ref في التجربة */
const root = process.env.ABAAD_LARAVEL_ENV ? resolve(process.env.ABAAD_LARAVEL_ENV, '..') : resolve(pocRoot, 'laravel-ref')
const under = (env: string, dflt: string, p: string) => resolve(process.env[env] ?? resolve(root, dflt), p.replace(/^\/+/, ''))
const RESOURCE = 'resource:'
/** نصُّ ملفٍّ من resources، أو null إن لم يكن العنوانُ منها. وغيابُه خطأٌ ظاهر لا وسمٌ فارغ */
export const resource = (p: string): string | null => {
  if (!p.startsWith(RESOURCE)) return null
  const k = p.slice(RESOURCE.length)
  if (!Object.hasOwn(resources, k)) throw new Error(`resources/${k} ليس في المولَّد — أعد c9/gen/generate.sh`)
  return resources[k]
}
export const conf = {
  routes: (): Record<string, { uri: string }> => ziggy.routes,
  appUrl: () => laravelBase.replace(/\/+$/, ''),
  publicUrl: (): string => conf.config('filesystems.disks.public.url').replace(/\/+$/, ''),
  config: (k: string): any => (k === 'app.url' ? laravelBase : Object.hasOwn(configs, k) ? configs[k]() : undefined),
  storage: (disk: string) => under('ABAAD_STORAGE_DIR', 'storage', disk === 'public' ? 'app/public' : 'app/private'),
  publicPath: (p: string) => under('ABAAD_PUBLIC_DIR', 'public', p),
  /** ما تدرجه القوالبُ من resources/js وحدةٌ مولَّدة: عنوانٌ يقرؤه `resource` لا ملفٌّ على القرص */
  resourcePath: (p: string) => RESOURCE + p.replace(/^\/+/, ''),
  absolute: (u: string) => (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(u) ? u : ctx().baseUrl + '/' + u.replace(/^\/+/, '')),
}
