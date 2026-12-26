// C13 — every condition, operator, written column, statement and shop filter of the named files, flipped one at a time in a running Node; a scenario (auto/scenarios format) must notice.
//   node c13/flip.mjs --files t5f/transfers.ts,t5b/inventory.ts --scenarios auto/scenarios/transfers.mjs,… [--part 0/2] [--only <text>]     test copy only; the files are put back at the end
// The flipped copy (the web server's process alone, not `ace` which starts it) opens a control port (Node's port + 9000): /set?n= chooses the flip and clears the trace, /hits tells which places the last scenario passed.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { flip } from '../c11/instrument.mjs'
import { gaps, jarOf, N, q } from '../auto/lib.mjs'
import { createBaseline, dropBaseline, dumpState, restoreBaseline } from '../auto/state.mjs'
import { runScenario } from '../auto/scenario.mjs'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, 'server/app'), opt = (f, d) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : d }
if (APP.startsWith('/home/user')) throw new Error('the working copy is not a test copy')
const files = opt('--files').split(','), [part, parts] = opt('--part', '0/1').split('/').map(Number), only = opt('--only', ''), PORT = Number(process.env.ABAAD_NODE_PORT) + 9000
const PRELUDE = `import { createServer as flipServer } from 'node:http'\nimport { isMainThread as flipMain } from 'node:worker_threads'\n;{ const g = globalThis as any; if (!g.M) { g.HITS = new Set<number>(); g.ON = 0; g.M = (n: number) => { g.HITS.add(n); return g.ON === n }; if (flipMain && /bin.server/.test(process.argv[1] ?? '')) flipServer((q, s) => { const u = new URL(q.url!, 'http://x'); if (u.pathname === '/set') { g.ON = Number(u.searchParams.get('n')); g.HITS.clear() } s.end(JSON.stringify([...g.HITS])) }).on('error', (e) => console.error('flip control port', e.message)).listen(${PORT}, '127.0.0.1') } }\n`
// --left a.json,b.json: what earlier runs left (their results/flip-N.json), nothing else
const left = opt('--left') && new Set(opt('--left').split(',').flatMap((f) => { const r = JSON.parse(readFileSync(f, 'utf8')); return [...r.survived, ...r.unreached] }).map((s) => s.file + s.kind + s.text + s.to))
const keep = new Map(files.map((f) => [f, readFileSync(resolve(APP, f))])), put = () => { for (const [f, b] of keep) writeFileSync(resolve(APP, f), b) }
const restart = () => execFileSync('bash', ['servers.sh', 'restart-node'], { cwd: POC, env: { ...process.env, T4_SESSION_OWNER: 'laravel' }, stdio: 'ignore' })
const ask = async (p) => (await fetch(`http://127.0.0.1:${PORT}${p}`)).json()
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { put(); process.exit(130) })
process.on('unhandledRejection', (e) => { if (e?.message !== 'fetch failed') { console.error(e); put(); process.exit(1) } })
// the two systems against each other only: the scenario runner also refuses stock that disagrees with its own movements, and the seed has such rows on both sides (every flip would look killed)
const same = (r) => !r.hung && !r.crash && !r.rowDiffs.length && !r.respDiffs.length && JSON.stringify([r.ledger.laravel, r.stock.laravel.violations]) === JSON.stringify([r.ledger.node, r.stock.node.violations])
const t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000)
try {
  const { sites, out } = flip(APP, files, { writers: /^(x\.insert|x\.update|upd|ins|insert|update|T5\.\w+|\w*[iI]nsert\w*|\w*[uU]pdate\w*)$/, prelude: PRELUDE })
  for (const [f, c] of Object.entries(out)) writeFileSync(resolve(APP, f), c)
  restart(); for (let i = 0; i < 60; i++) { if ((await fetch(N + '/admin/expenses', { method: 'POST' }).catch(() => null))?.status === 419) break; await new Promise((r) => setTimeout(r, 500)) }
  const defs = []; for (const f of opt('--scenarios').split(',')) defs.push(...(await import(resolve(POC, f))).default)
  for (const a of new Set(defs.map((d) => d.actor))) await jarOf(a)
  await fetch(N + '/admin/inventory/transfers', { redirect: 'manual' }) // the module is loaded by its first request
  await q("update products set alert_qty = 0 where sku ~ '^T5-CASE-[2-5]$'") // five low products with one quantity: the bell has no order among them
  await createBaseline(); const baseDump = await dumpState(gaps().db_noise.map((x) => x.table)), at = new Map(), kept = new Map()
  let bad = 0
  for (const d of defs) {
    const k = {}; kept.set(d, k); await ask('/set?n=0'); let r = await runScenario(d, { baseDump, kept: k }); for (let i = 0; i < 4 && !same(r); i++) { console.log('again:', d.name); r = await runScenario(d, { baseDump, kept: k }) } // the clock, or two equal rows written in another order
    if (!same(r)) { bad++; console.log('DIFFERS before any flip:', d.name, JSON.stringify([...r.respDiffs, ...r.rowDiffs]).slice(0, 400)) }
    for (const h of await ask('/hits')) at.set(h, [...(at.get(h) ?? []), d])
  }
  if (bad) throw new Error(`${bad} scenarios differ before any flip`)
  const list = sites.map((s, n) => ({ ...s, n })).slice(1).filter((s) => s.n % parts === part && (!only || s.text.includes(only)) && (!left || left.has(s.file + s.kind + s.text + s.to)))
  console.log(`# ${defs.length} scenarios, ${sites.length - 1} flips (${list.length} here), ${list.filter((s) => at.has(s.n)).length} reached, ${secs()}s`)
  const res = { killed: 0, survived: [], unreached: [] }
  for (const m of list) {
    const via = at.get(m.n); if (!via) { res.unreached.push(m); console.log(`UNREACHED ${m.file}:${m.line} [${m.kind}] «${m.text}» => ${m.to}`); continue }
    let dead = null
    for (const d of via) {
      const shot = async () => { await ask(`/set?n=${m.n}`); const late = new Promise((r) => setTimeout(() => r({ hung: true }), 45000)), r = await Promise.race([runScenario(d, { baseDump, kept: kept.get(d) }).catch((e) => ({ ok: false, crash: e.message })), late]); if (r.hung) { restart(); await new Promise((x) => setTimeout(x, 6000)); await fetch(N + '/admin/inventory/transfers', { redirect: 'manual' }).catch(() => null) } return r }
      if (!same(await shot()) && !same(await shot())) { dead = d.name; break } // seen twice: once may be the clock
    }
    if (dead) res.killed++; else { res.survived.push(m); console.log(`SURVIVED ${m.file}:${m.line} [${m.kind}] «${m.text}» => ${m.to} (${via.length} scenarios)`) }
  }
  await ask('/set?n=0'); writeFileSync(resolve(POC, `results/flip-${part}.json`), JSON.stringify(res, null, 1))
  console.log(`FLIP ${part}/${parts}: ${list.length} flips, ${res.killed} killed, ${res.survived.length} survived, ${res.unreached.length} not reached, ${secs()}s`)
} finally { put(); await restoreBaseline().catch(() => {}); await dropBaseline().catch(() => {}); restart() }
process.exit(0)
