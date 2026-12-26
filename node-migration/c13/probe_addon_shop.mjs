// C13 — GET routes counted complete so far, asked by the owner of a shop that has one add-on row, then one that has pricing_policy = addons_v1. Prints every 501. The two changes are undone.
//   node c13/probe_addon_shop.mjs [uri regex]
import { L, N, q, db, jarOf, fetchPage } from '../auto/lib.mjs'
import { readFileSync } from 'node:fs'
const re = new RegExp(process.argv[2] ?? '.'), st = JSON.parse(readFileSync(new URL('../manifest/status.json', import.meta.url))).routes
const fill = { report: 'sales' }
const uris = Object.entries(st).filter(([k, e]) => k.startsWith('GET /admin') && e.registered && re.test(k.slice(4))).map(([k]) => k.slice(4)).filter((u) => !/\{(?!report\})/.test(u))
const jar = await jarOf('admin_a'), bad = {}
const ask = async (why) => { for (const u of uris) { const p = u.replace('{report}', fill.report) + '?expected_business_id=1'; const n = await fetchPage(N, jar, p, {}); if (n.status === 501) { const l = await fetchPage(L, jar, p, {}); (bad[u] ??= []).push(`${why}: Laravel ${l.status}, Node 501 ${n.notPorted ? decodeURIComponent(n.notPorted) : n.text.slice(0, 80)}`) } } }
const was = (await q('select pricing_policy from businesses where id = 1'))[0].pricing_policy
try { await q("update businesses set pricing_policy = 'addons_v1' where id = 1"); await ask('addons_v1') } finally { await q('update businesses set pricing_policy = $1 where id = 1', [was]) }
const cols = (await q("select column_name c, is_nullable n, column_default d, data_type t from information_schema.columns where table_name = 'business_addons' and table_schema = 'public'")).filter((c) => c.n === 'NO' && c.d === null && c.c !== 'business_id')
const [addon] = await q('select id from subscription_addons order by id limit 1')
if (addon) { const v = { addon_id: addon.id, subscription_addon_id: addon.id, status: 'active' }, val = (c) => v[c.c] ?? (/int|numeric/.test(c.t) ? 1 : /date|time/.test(c.t) ? '2026-12-01' : /bool/.test(c.t) ? true : 'x')
  const [row] = await q(`insert into business_addons (business_id, ${cols.map((c) => c.c).join(', ')}) values (1, ${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning id`, cols.map(val)).catch((e) => (console.log('add-on row not written:', e.message), []))
  if (row) try { await ask('add-on') } finally { await q('delete from business_addons where id = $1', [row.id]) } }
for (const [u, w] of Object.entries(bad)) console.log(`501  ${u}  ${w.join(' | ')}`)
console.log(`${uris.length} pages asked, ${Object.keys(bad).length} answer 501`); await db.end()
