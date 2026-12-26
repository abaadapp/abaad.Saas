// C13 — every registered GET /super-admin page ({id} = 1), asked by the platform owner while one WhatsApp connection row exists (every shop that linked a number writes one). Prints every page that answers 501, and what Laravel answers. The row is removed.
//   node c13/probe_platform_wa.mjs
import { L, N, q, db, jarOf, fetchPage } from '../auto/lib.mjs'
import { readFileSync } from 'node:fs'
const st = JSON.parse(readFileSync(new URL('../manifest/status.json', import.meta.url))).routes
const uris = Object.entries(st).filter(([k, e]) => k.startsWith('GET /super-admin') && e.registered ).map(([k]) => k.slice(4).replace(/\{\w+\??\}/g, '1'))
const jar = await jarOf(process.argv[2] ?? 'platform'), ask = async (base) => { const o = {}; for (const u of uris) o[u] = (await fetchPage(base, jar, u, {})).status; return o }
const before = await ask(N)
const [row] = await q("insert into whatsapp_connections (owner_type, business_id, phone_number_id, status, created_at, updated_at) values ('business', 1, 'c13-probe', 'active', now(), now()) returning id")
let n, l; try { n = await ask(N); l = await ask(L) } finally { await q('delete from whatsapp_connections where id = $1', [row.id]) }
let bad = 0; for (const u of uris) if (n[u] === 501) { bad++; console.log(`501  ${u}  Laravel ${l[u]}, Node without the row ${before[u]}`) }
console.log(`${uris.length} pages asked, ${bad} answer 501 with one WhatsApp connection in the database (${Object.values(before).filter((s) => s === 501).length} without it)`); await db.end()
