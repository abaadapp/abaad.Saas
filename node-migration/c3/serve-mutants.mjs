// C3 — طفراتُ المُدخلين: كلُّ حارسٍ في guard.ts وserve_*.ts وsweep.ts يُحذف وحدَه، ويلزم أن يسقط c3/serve.mjs.   node c3/serve-mutants.mjs [جزءٌ من الاسم]
import { spawn } from 'node:child_process'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, 'server/app'), TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), JOBS = 3
const G = 'guard.ts', S = 'serve_schedule.ts', W = 'serve_worker.ts', B = 'serve_background.ts'
const M = [
  ['control', null],
  ['starts without its switch', G, 'if (!allowed.includes(v)) throw', 'if (false) throw'],
  ['production accepted', G, 'if (production && opened !== db) throw', 'if (false) throw'],
  ['no APP_ENV accepted', G, "if (app === '') throw", 'if (false) throw'],
  ['APP_ENV compared as written', G, '.trim().toLowerCase()', ''],
  ['the production database accepted', G, "if (!production && db.toLowerCase() === 'abaad') throw", 'if (false) throw'],
  ['the database not named by hand', G, 'if (process.env.ABAAD_NODE_DATABASE !== db) throw', 'if (false) throw'],
  ['real mail accepted', G, "if (!sinks.includes(mailer) &&", 'if (false &&'],
  ['smtp to any host accepted', G, "&& LOCAL.test(env('MAIL_HOST', '127.0.0.1') ?? ''))", ')'],
  ['a host that only begins like this machine', G, '(\\.\\d+){3}|\\[?::1\\]?)$/i', '(\\.\\d+){3}|\\[?::1\\]?)/i'],
  ['the real Graph accepted', G, "['META_GRAPH_URL', 'INSTAGRAM_UNIFIED_GRAPH_URL']", "['INSTAGRAM_UNIFIED_GRAPH_URL']"],
  ['the real Instagram Graph accepted', G, "['META_GRAPH_URL', 'INSTAGRAM_UNIFIED_GRAPH_URL']", "['META_GRAPH_URL']"],
  ['SIGTERM not heard', G, "process.on('SIGTERM', stop); ", ''],
  ['the scheduler does not ask the guard', S, "({ production } = await assertMayRun(x, { ABAAD_NODE_SCHEDULER: ['on'] })); ", ''],
  ['the worker does not ask the guard', W, "const g = await assertMayRun(x, { ABAAD_NODE_WORKER: ['alone', 'beside'] }); mode = g.on.ABAAD_NODE_WORKER; production = g.production", "mode = 'alone'"],
  ['locks Laravel does not see', S, '  assertSharedLocks()\n  const { owned, refused }', '  const { owned, refused }'],
  ['two schedulers sweep', S, "owned.length && t.minute === 50 && (await acquireLock(db, 'node/sweep-sessions' + t.toFormat('HHmm'), 3600)) !== null", 't.minute === 50'],
  ['never sweeps', S, 't.minute === 50', 't.minute === 77'],
  ['sweeps the living', 'sweep.ts', "where last_activity <= $1`", "where last_activity <= $1 or true`"],
  ['leaves at once in the middle of a command', S, 'await Promise.all(running)', 'await db.end()'],
  ['starts the next command after SIGTERM', S, 'if (!stopped()) await one', 'await one'],
  ['four connections for everything', S, 'room(SCHEDULE_ROOM)', ''],
  ['no limit on what runs at once', 'room.ts', 'if (free > 0) free--; else', 'if (true) free--; else'],
  ['a failure keeps its place', 'room.ts', 'try { return await work() } finally { const next = queue.shift(); if (next) next(); else free++ }', 'const v = await work(); const next = queue.shift(); if (next) next(); else free++; return v'],
  ['conditions and commands during a deploy', S, 'if (deployHolds()) { const missed', 'if (false) { const missed'],
  ['the worker works during a deploy', W, 'if (held) {', 'if (false) {'],
  ['a second Node worker', W, '.rows[0].got) throw', '.rows[0].got && false) throw'],
  ['never says what it leaves', W, '!mine[name] && !told.has(name)', 'false'],
  ['says it at every look', W, ' && !told.has(name)', ''],
  // ── العمليّةُ الواحدة ومُدخلُ الإنتاج (c3/background.mjs) ──
  ['control (background)', null, '', '', ''],
  ['production open to any value of its switch', G, 'if (production && opened !== db) throw', 'if (production && !opened) throw', 'refused'],
  ['the production switch means nothing on a test server', G, 'if (!production && opened !== undefined) throw', 'if (false) throw', 'refused'],
  ['the outbound lock stays in production', G, 'if (production) return { on, production }', 'if (production) { localOnly(); return { on, production } }', 'production'],
  ['production runs all it can', S, 'if (!production && (env', 'if ((env', 'production'],
  ['a name Node does not run is let through', S, 'if (cannot.length) throw', 'if (false) throw', 'refused'],
  ['a misspelt name is dropped', 'schedule.ts', 'for (const n of names) if', 'for (const n of []) if', 'refused,return'],
  ['sweeps with an empty list', S, 'owned.length && t.minute', 't.minute', 'production'],
  ['one switch is enough', B, "ABAAD_NODE_SCHEDULER: ['on'], ", '', 'refused'],
  ['the schedule starts before the worker has its lock', B, 'await Promise.race([ready, jobs])', '', 'together'],
  ['a time limit ends the process', W, '...(o.restart ? { kill: late } : {})', '', 'timeout'],
  ['the job is not cut', W, 'over = true; stop()', 'over = true', 'timeout,deaf'],
  ['goes on before the failure is written', W, "await Promise.race([run.catch(() => {}), cut])\n", "await Promise.race([run.catch(() => {}), cut]); over = false\n", 'timeout'],
  ['its connections stay', 'fence.ts', 'for (const c of [...f.clients]) { c.release(true); c.release = () => {}; ', 'for (const c of []) { ', 'deaf'],
  ['it may take a new connection', 'fence.ts', 'if (f.cut) { c.release(true); throw new Cut() }', '', 'deaf'],
  ['it may ask', 'fence.ts', '{ ...init, signal }', 'init', 'deaf'],
  ['it may dial', 'fence.ts', 'if (f?.cut) {', 'if (false) {', 'deaf'],
  ['a connection is born in the fence', 'fence.ts', 'await at.exit(() => connect())', 'await connect()', 'fence'],
  ['the failure is written inside the fence', 'queue_worker.ts', 'setTimeout(() => outside(async () => {', 'setTimeout(() => ((f: any) => f())(async () => {', 'timeout'],
  ['ends while a command runs', B, 'running.size === 0 && ', '', 'deaf'],
  ['ends at any second', B, 'second >= SAFE[0] && second <= SAFE[1]', 'true', 'second'],
  ['takes another job after a deaf one', W, 'return o.restart!()', 'o.restart!()', 'deaf'],
  ['fewer connections than both need', B, 'room(SCHEDULE_ROOM + WORKER_ROOM)', '', 'together'],
]
const RUN = M.filter((m, i) => !process.argv[2] || (process.argv[2] === '--from' ? i >= Number(process.argv[3]) : process.argv[2].split(',').some((w) => m[0].includes(w)))), queue = [...RUN.entries()]; let bad = 0
const one = async (i) => { for (let next; (next = queue.shift());) {
  const [k, [name, file, a, b, groups]] = next, DIR = 'console_srv' + i; rmSync(resolve(APP, DIR), { recursive: true, force: true }); cpSync(resolve(APP, 'console'), resolve(APP, DIR), { recursive: true })
  if (file) { const p = resolve(APP, DIR, file), s = readFileSync(p, 'utf8'); if (s.split(a).length !== 2) { console.log(`ERROR  ${name}: site found ${s.split(a).length - 1} times`); bad++; continue } writeFileSync(p, s.replace(a, () => b)) }
  const r = await new Promise((ok) => { let out = ''; const p = spawn(process.execPath, ['--import', TS, ...(groups !== undefined ? ['c3/background.mjs', groups] : ['c3/serve.mjs'])], { cwd: POC, env: { ...process.env, C3_CONSOLE: DIR, C3_SRV: '_srv' + i, C3_BG: i } }); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (status) => ok({ status, out })) })
  const why = /^FAIL.*$/m.exec(r.out)?.[0], good = file ? r.status !== 0 && why : r.status === 0; if (!good) bad++
  console.log(`${file ? (good ? 'killed' : r.status ? 'ERROR' : 'SURVIVED') : good ? 'control passes' : 'CONTROL FAILS'}  ${name}${why ? ' — ' + why.slice(0, 150) : r.status ? r.out.slice(-300) : ''}`); void k
} rmSync(resolve(APP, 'console_srv' + i), { recursive: true, force: true }) }
await Promise.all([...Array(JOBS).keys()].map(one)); console.log(`${RUN.length} runs (the control included): ${bad} not as they must be`); process.exit(bad ? 1 : 0)
