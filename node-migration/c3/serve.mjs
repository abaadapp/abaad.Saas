// C3 — المُدخلان عمليّتين حقيقيّتين على نسخةٍ من القاعدة: ما يرفضان، وما يفعلان، وكيف يقفان.   node --import …/ts-exec c3/serve.mjs
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { q, db, POC } from '../t2/lib.mjs'
const parent = process.env.ABAAD_POC_DB, name = parent + (process.env.C3_SRV ?? '_srv'); let bad = 0, n = 0
const ok = (what, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  [c3-serve] ${what}${c ? '' : ' — ' + String(info).slice(0, 700)}`) }
await q(`drop database if exists "${name}" with (force)`); await q(`create database "${name}" template "${parent}_tpl"`)
const pg = (await import('../server/node_modules/pg/lib/index.js')).default, pool = new pg.Pool({ ...db.options, database: name, max: 4 }), Q = async (s, p = []) => (await pool.query(s, p)).rows, wait = (ms) => new Promise((r) => setTimeout(r, ms))
const GRAPH = { META_GRAPH_URL: 'http://127.0.0.1:9', INSTAGRAM_UNIFIED_GRAPH_URL: 'http://127.0.0.1:9' }
const base = { ...process.env, ABAAD_POC_DB: name, DB_DATABASE: name, QUEUE_CONNECTION: 'database', APP_ENV: 'staging', MAIL_MAILER: 'log', ABAAD_NODE_DATABASE: name, ...GRAPH }
const TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), live = new Set()
function start(kind, extra = {}, at = null) {
  const env = { ...base, ...(kind === 'worker' ? { ABAAD_NODE_WORKER: 'alone' } : { ABAAD_NODE_SCHEDULER: 'on' }), ...extra }; for (const [k, v] of Object.entries(env)) if (v === null) delete env[k]
  const p = spawn('node', ['--import', TS, `app/${process.env.C3_CONSOLE ?? 'console'}/test_serve.ts`, kind, ...(at ? [at] : [])], { cwd: resolve(POC, 'server'), env }); live.add(p)
  const s = { p, out: '', err: '', code: null, lines: () => s.out.trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l) } catch { return { raw: l } } }) }
  p.stdout.on('data', (d) => (s.out += d)); p.stderr.on('data', (d) => (s.err += d)); s.end = new Promise((r) => p.on('close', (c, sig) => { s.code = c ?? sig; live.delete(p); r(s.code) }))
  s.until = async (f, ms = 20000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(50)) { if (await f(s)) return true; if (s.code !== null) return Boolean(await f(s)) } return false }
  s.saw = (event, more = () => true, ms) => s.until((x) => x.lines().some((l) => l.event === event && more(l)), ms); return s
}
const php = (list) => new Promise((done) => { const p = spawn('php', ['c3/queue-push.php', JSON.stringify(list)], { cwd: POC, env: { ...base, C3_NOW: new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 19).replace('T', ' ') }, stdio: 'ignore' }); p.on('close', done) })
const LEAD = { name: 'سعيد', business_name: 'متجر', phone: '96890000000', email: 's@poc.test', activity: 'ورد', message: 'مرحبا', locale: 'العربية', received_at: '2026-03-01 09:00', source: 'الموقع', lead_url: 'http://127.0.0.1/x' }
try {
  // ── ما يُرفض: لا يبدأ، ولا يكتب شيئًا ──
  const NO = [['not switched on', 'schedule', { ABAAD_NODE_SCHEDULER: null }, /not set/], ['another value than the switch', 'schedule', { ABAAD_NODE_SCHEDULER: '1' }, /must be one of: on/], ['worker not switched on', 'worker', { ABAAD_NODE_WORKER: null }, /not set/], ['the scheduler switch does not start the worker', 'worker', { ABAAD_NODE_WORKER: null, ABAAD_NODE_SCHEDULER: 'on' }, /ABAAD_NODE_WORKER/],
    ...['production', 'Production', 'prod', 'live', ' production ', ''].flatMap((v) => ['schedule', 'worker'].map((k) => [`APP_ENV="${v}" (${k})`, k, { APP_ENV: v }, /APP_ENV/])),
    ['the database is not named by hand', 'worker', { ABAAD_NODE_DATABASE: null }, /ABAAD_NODE_DATABASE/], ['another database is named', 'schedule', { ABAAD_NODE_DATABASE: 'abaad_c3' }, /ABAAD_NODE_DATABASE/],
    ['mail to another machine', 'worker', { MAIL_MAILER: 'smtp', MAIL_HOST: 'smtp.example.test' }, /real mail/], ['a mail provider', 'schedule', { MAIL_MAILER: 'resend' }, /real mail/], ['a host that only looks local', 'worker', { MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1.example.test' }, /real mail/],
    ['the real Graph', 'worker', { META_GRAPH_URL: 'https://graph.facebook.com' }, /META_GRAPH_URL/], ['no Graph address (the default is the real one)', 'worker', { META_GRAPH_URL: '' }, /META_GRAPH_URL/], ['the real Instagram Graph', 'schedule', { INSTAGRAM_UNIFIED_GRAPH_URL: 'https://graph.instagram.com' }, /INSTAGRAM/],
    ['locks Laravel would not see', 'schedule', { CACHE_STORE: 'file' }, /CACHE_STORE/]]
  for (let i = 0; i < NO.length; i += 4) await Promise.all(NO.slice(i, i + 4).map(async ([what, kind, env, why]) => { const s = start(kind, env); await Promise.race([s.end, wait(15000)]); ok(`refused: ${what}`, s.code === 1 && why.test(s.err) && !s.out.includes('started'), `${s.code} ${s.err}`); s.p.kill('SIGKILL') }))
  { const turn = new pg.Client({ ...db.options, database: 'postgres' }); await turn.connect(); await turn.query('select pg_advisory_lock(20261225)') // تشغيلان معًا (serve-mutants) لا يصنعان القاعدةَ نفسَها
    // الاسمُ الحرفيّ يردّه t4/env.ts قبل أن يُسأل guard.ts، وبحروفٍ كبيرةٍ لا يردّه إلّا هو
    for (const prod of ['abaad', 'ABAAD']) if ((await Q('select 1 from pg_database where datname = $1', [prod])).length) ok('refused: the production database name', false, `a database called ${prod} exists here, not touched`); else { await q(`create database "${prod}"`); try { const s = start('worker', { ABAAD_POC_DB: prod, DB_DATABASE: prod, ABAAD_NODE_DATABASE: prod }); await Promise.race([s.end, wait(15000)]); ok(`refused: the production database name (${prod}), even when named by hand`, s.code === 1 && /refusing: the production database|production database name/.test(s.err), s.err) } finally { await q(`drop database if exists "${prod}" with (force)`) } }
    await turn.end() }

  { const { turns } = await import(`../server/app/${process.env.C3_CONSOLE ?? 'console'}/room.js`), turn = turns(3); let now = 0, most = 0; const r = await Promise.race([wait(3000).then(() => []), Promise.allSettled([...Array(10).keys()].map((i) => turn(async () => { most = Math.max(most, ++now); await wait(5); now--; if (i % 4 === 0) throw new Error('x') })))])
    ok('at most so many at once; one that fails gives its place back', most === 3 && now === 0 && r.length === 10 && r.filter((x) => x.status === 'rejected').length === 3, `${most} ${now}`) }

  // ── المجدول: ساعةٌ تبدأ 01:29:57 — الموعدُ 01:30 بعد ثلاث ثوانٍ ──
  await Q('delete from cache_locks'); await Q('delete from order_items'); await Q('delete from journal_lines'); await Q('delete from journal_entries'); await Q('delete from orders')
  await Q("insert into orders (business_id, number, status, payment_method, payment_status, subtotal, total, is_held, ordered_at, channel, created_at, updated_at) values (1, 'SRV-1', 'مكتمل', 'نقدي', 'مدفوع', 10, 10, false, '2026-03-10 14:00:00', 'pos', '2026-03-10 14:00:00', '2026-03-10 14:00:00')")
  { const a = start('schedule', {}, '2026-03-11 01:29:57'), b = start('schedule', {}, '2026-03-11 01:29:57'); const started = await a.saw('scheduler started') && await b.saw('scheduler started')
    const first = a.lines()[0]; ok('starts, and says what it runs and what it refuses with a reason', started && first.runs + Object.keys(first.refused).length === 36 && Object.values(first.refused).every((v) => v.length > 5), a.err)
    const did = await a.until(() => [a, b].some((s) => s.lines().some((l) => l.command === 'finance:post-missing-sales' && l.result === 'ran' && l.exit === 0)))
    // ما بدأه أحدُهما يُنتظر حتى يفرغ (على جهازٍ مزدحم يطول)، ثمّ مهلةٌ يظهر فيها تشغيلٌ ثانٍ لو كان
    const due = () => [...a.lines(), ...b.lines()].filter((l) => l.event === 'schedule')
    await a.until(() => due().every((l) => due().some((x) => x.command === l.command && x.result === 'ran'))); await wait(1500)
    ok('the 01:30 command ran by itself and posted the sale', did && (await Q("select 1 from journal_entries where sourceable_type = 'App\\Models\\Order'")).length === 1, a.out + a.err)
    const all = [...a.lines(), ...b.lines()].filter((l) => l.event === 'schedule'), by = Object.groupBy(all, (l) => l.command); ok('two schedulers on one database: each due run once', Object.values(by).every((v) => v.filter((l) => l.result === 'ran').length === 1) && Object.keys(by).length >= 3, JSON.stringify(all))
    ok('only what is due at 01:30 ran', all.every((l) => l.due === '2026-03-11 01:30'), JSON.stringify(all)); a.p.kill('SIGTERM'); b.p.kill('SIGINT'); await Promise.race([Promise.all([a.end, b.end]), wait(8000)]); ok('SIGTERM and SIGINT end it cleanly', a.code === 0 && b.code === 0 && a.out.includes('scheduler stopped'), `${a.code} ${b.code} ${a.err}`) }
  { await Q('delete from cache_locks'); await Q('delete from sessions'); const at = Date.parse('2026-03-11T01:50:00+04:00') / 1000; for (const [id, age] of [['old', 90000], ['live', 60]]) await Q('insert into sessions (id, last_activity, payload) values ($1, $2, $3)', [id, at - age, 'x'])
    const a = start('schedule', {}, '2026-03-11 01:49:57'), b = start('schedule', {}, '2026-03-11 01:49:57'); const did = await a.until(() => [a, b].some((s) => s.out.includes('"event":"sweep"'))); await wait(1500); const all = [...a.lines(), ...b.lines()].filter((l) => l.event === 'sweep')
    ok('at minute 50 one of two schedulers sweeps the expired sessions', did && all.length === 1 && all[0].sessions === 1 && (await Q('select id from sessions')).map((r) => r.id).join() === 'live', JSON.stringify(all) + a.err); a.p.kill('SIGTERM'); b.p.kill('SIGTERM'); await Promise.all([a.end, b.end]) }
  // الدقيقةُ 40 (و25): شروطٌ خلفيّةٌ عدّةٌ معًا. بمجموعةِ وصلاتٍ من أربعٍ كان المجدولُ يصمت هنا إلى الأبد. وبعدها بدقيقةٍ يبقى حيًّا
  for (const at of ['00:39', '00:24']) { await Q('delete from cache_locks'); const s = start('schedule', {}, `2026-03-11 ${at}:57`)
    const done = await s.until(() => s.lines().some((l) => l.event === 'schedule' && l.command === 'customer-invoices:reconcile-loyalty' && l.result === 'ran') || at === '00:24', 15000); if (at === '00:24') await wait(6000); const idle = (await Q(`select count(*)::int n from pg_stat_activity where datname = $1 and state = 'idle in transaction'`, [name]))[0].n
    s.p.kill('SIGTERM'); await Promise.race([s.end, wait(10000)]); ok(`minute ${at.slice(3) === '39' ? 40 : 25}, several conditions in the background: nothing hangs`, done && idle === 0 && s.code === 0 && s.out.includes('scheduler stopped'), `${done} ${idle} ${s.code} ${s.out} ${s.err}`) }
  // للرجوع: مجدولُ Node قُتل وسط أمر. مطالبتُه وقفلُ تداخله باقيان، فماذا يفعل schedule:run الحقيقيّ في Laravel بعده؟ والأمرُ الذي لم يمسّه Node ضابط
  { const fake = resolve(POC, 'results', `c3-php-${name}`), log = fake + '.log'; writeFileSync(fake, `#!/bin/sh\nshift\necho "$*" >> "${log}"\n`); chmodSync(fake, 0o755) // لا أمرَ يجري في Laravel: يُكتب سطرُ ما قرّر تشغيلَه
    const next = (at) => new Promise((done) => { rmSync(log, { force: true }); spawn('php', ['c3/schedule-run.php', at], { cwd: POC, env: { ...base, PHP_BINARY: fake }, stdio: 'ignore' }).on('close', () => done(existsSync(log) && readFileSync(log, 'utf8').includes('finance:post-missing-sales'))) })
    const cut = async () => { await Q('delete from cache_locks'); await Q('delete from journal_lines'); await Q('delete from journal_entries'); const h = await pool.connect(); await h.query('begin'); await h.query('select id from businesses where id = 1 for update'); const s = start('schedule', {}, '2026-03-11 01:29:57'); const stuck = await s.until(async () => (await Q(`select 1 from pg_stat_activity where datname = $1 and wait_event_type = 'Lock'`, [name])).length > 0); s.p.kill('SIGKILL'); await s.end; await h.query('rollback'); h.release(); return stuck }
    await Q('delete from cache_locks'); ok('return: Laravel alone runs the 01:30 command (control)', await next('2026-03-11 01:30:20'))
    ok('return: Node was killed in the middle of it: Laravel does not run it again at the same due time', await cut() && !(await next('2026-03-11 01:30:20')))
    ok('  nor while the overlap lock of the dead run is there (up to 24 hours), here at the next due time one minute before it ends', await cut() && (await Q('update cache_locks set expiration = expiration + 60 returning key')).length > 0 && !(await next('2026-03-12 01:30:20')))
    const keys = (await Q('select key from cache_locks')).map((r) => r.key).filter((k) => /schedule-[0-9a-f]{40}$/.test(k)); await Q('delete from cache_locks where key = any($1)', [keys]); ok('  and runs it again once that row alone is removed', keys.length >= 1 && await next('2026-03-12 01:30:20'), keys) }
  // نشرٌ جارٍ: المجدولُ يسمّي ما فات ولا يطالب به ولا يشغّل، والعاملُ لا يسحب حتى يُحذف الملفّ
  { const f = resolve(POC, 'results', `c3-hold-${name}`); writeFileSync(f, 'phase: swapping\n'); await Q('delete from cache_locks'); await Q('delete from jobs'); const s = start('schedule', { DEPLOY_HOLD_FILE: f }, '2026-03-11 01:29:57'), w = start('worker', { DEPLOY_HOLD_FILE: f }); await w.saw('worker started'); await php([{ kind: 'lead-mail', id: 9, to: 'x@poc.test', inquiry: LEAD }])
    const named = await s.saw('held: a deploy is swapping the code', (l) => l.missed.includes('finance:post-missing-sales')); await wait(1500); ok('a deploy is running: the scheduler names what it missed, runs nothing and leaves the due time free', named && !s.out.includes('"event":"schedule"') && (await Q('select 1 from cache_locks')).length === 0, s.out + s.err)
    ok('  and the worker takes no job', (await Q('select attempts, reserved_at from jobs')).every((r) => r.attempts === 0 && r.reserved_at === null) && (await Q('select 1 from jobs')).length === 1 && w.out.includes('held: a deploy'), w.out); rmSync(f)
    ok('  the deploy ends: the job is taken', await w.saw('job', (l) => l.result === 'done') && w.out.includes('the deploy is over'), w.out + w.err); s.p.kill('SIGTERM'); w.p.kill('SIGTERM'); await Promise.all([s.end, w.end]) }
  // يقف بعد الجاري لا في وسطه: جلسةٌ تحمل قفلَ المتجر فيقف عليه الأمر، ثمّ SIGTERM، ثمّ تُفلت
  { await Q('delete from cache_locks'); await Q('delete from journal_lines'); await Q('delete from journal_entries'); const h = await pool.connect(); await h.query('begin'); await h.query('select id from businesses where id = 1 for update')
    const s = start('schedule', {}, '2026-03-11 01:29:57'); const blocked = await s.until(async () => (await Q(`select 1 from pg_stat_activity where datname = $1 and wait_event_type = 'Lock'`, [name])).length > 0); s.p.kill('SIGTERM'); await wait(1500)
    const still = s.code === null && s.out.includes('"waitingFor":1'); await h.query('commit'); h.release(); await Promise.race([s.end, wait(8000)]); ok('SIGTERM in the middle of a command: it finishes first', blocked && still && s.code === 0 && (await Q('select 1 from journal_entries')).length === 1, `${blocked} ${still} ${s.code} ${s.out} ${s.err}`)
    ok('  and nothing after it starts', !s.lines().some((l) => l.event === 'schedule' && ['store:fulfil-paid-intents'].includes(l.command)), s.out) }

  // ── العامل ──
  await Q('delete from jobs'); await Q('delete from failed_jobs')
  { const w = start('worker'); ok('worker starts', await w.saw('worker started'), w.err); const second = start('worker'); await Promise.race([second.end, wait(10000)]); ok('a second Node worker is refused', second.code === 1 && /another Node worker/.test(second.err), second.err)
    await php([{ kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: LEAD }, { kind: 'purge', id: 999 }]); ok('a queued mail is handled, to the log only', await w.saw('job', (l) => l.name === 'App\\Mail\\WebsiteLeadMail' && l.result === 'done') && w.err.includes('not delivered'), w.out + w.err)
    ok('permanent deletion stays in the queue, with its reason said once', await w.saw('left in the queue', (l) => l.name === 'App\\Jobs\\PurgeBusiness' && /switched off/.test(l.why)) && (await Q('select attempts, reserved_at from jobs')).every((r) => r.attempts === 0 && r.reserved_at === null), w.out); await wait(700); ok('  once', w.lines().filter((l) => l.event === 'left in the queue').length === 1, w.out)
    // SIGTERM ومهمّةٌ جارية: جدولُ الطلبات مقفلٌ فتقف عليه
    await Q('delete from jobs'); const oid = (await Q('select id from orders limit 1'))[0].id, h = await pool.connect(); await h.query('begin'); await h.query('lock table orders in access exclusive mode')
    await Q("insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) select 'default', 0, null, 0, 0, ''  where false"); const pushed = php([{ kind: 'lead-mail', id: 4, to: 'y@poc.test', inquiry: LEAD }]); await pushed
    await w.saw('job', (l) => l.result === 'done' && w.lines().filter((x) => x.event === 'job').length === 2); await h.query('rollback')
    await php([{ kind: 'order-mail', id: oid, to: 'z@poc.test' }].map((x) => x)); h.release()
    w.p.kill('SIGTERM'); await Promise.race([w.end, wait(8000)]); ok('SIGTERM ends the worker cleanly', w.code === 0 && w.out.includes('worker stopped'), `${w.code} ${w.err}`) }
  { await Q('delete from jobs'); const oid = (await Q('select id from orders limit 1'))[0].id; await php([{ kind: 'order-mail', id: oid, to: 'z@poc.test' }]); const h = await pool.connect(); await h.query('begin'); await h.query('lock table orders in access exclusive mode'); const w = start('worker')
    const blocked = await w.until(async () => (await Q(`select 1 from pg_stat_activity where datname = $1 and wait_event_type = 'Lock'`, [name])).length > 0); w.p.kill('SIGTERM'); await wait(1200); const still = w.code === null; await h.query('commit'); h.release(); await Promise.race([w.end, wait(8000)])
    ok('SIGTERM in the middle of a job: it finishes first', blocked && still && w.code === 0 && (await Q('select 1 from jobs')).length === 0 && w.lines().some((l) => l.event === 'job' && l.result === 'done'), `${blocked} ${still} ${w.code} ${w.out} ${w.err}`) }
  { const w = start('worker'); await w.saw('worker started'); w.p.kill('SIGKILL'); await w.end; const again = start('worker'); ok('after a crash the next worker can start', await again.saw('worker started'), again.err); again.p.kill('SIGTERM'); await again.end }
  // تسليمٌ حقيقيّ إلى خادمِ بريدٍ على الجهاز: ناقلُ C10 حيث توجد شيفرتُه
  if (existsSync(resolve(POC, 'server/app/shell/mail.ts'))) {
    const got = []; const smtp = createServer((c) => { let data = false, buf = ''; c.write('220 stub\r\n'); c.on('error', () => {}); c.on('data', (d) => { buf += d; for (let i; (i = buf.indexOf(data ? '\r\n.\r\n' : '\r\n')) >= 0;) { const l = buf.slice(0, i); buf = buf.slice(i + (data ? 5 : 2)); if (data) { got.push(l); data = false; c.write('250 ok\r\n') } else if (/^EHLO/.test(l)) c.write('250 stub\r\n'); else if (l === 'DATA') { data = true; c.write('354 go\r\n') } else if (l === 'QUIT') { c.write('221 bye\r\n'); c.end() } else c.write('250 ok\r\n') } }) }); await new Promise((r) => smtp.listen(0, '127.0.0.1', r))
    await Q('delete from jobs'); await php([{ kind: 'lead-mail', id: 5, to: 'x@poc.test', inquiry: LEAD }]); const w = start('worker', { MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1', MAIL_PORT: String(smtp.address().port) }); await w.saw('job'); w.p.kill('SIGTERM'); await w.end; smtp.close()
    const m = got[0] ?? '', body = Buffer.from(m.split('\r\n\r\n')[1] ?? '', 'base64').toString(); ok('delivered to an SMTP server on this machine', got.length === 1 && /^To: x@poc\.test$/m.test(m) && body.includes('96890000000'), w.out + w.err + m.slice(0, 300)); ok('  with the visitor as Reply-To', /^Reply-To: .*<s@poc\.test>/m.test(m), m.slice(0, 400))
  } else console.log('SKIP  [c3-serve] SMTP delivery (C10 code is not in this tree; not run)')
} finally { for (const p of live) p.kill('SIGKILL'); await pool.end(); await db.end(); const c = new pg.Client({ ...db.options, database: 'postgres' }); await c.connect(); await c.query(`drop database if exists "${name}" with (force)`); await c.end() }
console.log(`${n} checks — C3 services: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
