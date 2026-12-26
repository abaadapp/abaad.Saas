// C13 — the plan's features as an access gate (CheckPlanFeature), over every section at once: each registered route Laravel ties to a feature is asked by the owner of a shop whose plan includes nothing. Where Laravel refuses with 403, Node must refuse with the same status and the same words.
// Safe: ids that do not exist, an empty body, and a write goes to Node only after Laravel refused it. The plan is put back at the end.
//   node c13/plan_gate.mjs [route name regex]
import { L, N, q, db, POC, jarOf } from '../auto/lib.mjs'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const re = new RegExp(process.argv[2] ?? '.'), st = JSON.parse(readFileSync(new URL('../manifest/status.json', import.meta.url))).routes
const php = `require '${POC}/laravel-ref/vendor/autoload.php'; $app = require '${POC}/laravel-ref/bootstrap/app.php'; $app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap(); $o = []; foreach (json_decode(stream_get_contents(STDIN), true) as $n) $o[$n] = App\\Http\\Middleware\\CheckPlanFeature::featureFor($n); echo json_encode($o);`
const all = JSON.parse(readFileSync(new URL('../manifest/routes.json', import.meta.url))).routes.filter((r) => r.method && !r.ref_patch && !r.domain && (r.middleware ?? []).some((m) => /^plan$|CheckPlanFeature/.test(m)))
const run = spawnSync('php', ['-r', php], { input: JSON.stringify(all.map((r) => r.name)), encoding: 'utf8', maxBuffer: 1e9 }); if (run.status) throw new Error(run.stderr.slice(0, 500) + run.stdout.slice(0, 500))
const feature = JSON.parse(run.stdout), gated = all.filter((r) => (feature[r.name] || r.name.startsWith('pos.')) && re.test(r.name)), rows = gated.filter((r) => st[`${r.method} ${r.uri}`]?.registered)
const jar = await jarOf('admin_a'), token = decodeURIComponent(jar.c['XSRF-TOKEN'])
const ask = async (base, r) => { const x = await fetch(base + '/' + r.uri.replace(/^\//, '').replace(/\{\w+\??\}/g, '999999999'), { method: r.method, redirect: 'manual', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', Cookie: jar.ck(), 'X-XSRF-TOKEN': token, ...(r.method === 'GET' ? {} : { 'Content-Type': 'application/json' }) }, ...(r.method === 'GET' ? {} : { body: '{}' }) }), t = await x.text(); let m = null; try { m = JSON.parse(t).message ?? null } catch {} return { status: x.status, message: m } }
const was = (await q('select plan_id from businesses where id = 1'))[0].plan_id, cols = (await q("select column_name c from information_schema.columns where table_name = 'plans' and table_schema = 'public' and column_name <> 'id'")).map((c) => c.c), from = was ?? (await q('select id from plans order by id limit 1'))[0].id
const [plan] = await q(`insert into plans (${cols.map((c) => `"${c}"`).join(', ')}) select ${cols.map((c) => (c === 'capabilities' ? "'[]'" : c === 'name' || c === 'code' || c === 'slug' ? `'c13-nothing'` : `"${c}"`)).join(', ')} from plans where id = $1 returning id`, [from])
let refused = 0, bad = 0; const open = []
try { await q('update businesses set plan_id = $1 where id = 1', [plan.id])
  for (const r of rows) { const l = await ask(L, r); if (l.status !== 403) { open.push(`${r.name} ${l.status}`); continue } refused++
    const n = await ask(N, r); if (n.status !== 403 || n.message !== l.message) { bad++; console.log(`FAIL  ${r.method} /${r.uri}  [${feature[r.name] ?? 'pos'}]  Laravel 403 «${l.message}»  Node ${n.status} «${String(n.message).slice(0, 120)}»`) } }
} finally { await q('update businesses set plan_id = $1 where id = 1', [was]); await q('delete from plans where id = $1', [plan.id]) }
console.log(`${bad ? 'FAIL' : 'PASS'}  plan gate: ${gated.length} routes tied to a feature, ${rows.length} registered in Node, ${refused} refused by Laravel, ${bad} differ; ${open.length} not refused by Laravel (${open.slice(0, 6).join(', ')}${open.length > 6 ? ' …' : ''})`); await db.end(); process.exit(bad ? 1 : 0)
