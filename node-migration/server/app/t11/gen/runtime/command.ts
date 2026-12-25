/** C13 — ‎Illuminate\Console\Command‎: خياراتُ الأمر ومخرجاتُه. من يشغّله يضبطهما (console/commands/channels.ts) */
import { s } from './core.js'

export class Command {
  static SUCCESS = 0
  static FAILURE = 1
  static INVALID = 2
  given: Record<string, any> = {}
  write: (line: string) => void = () => {}
  option(name: any) { return this.given[s(name)] ?? null }
  argument(name: any) { return this.given[s(name)] ?? null }
  line(text: any) { this.write(s(text)) }
  info(text: any) { this.line(text) }
  warn(text: any) { this.line(text) }
  error(text: any) { this.line(text) }
  comment(text: any) { this.line(text) }
  newLine() { this.write('') }
}
