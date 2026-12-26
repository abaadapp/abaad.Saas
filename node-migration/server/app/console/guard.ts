/**
 * C3 — حارسُ ما يعمل حتّى يُوقَف: المجدولُ والعاملُ، وكلاهما معًا (serve_schedule.ts وserve_worker.ts وserve_background.ts).
 * يرفض ولا يخمّن: ما لم يُصرَّح به كلُّه لا يبدأ شيء. وله بابان لا ثالثَ لهما:
 *   خادمُ اختبار   البيئةُ والقاعدةُ ليستا للإنتاج. ولا يصل شيءٌ إلى خارج الجهاز.
 *   الإنتاج        مغلقٌ افتراضًا (قرارُ المالك). ولا يفتحه إلّا ABAAD_NODE_PRODUCTION وفيه اسمُ القاعدة المتّصل بها مكتوبًا بيد، في بيئة العمليّة نفسها
 *                  لا في ملفّ Laravel المشترك. ومعه يصير كلُّ شيءٍ حقيقيًّا: docs/SCHEDULER-CUTOVER-PLAN.md §8.
 */
import { type Ctx, env } from './ctx.js'
import { localOnly } from './local_only.js'

const PRODUCTION = ['production', 'prod', 'live']
const LOCAL = /^(localhost|127(\.\d+){3}|\[?::1\]?)$/i
const sinks = ['log', 'array', 'null']
export class Refused extends Error {}
const host = (url: string) => { try { return new URL(url).hostname } catch { return '' } }

/** `switches` مفاتيحُ التشغيل وقيمُها المقبولة: ABAAD_NODE_SCHEDULER وABAAD_NODE_WORKER. ويعيد قيمَها وأيُّ البابين هو */
export async function assertMayRun(x: Ctx, switches: Record<string, string[]>): Promise<{ on: Record<string, string>; production: boolean }> {
  const on: Record<string, string> = {}
  for (const [name, allowed] of Object.entries(switches)) {
    const v = on[name] = process.env[name] ?? ''
    if (!allowed.includes(v)) throw new Refused(`${name} must be one of: ${allowed.join(', ')} — it is ${v === '' ? 'not set' : `"${v}"`}`)
  }
  // غيابُه عند Laravel يعني production (config/app.php)، ولا يُبنى على غيابٍ شيء
  const app = (env('APP_ENV') ?? '').trim().toLowerCase()
  if (app === '') throw new Refused('APP_ENV is not set (Laravel reads that as production)')
  // القاعدةُ بما تقوله هي لا بما في الإعداد، واسمُها يُكتب بيدٍ مرّةً ثانية
  const db = String((await x.one('select current_database() as d'))!.d), opened = process.env.ABAAD_NODE_PRODUCTION
  const production = PRODUCTION.includes(app)
  if (!production && db.toLowerCase() === 'abaad') throw new Refused(`this is the production database name (${db}) and APP_ENV is "${app}"`)
  if (production && opened !== db) throw new Refused(`APP_ENV is "${app}": Node stays off in production unless ABAAD_NODE_PRODUCTION names the connected database (${db})`)
  if (!production && opened !== undefined) throw new Refused(`ABAAD_NODE_PRODUCTION is set and APP_ENV is "${app}": one of the two is wrong`)
  if (process.env.ABAAD_NODE_DATABASE !== db) throw new Refused(`ABAAD_NODE_DATABASE must name the connected database (${db})`)
  if (production) return { on, production }
  // لا رسالةَ حقيقيّة: البريدُ إلى السجلّ أو إلى خادمٍ على الجهاز نفسه، وMeta بديلٌ محلّيّ
  const mailer = env('MAIL_MAILER', 'log') || 'log'
  if (!sinks.includes(mailer) && !(mailer === 'smtp' && LOCAL.test(env('MAIL_HOST', '127.0.0.1') ?? ''))) throw new Refused(`MAIL_MAILER "${mailer}" would send real mail: use log, or smtp on this machine`)
  for (const k of ['META_GRAPH_URL', 'INSTAGRAM_UNIFIED_GRAPH_URL']) if (!LOCAL.test(host(env(k) ?? ''))) throw new Refused(`${k} must point to a stub on this machine`)
  localOnly() // وما سوى Meta والبريد (Google وPaymob وDNS): كلُّ وصلةٍ إلى خارج الجهاز تُرفض قبل أن تُفتح
  return { on, production }
}
/** ما هو حقيقيٌّ الآن، في سطر البدء: يُقرأ قبل أن يخرج شيء */
export const reach = (production: boolean, mailer: string) => (production ? { production: true, mailer, meta: host(env('META_GRAPH_URL') || 'https://graph.facebook.com'), instagram: host(env('INSTAGRAM_UNIFIED_GRAPH_URL') || 'https://graph.facebook.com'), outbound: 'open' } : { mailer })

/** SIGTERM وSIGINT: لا عملَ جديد، ويُنتظر الجاري. الثانيةُ لا تقتل: systemd يفعل بمهلته */
export function stopper(): { stopped: () => boolean; wait: (ms: number) => Promise<void>; stop: () => void } {
  let done = false; const waiting = new Set<() => void>()
  const stop = () => { done = true; for (const w of waiting) w() }
  process.on('SIGTERM', stop); process.on('SIGINT', stop)
  return { stopped: () => done, stop, wait: (ms) => (done ? Promise.resolve() : new Promise((r) => { const end = () => { clearTimeout(t); waiting.delete(end); r() }; const t = setTimeout(end, ms); waiting.add(end) })) }
}
export const say = (event: string, more: Record<string, unknown> = {}) => void process.stdout.write(JSON.stringify({ at: new Date().toISOString(), event, ...more }) + '\n')
