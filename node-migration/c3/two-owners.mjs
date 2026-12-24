// C3 — أثناء التحويل قد يعمل الطرفان معًا خطأً: لا أمرَ مجدولًا يجري مرّتين في موعده، ولا مهمّةَ طابورٍ يأخذها عاملان. على نسخةٍ من القاعدة؛ لا مجدولَ ولا عاملَ دائم
//   node --import …/ts-exec c3/two-owners.mjs
import { execFileSync, spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { q, db, POC } from '../t2/lib.mjs'
const parent = process.env.ABAAD_POC_DB, name = parent + '_own'; let bad = 0, n = 0
const ok = (what, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  [c3-owners] ${what}${c ? '' : ' — ' + info}`) }
await q(`drop database if exists "${name}" with (force)`); await q(`create database "${name}" template "${parent}_tpl"`); db.options.database = name
await Promise.all([...Array(12)].map(() => q('select 1'))) // وصلاتُ المسبح القديمة لا تُعاد: يُتحقَّق أدناه
const env = { ...process.env, ABAAD_POC_DB: name, DB_DATABASE: name, QUEUE_CONNECTION: 'database' }
const pg = (await import('../server/node_modules/pg/lib/index.js')).default; const pool = new pg.Pool({ ...db.options, database: name, max: 8 }); const Q = async (s, p = []) => (await pool.query(s, p)).rows
if ((await Q('select current_database() d'))[0].d !== name) throw new Error('not on the copy')
const S = await import(resolve(POC, 'server/app/console/schedule.js')), { DateTime, APP_TZ } = await import(resolve(POC, 'server/app/console/clock.js'))
const oracle = (...a) => execFileSync('php', [resolve(import.meta.dirname, 'schedule-oracle.php'), ...a], { encoding: 'utf8', env })
const T = '2026-03-10 01:30', at = DateTime.fromSQL(T, { zone: APP_TZ }), entry = (c) => S.SCHEDULE.find((e) => e.command === c), idx = (c) => S.SCHEDULE.indexOf(entry(c))
const owned = (c) => S.ownedByNode(c)
try {
  // ── المجدول: كلُّ أمرٍ يكتب مالًا أو يرسل رسالة ──
  const RISKY = ['finance:post-missing-sales', 'expenses:release-prepaid', 'payroll:accrue-expenses', 'customer-invoices:reconcile-loyalty', 'subscriptions:notify', 'reports:email', 'alerts:low-stock', 'store:fulfil-paid-intents'].filter((c) => { const e = S.SCHEDULE.find((x) => x.command.startsWith(c)); return e })
  ok('all risky commands are in the schedule', RISKY.length === 8, RISKY.join())
  for (const [i, prefix] of RISKY.entries()) {
    const c = S.SCHEDULE.find((x) => x.command.startsWith(prefix)).command; let ran = 0; const node = () => S.runOwned(pool, entry(c), at, async () => { ran++ }, owned(c))
    await Q('delete from cache_locks')
    if (i % 2) { const l = oracle(`--claim=${idx(c)}:${T}`), r = await node(); ok(`${c}: Laravel ran at this due time, Node then does not`, l === 'true' && r === 'already-ran' && ran === 0, `${l} ${r}`) }
    else { const r = await node(), l = oracle(`--claim=${idx(c)}:${T}`); ok(`${c}: Node ran at this due time, Laravel then does not`, r === 'ran' && ran === 1 && l === 'false', `${r} ${l}`) }
    ok(`${c}: a second Node at the same due time does not run`, (await node()) === 'already-ran')
  }
  { const c = RISKY[0], next = at.plus({ minutes: 5 }); ok('the next due time is a new run on both sides', (await S.runOwned(pool, entry(c), next, async () => {}, owned(c))) === 'ran' && oracle(`--claim=${idx(c)}:2026-03-10 01:40`) === 'true') }
  { await Q('delete from cache_locks'); let ran = 0; const c = RISKY[0], r = await Promise.all([...Array(8)].map(() => S.runOwned(pool, entry(c), at, async () => { ran++; await new Promise((x) => setTimeout(x, 50)) }, owned(c)))); ok('eight at the same instant: one runs', ran === 1 && r.filter((x) => x === 'ran').length === 1, r.join()) }
  { await Q('delete from cache_locks'); const c = RISKY[0]; oracle(`--mutex=${idx(c)}:take`); let ran = 0; ok('Laravel still busy with the previous run: Node stays out', (await S.runOwned(pool, entry(c), at, async () => { ran++ }, owned(c))) === 'overlapping' && ran === 0) }
  ok('nothing is owned by default', S.ownedByNode('').length === 0 && S.ownedByNode(null).length === 0 && (await S.runOwned(pool, entry(RISKY[0]), at, async () => { throw new Error('ran') }, S.ownedByNode(''))) === 'not-ours')
  { let e = null; try { S.ownedByNode('finance:post-missing-sale') } catch (x) { e = x }; ok('a misspelt name is refused', /no such schedule entry/.test(e?.message ?? '')) }

  // ── الطابور: عاملا Laravel وعاملا Node على الصفوف نفسِها معًا. مشغّلٌ يقيّد كلَّ أخذٍ ومن أخذه ──
  await Q(`create table c3_taken (job bigint, app text, at timestamptz default clock_timestamp())`)
  await Q(`create function c3_take() returns trigger language plpgsql as $$ begin if new.attempts > old.attempts then insert into c3_taken (job, app) values (new.id, current_setting('application_name')); end if; return new; end $$; create trigger c3_take after update on jobs for each row execute function c3_take()`)
  const TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), NOW = DateTime.now().setZone(APP_TZ).toFormat('yyyy-MM-dd HH:mm:ss'), JOBS = 120
  const run = (cmd, a, e, cwd = POC) => new Promise((done) => { const p = spawn(cmd, a, { cwd, env: { ...env, ...e } }); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => done({ code, out })) })
  const push = JSON.stringify([...Array(JOBS)].map((_, i) => ({ kind: 'archive', id: 900000 + i })))
  await run('php', ['c3/queue-push.php', push], { C3_NOW: NOW }); const ids = (await Q('select id from jobs order by id')).map((r) => String(r.id)); ok(`${JOBS} jobs queued by Laravel`, ids.length === JOBS, String(ids.length))
  await Q('update jobs set available_at = extract(epoch from now())::int + 6'); const until = String(Date.now() + 14000) // تُتاح كلُّها في لحظةٍ واحدة والأربعةُ ينتظرون
  const laravel = () => run('php', ['artisan', 'queue:work', 'database', '--queue=whatsapp,default', '--tries=3', '--max-time=14', '--sleep=0.1'], { PGAPPNAME: 'laravel' }, resolve(POC, 'laravel-ref'))
  const node = () => run('node', ['--import', TS, 'c3/two-owners-worker.ts'], { PGAPPNAME: 'node', C3_UNTIL: until })
  const done = await Promise.all([node(), node(), laravel(), laravel()]); ok('every worker ended cleanly', done.every((d) => d.code === 0), done.map((d) => d.code + ' ' + d.out.slice(-200)).join(' | '))
  const taken = await Q('select job, app from c3_taken'), by = Object.groupBy(taken, (r) => r.app); const once = new Set(taken.map((r) => String(r.job)))
  ok('no job was taken twice', taken.length === JOBS && once.size === JOBS && ids.every((i) => once.has(i)), `taken ${taken.length}, distinct ${once.size}`)
  ok('both sides really worked at the same time', (by.node?.length ?? 0) > 0 && (by.laravel?.length ?? 0) > 0, JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.length]))))
  ok('nothing left and nothing failed', Number((await Q('select count(*) n from jobs'))[0].n) === 0 && Number((await Q('select count(*) n from failed_jobs'))[0].n) === 0)
  // ── محوٌ جارٍ عند Laravel منذ 91 ثانية: مهلةُ الأخذ انقضت وهو حيّ ──
  const { runnable, HANDLERS } = await import(resolve(POC, 'server/app/console/job_handlers.js')), { processNext } = await import(resolve(POC, 'server/app/console/queue_worker.js'))
  const x = { q: (t, p) => Q(t, p), one: async (t, p) => (await Q(t, p))[0] ?? null, tx: (f) => f(), report() {}, __: (s) => s, insert: async () => ({}), update: async () => ({}) }
  const live = async () => { await Q('delete from jobs'); await run('php', ['c3/queue-push.php', JSON.stringify([{ kind: 'purge', id: 910000 + n }])], { C3_NOW: NOW }); await Q("update jobs set attempts = 1, reserved_at = extract(epoch from now())::int - 91"); return Q('select id, attempts, reserved_at from jobs') }
  { const before = await live(); await processNext(x, await runnable(), { queues: ['whatsapp', 'default'], tries: 3 }); ok('a purge still running at Laravel is not touched by a Node worker', before.length === 1 && JSON.stringify(before) === JSON.stringify(await Q('select id, attempts, reserved_at from jobs'))) }
  { await live(); await processNext(x, HANDLERS, { queues: ['whatsapp', 'default'], tries: 3 }).catch(() => {}); ok('(control) with the proof-only handlers it would have been taken', (await Q('select 1 from jobs')).length === 0) }
  console.log(`      taken: ${Object.entries(by).map(([k, v]) => `${k} ${v.length}`).join(', ')}`)
} finally { await pool.end(); await db.end(); const c = new pg.Client({ ...db.options, database: 'postgres' }); await c.connect(); await c.query(`drop database if exists "${name}" with (force)`); await c.end() }
console.log(`${n} checks — C3 two owners: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
