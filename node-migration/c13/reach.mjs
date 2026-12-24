// C13 — which server/app modules can a request, a command or a middleware still reach? Static and dynamic imports, from start/, config/, commands/, bin/ and adonisrc.ts. Prints what nothing reaches (a duplicate left behind by a merge).
//   node c13/reach.mjs [prefix]       and with --who <file>, the modules that import it
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
const S = resolve(import.meta.dirname, '../server'), all = [], walk = (d) => { for (const f of readdirSync(d)) { const p = resolve(d, f); if (f === 'node_modules') continue; statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') && all.push(p) } }
for (const d of ['app', 'start', 'config', 'commands', 'bin', 'providers', 'database']) if (existsSync(resolve(S, d))) walk(resolve(S, d)); all.push(resolve(S, 'adonisrc.ts'))
const alias = JSON.parse(readFileSync(resolve(S, 'package.json'), 'utf8')).imports, edges = new Map()
const find = (from, x) => { let p = null; if (x.startsWith('.')) p = resolve(dirname(from), x); else if (x.startsWith('#')) for (const [k, v] of Object.entries(alias)) { const a = k.replace('*', ''), t = typeof v === 'string' ? v : v.default; if (x.startsWith(a)) p = resolve(S, t.replace('*', x.slice(a.length))) } if (!p) return null; for (const c of [p.replace(/\.js$/, '.ts'), p, p + '.ts']) if (existsSync(c) && c.endsWith('.ts')) return c; return null }
for (const f of all) edges.set(f, [...new Set([...readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"`]([.#][^'"`]+)['"`]/g)].map((m) => find(f, m[1])).filter(Boolean))])
const seen = new Set(), go = (f) => { if (seen.has(f)) return; seen.add(f); for (const x of edges.get(f) ?? []) go(x) }
for (const f of all) if (!relative(S, f).startsWith('app/')) go(f)
const A = process.argv.slice(2), who = A.indexOf('--who')
if (who >= 0) { const t = resolve(S, A[who + 1]); for (const [f, e] of edges) if (e.includes(t)) console.log(`${seen.has(f) ? 'live' : 'dead'}  ${relative(S, f)}`) }
else { const dead = all.filter((f) => !seen.has(f) && relative(S, f).startsWith('app/' + (A[0] ?? ''))); for (const f of dead) console.log(`${relative(S, f)}  ${readFileSync(f, 'utf8').split('\n').length}`); console.log(`${dead.length} of ${all.length} modules are reached by nothing`) }
