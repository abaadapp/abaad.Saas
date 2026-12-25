/** C13 — أمرٌ واحد من السجلّ بسطره كما يكتبه المجدول (‎queue:prune-failed --hours=720‎): الخياراتُ من تعريفه، وما لا يعرفه يُرفض. تناديه bin/command.ts */
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { env, withCtx } from './ctx.js'
import { FAILED, type Def, type Input } from './define.js'
import { setTransport } from './mail.js'
import { COMMANDS } from './registry.js'
import { storage } from './support/files.js'

export const known = (name: string): Def | undefined => COMMANDS.find((c) => c.name === name)
export function inputOf(def: Def, argv: string[]): Input {
  const given = new Map<string, string | true>(), args: string[] = []
  for (const a of argv) {
    const m = /^--([^=]+)(?:=([\s\S]*))?$/.exec(a)
    if (!m) { args.push(a); continue }
    const o = def.options?.find((x) => x.name === m[1])
    if (!o) throw new Error(`The "--${m[1]}" option does not exist.`)
    if (Boolean(o.value) !== (m[2] !== undefined)) throw new Error(`The "--${m[1]}" option ${o.value ? 'requires' : 'does not accept'} a value.`)
    given.set(m[1], m[2] ?? true)
  }
  if (args.length > (def.args?.length ?? 0)) throw new Error('Too many arguments.')
  def.args?.forEach((a, i) => { if (args[i] === undefined && (a.required ?? a.default === undefined)) throw new Error(`Not enough arguments (missing: "${a.name}").`) })
  return {
    flag: (n) => given.get(n) === true,
    value: (n) => { const v = given.get(n); return typeof v === 'string' ? v : null },
    arg: (n) => { const i = def.args?.findIndex((a) => a.name === n) ?? -1; return i < 0 ? null : (args[i] ?? def.args![i].default ?? null) },
  }
}
/** ‎MAIL_MAILER=log‎ (وهو الأصل): تُكتب الرسالةُ في سجلٍّ ولا تُرسل. وغيرُه لا ناقلَ له في Node: يسقط الإرسالُ بصوت */
export function mailToLog(): void {
  if ((env('MAIL_MAILER', 'log') ?? 'log') !== 'log') return
  const file = resolve(storage(), '../logs/mail-node.log')
  setTransport(async (m) => { mkdirSync(dirname(file), { recursive: true }); appendFileSync(file, JSON.stringify({ at: new Date().toISOString(), ...m }) + '\n', { mode: 0o640 }) })
}
export async function runCommand(argv: string[]): Promise<number> {
  const def = known(argv[0])
  if (!def) { process.stderr.write(`Command "${argv[0]}" is not ported to Node.\n`); return 64 }
  let input: Input
  try { input = inputOf(def, argv.slice(1)) } catch (e: any) { process.stderr.write(e.message + '\n'); return FAILED }
  return withCtx((x) => def.run(x, input))
}
