// C13 — every copy in Node that decides «is this accounting policy on for this shop?», asked with the same stored values, against Laravel. boutique_line_rounding is the only policy shops can switch on today; the closed ones must read off on both sides. Everything runs in one transaction that is rolled back.
//   TS_EXEC_PWD="$PWD/server" node --experimental-transform-types --import "$PWD/server/node_modules/@poppinss/ts-exec/build/index.js" c13/policy_on.mjs
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
const POC = resolve(import.meta.dirname, '..'), S = '../server/app/'
// C6's generated classes import controllers that ask for a booted application
const { Ignitor } = await import(resolve(POC, 'server/node_modules/@adonisjs/core/build/index.js')), ROOT = new URL('../server/', import.meta.url)
const app = new Ignitor(ROOT, { importer: (f) => import((f.startsWith('./') || f.startsWith('../') ? new URL(f, ROOT).href : f).replace(/\.ts$/, '.js')) }).createApp('console'); await app.init(); await app.boot()
const { db } = await import(S + 't4/env.js'), { withCtx } = await import(S + 'runtime/ctx.js')
const ON = '2026-01-02T03:04:05'
const VALUES = { '+04:00': ON + '+04:00', Z: ON + 'Z', '-05:30': ON + '-05:30', future: '2099-01-01T00:00:00+04:00', 'no zone': ON, 'space for T': '2026-01-02 03:04:05', 'day 30 Feb': '2026-02-30T03:04:05+04:00', 'month 13': '2026-13-02T03:04:05+04:00', 'hour 24': '2026-01-02T24:04:05+04:00', '+0400': ON + '+0400', word: 'on', one: '1', empty: '', none: null }
const REG = [...readFileSync(resolve(POC, 'laravel-ref/app/Support/AccountingPolicies.php'), 'utf8').split('public const REGISTRY')[1].split('];')[0].matchAll(/^ {8}'(\w+)' => \[/gm)].map((m) => m[1]), LINE = 'boutique_line_rounding'
const cases = []
for (const [n, v] of Object.entries(VALUES)) cases.push({ name: `${LINE} ${n}`, key: LINE, v })
cases.push({ name: LINE + ' killed', key: LINE, v: VALUES.Z, kill: '0' }, { name: LINE + ' kill=1', key: LINE, v: VALUES.Z, kill: '1' }, { name: LINE + ' two rows, last off', key: LINE, v: VALUES.Z, then: 'x' }, { name: LINE + ' two rows, last on', key: LINE, v: 'x', then: VALUES.Z }, { name: LINE + ' on in another shop only', key: LINE, v: VALUES.Z, shop: 2 })
for (const k of REG.filter((k) => k !== LINE)) cases.push({ name: k + ' (closed) with a stored moment', key: k, v: VALUES.Z })
const rows = (c) => [[c.shop ?? 1, 'accounting_policy.' + c.key, c.v], ...(c.then !== undefined ? [[1, 'accounting_policy.' + c.key, c.then]] : []), ...(c.kill !== undefined ? [[null, 'accounting_policy_kill.' + c.key, c.kill]] : [])].filter((r) => r[2] !== null)
const php = `require '${POC}/laravel-ref/vendor/autoload.php'; $app = require '${POC}/laravel-ref/bootstrap/app.php'; $app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap(); use Illuminate\\Support\\Facades\\DB; $out = []; foreach (json_decode(stream_get_contents(STDIN), true) as $c) { DB::beginTransaction(); DB::table('settings')->where('key', 'like', 'accounting_policy%')->delete(); foreach ($c['rows'] as $r) DB::table('settings')->insert(['business_id' => $r[0], 'key' => $r[1], 'value' => $r[2]]); $out[] = App\\Support\\AccountingPolicies::on(1, $c['key']); DB::rollBack(); } echo json_encode($out);`
const { DB_DATABASE: _d, APP_KEY: _k, APP_URL: _u, SESSION_DRIVER: _s, ...ENV } = process.env // Adonis puts its own .env into the process
const run = spawnSync('php', ['-r', php], { env: ENV, input: JSON.stringify(cases.map((c) => ({ key: c.key, rows: rows(c) }))), encoding: 'utf8', maxBuffer: 1e9, cwd: POC }); if (run.status) throw new Error((run.stderr + run.stdout).slice(0, 600))
const want = JSON.parse(run.stdout)
const gen = async (p) => { const { AccountingPolicies: A } = await import(S + p + '/AccountingPolicies.js'); return (q, key) => withCtx({ db: q, tx: true, locale: 'ar', baseUrl: 'http://127.0.0.1', session: new Map() }, async () => (A.on ? A.on(1, key) : (await A.since(1, key)) !== null)) }
const { Ctx } = await import(S + 'console/ctx.js'), C3 = await import(S + 'console/support/policies.js'), C14 = await import(S + 'products/support/boutique_report.js')
const copies = { 'C15 pdf': await gen('pdf/generated/classes'), 'C6 invoices': await gen('invoices/generated/classes'), 'C9 website': await gen('website/front/generated/classes'), 'C16 whatsapp': await gen('t11/gen/generated/classes'),
  'C3 console (and C7)': (q, key) => { const x = new Ctx(q, 'ar', () => {}); return C3.policyOn(x, 1, key) }, 'C14 products': (q, key) => (key === LINE ? C14.lineRounding(q, 1) : null) }
let bad = 0, n = 0
for (const [i, c] of cases.entries()) { const client = await db.connect(); try { await client.query('begin'); await client.query("delete from settings where key like 'accounting_policy%'"); for (const r of rows(c)) await client.query('insert into settings (business_id, key, value) values ($1, $2, $3)', r)
  for (const [who, f] of Object.entries(copies)) { await client.query('savepoint a'); let got; try { got = await f(client, c.key) } catch (e) { got = 'threw: ' + e.message.slice(0, 120); await client.query('rollback to savepoint a') } if (got === null) continue; n++; if (got !== want[i]) { bad++; console.log(`FAIL  ${who}  ${c.name}  Laravel ${want[i]}, Node ${got}`) } }
} finally { await client.query('rollback'); client.release() } }
console.log(`${bad ? 'FAIL' : 'PASS'}  accounting policies: ${cases.length} stored values (${want.filter(Boolean).length} read ON by Laravel), ${Object.keys(copies).length} copies, ${n} answers, ${bad} differ`)
await db.end(); process.exit(bad ? 1 : 0)
