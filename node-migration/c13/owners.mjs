// C13 — every manifest row without code in an earlier round: who owns it, and on which branch it is registered now. Nothing typed in but the rules of owners.json.
//   node c13/owners.mjs <routes list json of the earlier round> <routes list json of this round> [--md]
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { compute, loadRoutes, rkey as key } from '../manifest/lib.mjs'
const read = (f) => JSON.parse(readFileSync(f, 'utf8')), [a, b] = process.argv.slice(2), git = (...x) => execFileSync('git', x, { encoding: 'utf8', maxBuffer: 1e9 })
const table = (f) => { const st = { steps: {}, routes: {}, auto_get: {}, node_routes: read(f).flatMap((d) => d.routes.map((r) => ({ pattern: r.pattern, methods: r.methods.filter((m) => m !== 'HEAD'), name: r.name }))) }; return new Set(Object.entries(compute(loadRoutes(), st)).filter(([, e]) => e.registered).map(([k]) => k)) }   // the same rule as the strict count
const [then, now] = [table(a), table(b)], rules = read(new URL('./owners.json', import.meta.url)).rules.map((r) => ({ ...r, re: new RegExp(r.match) }))
const rows = loadRoutes().routes.filter((r) => r.method && !r.ref_patch)
const branches = git('branch', '-r').match(/origin\/migration\/[a-z0-9-]+/g).filter((x) => !/integration|coordination|base/.test(x)), src = Object.fromEntries(branches.map((x) => { let t = ''; try { t = git('grep', '-h', '-E', "'[a-zA-Z0-9.-]+'|router\\.", x, '--', ':/node-migration/server/start') } catch {} return [x.replace('origin/migration/', ''), t] }))
const left = rows.filter((r) => !then.has(key(r))), out = left.map((r) => { const cls = r.action.replace('App\\Http\\Controllers\\', '').split('@')[0], text = `${cls} ${r.method} ${r.uri}${r.domain ? ' @' + r.domain : ''}`, rule = rules.find((x) => x.re.test(text))
  const on = Object.entries(src).filter(([, t]) => t.includes(`'${r.name}'`)).map(([x]) => x)
  return { row: `${r.method} /${r.uri.replace(/^\//, '')}${r.domain ? ' @' + r.domain : ''}`, cls, owner: rule?.owner ?? '?', by: rule?.by, state: rule?.why ? 'served' : now.has(key(r)) ? 'in this round' : on.length ? 'on a branch' : 'to do', on: on.join(' ') } })
const by = {}; for (const o of out) ((by[o.owner] ??= {})[o.state] ??= []).push(o)
const S = ['served', 'in this round', 'on a branch', 'to do']; console.log(`${rows.length} rows, ${left.length} without code then, ${rows.filter((r) => !now.has(key(r))).length} without a row now; lost since then: ${rows.filter((r) => then.has(key(r)) && !now.has(key(r))).map(key).join(', ') || 'none'}`)
console.log(`| owner | ${S.join(' | ')} | total |\n|---|${S.map(() => '---:').join('|')}|---:|`); const sum = S.map(() => 0); for (const [o, g] of Object.entries(by).sort()) { const c = S.map((s, i) => { const n = g[s]?.length ?? 0; sum[i] += n; return n }); console.log(`| ${o} | ${c.join(' | ')} | ${c.reduce((x, y) => x + y)} |`) } console.log(`| **all** | ${sum.join(' | ')} | ${sum.reduce((x, y) => x + y)} |`)
if (process.argv.includes('--md')) for (const [o, g] of Object.entries(by).sort()) for (const s of S.slice(1)) if (g[s]) console.log(`\n**${o} — ${s} (${g[s].length})**${s === 'on a branch' ? ' ' + [...new Set(g[s].map((x) => x.on))].join(', ') : ''}\n${g[s].map((x) => x.row).join(' · ')}`)
