/**
 * C3 — حارسُ المُدخلين اللذين يعملان حتّى يُوقَفا (serve_schedule.ts وserve_worker.ts). لخادم اختبارٍ مستقلٍّ وحدَه: قرارُ المالك أنّ مجدولَ Node وعاملَه متوقّفان على الإنتاج.
 * يرفض ولا يخمّن: ما لم يُصرَّح به كلُّه لا يبدأ شيء. ولا مفتاحَ يتخطّاه.
 */
import { type Ctx, db, env } from './ctx.js'

const PRODUCTION = ['production', 'prod', 'live']
const LOCAL = /^(localhost|127(\.\d+){3}|\[?::1\]?)$/i
const sinks = ['log', 'array', 'null']
export class Refused extends Error {}
const host = (url: string) => { try { return new URL(url).hostname } catch { return '' } }

/** `name` مفتاحُ التشغيل: ABAAD_NODE_SCHEDULER أو ABAAD_NODE_WORKER. يعيد قيمتَه */
export async function assertTestServer(x: Ctx, name: string, allowed: string[]): Promise<string> {
  const on = process.env[name] ?? ''
  if (!allowed.includes(on)) throw new Refused(`${name} must be one of: ${allowed.join(', ')} — it is ${on === '' ? 'not set' : `"${on}"`}`)
  // غيابُه عند Laravel يعني production (config/app.php)
  const app = (env('APP_ENV') ?? '').trim().toLowerCase()
  if (app === '' || PRODUCTION.includes(app)) throw new Refused(`APP_ENV is ${app === '' ? 'not set (Laravel reads that as production)' : `"${app}"`}`)
  // القاعدةُ بما تقوله هي لا بما في الإعداد، واسمُها يُكتب بيدٍ مرّةً ثانية
  const db = String((await x.one('select current_database() as d'))!.d)
  if (db.toLowerCase() === 'abaad') throw new Refused('this is the production database name (abaad)')
  if (process.env.ABAAD_NODE_DATABASE !== db) throw new Refused(`ABAAD_NODE_DATABASE must name the connected database (${db})`)
  // لا رسالةَ حقيقيّة: البريدُ إلى السجلّ أو إلى خادمٍ على الجهاز نفسه، وMeta بديلٌ محلّيّ
  const mailer = env('MAIL_MAILER', 'log') || 'log'
  if (!sinks.includes(mailer) && !(mailer === 'smtp' && LOCAL.test(env('MAIL_HOST', '127.0.0.1') ?? ''))) throw new Refused(`MAIL_MAILER "${mailer}" would send real mail: use log, or smtp on this machine`)
  for (const k of ['META_GRAPH_URL', 'INSTAGRAM_UNIFIED_GRAPH_URL']) if (!LOCAL.test(host(env(k) ?? ''))) throw new Refused(`${k} must point to a stub on this machine`)
  return on
}

/**
 * وصلاتٌ تكفي ما يجري معًا. الأمرُ الواحد يمسك وصلتَه ويطلب ثانيةً (شيفرةُ C16 وC9) وثالثةً (معاملتُها)؛ وبأربعٍ — سعةِ المجموعة الافتراضيّة — تقف ثلاثةُ شروطٍ
 * في دقيقةٍ واحدة كلٌّ ينتظر ما في يد صاحبه، فيصمت المجدولُ إلى الأبد. وما بقي ينتظر وصلةً دقيقةً يسقط بخطأٍ يُقال، لا بصمت.
 */
export function room(connections: number): void { const o = (db as any).options; o.max = Math.max(o.max, connections); o.connectionTimeoutMillis = 60000 }
/** لا يجري معًا أكثرُ من `n`: ما زاد ينتظر دورَه */
export function turns(n: number): <T>(work: () => Promise<T>) => Promise<T> {
  let free = n; const queue: (() => void)[] = []
  return async (work) => { if (free > 0) free--; else await new Promise<void>((r) => queue.push(r)); try { return await work() } finally { const next = queue.shift(); if (next) next(); else free++ } }
}

/** SIGTERM وSIGINT: لا عملَ جديد، ويُنتظر الجاري. الثانيةُ لا تقتل: systemd يفعل بمهلته */
export function stopper(): { stopped: () => boolean; wait: (ms: number) => Promise<void>; stop: () => void } {
  let done = false; const waiting = new Set<() => void>()
  const stop = () => { done = true; for (const w of waiting) w() }
  process.on('SIGTERM', stop); process.on('SIGINT', stop)
  return { stopped: () => done, stop, wait: (ms) => (done ? Promise.resolve() : new Promise((r) => { const end = () => { clearTimeout(t); waiting.delete(end); r() }; const t = setTimeout(end, ms); waiting.add(end) })) }
}
export const say = (event: string, more: Record<string, unknown> = {}) => void process.stdout.write(JSON.stringify({ at: new Date().toISOString(), event, ...more }) + '\n')
