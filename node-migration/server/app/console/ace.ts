/**
 * C3 — محمِّل أوامر Ace لهذا المجلّد. يُفعَّل بسطرٍ واحد في adonisrc.ts:  commands: [ …, () => import('./app/console/ace.js') ]
 * كلُّ أمرٍ من أوامر Laravel يعمل مرّةً ويخرج. وثلاثةٌ تبقى حتّى تُوقَف (`node:schedule` و`node:worker`، و`node:background` لهما معًا)، ومطفأةٌ ما لم يُصرَّح بها.
 */
import { BaseCommand, ListLoader } from '@adonisjs/core/ace'
import type { Def } from './define.js'

const camel = (s: string) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase())
export function toAce(def: Def): typeof BaseCommand {
  const Cmd = class extends BaseCommand {
    static commandName = def.name
    static description = def.description
    async run() {
      const self = this as any
      const { withCtx, db } = await import('./ctx.js')
      try {
        this.exitCode = await withCtx((x) => def.run(x, {
          flag: (n) => self[camel(n)] === true,
          value: (n) => (self[camel(n)] === undefined || self[camel(n)] === null ? null : String(self[camel(n)])),
          arg: (n) => (self[camel(n)] === undefined || self[camel(n)] === null ? null : String(self[camel(n)])),
        }))
      } finally { await db.end() }
    }
  }
  Cmd.boot()
  for (const a of def.args ?? []) Cmd.defineArgument(camel(a.name), { type: 'string', argumentName: a.name, required: a.required ?? a.default === undefined, default: a.default })
  for (const o of def.options ?? []) Cmd.defineFlag(camel(o.name), { type: o.value ? 'string' : 'boolean', flagName: o.name, description: o.description, allowEmptyValue: true } as any)
  return Cmd as any
}
/**
 * السجلُّ يُحمَّل عند السؤال لا عند الاستيراد: كلُّ `node ace …` (ومنه build على جهازٍ بلا قاعدة ولا ‎.env‎ لـLaravel) يمرّ من هنا.
 * فإن غابت البيئةُ غابت هذه الأوامرُ وحدَها وقيل ذلك، ولم يسقط ace كلُّه.
 */
/** ما يعمل حتّى يُوقَف — مطفأٌ بلا مفتاحه، وعلى الإنتاج بمفتاحين (guard.ts). ليس من أوامر Laravel فلا يدخل السجلّ */
function service(name: string, description: string, file: string): typeof BaseCommand {
  const Cmd = class extends BaseCommand {
    static commandName = name
    static description = description
    static options = { startApp: true }
    async run() {
      const { db } = await import('./ctx.js')
      try { await (await import(file)).serve() } catch (e: any) { process.stderr.write(`${name}: ${e.message}\n`); this.exitCode = 1 } finally { await db.end() }
    }
  }
  Cmd.boot()
  return Cmd as any
}
const SERVICES = [service('node:schedule', 'Run the schedule until stopped (off unless switched on)', './serve_schedule.js'), service('node:worker', 'Work the queue until stopped (off unless switched on)', './serve_worker.js'), service('node:background', 'Both in one process, until stopped (off unless switched on)', './serve_background.js')]
let loader: Promise<ListLoader<any>> | null = null
const load = () => (loader ??= import('./state.js').then(({ commands }) => commands()).then((all) => new ListLoader([...all.map(toAce), ...SERVICES] as any), (e) => {
  if (process.env.ACE_DEBUG || !['build', undefined].includes(process.argv[2])) process.stderr.write(`console commands are unavailable: ${e.message}\n`)
  return new ListLoader([])
}))
export const getMetaData = async () => (await load()).getMetaData()
export const getCommand = async (meta: any) => (await load()).getCommand(meta)
