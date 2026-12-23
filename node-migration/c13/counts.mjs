// C13 — assembles manifest/status.json from the steps run in several slots, and prints the counts the owner is told.
//   node c13/counts.mjs <routes list json> <status.json>:<step,step…> …  [--save] [--base <git ref>]
// Nothing is typed in: a step comes from the status.json its own run-all wrote. Two numbers are printed:
//   «tool»   — manifest/lib.mjs compute(): reached in a green step, no reachable 501, no auto-get difference
//   «strict» — COMMON2: the above, and for writes the LiveStamp key compared equal, and the owner reports a finished mutation run for the route (MUTANTS below, from PROGRESS files)
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { compute, loadRoutes, save, rkey, shape } from '../manifest/lib.mjs'
const A = process.argv.slice(2), opt = (f) => (A.includes(f) ? A[A.indexOf(f) + 1] : null)
const [routes, ...from] = A.filter((a, i) => !a.startsWith('--') && A[i - 1] !== '--base')
const st = { writer: 'manifest/ingest.mjs only', steps: {}, node_routes: [], routes: {}, auto_get: {} }
st.node_routes = JSON.parse(readFileSync(routes)).flatMap((d) => d.routes.map((r) => ({ pattern: r.pattern, methods: r.methods.filter((m) => m !== 'HEAD'), name: r.name }))).sort((a, b) => a.pattern.localeCompare(b.pattern))
for (const f of from) {
  const [file, names] = f.split(':'), s = JSON.parse(readFileSync(file))
  for (const n of names.split(',')) { if (!s.steps[n]) { console.log(`missing step ${n} in ${file}`); continue } st.steps[n] = s.steps[n]; if (n === 'auto-get') st.auto_get = s.auto_get }
}
const man = loadRoutes(); st.routes = compute(man, st)
/** routes whose LiveStamp key differs or is not written (c13/scenarios/stamp.mjs), measured on the merged tree */
const NO_STAMP = new Set(JSON.parse(readFileSync(new URL('./no-stamp.json', import.meta.url))))
/** owners whose PROGRESS reports a finished mutation run on routes: file pattern of the registration */
const MUTANTS = JSON.parse(readFileSync(new URL('./mutants.json', import.meta.url)))
const mutated = (r) => MUTANTS.some((m) => new RegExp(m.uri).test(r.uri) && (!m.method || m.method === r.method))
const ST = ['complete', 'partial501', 'registered-untested', 'not-ported']
const strict = (r) => { const e = st.routes[rkey(r)]; return e.status !== 'complete' ? e.status : (r.method !== 'GET' && NO_STAMP.has(`${r.method} ${r.uri}`)) || !mutated(r) ? 'reached, not proven' : 'complete' }
const rows = man.routes.filter((r) => r.method && !r.ref_patch)
const count = (list, f) => { const c = {}; for (const r of list) { const s = f(r); c[s] = (c[s] ?? 0) + 1 } return c }
const tool = (r) => st.routes[rkey(r)].status
const table = (title, key, f, cols) => { const g = {}; for (const r of rows) (g[key(r)] ??= []).push(r); console.log(`\n| ${title} | ${cols.join(' | ')} | total |\n|---|${cols.map(() => '---:').join('|')}|---:|`); for (const [k, l] of Object.entries(g).sort((a, b) => b[1].length - a[1].length)) { const c = count(l, f); if (cols.slice(0, -1).some((x) => c[x])) console.log(`| ${k} | ${cols.map((x) => c[x] ?? 0).join(' | ')} | ${l.length} |`) } }
const section = (r) => { const p = r.uri.split('/').filter(Boolean); return '`/' + (['admin', 'super-admin'].includes(p[0]) && p[1] && !p[1].startsWith('{') ? `${p[0]}/${p[1]}` : p[0] ?? '') + '`' }
if (opt('--base')) { const b = JSON.parse(execFileSync('git', ['show', `${opt('--base')}:node-migration/manifest/status.json`], { encoding: 'utf8', maxBuffer: 1e9 })); console.log('base  ', JSON.stringify(count(rows, (r) => b.routes[rkey(r)]?.status ?? 'not-ported'))) }
console.log('tool  ', JSON.stringify(count(rows, tool))); console.log('strict', JSON.stringify(count(rows, strict)), 'rows', rows.length)
console.log('failed steps:', Object.entries(st.steps).filter(([, s]) => !s.passed).map(([n]) => n).join(', ') || 'none')
const S2 = ['complete', 'reached, not proven', ...ST.slice(1)]
table('method', (r) => r.method, strict, S2); table('section', section, strict, S2)
console.log('\nstrictly complete:'); for (const r of rows) if (strict(r) === 'complete') console.log(`  ${r.method} ${r.uri}`)
console.log('\nregistered, untested because its step failed:', rows.filter((r) => tool(r) === 'registered-untested' && st.routes[rkey(r)].failing_steps).length, ' never reached by any step:', rows.filter((r) => tool(r) === 'registered-untested' && !st.routes[rkey(r)].evidence.length).map((r) => `${r.method} ${r.uri}`).join(', '))
if (A.includes('--save')) save(st)
