// C13 — خطأُ القاعدة يعرفه ‎catch‎ المنقول: انقطاعٌ حقيقيّ، وخطأُ PostgreSQL، وخطأُ شبكةٍ ليس من القاعدة.   node c13/db_gone.mjs   (والقاعدةُ تعمل)
import '../c15/ts.mjs'
import { createRequire } from 'node:module'
import net from 'node:net'
const pg = createRequire(new URL('../server/package.json', import.meta.url))('pg')
const { markGone } = await import('../server/app/t4/db_gone.ts'), R = await import('../server/app/runtime/core.ts')
let bad = 0; const ok = (n, c) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}`) }, err = (p) => p.then(() => null, (e) => e), Q = 'Illuminate\\Database\\QueryException', L = 'Illuminate\\Database\\LostConnectionException'
const none = new pg.Pool({ host: '127.0.0.1', port: 9, connectionTimeoutMillis: 2000 }); markGone(none)
for (const [n, p] of [['استعلام', () => none.query('select 1')], ['وصلة', () => none.connect()]]) { const e = await err(p()); ok(`${n} والقاعدةُ متوقّفة: ${e?.code}`, e && R.isA(e, 'PDOException') && R.isA(e, Q) && R.isA(e, L) && String(R.call(e, 'getCode', [])) === '7' && R.call(e, 'getMessage', []).startsWith('SQLSTATE[08006]')) }
const db = new pg.Pool({ host: process.env.PGHOST, port: Number(process.env.PGPORT), user: process.env.PGUSER, password: process.env.PGPASSWORD, database: process.env.PGDATABASE, application_name: 'c13-gone' }); markGone(db)
const c = await db.connect(); const pid = (await c.query('select pg_backend_pid() p')).rows[0].p
for (const [q, code] of [['select 1/0', '22012'], ['select nothing', '42703'], ["select 'x'::int", '22P02']]) { const e = await err(c.query(q)); ok(`خطأُ PostgreSQL ${code}`, R.isA(e, 'PDOException') && !R.isA(e, L) && R.call(e, 'getCode', []) === code) }
await db.query('select pg_terminate_backend($1)', [pid]); await new Promise((r) => setTimeout(r, 200)); { const e = await err(c.query('select 1')); ok(`وصلةٌ قُطعت وهي مأخوذة: ${e?.message}`, e && R.isA(e, 'PDOException') && !/^2[23]/.test(String(R.call(e, 'getCode', [])))) }
{ const e = await new Promise((r) => net.connect(9, '127.0.0.1').on('error', r)); ok('رفضُ شبكةٍ ليس من القاعدة: ليس خطأَ قاعدة', !R.isA(e, 'PDOException') && !R.isA(e, L) && R.call(e, 'getCode', []) === 0) }
ok('خطأُ JavaScript: رمزُه 0', R.call(new TypeError('x'), 'getCode', []) === 0 && !R.isA(new TypeError('x'), 'PDOException'))
ok('والاستعلامُ السليم كما كان', (await db.query('select 1 as a')).rows[0].a === 1 && (await new Promise((r) => db.query('select 2 as a', (e, x) => r(x)))).rows[0].a === 2)
// وإعادةُ تشغيل PostgreSQL: كلُّ الوصلات تُقطع، خاملةً ومأخوذة، والعمليّةُ باقيةٌ والسؤالُ التالي يُجاب (كان حدثُ error بلا سامعٍ يُسقط الخادم)
let crashed = null; process.on('uncaughtException', (e) => (crashed = e)); c.release(true); const [x, y] = [await db.connect(), await db.connect()]; x.release(); const killer = new pg.Client({ ...db.options, application_name: 'c13-killer' }); await killer.connect()
await killer.query('select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and application_name = $1', ['c13-gone']); await new Promise((r) => setTimeout(r, 300)); await killer.end()
ok(`قُطعت كلُّ الوصلات: العمليّةُ باقية ${crashed?.message ?? ''}`, crashed === null); ok('والمأخوذةُ يُردّ سؤالُها', R.isA(await err(y.query('select 1')), 'PDOException')); y.release(true); ok('والسؤالُ التالي يُجاب', (await db.query('select 3 as a')).rows[0].a === 3)
await db.end(); console.log(`C13-DBGONE ${bad ? 'FAIL ' + bad : 'PASS'}`); process.exit(bad ? 1 : 0)
