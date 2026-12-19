/** نقل RouteGroups::table — أنماط المجموعة من config/ziggy.php (مُصدَّرة)، و«!» يستثني. */
import { K, ziggy } from './env.js'

const esc = (p: string) => p.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&').replace(/\\\*/g, '.*')
const rx = (list: string[]) => new RegExp('^(?:' + list.map(esc).join('|') + ')$', 'su')

export function routesFor(group: string): Record<string, unknown> {
  if (group === 'all') return ziggy.routes
  const patterns: string[] = K.ZIGGY_GROUPS[group] ?? []
  if (!patterns.length) return {}
  const never = patterns.filter((p) => p.startsWith('!')).map((p) => p.slice(1))
  const take = rx(patterns)
  const skip = never.length ? rx(never) : null
  return Object.fromEntries(Object.entries(ziggy.routes).filter(([name]) => take.test(name) && !(skip && skip.test(name))))
}

export function tableFor(group: string, baseUrl: string) {
  const u = new URL(baseUrl)
  return { ...ziggy, url: baseUrl, port: u.port ? Number(u.port) : null, routes: routesFor(group) }
}
