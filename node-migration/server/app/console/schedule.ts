/**
 * C3 — تعريفُ المجدول كما في routes/console.php: الأمرُ والموعدُ ومنعُ التداخل والخلفيّة، بترتيب التعريف نفسه (وبه يُشغَّل ما حلّ في الدقيقة الواحدة).
 * تعريفٌ لا أكثر: **لا شيء هنا يبدأ مجدولًا**، ولا يُستورد من مسارٍ يعمل. مجدولُ Laravel هو المالك (قرار المالك 2026-12-22).
 * c3/schedule-check.mjs يطابقه بمدخلات Laravel حقلًا حقلًا، ثمّ دقيقةً دقيقةً على 400 يوم.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'
import { APP_TZ, type DateTime, now } from './clock.js'
import { env } from './ctx.js'
import { type Querier, acquireLock, releaseLock } from './laravel_queue.js'

export type Entry = {
  command: string; cron: string
  /** withoutOverlapping: دقائقُ بقاء القفل إن مات حاملُه؛ null = بلا قفل */
  overlap: number | null
  background?: boolean
  /** شرطُ `when` عند Laravel باسمه — يُقيَّم ساعةَ الموعد */
  when?: string
}
const DAY = 1440
const at = (command: string, cron: string, o: Partial<Entry> = {}): Entry => ({ command, cron, overlap: DAY, ...o })
const batch = (k: string) => Math.trunc(Number(env(k, '10')))

export const SCHEDULE: Entry[] = [
  at('subscriptions:expire', '10 0 * * *'),
  at('instagram:refresh-tokens', '30 4 * * *'),
  at('whatsapp:run-campaigns', '* * * * *', { overlap: 10, background: true, when: 'WhatsAppCampaigns::waiting' }),
  at('whatsapp:run-campaigns --templates', '40 * * * *', { background: true, when: 'WhatsAppCampaigns::templatesWaiting' }),
  at('whatsapp:run-flows', '* * * * *', { overlap: 10, background: true, when: 'WhatsAppFlows::waiting' }),
  at('whatsapp:run-flows --templates', '50 * * * *', { overlap: 10, background: true, when: 'WhatsAppFlows::waiting' }),
  at('whatsapp:adopt-numbers', '* * * * *', { overlap: 10, background: true, when: 'WhatsAppSender::waiting' }),
  at('whatsapp:adopt-numbers --watch', '25 * * * *', { background: true, when: 'WhatsAppSender::watching' }),
  at('instagram:answer-pending', '*/5 * * * *', { when: 'InstagramPlatform::mode !== off' }),
  at('payment-links:expire', '0 * * * *'),
  at('customer-invoices:reconcile-preparations', '*/10 * * * *'),
  at('customer-invoices:reconcile-loyalty', '*/10 * * * *'),
  at('backup:run', '0 2 * * *'),
  at('payroll:open-drafts', '0 6 1 * *'),
  at('payroll:accrue-expenses', '20 6 * * *'),
  at('expenses:release-prepaid', '30 5 1 * *'),
  at('archive:monthly', '0 3 1 * *'),
  at('archive:weekly', '0 4 * * 1'),
  at('trash:purge', '30 2 * * *'),
  at('queue:prune-failed --hours=720', '30 3 * * *'),
  at('cache:prune-expired', '40 3 * * *'),
  at('subscriptions:notify', '30 7 * * *'),
  at('domains:check', '0 5 * * *'),
  at('invoices:remind', '0 9 * * *'),
  at('whatsapp:sync-templates', '0 * * * *'),
  at('crm:sync-website-lead-alert', '0 * * * *'),
  at('whatsapp:own-billing', '30 6 * * *'),
  // في Node وحده: من أضاف بطاقته عند Meta ولم يعد إلى أبعاد (المالك 2027-01-02)
  at('whatsapp:own-billing --waiting', '5-59/10 * * * *', { overlap: 10, background: true, when: 'WhatsAppBillingSelf::waiting' }),
  at('google:sync-reviews', '25 * * * *', { background: true, when: 'GoogleBusiness::configured' }),
  at('alerts:low-stock', '0 8 * * *'),
  at('pos:printing-watch', '20 6 * * *', { overlap: null, when: 'config pos.daily_printing_audit' }),
  at('reports:email', '0 7 1 * *'),
  at('alerts:smart', '30 8 * * *'),
  at('report:daily-summary', '55 23 * * *'),
  at('finance:post-missing-sales', '30 1 * * *'),
  at('store:fulfil-paid-intents', '*/5 * * * *'),
  at('purge:check', '10 6 * * *'),
  at(`images:optimize --apply --limit=${batch('IMAGES_BACKFILL_BATCH')}`, '*/15 * * * *', { background: true, when: 'config images.backfill' }),
  at(`images:optimize --backlog --limit=${batch('IMAGES_BACKLOG_BATCH')}`, '*/10 * * * *', { background: true, when: 'config images.backlog and ImageState has work' }),
]

