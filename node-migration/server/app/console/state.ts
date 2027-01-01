/**
 * C3 — حالُ كلّ مدخلٍ في الجدول وكلّ مهمّةٍ في الطابور عند Node: يعمل، أو يُرفض بسببه. منه يقرّر المُدخلان ما يشغّلان، ومنه جدولُ PROGRESS (c3/state.mjs).
 * ما يأتي من غيرنا (C14 وC15 وC16) يُقرأ من ملفّه حين يوجد في الشجرة: يصدّر ‎COMMANDS: Def[]‎ أو ‎HANDLERS‎ — ولا يُعدَّل شيءٌ هنا إلّا سطرُه في EXTERNAL.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { type Ctx, env, envOn } from './ctx.js'
import { State } from '../products/support/image_store.js'
import { waiting } from '../flows/run.js'
import type { Def } from './define.js'
import { generated, has } from './generated.js'
import type { Handler } from './queue_worker.js'
import { COMMANDS } from './registry.js'
import type { Entry } from './schedule.js'

const EXTERNAL = { commands: ['../t11/gen/commands', '../flows/commands', '../products/console_commands', '../pdf/console_commands'], handlers: ['../t11/gen/jobs', '../pdf/jobs'] }
const here = (f: string) => ['.ts', '.js'].some((x) => existsSync(resolve(import.meta.dirname, f + x)))
const load = async (list: string[], name: string): Promise<any[]> => { const out: any[] = []; for (const f of list) if (here(f)) { const v = (await import(f + '.js'))[name]; if (v) out.push(v) } return out }

let defs: Promise<Def[]> | null = null
export const commands = (): Promise<Def[]> => (defs ??= load(EXTERNAL.commands, 'COMMANDS').then((more) => [...COMMANDS, ...more.flat()]))
export const nameOf = (command: string) => command.split(' ')[0]

/** ما يبقى خارج النسخة بقرارٍ أو لأنّ صاحبَه لم يسلّمه بعد. ومن سُلّم أمرُه يُحذف سطرُه */
const WHY: Record<string, string> = {
  'purge:check': 'permanent deletion of a shop is switched off (owner decision); nothing to prepare for',
}
const OWNER: [RegExp, string][] = [[/^(whatsapp|instagram|crm):/, 'waits for C16'], [/^images:/, 'waits for C14']]
/** null = يعمل. وغيرُه سببُ الرفض */
export async function refusal(e: Entry): Promise<string | null> {
  const name = nameOf(e.command)
  if (name === 'store:fulfil-paid-intents' && !has('website', 'PaidIntents')) return 'needs C9 code (PaidIntents), not in this tree'
  if (name === 'invoices:remind' && !['Receivables', 'WhatsAppAutomation'].every((c) => has('whatsapp', c))) return 'needs C16 code (WhatsAppAutomation), not in this tree'
  if (name === 'backup:run' && !here('../shell/backup_service')) return 'needs C10 code (backup_service), not in this tree'
  if (name === 'pos:printing-watch' && !here('../settings/till_health')) return 'needs C4 code (till_health), not in this tree'
  if (!(await commands()).some((d) => d.name === name)) return WHY[name] ?? OWNER.find(([r]) => r.test(name))?.[1] ?? 'not ported'
  if (e.when && !WHEN[e.when] && !(e.when.includes('::') && has('whatsapp', e.when.split('::')[0]))) return `its condition is not ported: ${e.when}`
  return null
}

const filled = (k: string) => (env(k) ?? '').trim() !== ''
/** شروطُ `->when()` بأسمائها في schedule.ts */
const WHEN: Record<string, (x: Ctx) => Promise<boolean>> = {
  'WhatsAppFlows::waiting': waiting,
  'GoogleBusiness::configured': async () => ['GOOGLE_BUSINESS_CLIENT_ID', 'GOOGLE_BUSINESS_CLIENT_SECRET', 'GOOGLE_BUSINESS_REDIRECT'].every(filled),
  'config pos.daily_printing_audit': async () => envOn('POS_PRINTING_AUDIT_ENABLED'),
  'config images.backfill': async () => envOn('IMAGES_BACKFILL'),
  'config images.backlog and ImageState has work': async () => (env('IMAGES_BACKLOG') === null || envOn('IMAGES_BACKLOG')) && (Object.keys(State.waiting()).length > 0 || State.missed() !== null),
}
export async function whenPasses(x: Ctx, e: Entry): Promise<boolean> {
  if (!e.when) return true
  if (WHEN[e.when]) return WHEN[e.when](x)
  const m = /^(\w+)::(\w+)(?: !== (\w+))?$/.exec(e.when)
  if (!m) throw new Error(`condition not ported: ${e.when}`)
  const got = await generated('whatsapp', x, async ({ classOf }) => classOf('App\\Support\\' + m[1])[m[2]]())
  return m[3] === undefined ? Boolean(got) : got !== m[3]
}

// ── الطابور ──
export const JOBS = ['App\\Jobs\\AnswerInstagramEvent', 'App\\Jobs\\BuildBusinessArchive', 'App\\Jobs\\IssueWhatsAppOrderPayment', 'App\\Jobs\\PurgeBusiness', 'App\\Jobs\\RequestWhatsAppCoexistenceSync', 'App\\Jobs\\SendPlatformInvoiceWhatsApp', 'App\\Jobs\\SendSignupQuoteWhatsApp', 'App\\Jobs\\SendWebsiteLeadWhatsAppAlert', 'App\\Jobs\\SendWhatsAppMessage', 'App\\Mail\\NewOrderMail', 'App\\Mail\\WebsiteLeadMail'] as const
const JOB_WHY: Record<string, string> = { 'App\\Jobs\\PurgeBusiness': 'permanent deletion of a shop is switched off (owner decision)', 'App\\Jobs\\BuildBusinessArchive': 'waits for C15 (archive builder)', 'App\\Jobs\\SendWebsiteLeadWhatsAppAlert': 'waits for C16' }
let jobs: Promise<Record<string, Handler>> | null = null
/** ما يجوز لعاملٍ أن يأخذه. البريدان منّا، وما عداهما ممّن يملكه */
export const handlers = (): Promise<Record<string, Handler>> => (jobs ??= Promise.all([import('./mail_jobs.js'), load(EXTERNAL.handlers, 'HANDLERS')]).then(([m, more]) => Object.assign({}, ...more, m.HANDLERS)))
export const jobRefusal = async (name: string): Promise<string | null> => ((await handlers())[name] ? null : JOB_WHY[name] ?? 'not ported')
