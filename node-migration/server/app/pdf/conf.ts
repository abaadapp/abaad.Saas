/** C15 — ما تقرؤه الأوراقُ من إعداد التطبيق: المساراتُ بأسمائها، وقيمُ config المولَّدة، ومجلّداتُ القرص */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { laravelBase, pocRoot, ziggy } from '../t4/env.js'
import { fromJs } from './runtime/core.js'
let cfg: Record<string, any> | null = null
export const conf = {
  routes: (): Record<string, { uri: string }> => ziggy.routes,
  appUrl: () => laravelBase.replace(/\/+$/, ''),
  /** filesystems.disks.public.url */
  publicUrl: (): string => conf.config('filesystems.disks.public.url').replace(/\/+$/, ''),
  config: (k: string): any => {
    if (k === 'app.url') return laravelBase
    cfg ??= JSON.parse(readFileSync(resolve(import.meta.dirname, 'generated/config.json'), 'utf8'))
    return k in cfg! ? fromJs(cfg![k]) : undefined
  },
  storage: (disk: string) =>
    process.env.ABAAD_STORAGE_DIR
      ? resolve(process.env.ABAAD_STORAGE_DIR, disk === 'public' ? 'app/public' : 'app/private')
      : resolve(pocRoot, 'laravel-ref/storage', disk === 'public' ? 'app/public' : 'app/private'),
}
