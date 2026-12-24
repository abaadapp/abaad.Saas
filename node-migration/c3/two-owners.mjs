// C3 — أثناء التحويل قد يعمل الطرفان معًا خطأً: لا أمرَ مجدولًا يجري مرّتين في موعده، ولا مهمّةَ طابورٍ يأخذها عاملان. على نسخةٍ من القاعدة؛ لا مجدولَ ولا عاملَ دائم
//   node --import …/ts-exec c3/two-owners.mjs
import { execFileSync, spawn } from 'node:child_process'
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, POC } from '../t2/lib.mjs'
const CON = process.env.C3_CONSOLE ?? 'console' // نسخةٌ فيها طفرة (c3/two-owners-mutants.mjs)
const parent = process.env.ABAAD_POC_DB, name = parent + '_own'; let bad = 0, n = 0
const ok = (what, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  [c3-owners] ${what}${c ? '' : ' — ' + info}`) }
await q(`drop database if exists "${name}" with (force)`); await q(`create database "${name}" template "${parent}_tpl"`); db.options.database = name
await Promise.all([...Array(12)].map(() => q('select 1'))) // وصلاتُ المسبح القديمة لا تُعاد: يُتحقَّق أدناه
const env = { ...process.env, ABAAD_POC_DB: name, DB_DATABASE: name, QUEUE_CONNECTION: 'database' }
const pg = (await import('../server/node_modules/pg/lib/index.js')).default; const pool = new pg.Pool({ ...db.options, database: name, max: 8 }); const Q = async (s, p = []) => (await pool.query(s, p)).rows
if ((await Q('select current_database() d'))[0].d !== name) throw new Error('not on the copy')
const S = await import(resolve(POC, `server/app/${CON}/schedule.js`)), { DateTime, APP_TZ, freeze } = await import(resolve(POC, `server/app/${CON}/clock.js`))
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
  { await Q('delete from cache_locks'); const c = RISKY[0], f = process.env.DEPLOY_HOLD_FILE = resolve(POC, 'results/c3-deploy-hold'); let ran = 0; const go = () => S.runOwned(pool, entry(c), at, async () => { ran++ }, owned(c)); writeFileSync(f, 'نشر\n'); const r = await go(), claims = (await Q('select 1 from cache_locks')).length
    ok('a deploy is swapping the code: Node waits and does not use up the due time', r === 'held' && ran === 0 && claims === 0, `${r} ${claims}`); rmSync(f); ok('  and runs it once the file is gone', (await go()) === 'ran' && ran === 1); delete process.env.DEPLOY_HOLD_FILE }
  ok('nothing is owned by default', S.ownedByNode('').length === 0 && S.ownedByNode(null).length === 0 && (await S.runOwned(pool, entry(RISKY[0]), at, async () => { throw new Error('ran') }, S.ownedByNode(''))) === 'not-ours')
  { let e = null; try { S.ownedByNode('finance:post-missing-sale') } catch (x) { e = x }; ok('a misspelt name is refused', /no such schedule entry/.test(e?.message ?? '')) }

  // ── الجدولُ كلُّه بـ`schedule:run` الحقيقيّ: كلُّ مدخلٍ عند موعده، يسبق Node مرّةً ويسبق Laravel مرّة. لا أمرَ يجري: البديلُ يكتب سطرَه ──
  { const fake = resolve(POC, 'results/c3-fake-php'), log = resolve(POC, 'results/c3-fake-php.log'); writeFileSync(fake, `#!/bin/sh\nshift\necho "$*" >> "${log}"\n`); chmodSync(fake, 0o755)
    const variants = { default: {}, 'own prefix': { CACHE_PREFIX: 'shop_' }, 'app name with spaces and marks': { CACHE_PREFIX: undefined, APP_NAME: 'Abaad POS! 2' } }
    const php = (t, extra) => { rmSync(log, { force: true }); execFileSync('php', [resolve(import.meta.dirname, 'schedule-run.php'), t], { encoding: 'utf8', env: { ...env, ...extra, PHP_BINARY: fake } }); return existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((l) => l.replace(/['"]/g, '')) : [] }
    // أقلُّ دقائقَ تغطّي كلَّ مدخل: أوّلُ شهرٍ ويومُ اثنين
    const left = new Set(S.SCHEDULE), minutes = []; for (let t = DateTime.fromISO('2026-06-01T00:00', { zone: APP_TZ }); left.size && t.day < 9; t = t.plus({ minutes: 5 })) { const due = S.dueAt(t); if (due.some((e) => left.has(e))) { due.forEach((e) => left.delete(e)); minutes.push(t) } }
    ok('the chosen minutes cover all 36 entries', left.size === 0 && S.SCHEDULE.length === 36, `${left.size} left`)
    for (const [label, extra] of Object.entries(variants)) {
      const was = {}; for (const [k, v] of Object.entries(extra)) { was[k] = process.env[k]; if (v === undefined) delete process.env[k]; else process.env[k] = v }
      const some = label === 'default' ? minutes : minutes.slice(0, 3); let twice = 0, none = 0, seen = 0
      for (const [i, t] of some.entries()) {
        await Q('delete from cache_locks'); const at = t.toFormat('yyyy-MM-dd HH:mm:') + '07', due = S.dueAt(t); freeze(at); const ran = Object.fromEntries(due.map((e) => [e.command, 0])), node = async () => { for (const e of due) await S.runOwned(pool, e, t, async () => { ran[e.command]++ }, S.SCHEDULE) }, laravel = () => php(at, extra).forEach((c) => { ran[c] = (ran[c] ?? 0) + 1 })
        if (i % 2) { laravel(); await node() } else { await node(); laravel() }
        // والأوّلُ يُنسى ويُسأل ثانيةً في الدقيقة نفسها، بعد أن انتهى الاثنان
        if (i % 2) await node(); else laravel()
        for (const [c, k] of Object.entries(ran)) { seen++; if (k > 1) { twice++; console.log(`      twice: ${c} at ${at}`) } if (k === 0) { none++; console.log(`      never: ${c} at ${at}`) } }
      }
      ok(`schedule:run and Node, ${label}: ${seen} due runs, each exactly once`, seen > 0 && !twice && !none, `twice ${twice}, never ${none}`)
      for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v
    }
    { await Q('delete from cache_locks'); const t = minutes[1], due = S.dueAt(t); freeze(t.toFormat('yyyy-MM-dd HH:mm:') + '07'); let n = 0; for (const e of due) await S.runOwned(pool, e, t, async () => { n++ }, S.SCHEDULE); ok('(control) without a shared claim Laravel would run them again', n === due.length && (await Q('delete from cache_locks returning 1')).length > 0 && php(t.toFormat('yyyy-MM-dd HH:mm:') + '07', {}).length === due.length); freeze(null) }
  }
  for (const [k, v] of [['CACHE_STORE', 'redis'], ['CACHE_STORE', 'file'], ['DB_CACHE_LOCK_TABLE', 'other_locks'], ['DB_CACHE_LOCK_CONNECTION', 'other']]) { const was = process.env[k]; process.env[k] = v; let e = null, ran = false; await Q('delete from cache_locks'); try { await S.runOwned(pool, entry(RISKY[0]), at, async () => { ran = true }, owned(RISKY[0])) } catch (x) { e = x } if (was === undefined) delete process.env[k]; else process.env[k] = was; ok(`${k}=${v}: Node refuses to run`, e !== null && !ran) }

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
  const { runnable, HANDLERS } = await import(resolve(POC, `server/app/${CON}/job_handlers.js`)), { processNext } = await import(resolve(POC, `server/app/${CON}/queue_worker.js`))
  const x = { q: (t, p) => Q(t, p), one: async (t, p) => (await Q(t, p))[0] ?? null, tx: (f) => f(), report() {}, __: (s) => s, insert: async () => ({}), update: async () => ({}) }
  const live = async () => { await Q('delete from jobs'); await run('php', ['c3/queue-push.php', JSON.stringify([{ kind: 'purge', id: 910000 + n }])], { C3_NOW: NOW }); await Q("update jobs set attempts = 1, reserved_at = extract(epoch from now())::int - 91"); return Q('select id, attempts, reserved_at from jobs') }
  { const before = await live(); await processNext(x, await runnable(), { queues: ['whatsapp', 'default'], tries: 3 }); ok('a purge still running at Laravel is not touched by a Node worker', before.length === 1 && JSON.stringify(before) === JSON.stringify(await Q('select id, attempts, reserved_at from jobs'))) }
  { await live(); await processNext(x, HANDLERS, { queues: ['whatsapp', 'default'], tries: 3 }).catch(() => {}); ok('(control) with the proof-only handlers it would have been taken', (await Q('select 1 from jobs')).length === 0) }
  // ── قاطعُ الزمن: عمليّةٌ حقيقيّة عالقة تُقتل عند مهلتها، ولا يكمل عملُها من ورائها ──
  const MAIL = 'App\\Mail\\WebsiteLeadMail', queueOne = async (kind, attempts = 0) => { await Q('delete from jobs'); await Q('delete from failed_jobs'); await Q("delete from c3_taken where job = -1"); await run('php', ['c3/queue-push.php', JSON.stringify([kind === 'mail' ? { kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: { name: 'x', email: 's@poc.test', business_name: 'y' } } : { kind, id: 920000 + n }])], { C3_NOW: NOW }); await Q('update jobs set attempts = $1', [attempts]) }
  const hang = (tries, name) => run('node', ['--import', TS, 'c3/two-owners-hang.ts', String(tries), name], {})
  for (const [label, attempts, failed] of [['first try: the row stays reserved for a later retry', 0, 0], ['last try (the job declares three): recorded as failed', 2, 1]]) {
    await queueOne('mail', attempts); const t0 = Date.now(), r = await hang(2, MAIL), took = Date.now() - t0; await new Promise((x) => setTimeout(x, 3200))
    const left = await Q('select attempts, reserved_at from jobs'), f = await Q('select exception from failed_jobs')
    ok(`a hung job is cut — ${label}`, r.code === 1 && f.length === failed && left.length === 1 - failed && (failed ? f[0].exception.startsWith('Illuminate\\Queue\\TimeoutExceededException: ' + MAIL + ' has timed out.') : left[0].reserved_at !== null && left[0].attempts === 1), `code ${r.code} ${took} ms left ${JSON.stringify(left)} failed ${f.length} ${r.out.slice(-200)}`)
    ok('  and its work did not finish behind it', (await Q('select 1 from c3_taken where job = -1')).length === 0)
  }
  for (const kind of ['archive', 'purge']) { await queueOne(kind); await hang(3, kind === 'archive' ? 'App\\Jobs\\BuildBusinessArchive' : 'App\\Jobs\\PurgeBusiness'); ok(`a job allowed an hour is not taken beside another worker (${kind})`, (await Q('select 1 from jobs where attempts = 0 and reserved_at is null')).length === 1) }
  console.log(`      taken: ${Object.entries(by).map(([k, v]) => `${k} ${v.length}`).join(', ')}`)
} finally { await pool.end(); await db.end(); const c = new pg.Client({ ...db.options, database: 'postgres' }); await c.connect(); await c.query(`drop database if exists "${name}" with (force)`); await c.end() }
console.log(`${n} checks — C3 two owners: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
