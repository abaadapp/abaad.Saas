// C13 — assembles manifest/status.json from the steps run in several slots, and prints the counts the owner is told.
//   node c13/counts.mjs <routes list json> <status.json>:<step,step…> …  [--save] [--base <git ref>]
// Nothing is typed in: a step comes from the status.json its own run-all wrote. Two numbers are printed:
//   «tool»   — manifest/lib.mjs compute(): reached in a green step, no reachable 501, no auto-get difference
//   «strict» — COMMON2: the above, and for writes the LiveStamp key compared equal, and the owner reports a finished mutation run for the route (MUTANTS below, from PROGRESS files)
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { compute, loadRoutes, save, rkey, shape } from '../manifest/lib.mjs'
const A = process.argv.slice(2), opt = (f) => (A.includes(f) ? A[A.indexOf(f) + 1] : null)
const [routes, ...from] = A.filter((a, i) => !a.startsWith('--') && !['--base', '--reached'].includes(A[i - 1]))
const st = { writer: 'manifest/ingest.mjs only', steps: {}, node_routes: [], routes: {}, auto_get: {} }
st.node_routes = JSON.parse(readFileSync(routes)).flatMap((d) => d.routes.map((r) => ({ pattern: r.pattern, methods: r.methods.filter((m) => m !== 'HEAD'), name: r.name }))).sort((a, b) => a.pattern.localeCompare(b.pattern))
/** خطواتٌ تفحص شيئًا واحدًا (ترويسةً أو منعًا أو سياسة) على مساراتٍ كثيرة: نجاحُها لا يثبت محتوى المسار، فلا تُعدّ له (كانت ترفع الجولة 9 من 29 إلى 212) */
const GATES = new Set(['c13pol', 'c13door', 'c13limits', 'c13plan', 'c13hdr', 'c13bytes', 'c13route', 'c13head', 'c13worker', 'c13shared', 'c13origin', 'c13closed', 'c13profile', 'c13guest', 'c13safety', 'c13lock'])
for (const f of from) {
  const [file, names] = f.split(':'), s = JSON.parse(readFileSync(file))
  for (const n of names.split(',')) { if (!s.steps[n]) { console.log(`missing step ${n} in ${file}`); continue } if (GATES.has(n)) continue; st.steps[n] = s.steps[n]; if (n === 'auto-get') st.auto_get = s.auto_get }
}
const man = loadRoutes(); st.routes = compute(man, st)
/** older write routes whose LiveStamp key was measured missing on the merged tree (c13/scenarios/stamp.mjs) */
const NO_STAMP = new Set(JSON.parse(readFileSync(new URL('./no-stamp.json', import.meta.url))))
/** routes files whose owner's PROGRESS (or report) gives the result of a FINISHED mutation run over services and route guards */
const MUTATED = JSON.parse(readFileSync(new URL('./mutated.json', import.meta.url))).files
const names = new Set(MUTATED.flatMap((f) => { const src = readFileSync(new URL('../server/start/' + f, import.meta.url), 'utf8'); return [...src.matchAll(/['"]([a-z][\w.-]+)['"]\s*:\s*(?:\[|at\()/gi)].map((m) => m[1]) }))
// C16 builds its names with map(): the table itself is evaluated, without its imports
{ const src = stripTypeScriptTypes(readFileSync(new URL('../server/start/routes_c16.ts', import.meta.url), 'utf8')), from = src.indexOf('const C ='), to = src.indexOf('registerFromManifest(ROUTES)'); if (MUTATED.includes('routes_c16.ts')) for (const n of Object.keys(new Function(src.slice(from, to) + '; return ROUTES')())) names.add(n) }
// parts of C7's and C11's sections whose mutants are not all judged (mutated.json › sources)
{ const no = new RegExp(JSON.parse(readFileSync(new URL('./mutated.json', import.meta.url))).except), part = ['routes_c7.ts', 'routes_c11.ts'].map((f) => readFileSync(new URL('../server/start/' + f, import.meta.url), 'utf8')).join(); for (const n of [...names]) if (no.test(n) && part.includes(`'${n}'`)) names.delete(n) }
for (const n of JSON.parse(readFileSync(new URL('./mutated.json', import.meta.url))).names) names.add(n)
const mutated = (r) => names.has(r.name)
const gaps = JSON.parse(readFileSync(new URL('../auto/known-gaps.json', import.meta.url))).props.filter((g) => !g.clock)
/** a merchant page whose shared props are still cut out of every comparison */
const cut = (r) => r.method === 'GET' && r.inertia_components?.length && gaps.some((g) => !g.except_url || !new RegExp(g.except_url).test(r.uri))
const ST = ['complete', 'partial501', 'registered-untested', 'not-ported']
/** a 501 measured on the merged tree by a C13 run that is not one of the ingested steps */
const SEEN_501 = JSON.parse(readFileSync(new URL('./seen-501.json', import.meta.url)))
/** answers as Laravel ships it today; the switched-off state is not ported */
const SHIPPED = JSON.parse(readFileSync(new URL('./as-shipped.json', import.meta.url))).names
/** a reachable 501 the owner names himself */
const DECLARED = JSON.parse(readFileSync(new URL('./declared-501.json', import.meta.url))).names
/** a row bound to a host name counts only when a green step got a successful answer from it, not refusals alone */
const refusedOnly = (r) => r.domain && !st.routes[rkey(r)].evidence.some((e) => e.step_passed && Object.keys(e.statuses ?? {}).some((s) => /^[23]/.test(s)))
const strict = (r) => { const e = st.routes[rkey(r)]; if (['complete', 'registered-untested'].includes(e.status) && DECLARED[r.name]) return 'partial501'; if (e.status === 'complete' && SHIPPED[r.name]) return 'closed as shipped'; if (['complete', 'registered-untested'].includes(e.status) && SEEN_501[`${r.method} ${r.uri}`]) return 'partial501'; return e.status !== 'complete' ? e.status : (r.method !== 'GET' && NO_STAMP.has(`${r.method} ${r.uri}`)) || !mutated(r) || refusedOnly(r) ? 'reached, not proven' : cut(r) ? 'complete but shared props excluded' : 'complete' }
const rows = man.routes.filter((r) => r.method && !r.ref_patch)
const count = (list, f) => { const c = {}; for (const r of list) { const s = f(r); c[s] = (c[s] ?? 0) + 1 } return c }
const tool = (r) => st.routes[rkey(r)].status
const table = (title, key, f, cols) => { const g = {}; for (const r of rows) (g[key(r)] ??= []).push(r); console.log(`\n| ${title} | ${cols.join(' | ')} | total |\n|---|${cols.map(() => '---:').join('|')}|---:|`); for (const [k, l] of Object.entries(g).sort((a, b) => b[1].length - a[1].length)) { const c = count(l, f); if (cols.slice(0, -1).some((x) => c[x])) console.log(`| ${k} | ${cols.map((x) => c[x] ?? 0).join(' | ')} | ${l.length} |`) } }
const section = (r) => { const p = r.uri.split('/').filter(Boolean); return '`/' + (['admin', 'super-admin'].includes(p[0]) && p[1] && !p[1].startsWith('{') ? `${p[0]}/${p[1]}` : p[0] ?? '') + '`' }
if (opt('--base')) { const b = JSON.parse(execFileSync('git', ['show', `${opt('--base')}:node-migration/manifest/status.json`], { encoding: 'utf8', maxBuffer: 1e9 })); console.log('base  ', JSON.stringify(count(rows, (r) => b.routes[rkey(r)]?.status ?? 'not-ported'))) }
console.log('tool  ', JSON.stringify(count(rows, tool))); console.log('strict', JSON.stringify(count(rows, strict)), 'rows', rows.length)
console.log('failed steps:', Object.entries(st.steps).filter(([, s]) => !s.passed).map(([n]) => n).join(', ') || 'none')
const S2 = ['complete', 'complete but shared props excluded', 'reached, not proven', 'closed as shipped', ...ST.slice(1)]
table('method', (r) => r.method, strict, S2); table('section', section, strict, S2)
console.log('\nstrictly complete:'); for (const r of rows) if (strict(r) === 'complete') console.log(`  ${r.method} ${r.uri}`)
console.log('\npartial501:'); for (const r of rows) if (tool(r) === 'partial501') console.log(`  ${r.method} ${r.uri} — ${st.routes[rkey(r)].reasons501.map((x) => x.slice(0, 110)).join(' | ')}`)
console.log('\nregistered, untested because its step failed:', rows.filter((r) => tool(r) === 'registered-untested' && st.routes[rkey(r)].failing_steps).length, ' never reached by any step:', rows.filter((r) => tool(r) === 'registered-untested' && !st.routes[rkey(r)].evidence.length).map((r) => `${r.method} ${r.uri}`).join(', '))
if (opt('--reached')) writeFileSync(opt('--reached'), rows.filter((r) => strict(r) === 'reached, not proven').map((r) => `${r.name}\t${r.method}\t${r.uri}\t${mutated(r) ? 'stamp' : 'mutation'}`).join('\n'))
if (A.includes('--save')) save(st)
