/**
 * C3 — محمِّل أوامر Ace لهذا المجلّد. يُفعَّل بسطرٍ واحد في adonisrc.ts:  commands: [ …, () => import('./app/console/ace.js') ]
 * لا يبدأ مجدولًا ولا عاملًا: كلّ أمرٍ يعمل مرّةً ويخرج.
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
let loader: Promise<ListLoader<any>> | null = null
const load = () => (loader ??= import('./registry.js').then(({ COMMANDS }) => new ListLoader(COMMANDS.map(toAce) as any), (e) => {
  if (process.env.ACE_DEBUG || !['build', undefined].includes(process.argv[2])) process.stderr.write(`console commands are unavailable: ${e.message}\n`)
  return new ListLoader([])
}))
export const getMetaData = async () => (await load()).getMetaData()
export const getCommand = async (meta: any) => (await load()).getCommand(meta)
