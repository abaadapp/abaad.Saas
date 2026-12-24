// C3 — طفراتُ حرّاس الملكيّة والعامل: كلُّ حارسٍ يُحذف وحدَه، ويلزم أن يسقط c3/two-owners.mjs.   node c3/two-owners-mutants.mjs
import { spawnSync } from 'node:child_process'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, 'server/app'), DIR = 'console_own', TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js')
const M = [
  ['no ownership check', 'schedule.ts', "if (!owned.includes(e)) return 'not-ours'", ''],
  ['no shared-lock check', 'schedule.ts', '  assertSharedLocks()\n  if (deployHolds', '  if (deployHolds'],
  ['store other than database accepted', 'schedule.ts', "if (store !== 'database')", 'if (false)'],
  ['other lock table accepted', 'schedule.ts', 'if (env(k)) throw', 'if (false) throw'],
  ['runs during a deploy', 'schedule.ts', "if (deployHolds()) return 'held'", ''],
  ['no claim', 'schedule.ts', "if (!(await claimRun(q, e, t))) return 'already-ran'", ''],
  ['claim without the minute', 'schedule.ts', "mutexName(e) + t.setZone(APP_TZ).toFormat('HHmm')", 'mutexName(e)'],
  ['claim in UTC', 'schedule.ts', "t.setZone(APP_TZ).toFormat('HHmm')", "t.toUTC().toFormat('HHmm')"],
  ['no overlap lock', 'schedule.ts', "return (await withoutOverlapping(q, e, work)) ? 'ran' : 'overlapping'", "await work(); return 'ran'"],
  ['misspelt names accepted', 'schedule.ts', 'for (const n of names) if', 'for (const n of []) if'],
  ['proof-only handlers runnable', 'job_handlers.ts', 'return {}', 'return HANDLERS'],
  ['long jobs taken beside another worker', 'job_handlers.ts', '{ ...o, beside: true }', '{ ...o }'],
  ['no time limit', 'queue_worker.ts', 'const alarm = seconds > 0 ?', 'const alarm = seconds < 0 ?'],
  ['last try not recorded on timeout', 'queue_worker.ts', 'try { if (max > 0 && attempts >= max) await withCtx', 'try { if (false) await withCtx'],
  ['every timeout recorded as failure', 'queue_worker.ts', 'try { if (max > 0 && attempts >= max) await withCtx', 'try { if (true) await withCtx'],
  ['not killed', 'queue_worker.ts', '(o.kill ?? ((c) => process.exit(c)))(1)', 'void 0'],
  ['no SKIP LOCKED and no row lock', 'queue_worker.ts', ' limit 1 for update skip locked', ' limit 1'],
]
let alive = 0
const only = process.argv[2], RUN = M.filter((m) => !only || m[0].includes(only)) // [جزءٌ من الاسم]
for (const [name, file, a, b] of RUN) {
  rmSync(resolve(APP, DIR), { recursive: true, force: true }); cpSync(resolve(APP, 'console'), resolve(APP, DIR), { recursive: true })
  const p = resolve(APP, DIR, file), s = readFileSync(p, 'utf8'); if (s.split(a).length !== 2) { console.log(`ERROR  ${name}: site found ${s.split(a).length - 1} times`); alive++; continue }
  writeFileSync(p, s.replace(a, () => b))
  const r = spawnSync(process.execPath, ['--import', TS, 'c3/two-owners.mjs'], { cwd: POC, encoding: 'utf8', env: { ...process.env, C3_CONSOLE: DIR }, timeout: 180000 }); const why = /^FAIL.*$/m.exec(r.stdout)?.[0]
  if (r.status === 0) alive++; console.log(`${r.status === 0 ? 'SURVIVED' : 'killed'}  ${name}${why ? ' — ' + why.slice(0, 130) : ''}`)
}
rmSync(resolve(APP, DIR), { recursive: true, force: true }); console.log(`${RUN.length} mutants: ${RUN.length - alive} killed, ${alive} survived`); process.exit(alive ? 1 : 0)
