#!/usr/bin/env node
// Tests of Node that stand alone: no Laravel, no PHP, no network. One command, under five minutes:
//
//   node node-migration/tests/run.mjs [part of a file's name …] [--keep]
//   node node-migration/tests/run.mjs --part=1/2              every second file, for two machines side by side; all the parts together are all the files
//   node node-migration/tests/run.mjs --browser [part …]     the screens themselves in Chromium (*.browser.mjs): builds them first, needs Playwright
//   node node-migration/tests/run.mjs --shape change.sql      a change of the database's shape: writes world/schema.sql anew, runs nothing
//
// It makes a PostgreSQL cluster of its own in a temporary folder, loads the shape and an invented world, runs every
// *.test.mjs (each with its own database and its own server, side by side) and throws all of it away.
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, chownSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { freePort } from './kit.mjs'

const HERE = import.meta.dirname, POC = resolve(HERE, '..'), SERVER = join(POC, 'server'), ROOT = resolve(POC, '..')
const die = (m) => { console.error(m); process.exit(1) }
if (Number(process.versions.node.split('.')[0]) < 24) {
  const own = '/opt/abaad-harness/node/bin/node'
  if (!existsSync(own)) die('Node 24 or newer is needed: ' + process.version)
  process.exit(spawnSync(own, process.argv.slice(1), { stdio: 'inherit' }).status ?? 1)
}
const shape = process.argv.includes('--shape') ? resolve(process.argv[process.argv.indexOf('--shape') + 1] ?? die('--shape needs a file')) : null
const words = process.argv.slice(2).filter((a) => !a.startsWith('--')), keep = process.argv.includes('--keep'), browser = process.argv.includes('--browser'), t0 = Date.now()
const slice = process.argv.find((a) => a.startsWith('--part=')), [part, of] = slice ? slice.slice(7).split('/').map(Number) : [1, 1]
if (!(Number.isInteger(part) && Number.isInteger(of) && part >= 1 && part <= of)) die('--part=1/2, not ' + slice)
const files = readdirSync(HERE).filter((f) => f.endsWith(browser ? '.browser.mjs' : '.test.mjs') && (!words.length || shape || words.some((w) => f.includes(w)))).sort().filter((_, i) => i % of === part - 1)
if (!files.length) die('no test file is named like: ' + words.join(' ')) // nothing run is not a pass

const PG = [process.env.PGBIN, '/usr/lib/postgresql/16/bin', '/opt/homebrew/opt/postgresql@16/bin', '/usr/local/opt/postgresql@16/bin'].find((d) => d && existsSync(join(d, 'initdb')))
if (!PG) die('PostgreSQL 16 is not found: set PGBIN to the folder of initdb')
if (!existsSync(join(SERVER, 'node_modules'))) sh('npm', ['ci', '--no-audit', '--no-fund', '--silent'], { cwd: SERVER })
for (const s of ['prepare-manifest.mjs', 'prepare-lang.mjs']) sh(process.execPath, [join(SERVER, 'scripts', s)], { cwd: SERVER, quiet: true })
// What is opened is this code's own build, never what an earlier one left behind
if (browser) { if (!existsSync(join(ROOT, 'node_modules'))) sh('npm', ['ci', '--no-audit', '--no-fund', '--silent'], { cwd: ROOT }); rmSync(join(SERVER, 'public/assets'), { recursive: true, force: true }); sh(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { cwd: SERVER, quiet: true }) }

function sh(cmd, args, { quiet, input, ...o } = {}) {
  const r = spawnSync(cmd, args, { stdio: [input === undefined ? 'ignore' : 'pipe', quiet ? 'pipe' : 'inherit', quiet ? 'pipe' : 'inherit'], input, encoding: 'utf8', maxBuffer: 1 << 26, ...o })
  if (r.status !== 0) { console.error(`${cmd} ${args.join(' ')}\n${(r.stderr ?? '').slice(-2000)}${r.error ?? ''}`); throw new Error('stopped at ' + cmd) }
  return r.stdout
}
// PostgreSQL refuses to run as root (a cloud session is root): it is given to the account `postgres`
const root = process.getuid?.() === 0
const who = root ? { uid: Number(sh('id', ['-u', 'postgres'], { quiet: true })), gid: Number(sh('id', ['-g', 'postgres'], { quiet: true })) } : {}

