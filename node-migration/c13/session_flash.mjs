// C13 — a message written by one request while another is being answered must survive (session_write.ts touchAndAge). One session row of its own, removed at the end.
//   TS_EXEC_PWD="$PWD/server" node --import "$PWD/server/node_modules/@poppinss/ts-exec/build/index.js" c13/session_flash.mjs
const { db } = await import('../server/app/t4/env.js'), { touchAndAge, seenFlash } = await import('../server/app/t4/session_write.js')
const sid = 'c13flash'.padEnd(40, 'x'), put = (p) => db.query("insert into sessions (id, payload, last_activity) values ($1,$2,$3) on conflict (id) do update set payload = excluded.payload", [sid, Buffer.from(JSON.stringify(p)).toString('base64'), Math.floor(Date.now() / 1000)])
const get = async () => JSON.parse(Buffer.from((await db.query('select payload from sessions where id = $1', [sid])).rows[0].payload, 'base64'))
const eq = (n, a, b) => { const s = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v)); console.log(s(a) === s(b) ? 'PASS' : 'FAIL', n, s(a) === s(b) ? '' : s(a) + ' ≠ ' + s(b)) }
const one = { _token: 't', toast: { msg: 'أ', n: 1.5 }, errors: { default: { name: ['x'] } }, _flash: { old: ['toast', 'errors'], new: [] } }
await put(one); await touchAndAge(sid, seenFlash(one)); eq('one request after another: shown once, then gone', await get(), { _token: 't', _flash: { old: [], new: [] } })
await put(one); const two = { ...one, toast: { msg: 'ب' }, _flash: { old: ['toast'], new: [] } }; delete two.errors; await put(two); await touchAndAge(sid, seenFlash(one)); eq('another request wrote a new toast after this one read: kept', await get(), two)
const none = { _token: 't', _flash: { old: [], new: [] } }; await put(two); await touchAndAge(sid, seenFlash(none), { url: 'u', route: 'r' }); eq('read no message, one arrived meanwhile: kept, _previous written', await get(), { ...two, _previous: { url: 'u', route: 'r' } })
const fresh = { _token: 't', toast: 'x', _flash: { old: [], new: ['toast'] } }; await put(fresh); await touchAndAge(sid, seenFlash(fresh)); eq('new becomes old', await get(), { _token: 't', toast: 'x', _flash: { old: ['toast'], new: [] } })
await db.query('delete from sessions where id = $1', [sid]); await db.end()
