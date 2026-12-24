// C6 — سيناريوهاتُ ما خلف السياسات غير المتاحة، في مختبرها المعزول:  python3 c6/policies_lab.py on && bash c6/servers.sh start && node c6/policies.mjs [بادئات] [--quiet] [--said]
import { spawnSync } from 'node:child_process'
import { POC } from './lib.mjs'
import { print, run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
if (spawnSync('python3', ['c6/policies_lab.py', 'status'], { cwd: POC, encoding: 'utf8' }).stdout.trim() !== 'on') { console.log('FAIL  المختبرُ مغلق — python3 c6/policies_lab.py on'); process.exit(1) }
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet'), chosen = (d) => want.split(',').some((w) => d.name.startsWith(w))
let n = 0, failed = 0
await world(actorsOf(chosen, true), async () => {
  for (const def of scenarios(id, { lab: true }).filter(chosen)) { const r = await run(def); n++; failed += r.ok ? 0 : 1; if (!r.ok || !quiet) print(r); if (process.argv.includes('--said')) console.log('   ' + [...r.said, ...(r.broke ?? [])].join('\n   ')) }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c6] ما خلف السياسات — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
