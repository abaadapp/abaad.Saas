/**
 * C3 — محمِّل أوامر Ace لهذا المجلّد. يُفعَّل بسطرٍ واحد في adonisrc.ts:  commands: [ …, () => import('./app/console/ace.js') ]
 * لا يبدأ مجدولًا ولا عاملًا: كلّ أمرٍ يعمل مرّةً ويخرج.
 */
import { BaseCommand, ListLoader } from '@adonisjs/core/ace'
import { COMMANDS } from './registry.js'
import { withCtx, db } from './ctx.js'
import type { Def } from './define.js'

const camel = (s: string) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase())
export function toAce(def: Def): typeof BaseCommand {
  const Cmd = class extends BaseCommand {
    static commandName = def.name
    static description = def.description
    async run() {
      const self = this as any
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
const loader = new ListLoader(COMMANDS.map(toAce) as any)
export const getMetaData = () => loader.getMetaData()
export const getCommand = (meta: any) => loader.getCommand(meta)
