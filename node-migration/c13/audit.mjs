// C13 — static cross-checks of the merged tree (no server, no database).   node c13/audit.mjs [--json]
//  1 method+path declared by more than one routes file · 2 registered outside registerFromManifest · 3 a request that reaches another route than in Laravel (order/where shadowing)
//  4 the same PHP class ported in more than one folder (from «Class::method» citations + exported function names) · 5 run-all step without evidence
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), S = join(POC, 'server')
const man = JSON.parse(readFileSync(join(POC, 'manifest/routes.json'))).routes.filter((r) => r.method && !r.ref_patch)
const files = [join(S, 'start/routes.ts'), ...readdirSync(join(S, 'start')).filter((f) => /^routes_.*\.ts$/.test(f)).map((f) => join(S, 'start', f))]
const shape = (u) => u.replace(/\{[^}]+\}/g, ':p').replace(/:[A-Za-z_]\w*\??/g, ':p').replace(/\/+$/, '') || '/'
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const reg = [] // {file, method, uri, how}
for (const f of files) {
  const src = strip(readFileSync(f, 'utf8')), file = relative(S, f)
  for (const m of src.matchAll(/router\s*\.(get|post|put|patch|delete|any)\(\s*'([^']+)'/g)) reg.push({ file, method: m[1].toUpperCase(), uri: m[2], how: 'router' })
  for (const m of src.matchAll(/['"]?([\w.:-]+)['"]?\s*:\s*(?:\[\s*\w+\s*,|at\()/g)) for (const r of man.filter((r) => r.name === m[1])) reg.push({ file, method: r.method, uri: r.uri, how: 'manifest', name: r.name })
}
const out = {}
const by = new Map(); for (const r of reg) { const k = `${r.method} ${shape(r.uri)}`; by.set(k, [...(by.get(k) ?? []), r]) }
out.duplicateRegistrations = [...by].filter(([, v]) => new Set(v.map((x) => x.file)).size > 1).map(([k, v]) => ({ route: k, files: v.map((x) => `${x.file}(${x.how})`) }))
out.outsideManifest = reg.filter((r) => r.how === 'router').map((r) => ({ file: r.file, route: `${r.method} ${r.uri}`, inLaravel: man.some((m) => m.method === r.method && shape(m.uri) === shape(r.uri)) }))
// 3 — for each Laravel route also registered in Node: a sample URL, first Laravel match vs first Node match
const live = process.argv.find((a) => a.endsWith('.json'))
if (live && existsSync(live)) {
  const node = JSON.parse(readFileSync(live)).flatMap((d) => d.routes)
  const rx = (u, where) => new RegExp('^' + u.replace(/\/$/, '').split('/').map((p) => { const m = p.match(/^[:{](\w+)(\?)?\}?$/); return m ? (where?.(m[1]) ?? '[^/]+') : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }).join('/') + '$')
  const L = man.filter((r) => !r.domain).map((r) => ({ ...r, rx: rx(r.uri, (p) => { const w = r.parameters.find((x) => x.name === p)?.where; return w ? `(?:${w})` : null }) }))
  const N = node.map((r) => ({ pattern: r.pattern, methods: r.methods, rx: rx(r.pattern, (p) => { const w = man.find((m) => r.methods.includes(m.method) && shape(m.uri) === shape(r.pattern))?.parameters.find((x) => x.name === p)?.where; return w ? `(?:${w})` : null }) })) // list:routes does not print the constraints; registerFromManifest takes them from the manifest
  out.shadowed = []
  const lits = [...new Set(man.flatMap((r) => r.uri.split('/').filter((p) => p && !p.startsWith('{'))))]
  for (const r of L) {
    const url = r.uri.replace(/\{(\w+)\??\}/g, (_, p) => { const w = r.parameters.find((x) => x.name === p)?.where; return !w ? 'x1' : /0-9|\\d/.test(w) && !/a-z/i.test(w) ? '7' : w.includes('|') ? w.split('|')[0].replace(/[()?:^$]/g, '') : 'x1' })
    const n = N.find((x) => x.methods.includes(r.method) && x.rx.test(url)), l = L.find((x) => x.method === r.method && x.rx.test(url))
    if (n && l && shape(n.pattern) !== shape(l.uri)) out.shadowed.push({ url: `${r.method} ${url}`, laravel: l.uri, node: n.pattern })
  }
}
// 4 — duplicate ports
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [] })
const classes = new Map(), php = new Set()
const REPO = resolve(POC, '..')
for (const f of execFileSync('git', ['ls-files', 'app'], { cwd: REPO, encoding: 'utf8' }).split('\n')) if (f.endsWith('.php')) php.add(f.split('/').at(-1).slice(0, -4))
const fns = new Map()
for (const f of walk(join(S, 'app'))) {
  const rel = relative(join(S, 'app'), f), area = rel.split('/')[0]
  if (rel.startsWith('core/validation/generated')) continue
  const src = readFileSync(f, 'utf8')
  for (const m of src.matchAll(/([A-Z]\w+)::(\w+)/g)) if (php.has(m[1])) { const k = `${m[1]}::${m[2]}`; (classes.get(k) ?? classes.set(k, new Map()).get(k)).set(area, rel) }
  for (const m of src.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)) (fns.get(m[1]) ?? fns.set(m[1], new Map()).get(m[1])).set(area, rel)
}
out.methodsCitedInSeveralAreas = [...classes].filter(([, v]) => v.size > 1).map(([k, v]) => ({ php: k, files: [...v.values()] })).sort((a, b) => b.files.length - a.files.length)
out.sameExportName = [...fns].filter(([, v]) => v.size > 1).map(([k, v]) => ({ name: k, files: [...v.values()] })).sort((a, b) => b.files.length - a.files.length)
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1))
else { console.log('duplicate registrations', out.duplicateRegistrations.length, JSON.stringify(out.duplicateRegistrations, null, 1)); console.log('outside registerFromManifest', out.outsideManifest.length); console.log(out.outsideManifest.map((x) => `  ${x.file} ${x.route}${x.inLaravel ? '' : ' (not in Laravel)'}`).join('\n')); console.log('shadowed', JSON.stringify(out.shadowed ?? 'pass routes.json', null, 1)); console.log('PHP methods cited in several areas', out.methodsCitedInSeveralAreas.length); for (const x of out.methodsCitedInSeveralAreas.slice(0, 70)) console.log('  ' + x.php, x.files.join(' | ')); console.log('same export name in several areas', out.sameExportName.length); for (const x of out.sameExportName.slice(0, 90)) console.log('  ' + x.name, x.files.join(' | ')) }
