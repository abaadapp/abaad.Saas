/** C9 — ما تقرؤه الواجهةُ المولَّدة من بيئتها: المساراتُ بأسمائها، وconfig المولَّد (يقرأ ‎.env‎ وقتَ التشغيل)، ومجلّداتُ القرص والأصول */
import { resolve } from 'node:path'
import { laravelBase, pocRoot, ziggy } from '../../t4/env.js'
import { configs } from './generated/config.js'
import { ctx } from './runtime/ctx.js'

const under = (env: string, dflt: string, p: string) => resolve(process.env[env] ?? resolve(pocRoot, 'laravel-ref', dflt), p.replace(/^\/+/, ''))
export const conf = {
  routes: (): Record<string, { uri: string }> => ziggy.routes,
  appUrl: () => laravelBase.replace(/\/+$/, ''),
  publicUrl: (): string => conf.config('filesystems.disks.public.url').replace(/\/+$/, ''),
  config: (k: string): any => (k === 'app.url' ? laravelBase : Object.hasOwn(configs, k) ? configs[k]() : undefined),
  storage: (disk: string) => under('ABAAD_STORAGE_DIR', 'storage', disk === 'public' ? 'app/public' : 'app/private'),
  publicPath: (p: string) => under('ABAAD_PUBLIC_DIR', 'public', p),
  /** ما تدرجه القوالبُ من resources/js منسوخٌ بجانب المولَّد */
  resourcePath: (p: string) => resolve(import.meta.dirname, 'generated/resources', p.replace(/^\/+/, '')),
  absolute: (u: string) => (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(u) ? u : ctx().baseUrl + '/' + u.replace(/^\/+/, '')),
}
