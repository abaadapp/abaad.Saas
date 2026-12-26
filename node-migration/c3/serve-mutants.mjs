// C3 — طفراتُ المُدخلين: كلُّ حارسٍ في guard.ts وserve_*.ts وsweep.ts يُحذف وحدَه، ويلزم أن يسقط c3/serve.mjs.   node c3/serve-mutants.mjs [جزءٌ من الاسم]
import { spawn } from 'node:child_process'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, 'server/app'), TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), JOBS = 3
const G = 'guard.ts', S = 'serve_schedule.ts', W = 'serve_worker.ts'
const M = [
  ['control', null],
  ['starts without its switch', G, 'if (!allowed.includes(on)) throw', 'if (false) throw'],
  ['production accepted', G, "PRODUCTION.includes(app)) throw", 'false) throw'],
  ['no APP_ENV accepted', G, "if (app === '' || ", 'if ('],
  ['APP_ENV compared as written', G, '.trim().toLowerCase()', ''],
  ['the production database accepted', G, "if (db.toLowerCase() === 'abaad') throw", 'if (false) throw'],
  ['the database not named by hand', G, 'if (process.env.ABAAD_NODE_DATABASE !== db) throw', 'if (false) throw'],
  ['real mail accepted', G, "if (!sinks.includes(mailer) &&", 'if (false &&'],
  ['smtp to any host accepted', G, "&& LOCAL.test(env('MAIL_HOST', '127.0.0.1') ?? ''))", ')'],
  ['a host that only begins like this machine', G, '(\\.\\d+){3}|\\[?::1\\]?)$/i', '(\\.\\d+){3}|\\[?::1\\]?)/i'],
  ['the real Graph accepted', G, "['META_GRAPH_URL', 'INSTAGRAM_UNIFIED_GRAPH_URL']", "['INSTAGRAM_UNIFIED_GRAPH_URL']"],
  ['the real Instagram Graph accepted', G, "['META_GRAPH_URL', 'INSTAGRAM_UNIFIED_GRAPH_URL']", "['META_GRAPH_URL']"],
  ['SIGTERM not heard', G, "process.on('SIGTERM', stop); ", ''],
  ['the scheduler does not ask the guard', S, "await assertTestServer(x, 'ABAAD_NODE_SCHEDULER', ['on']); ", ''],
  ['the worker does not ask the guard', W, "mode = await assertTestServer(x, 'ABAAD_NODE_WORKER', ['alone', 'beside'])", "mode = 'alone'"],
  ['locks Laravel does not see', S, '  assertSharedLocks()\n', ''],
  ['two schedulers sweep', S, "t.minute === 50 && (await acquireLock(db, 'node/sweep-sessions' + t.toFormat('HHmm'), 3600)) !== null", 't.minute === 50'],
  ['never sweeps', S, 't.minute === 50', 't.minute === 77'],
  ['sweeps the living', 'sweep.ts', "where last_activity <= $1`", "where last_activity <= $1 or true`"],
  ['leaves at once in the middle of a command', S, 'await Promise.all(running)', 'await db.end()'],
  ['starts the next command after SIGTERM', S, '    if (stopped()) break\n', ''],
  ['four connections for everything', S, 'room(AT_ONCE * 4 + 4)', ''],
  ['no limit on what runs at once', 'room.ts', 'if (free > 0) free--; else', 'if (true) free--; else'],
  ['a failure keeps its place', 'room.ts', 'try { return await work() } finally { const next = queue.shift(); if (next) next(); else free++ }', 'const v = await work(); const next = queue.shift(); if (next) next(); else free++; return v'],
  ['conditions and commands during a deploy', S, 'if (deployHolds()) { const missed', 'if (false) { const missed'],
  ['the worker works during a deploy', W, 'if (held) {', 'if (false) {'],
  ['a second Node worker', W, '.rows[0].got) throw', '.rows[0].got && false) throw'],
  ['never says what it leaves', W, '!mine[name] && !told.has(name)', 'false'],
  ['says it at every look', W, ' && !told.has(name)', ''],
]
const RUN = M.filter((m) => !process.argv[2] || m[0].includes(process.argv[2])), queue = [...RUN.entries()]; let bad = 0
const one = async (i) => { for (let next; (next = queue.shift());) {
  const [k, [name, file, a, b]] = next, DIR = 'console_srv' + i; rmSync(resolve(APP, DIR), { recursive: true, force: true }); cpSync(resolve(APP, 'console'), resolve(APP, DIR), { recursive: true })
  if (file) { const p = resolve(APP, DIR, file), s = readFileSync(p, 'utf8'); if (s.split(a).length !== 2) { console.log(`ERROR  ${name}: site found ${s.split(a).length - 1} times`); bad++; continue } writeFileSync(p, s.replace(a, () => b)) }
  const r = await new Promise((ok) => { let out = ''; const p = spawn(process.execPath, ['--import', TS, 'c3/serve.mjs'], { cwd: POC, env: { ...process.env, C3_CONSOLE: DIR, C3_SRV: '_srv' + i } }); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (status) => ok({ status, out })) })
  const why = /^FAIL.*$/m.exec(r.out)?.[0], good = file ? r.status !== 0 && why : r.status === 0; if (!good) bad++
  console.log(`${file ? (good ? 'killed' : r.status ? 'ERROR' : 'SURVIVED') : good ? 'control passes' : 'CONTROL FAILS'}  ${name}${why ? ' — ' + why.slice(0, 150) : r.status ? r.out.slice(-300) : ''}`); void k
} rmSync(resolve(APP, 'console_srv' + i), { recursive: true, force: true }) }
await Promise.all([...Array(JOBS).keys()].map(one)); console.log(`${RUN.length} runs (the control included): ${bad} not as they must be`); process.exit(bad ? 1 : 0)
