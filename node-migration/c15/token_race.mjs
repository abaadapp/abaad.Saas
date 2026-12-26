// C15 — رمزُ الورقة العامّ حين يسبق طلبٌ آخر إلى كتابته (PublicDocument::token): الخاسرُ يقرأ رمزَ الفائز ولا يخرج بلا رمز. سباقٌ حقيقيّ بوصلتين، في Laravel وNode.
//   node c15/token_race.mjs [--mutant رقم]      بالطفرة يجب أن يسقط (يشغّله mutate.mjs)
import './ts.mjs'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const { db } = await import('../server/app/t4/env.ts'), { draw } = await import('./draw.mjs'), { R } = await import('./ops.mjs'), mut = process.argv.indexOf('--mutant')
if (mut > 0) (await import('../server/app/pdf/runtime/core.ts')).setMut(Number(process.argv[mut + 1]))
const q = async (s, a) => (await db.query(s, a)).rows, id = Number((await q('select id from orders where business_id = 1 order by id desc limit 1'))[0].id), type = 'App\\Models\\Order', TOK = 'winner-token-c15-00001'
const c = { op: 'fn', name: 'سباقُ الرمز', now: '2026-12-23 14:30:00', locale: 'ar', calls: [['PublicDocument', 'token', [{ $model: 'Order', id }], null]] }
const was = await q('select * from document_links where linkable_type = $1 and linkable_id = $2', [type, id])
async function race(run) {
  await q('delete from document_links where linkable_type = $1 and linkable_id = $2', [type, id])
  const w = await db.connect(); await w.query('begin'); await w.query('insert into document_links (business_id, token, linkable_type, linkable_id, created_at, updated_at) values (1, $1, $2, $3, now(), now())', [TOK, type, id])
  const out = run(); let blocked = false
  for (let i = 0; i < 200 && !blocked; i++) { await new Promise((z) => setTimeout(z, 50)); blocked = (await q("select 1 from pg_stat_activity where wait_event_type = 'Lock' and query ilike '%document_links%' and datname = current_database()")).length > 0 }
  await w.query('commit'); w.release(); const got = await out; await q('delete from document_links where linkable_type = $1 and linkable_id = $2', [type, id]); return [blocked, got]
}
const php = () => new Promise((ok) => { const f = `/tmp/c15-race-${process.pid}`; writeFileSync(f, JSON.stringify(c) + '\n'); spawn('php', [import.meta.dirname + '/oracle.php', '--in', f, '--out', f + '.out'], { stdio: 'inherit' }).on('close', () => ok(JSON.parse(readFileSync(f + '.out', 'utf8')))) })
let bad = 0
try {
  const [bl, l] = await race(php), [bn, n] = await race(() => draw(c)), a = JSON.stringify(l.out ?? l), b = JSON.stringify(n.out ? R.toJs(n.out) : n.message)
  if (!bl || !bn) { bad++; console.log(`✗ لم يقع السباق: Laravel ${bl} Node ${bn}`) }
  if (a !== b || a !== JSON.stringify([TOK])) { bad++; console.log(`✗ L ${a} N ${b}`) }
} finally { for (const r of was) await q('insert into document_links select * from jsonb_populate_record(null::document_links, $1::jsonb)', [JSON.stringify(r)]) }
console.log(`C15-RACE ${bad ? 'FAIL' : 'PASS'}`); await db.end(); process.exit(bad ? 1 : 0)
