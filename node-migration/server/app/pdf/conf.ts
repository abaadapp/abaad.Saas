/** C15 — ما تقرؤه الأوراقُ من إعداد التطبيق: المساراتُ بأسمائها، وقيمُ config المولَّدة، ومجلّداتُ القرص */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { appKeyRaw, laravelBase, laravelEnvValue, pocRoot, ziggy } from '../t4/env.js'
import { fromJs } from './runtime/core.js'
let cfg: Record<string, any> | null = null
/** ‎env($name, $default)‎ كما يقرؤها Laravel من ملفّه: «true» و«(empty)» وأخواتُها قيمٌ لا نصوص */
const env = (e: { $env: string; default: any; cast?: string }) => {
  const raw = laravelEnvValue(e.$env, '\0')
  const word: Record<string, any> = { true: true, '(true)': true, false: false, '(false)': false, empty: '', '(empty)': '', null: null, '(null)': null }
  const v = raw === '\0' ? e.default : raw.toLowerCase() in word ? word[raw.toLowerCase()] : raw
  return e.cast === 'bool' ? !(v === null || v === false || v === '' || v === '0' || v === 0) : v
}
let ascii: Record<string, string> | null = null
export const conf = {
  routes: (): Record<string, { uri: string }> => ziggy.routes,
  appUrl: () => laravelBase.replace(/\/+$/, ''),
  /** filesystems.disks.public.url */
  publicUrl: (): string => laravelBase.replace(/\/+$/, '') + '/storage',
  config: (k: string): any => {
    if (k === 'app.url') return laravelBase
    if (k === 'app.key') return appKeyRaw
    if (k === 'filesystems.disks.public.url') return conf.publicUrl()
    cfg ??= JSON.parse(readFileSync(resolve(import.meta.dirname, 'generated/config.json'), 'utf8'))
    if (!(k in cfg!)) return undefined
    const v = cfg![k]
    return v !== null && typeof v === 'object' && '$env' in v ? env(v) : fromJs(v)
  },
  ascii: (): Record<string, string> => (ascii ??= JSON.parse(readFileSync(resolve(import.meta.dirname, 'generated/ascii.json'), 'utf8'))),
  storage: (disk: string) =>
    process.env.ABAAD_STORAGE_DIR
      ? resolve(process.env.ABAAD_STORAGE_DIR, disk === 'public' ? 'app/public' : 'app/private')
      : resolve(pocRoot, 'laravel-ref/storage', disk === 'public' ? 'app/public' : 'app/private'),
}
