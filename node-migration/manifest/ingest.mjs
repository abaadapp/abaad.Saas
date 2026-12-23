// يُستدعى من run-all.sh بعد كلّ خطوة (أو من أيّ خطوة آليّة): يدمج أدلّة خطوةٍ في status.json ويعيد حساب الحالات.
//   node manifest/ingest.mjs <step> <passed:0|1> <checks> <hits.jsonl> [run-id]
//   node manifest/ingest.mjs --refresh-registration     (يعيد قراءة مسارات Node المسجَّلة فقط)
// الحالة تُشتقّ حصرًا من: مسارات Node المسجَّلة فعلًا (ace list:routes) + أسطر الأدلّة التي سجّلها Node أثناء خطوةٍ نجحت. لا إدخال يدويّ.
import '../slot.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { HERE, POC, loadRoutes, loadStatus, save, compute, shape } from './lib.mjs'

export function readNodeRoutes() {
  const j = JSON.parse(execFileSync('node', ['ace', 'list:routes', '--json'], { cwd: resolve(POC, 'server'), encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, MANIFEST_EVIDENCE_FILE: '' } }))
  return j.flatMap((d) => d.routes.map((r) => ({ pattern: r.pattern, methods: r.methods.filter((m) => m !== 'HEAD'), name: r.name }))).sort((a, b) => a.pattern.localeCompare(b.pattern))
}
export function aggregateHits(file) {
  const hits = {}
  if (!file || !existsSync(file)) return hits
  for (const l of readFileSync(file, 'utf8').split('\n')) {
    if (!l) continue
    let o; try { o = JSON.parse(l) } catch { continue }
    if (!o.p) continue
    const k = `${o.m} ${shape(o.p)}`; const h = (hits[k] ??= { statuses: {}, why: [] })
    h.statuses[o.s] = (h.statuses[o.s] ?? 0) + 1
    if (o.s === 501 && o.why && !h.why.includes(o.why)) h.why.push(o.why)
  }
  return hits
}
export function ingestStep({ step, passed, checks, hitsFile, run }) {
  const st = loadStatus()
  if (!st.node_routes.length || process.env.MANIFEST_REREAD_ROUTES) st.node_routes = readNodeRoutes()
  if (step === 'auto-get') { // حكم المقارنة الآليّة لكلّ مسار GET: عدد الفحوص والفروق (الخصائص المستثناة في known-gaps تبقى مستثناة وتُعدّ)
    try { const g = JSON.parse(readFileSync(resolve(POC, 'results/auto/get-parity.json'), 'utf8')); st.auto_get = Object.fromEntries(Object.entries(g.byRoute).map(([u, o]) => [u, { checks: o.checks, diffs: o.diffs, gap_props_excluded: !g.no_gaps }])) } catch { st.auto_get = {} }
  }
  st.steps[step] = { run: run ?? new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14), at: new Date().toISOString(), passed: !!passed, checks: Number(checks) || 0, hits: aggregateHits(hitsFile) }
  st.routes = compute(loadRoutes(), st)
  save(st); return st
}
if (process.argv[1] === import.meta.filename) {
  const [a, b, c, d, e] = process.argv.slice(2)
  if (a === '--refresh-registration') { const st = loadStatus(); st.node_routes = readNodeRoutes(); st.routes = compute(loadRoutes(), st); save(st); console.log('registered patterns:', st.node_routes.length) }
  else { ingestStep({ step: a, passed: b === '1', checks: c, hitsFile: d, run: e }); console.log(`ingested ${a}: passed=${b} checks=${c}`) }
}