// ── مُطابقُ cron: خمسةُ حقول، `*` و`*/n` و`a-b` و`a-b/n` والقوائم ──
const RANGES: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]]
function field(text: string, [lo, hi]: [number, number]): Set<number> {
  const out = new Set<number>()
  for (const part of text.split(',')) {
    const m = /^(?:\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(part)
    if (!m) throw new Error(`invalid cron field: ${text}`)
    const from = m[1] === undefined ? lo : Number(m[1]), to = m[1] === undefined ? hi : m[2] !== undefined ? Number(m[2]) : m[3] !== undefined ? hi : from, step = Number(m[3] ?? 1)
    if (from < lo || to > hi || from > to || step < 1) throw new Error(`invalid cron field: ${text}`)
    for (let v = from; v <= to; v += step) out.add(v)
  }
  return out
}
export type Cron = { minute: Set<number>; hour: Set<number>; dom: Set<number>; month: Set<number>; dow: Set<number>; either: boolean }
export function parseCron(expr: string): Cron {
  const f = expr.trim().split(/\s+/); if (f.length !== 5) throw new Error(`invalid cron: ${expr}`)
  const [minute, hour, dom, month, dow] = f.map((t, i) => field(t, RANGES[i])); if (dow.has(7)) dow.add(0)
  // حين يُقيَّد يومُ الشهر ويومُ الأسبوع معًا يكفي أحدُهما
  return { minute, hour, dom, month, dow, either: f[2] !== '*' && f[4] !== '*' }
}
export function cronDue(c: Cron, t: DateTime): boolean {
  const dom = c.dom.has(t.day), dow = c.dow.has(t.weekday % 7)
  return c.minute.has(t.minute) && c.hour.has(t.hour) && c.month.has(t.month) && (c.either ? dom || dow : dom && dow)
}
const compiled = new Map<string, Cron>()
/** ما يحلّ في هذه الدقيقة بتوقيت التطبيق، بترتيب التعريف (قبل شروط when) */
export function dueAt(t: DateTime = now()): Entry[] {
  const local = t.setZone(APP_TZ)
  return SCHEDULE.filter((e) => { let c = compiled.get(e.cron); if (!c) compiled.set(e.cron, (c = parseCron(e.cron))); return cronDue(c, local) })
}

/** Event::mutexName — الاسمُ نفسُه الذي يأخذه مجدولُ Laravel: فلو عمل الاثنان يومَ الانتقال لم يجرِ الأمرُ مرّتين معًا */
export const mutexName = (e: Entry) => 'framework/schedule-' + createHash('sha1').update(e.cron + 'php artisan ' + e.command).digest('hex')
/** يشغّل العملَ تحت قفل Laravel (CacheEventMutex على cache_locks). false = غيرُه يحمله، فيُتخطّى */
export async function withoutOverlapping(q: Querier, e: Entry, work: () => Promise<void>): Promise<boolean> {
  if (e.overlap === null) { await work(); return true }
  if ((await acquireLock(q, mutexName(e), e.overlap * 60)) === null) return false
  try { await work() } finally { await releaseLock(q, mutexName(e)) }
  return true
}

// ── المالكُ أثناء التحويل ──
/** ما يملكه Node من المجدول (SCHEDULE_OWNED_BY_NODE، أسماءٌ بفواصل). الفارغُ أو الغائبُ = لا شيء. واسمٌ لا يعرفه المجدولُ يرمي: خطأُ إملاءٍ لا يصير أمرًا لا يشغّله أحد */
export function ownedByNode(list: string | null = env('SCHEDULE_OWNED_BY_NODE', '')): Entry[] {
  const names = (list ?? '').split(',').map((v) => v.trim()).filter(Boolean)
  for (const n of names) if (!SCHEDULE.some((e) => e.command === n)) throw new Error(`SCHEDULE_OWNED_BY_NODE: no such schedule entry: ${n}`)
  return SCHEDULE.filter((e) => names.includes(e.command))
}
/**
 * بعد Laravel لا مجدولَ غيرُه: ABAAD_NODE_SCHEDULE=all في بيئة العمليّة يعطيه كلَّ ما يستطيع تشغيلَه، وABAAD_NODE_SCHEDULE_EXCEPT ما يبقى مطفأً بقرارِ المالك.
 * null = لم يُعطَ الكلّ، فالقائمةُ المشتركة هي الحكم. وقيمةٌ أخرى أو اسمٌ مجهول يرميان
 */
export function ownsAll(): { except: string[] } | null {
  const v = process.env.ABAAD_NODE_SCHEDULE ?? '', except = (process.env.ABAAD_NODE_SCHEDULE_EXCEPT ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (v === '') { if (except.length) throw new Error('ABAAD_NODE_SCHEDULE_EXCEPT is set without ABAAD_NODE_SCHEDULE=all'); return null }
  if (v !== 'all') throw new Error(`ABAAD_NODE_SCHEDULE must be "all": "${v}"`)
  for (const n of except) if (!SCHEDULE.some((e) => e.command === n)) throw new Error(`ABAAD_NODE_SCHEDULE_EXCEPT: no such schedule entry: ${n}`)
  return { except }
}
/**
 * ما حلّ موعدُه والعاملُ متوقّفٌ (تركيبٌ أو إعادةُ تشغيل)، قبل `t` بأقلَّ من `minutes`: لكلّ أمرٍ آخرُ موعدٍ له. المطالبةُ (claimRun) تمنع أن يُعاد ما جرى.
 * لا يُستدرك ما يعود من نفسه في المدّة نفسها، ولا ما كان قبل منتصف الليل: تقريرُ اليوم لا يُكتب عن غيره.
 */
export function missedBefore(t: DateTime, minutes: number, owned: Entry[]): { entry: Entry; due: DateTime }[] {
  const local = t.setZone(APP_TZ).startOf('minute'), out: { entry: Entry; due: DateTime }[] = [], soon = new Set<Entry>()
  for (let i = 1; i <= minutes; i++) for (const e of dueAt(local.plus({ minutes: i }))) soon.add(e)
  for (let i = 0; i < minutes; i++) { const due = local.minus({ minutes: i }); if (!due.hasSame(local, 'day')) break; for (const entry of dueAt(due)) if (owned.includes(entry) && !soon.has(entry) && !out.some((v) => v.entry === entry)) out.push({ entry, due }) }
  return out.reverse()
}
/**
 * القفلُ لا يحمي إلّا إن كان مكانًا واحدًا يراه الطرفان: مخزنُ الكاش في Laravel قاعدةُ البيانات نفسُها، بجدول الأقفال واتّصاله الافتراضيّين.
 * وغيرُ ذلك (Redis، ملفّ، جدولٌ آخر) يعني أنّ كلَّ طرفٍ يقفل بابَه: يُرفض التشغيل، ولا يُشغَّل بلا حارس.
 */
export function assertSharedLocks(): void {
  const store = env('CACHE_STORE', 'database') || 'database'
  if (store !== 'database') throw new Error(`schedule: CACHE_STORE is "${store}", not "database" — Laravel and Node would not see each other's locks`)
  for (const k of ['DB_CACHE_CONNECTION', 'DB_CACHE_LOCK_CONNECTION', 'DB_CACHE_LOCK_TABLE']) if (env(k)) throw new Error(`schedule: ${k} is set — Node takes its locks in cache_locks on the main connection`)
}
/**
 * CacheSchedulingMutex (`onOneServer` عند Laravel) — مطالبةٌ واحدةٌ لكلّ أمرٍ وموعد، على cache_locks نفسِه، ولا تُحرَّر بعد التشغيل بل تنقضي بعد ساعة.
 * قفلُ التداخل يمنع أن يجري الطرفان معًا؛ وهذه تمنع أن يجري أحدُهما **بعد** الآخر في الموعد نفسِه. لا تحمي إلّا إن طالب الطرفان: يلزمها `->onOneServer()` في routes/console.php.
 */
export const claimRun = async (q: Querier, e: Entry, t: DateTime): Promise<boolean> => (await acquireLock(q, mutexName(e) + t.setZone(APP_TZ).toFormat('HHmm'), 3600)) !== null
/**
 * DeployHold — ملفٌّ يكتبه حسابُ النشر في جذر Laravel ما دام يبدّل الكود (`.deploy-hold`، أو `DEPLOY_HOLD_FILE`). يُسأل قبل المطالبة، فلا يُستهلك موعدٌ أمسكه النشر.
 * وLaravel يتجاهل ملفًّا جاوز نصفَ ساعةٍ إن كان الكودُ على قاعدته؛ وNode لا يعرف ذلك فيبقى ممسكًا ما بقي الملفّ: يقف ولا يخمّن.
 */
export const deployHolds = (): boolean => existsSync(env('DEPLOY_HOLD_FILE') || resolve(process.env.ABAAD_LARAVEL_ENV ? dirname(process.env.ABAAD_LARAVEL_ENV) : resolve(pocRoot, 'laravel-ref'), '.deploy-hold'))
/** تشغيلةُ أمرٍ في موعده: ما لا يملكه Node لا يُلمس، ثمّ المطالبة، ثمّ قفلُ التداخل. تناديها serve_schedule.ts */
export async function runOwned(q: Querier, e: Entry, t: DateTime, work: () => Promise<void>, owned = ownedByNode()): Promise<'not-ours' | 'held' | 'already-ran' | 'overlapping' | 'ran'> {
  if (!owned.includes(e)) return 'not-ours'
  assertSharedLocks()
  if (deployHolds()) return 'held'
  if (!(await claimRun(q, e, t))) return 'already-ran'
  return (await withoutOverlapping(q, e, work)) ? 'ran' : 'overlapping'
}