const tmp = mkdtempSync(join(tmpdir(), 'abaad-tests-')), data = join(tmp, 'pg'), port = await freePort()
let up = false, status = 1
const clean = () => {
  if (up) spawnSync(join(PG, 'pg_ctl'), ['-D', data, '-m', 'immediate', 'stop'], { ...who, cwd: tmp, stdio: 'ignore' }); up = false
  if (keep) console.log('kept: ' + tmp); else rmSync(tmp, { recursive: true, force: true })
}
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { clean(); process.exit(130) })
try {
  chmodSync(tmp, 0o755); mkdirSync(data); if (root) chownSync(data, who.uid, who.gid)
  const pg = (c, a, o) => sh(join(PG, c), a, { ...who, cwd: data, quiet: true, ...o })
  pg('initdb', ['-D', data, '-U', 'abaad_test', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8', '--no-sync'])
  // Speed, not safety: nothing here is worth keeping after the run
  writeFileSync(join(data, 'postgresql.auto.conf'), `port = ${port}\nlisten_addresses = '127.0.0.1'\nunix_socket_directories = ''\nfsync = off\nsynchronous_commit = off\nfull_page_writes = off\nmax_connections = 200\ntimezone = 'UTC'\n`)
  pg('pg_ctl', ['-D', data, '-l', join(data, 'log'), '-w', 'start'], { stdio: 'ignore' }); up = true
  const sql = (db, text) => pg('psql', ['-h', '127.0.0.1', '-p', String(port), '-U', 'abaad_test', '-d', db, '-v', 'ON_ERROR_STOP=1', '-q', '-f', '-'], { input: text })
  const bcrypt = createRequire(join(SERVER, 'package.json'))('bcryptjs')
  sql('postgres', 'create database world')
  sql('world', readFileSync(join(HERE, 'world/schema.sql'), 'utf8'))
  if (shape) {
    sql('world', readFileSync(shape, 'utf8'))
    const dump = pg('pg_dump', ['-h', '127.0.0.1', '-p', String(port), '-U', 'abaad_test', '-d', 'world', '--schema-only', '--no-owner', '--no-privileges', '--no-comments'])
    const head = readFileSync(join(HERE, 'world/schema.sql'), 'utf8').split('\n')[0]
    writeFileSync(join(HERE, 'world/schema.sql'), head + '\n' + dump.split('\n').filter((l) => !/^(--|SET |SELECT pg_catalog|\\)/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n'))
    console.log('world/schema.sql written; read it with git diff'); status = 0; throw null
  }
  sql('world', "set session_replication_role = replica;\n" + readFileSync(join(HERE, 'world/world.sql'), 'utf8').replaceAll('@PASSWORD@', bcrypt.hashSync('test-only', 4).replace(/^\$2[ab]/, '$2y')))
  // Subscriptions are counted from today, or the tests would begin to fail on a date
  sql('world', "update businesses set starts_at = current_date - 365, ends_at = current_date + case id when 3 then -60 when 5 then -3 else 365 end; analyze")

  // What the server reads beside its code: the constants of the repository, and an env file with every way out closed
  const dir = join(tmp, 'data'); mkdirSync(join(dir, 'laravel-ref/storage/app/public'), { recursive: true }); mkdirSync(join(dir, 'laravel-ref/storage/app/private'), { recursive: true }); mkdirSync(join(dir, 'laravel-ref/storage/framework'), { recursive: true })
  for (const d of readdirSync(POC)) if (existsSync(join(POC, d, 'data'))) symlinkSync(join(POC, d), join(dir, d))
  // The names of the routes that the screens ask by: the list that is shipped, brought up to date as the package does it
  if (browser) { const at = join(dir, 't4'), map = 'data/ziggy.json'; rmSync(at); cpSync(join(POC, 't4'), at, { recursive: true }); cpSync(join(POC, 'deploy/github/data/t4', map), join(at, map)); sh(process.execPath, [join(POC, 'deploy/github/ziggy.mjs'), join(at, map), join(POC, 'manifest/routes.json')], { quiet: true }) }
  if (existsSync(join(SERVER, 'public'))) symlinkSync(join(SERVER, 'public'), join(dir, 'laravel-ref/public'))
  cpSync(join(POC, 'deploy/standalone/laravel.env.example'), join(tmp, 'env.example'))
  const env = { ...process.env, NT_TMP: tmp, NT_PGPORT: String(port), NT_DATA: dir }
  console.log(`world ready in ${((Date.now() - t0) / 1000).toFixed(1)}s; ${files.length} files`)
  const jobs = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)))
  const run = spawn(process.execPath, ['--test', `--test-concurrency=${jobs}`, '--test-reporter=spec', ...files.map((f) => join(HERE, f))], { stdio: 'inherit', env })
  status = await new Promise((r) => run.on('exit', (c) => r(c ?? 1)))
} catch (e) { if (e) console.error(e.message) } finally { clean() }
if (shape) process.exit(status)
console.log(`${status === 0 ? 'PASS' : 'FAIL'}  ${files.length} files in ${((Date.now() - t0) / 1000).toFixed(0)}s`)
process.exit(status)
