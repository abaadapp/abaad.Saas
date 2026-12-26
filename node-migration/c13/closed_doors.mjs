// C13 — the T4 test doors must be shut unless a test opens them: /__t4/* returned every user with role and permissions to anyone, and X-T4-Auth told why a session was accepted.
//   node c13/closed_doors.mjs      against a Node started without ABAAD_TEST_DIAGNOSTICS (as run-all.sh does after t4c)
import { N, db, jarOf, fetchPage } from '../auto/lib.mjs'
let bad = 0; const check = (name, ok, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' — ' + got}`) }
const jar = await jarOf('admin_a')
for (const u of ['/__t4/decisions', '/__t4/group-sizes', '/__t4c/slow', '/__c1/validate/x/y']) for (const j of [null, jar]) { const r = await fetch(N + u, { redirect: 'manual', headers: j ? { cookie: j.ck() } : {} }); const t = await r.text(); check(`${u} ${j ? 'owner' : 'no session'}: 404`, r.status === 404 && !t.includes('@poc.test'), `${r.status}, ${t.length} characters`) }
for (const u of ['/admin/inventory', '/admin/settings', '/admin/dashboard', '/super-admin/dashboard', '/pos', '/admin/finance', '/admin/orders', '/admin/whatsapp-inbox']) for (const j of [null, jar]) { const r = await fetch(N + u, { redirect: 'manual', headers: { ...(j ? { cookie: j.ck() } : {}), 'x-t4-passthrough': 'file' } }); await r.arrayBuffer(); const h = [...r.headers.keys()].filter((k) => /^x-(t\d|c\d)/.test(k)); check(`${u} ${j ? 'owner' : 'no session'}: no test header`, !h.length, h.join()) }
await db.end(); process.exit(bad ? 1 : 0)
