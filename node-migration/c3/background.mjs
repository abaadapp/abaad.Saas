// C3 — المجدولُ والعاملُ في عمليّةٍ واحدة (node:background)، ومُدخلُ الإنتاج بقائمة الملكيّة، والرجوعُ منهما إلى Laravel. كلُّ مجموعةٍ على نسخةٍ لها من القاعدة، معًا.
// الساعةُ تبدأ قبل الموعد بثلاثين ثانية: بخمسٍ كان الإقلاعُ وحدَه يفوّته على جهازٍ مزدحم.
//   node --import …/ts-exec c3/background.mjs [مجموعة]
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as http } from 'node:http'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { q, db, POC } from '../t2/lib.mjs'
const parent = process.env.ABAAD_POC_DB, CON = process.env.C3_CONSOLE ?? 'console', TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), pg = (await import('../server/node_modules/pg/lib/index.js')).default, wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0, n = 0; const LEAD = { name: 'سعيد', business_name: 'متجر', phone: '96890000000', email: 's@poc.test', activity: 'ورد', message: 'مرحبا', locale: 'العربية', received_at: '2026-03-01 09:00', source: 'الموقع', lead_url: 'http://127.0.0.1/x' }
const SALES = 'finance:post-missing-sales', MAIL = 'App\\Mail\\WebsiteLeadMail'

async function world(group) {
  const name = `${parent}_bg${process.env.C3_BG ?? ''}_${group}`; await q(`drop database if exists "${name}" with (force)`); await q(`create database "${name}" template "${parent}_tpl"`)
  const pool = new pg.Pool({ ...db.options, database: name, max: 6 }), Q = async (s, p = []) => (await pool.query(s, p)).rows, live = new Set(); pool.on('error', () => {}) // تُحذف القاعدةُ بالقوّة ووصلاتُها تُغلق
  const base = { ...process.env, ABAAD_POC_DB: name, DB_DATABASE: name, QUEUE_CONNECTION: 'database', APP_ENV: 'staging', MAIL_MAILER: 'log', ABAAD_NODE_DATABASE: name, META_GRAPH_URL: 'http://127.0.0.1:9', INSTAGRAM_UNIFIED_GRAPH_URL: 'http://127.0.0.1:9' }
  const ok = (what, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  [c3-background] ${group}: ${what}${c ? '' : ' — ' + String(info).replace(/"takes":\[.*?\],/g, '').slice(-1500)}`) }
  const start = (kind, extra = {}, at = null) => {
    const env = { ...base, ABAAD_NODE_SCHEDULER: 'on', ABAAD_NODE_WORKER: 'alone', ...extra }; for (const [k, v] of Object.entries(env)) if (v === null) delete env[k]
    const p = spawn('node', ['--import', TS, `app/${CON}/test_serve.ts`, kind, ...(at ? [at] : [])], { cwd: resolve(POC, 'server'), env }); live.add(p)
    const s = { p, out: '', err: '', code: null, lines: () => s.out.trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l) } catch { return { raw: l } } }) }
    p.stdout.on('data', (d) => (s.out += d)); p.stderr.on('data', (d) => (s.err += d)); s.end = new Promise((r) => p.on('close', (c, sig) => { s.code = c ?? sig; live.delete(p); r(s.code) }))
    s.until = async (f, ms = 60000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(50)) { if (await f(s)) return true; if (s.code !== null) return Boolean(await f(s)) } return false }
    s.saw = (event, more = () => true, ms) => s.until((x) => x.lines().some((l) => l.event === event && more(l)), ms); s.ran = (command, ms) => s.saw('schedule', (l) => l.command === command && l.result === 'ran', ms)
    s.stop = async (ms = 15000) => { s.p.kill('SIGTERM'); await Promise.race([s.end, wait(ms)]); return s.code }; return s
  }
  // `later`: لا تُؤخذ حتى يضبطها limit() (ساعةُ العمليّة في آذار 2026)
  const push = (list, later = false) => new Promise((done) => spawn('php', ['c3/queue-push.php', JSON.stringify(list)], { cwd: POC, env: { ...base, C3_NOW: later ? '2027-01-01 00:00:00' : '2026-03-10 00:00:00' }, stdio: 'ignore' }).on('close', done))
  const lead = (id) => ({ kind: 'lead-mail', id, to: `lead${id}@poc.test`, inquiry: LEAD })
  /** مهلةُ المهمّة الأخيرة في الطابور، ومحاولاتُها */
  const limit = (seconds, tries) => Q("update jobs set available_at = 0, payload = (payload::jsonb || $1::jsonb)::text where id = (select max(id) from jobs)", [JSON.stringify({ timeout: seconds, maxTries: tries })])
  // بيعةٌ بلا قيد: أمرُ 01:30 يرحّلها، ويقف على قفل المتجر ما دام غيرُه يمسكه
  const sale = async () => { for (const t of ['cache_locks', 'jobs', 'failed_jobs', 'order_items', 'journal_lines', 'journal_entries', 'orders']) await Q(`delete from ${t}`); await Q("insert into orders (business_id, number, status, payment_method, payment_status, subtotal, total, is_held, ordered_at, channel, created_at, updated_at) values (1, 'BG-1', 'مكتمل', 'نقدي', 'مدفوع', 10, 10, false, '2026-03-10 14:00:00', 'pos', '2026-03-10 14:00:00', '2026-03-10 14:00:00')") }
  const posted = async () => (await Q("select 1 from journal_entries where sourceable_type = 'App\\Models\\Order'")).length
  const holdShop = async () => { const h = await pool.connect(); await h.query('begin'); await h.query('select id from businesses where id = 1 for update'); return async () => { await h.query('commit'); h.release() } }
  const blocked = async () => (await Q(`select 1 from pg_stat_activity where datname = $1 and wait_event_type = 'Lock'`, [name])).length > 0
  // schedule:run الحقيقيّ عند دقيقة، بقائمة الملكيّة: ما قرّر Laravel تشغيلَه (لا أمرَ يجري)
  const fake = resolve(POC, 'results', `c3-php-${name}`), log = fake + '.log'; writeFileSync(fake, `#!/bin/sh\nshift\necho "$*" >> "${log}"\n`); chmodSync(fake, 0o755)
  const laravel = (at, owned = '') => new Promise((done) => { rmSync(log, { force: true }); spawn('php', ['c3/schedule-run.php', at], { cwd: POC, env: { ...base, PHP_BINARY: fake, SCHEDULE_OWNED_BY_NODE: owned }, stdio: 'ignore' }).on('close', () => done(existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((l) => l.replace(/['"]/g, '').replace(/^.*artisan /, '').replace(/ >.*$/, '').trim()) : [])) })
  const end = async () => { for (const p of live) p.kill('SIGKILL'); await pool.end(); for (const f of [fake, log]) rmSync(f, { force: true }); await q(`drop database if exists "${name}" with (force)`) }
  return { name, base, Q, pool, ok, start, push, lead, limit, sale, posted, holdShop, blocked, laravel, end }
}
/** خادمُ بريدٍ على الجهاز: يحفظ ما وصل. و`gate` يؤخّر تحيّتَه فتبقى المهمّةُ جارية */
async function mailbox(gate = Promise.resolve()) {
  const got = []; let calls = 0; const server = createServer(async (c) => { calls++; c.on('error', () => {}); let data = false, buf = ''; await gate; c.write('220 stub\r\n'); c.on('data', (d) => { buf += d; for (let i; (i = buf.indexOf(data ? '\r\n.\r\n' : '\r\n')) >= 0;) { const l = buf.slice(0, i); buf = buf.slice(i + (data ? 5 : 2)); if (data) { got.push(l); data = false; c.write('250 ok\r\n') } else if (/^EHLO/.test(l)) c.write('250 stub\r\n'); else if (l === 'DATA') { data = true; c.write('354 go\r\n') } else if (l === 'QUIT') { c.write('221 bye\r\n'); c.end() } else c.write('250 ok\r\n') } }) }); await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { got, calls: () => calls, port: String(server.address().port), close: () => server.close() }
}
const GROUPS = {
  // ── ما يُرفض ──
  async refused({ ok, start, name, Q }) {
    const P = { APP_ENV: 'production' }, OPEN = { ...P, ABAAD_NODE_PRODUCTION: name }, own = (list) => ({ ...OPEN, SCHEDULE_OWNED_BY_NODE: list })
    const NO = [['the scheduler switch alone', { ABAAD_NODE_WORKER: null }, /ABAAD_NODE_WORKER/], ['the worker switch alone', { ABAAD_NODE_SCHEDULER: null }, /ABAAD_NODE_SCHEDULER/],
      ['production, not opened', P, /stays off in production/], ['production opened for another database', { ...P, ABAAD_NODE_PRODUCTION: 'abaad' }, /stays off in production/], ['production opened with "1"', { ...P, ABAAD_NODE_PRODUCTION: '1' }, /stays off in production/], ['production, the database not named a second time', { ...OPEN, ABAAD_NODE_DATABASE: null }, /ABAAD_NODE_DATABASE/], ['production, without the two switches', { ...OPEN, ABAAD_NODE_SCHEDULER: null, ABAAD_NODE_WORKER: null }, /ABAAD_NODE_SCHEDULER/],
      ['the production switch on a test server', { ABAAD_NODE_PRODUCTION: name }, /one of the two is wrong/], ['APP_ENV missing, even when opened', { ...OPEN, APP_ENV: '' }, /APP_ENV is not set/],
      ['a name that is not on the schedule', own(`${SALES},trash:purg`), /no such schedule entry: trash:purg/], ['«*»', own('*'), /no such schedule entry/], ['a name Node does not run', own(`${SALES},purge:check`), /nobody would: purge:check/], ['the same on a test server', { SCHEDULE_OWNED_BY_NODE: 'purge:check' }, /nobody would/], ['a mail provider Node has no transport for', { ...own(SALES), MAIL_MAILER: 'resend' }, /not ported/]]
    for (const kind of ['background', 'schedule', 'worker']) { const some = kind === 'background' ? NO : NO.filter(([w]) => /^production, not|another database/.test(w)); for (let i = 0; i < some.length; i += 4) await Promise.all(some.slice(i, i + 4).map(async ([what, env, why]) => { const s = start(kind, env); await Promise.race([s.end, wait(20000)]); ok(`refused (${kind}): ${what}`, s.code === 1 && why.test(s.err) && !s.out.includes('started'), `${s.code} ${s.err} ${s.out}`); s.p.kill('SIGKILL') })) }
    ok('and nothing was written', (await Q('select 1 from cache_locks')).length === 0)
  },
  // ── الاثنان معًا ──
  async together({ ok, start, Q, push, lead, sale, posted, holdShop, blocked }) {
    await sale(); const s = start('background', {}, '2026-03-11 01:29:30'); ok('starts both, and says what each does', await s.saw('worker started') && await s.saw('scheduler started') && s.lines().find((l) => l.event === 'scheduler started').runs >= 20 && s.lines().find((l) => l.event === 'scheduler started').connections >= 28, s.err)
    await push([lead(1)]); ok('the 01:30 command runs and a queued mail is handled, in one process', await s.ran(SALES) && await posted() === 1 && await s.saw('job', (l) => l.name === MAIL && l.result === 'done'), s.out + s.err)
    const [w, b] = [start('worker'), start('background', {}, '2026-03-11 02:29:55')]; await Promise.race([Promise.all([w.end, b.end]), wait(20000)]); ok('neither a second worker nor a second single process may join', w.code === 1 && b.code === 1 && /another Node worker/.test(w.err) && /another Node worker/.test(b.err) && !b.out.includes('scheduler started'), w.err + b.err)
    ok('SIGTERM ends both', await s.stop() === 0 && s.out.includes('scheduler stopped') && s.out.includes('worker stopped'), `${s.code} ${s.out}`)
    // SIGTERM وأمرٌ ومهمّةٌ جاريان
    await sale(); let open; const smtp = await mailbox(new Promise((r) => { open = r })), free = await holdShop(), t = start('background', { MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1', MAIL_PORT: smtp.port }, '2026-03-11 01:29:30'); await push([lead(2)]); const busy = await t.until(async () => smtp.calls() === 1 && await blocked())
    t.p.kill('SIGTERM'); await wait(1500); const still = t.code === null; open(); await free(); await Promise.race([t.end, wait(15000)]); ok('SIGTERM with a command and a job running: both finish first', busy && still && t.code === 0 && await posted() === 1 && smtp.got.length === 1 && (await Q('select 1 from jobs')).length === 0, `${busy} ${still} ${t.code} ${t.out} ${t.err}`); smtp.close()
  },
  async holds({ ok, start, Q, push, lead, sale, posted, name }) {
    const f = resolve(POC, 'results', `c3-hold-${name}`); writeFileSync(f, 'phase: swapping\n'); await sale(); const s = start('background', { DEPLOY_HOLD_FILE: f }, '2026-03-11 01:29:30'); await s.saw('worker started'); await push([lead(2)])
    const named = await s.saw('held: a deploy is swapping the code', (l) => l.missed?.includes(SALES)); await wait(1000); ok('a deploy is running: neither runs anything', named && await posted() === 0 && (await Q('select 1 from jobs where attempts = 0 and reserved_at is null')).length === 1 && (await Q("select 1 from cache_locks where key like '%schedule-%'")).length === 0, s.out)
    const paused = async (on) => on ? Q("insert into cache (key, value, expiration) values ('abad-pos-cache-illuminate:queue:paused:database:default', 'b:1;', 9999999999)") : Q("delete from cache where key like '%queue:paused%'"); await paused(true); rmSync(f); await wait(1500); ok('the deploy ended and the queue is still paused: the job waits', (await Q('select 1 from jobs where attempts = 0')).length === 1, s.out); await paused(false); ok('resumed: it is taken', await s.saw('job', (l) => l.result === 'done'), s.out + s.err); await s.stop()
  },
  // ── مهمّةٌ جاوزت مهلتَها وأمرٌ مجدولٌ في وسطه ──
  async timeout({ ok, start, Q, push, lead, limit, sale, posted, holdShop, blocked }) {
    const silent = createServer((c) => { c.on('error', () => {}); c.write('220 stub\r\n') }); await new Promise((r) => silent.listen(0, '127.0.0.1', r)); const smtp = { MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1', MAIL_PORT: String(silent.address().port) }
    await sale(); const free = await holdShop(), s = start('background', smtp, '2026-03-11 01:29:30'); const mid = await s.until(blocked); await push([lead(3)], true); await limit(2, 1)
    const cut = await s.saw('job', (l) => l.result === 'cut at its time limit' && l.name === MAIL), failed = await Q('select exception from failed_jobs'); ok('the last try is recorded as a failure and the job is gone, as in Laravel', mid && cut && failed.length === 1 && /TimeoutExceededException/.test(failed[0].exception) && (await Q('select 1 from jobs')).length === 0, s.out + s.err)
    await push([lead(4)], true); await limit(2, 3); ok('the next job is taken by the same process', await s.until(() => s.lines().filter((l) => l.result === 'cut at its time limit').length === 2), s.out)
    const row = (await Q('select attempts, reserved_at from jobs'))[0]; ok('  a try that is not the last leaves its row taken, to come back after retry_after', row?.attempts === 1 && row.reserved_at !== null, JSON.stringify(row))
    ok('  the scheduled command was in the middle of its work all the while, untouched', s.code === null && await posted() === 0 && await blocked()); await free(); ok('  and it finishes', await s.ran(SALES) && await posted() === 1, s.out + s.err)
    await s.stop(); ok('  no overlap lock is left behind', s.code === 0 && (await Q("select key from cache_locks where key ~ 'schedule-[0-9a-f]{40}$'")).length === 0, s.code); silent.close()
  },
  // مهمّةٌ لا تسمع القطع: لا تكتب ولا ترسل، ولا تُعاد العمليّةُ حتى يفرغ الأمرُ الجاري
  async deaf({ ok, start, Q, push, lead, limit, sale, posted, holdShop, blocked }) {
    let asked = 0; const late = http((_, r) => { asked++; r.end('x') }); late.on('connection', () => asked++); await new Promise((r) => late.listen(0, '127.0.0.1', r))
    await sale(); const free = await holdShop(), s = start('background', { C3_HANG: MAIL, C3_LATE: `http://127.0.0.1:${late.address().port}`, C3_SETTLE: '4000' }, '2026-03-11 01:29:30'); await s.until(blocked); await push([lead(5)], true); await limit(1, 1); await s.until(async () => (await Q('select 1 from jobs where reserved_at is not null')).length === 1); await push([lead(6)])
    const told = await s.saw('late'), tried = s.lines().find((l) => l.event === 'late')?.tried ?? []; ok('what it tries after its time limit is refused: its connection, a new one, a request, a socket', told && tried.length === 4 && tried.every((t) => t.endsWith('refused')) && asked === 0, tried.join() + ' ' + asked)
    ok('  its open transaction is gone and nothing of it is in the database', (await Q("select 1 from settings where key = 'c3-hang'")).length === 0 && (await Q('select 1 from failed_jobs')).length === 1)
    await s.saw('worker stopped: the job that was cut has not ended'); await wait(2500); ok('  no other job is taken, and the process stays while a scheduled command runs', s.code === null && (await Q('select 1 from jobs where attempts = 0')).length === 1, s.out); await free(); await Promise.race([s.end, wait(70000)])
    const last = s.lines().at(-1); ok('  then it ends with 1 so that systemd starts it again, early in a minute, after the command finished', s.code === 1 && await posted() === 1 && last.event === 'ending the process to start again', `${s.code} ${s.out}`)
    const again = start('background', {}, '2026-03-11 02:10:00'); ok('  and the next process takes the job that waited', await again.saw('job', (l) => l.result === 'done'), again.out + again.err); await again.stop(); late.close()
  },
  // وفي آخر الدقيقة لا تُنهى: العودةُ تفوّت الموعدَ التالي. تنتظر أوّلَ التي بعدها
  async second({ ok, start, Q, push, lead, limit }) {
    await Q('delete from jobs'); const t0 = Date.now(), s = start('background', { C3_HANG: MAIL, C3_LATE: 'http://127.0.0.1:9', C3_SETTLE: '500' }, '2026-03-11 05:01:24'); await push([lead(10)], true); await limit(1, 1)
    await s.saw('worker stopped: the job that was cut has not ended'); const asked = Date.now(); await Promise.race([s.end, wait(70000)]); const at = new Date(Date.parse('2026-03-11T05:01:24+04:00') + Date.now() - t0).getUTCSeconds(); ok('asked to end late in a minute: it waits for the next one', s.code === 1 && Date.now() - asked > 15000 && at <= 27, `${s.code} ${Date.now() - asked} ${at} ${s.out}`)
  },
  // وصلةٌ أنشأتها مهمّةٌ ثمّ أعادتها ملكُ المجموعة: القطعُ لا يمسّها في يد غيرها
  async fence({ ok }) {
    const { fenced, outside } = await import(`../server/app/${CON}/fence.js`), { db: pool } = await import(`../server/app/${CON}/ctx.js`), pid = async (c) => (await c.query('select pg_backend_pid() p')).rows[0].p
    const r = await fenced(async (cut) => { const a = await pool.connect(), p = await pid(a); a.release(); const b = await outside(() => pool.connect()), same = (await outside(() => pid(b))) === p; cut(); await wait(200); const alive = await outside(() => pid(b)).then((x) => x === p, () => false); b.release(); return { same, alive, again: await pool.query('select 1').then(() => 'WENT OUT', () => 'refused') } })
    ok('a connection the job gave back stays good in other hands', r.same && r.alive && r.again === 'refused', JSON.stringify(r)); ok('  and the pool serves the others after it', (await pool.query('select 1 as x')).rows[0].x === 1 && (await fetch('data:,x')).ok); await pool.end().catch(() => {})
  },
  // ── مُدخلُ الإنتاج بقائمته، على قاعدةٍ اصطناعيّة ──
  async production({ ok, start, name, Q, push, lead, sale, posted }) {
    const OPEN = { APP_ENV: 'production', ABAAD_NODE_PRODUCTION: name }
    await sale(); await Q("insert into sessions (id, last_activity, payload) values ('old', 0, 'x')"); const none = start('schedule', { ...OPEN, SCHEDULE_OWNED_BY_NODE: ' , ' }, '2026-03-11 01:29:30'), sweep = start('schedule', { ...OPEN, SCHEDULE_OWNED_BY_NODE: '' }, '2026-03-11 01:49:30'); await none.saw('scheduler started'); await wait(36000)
    ok('an empty list runs nothing, not even the sweep of sessions', none.lines().length === 1 && none.lines()[0].runs === 0 && sweep.lines().length === 1 && await posted() === 0 && (await Q('select 1 from cache_locks')).length === 0 && (await Q("select 1 from sessions where id = 'old'")).length === 1, none.out + none.err + sweep.out); await none.stop(); await sweep.stop()
    const smtp = await mailbox(), { got } = smtp
    // 0.0.0.0 هو هذا الجهاز، وليس في قائمة العناوين المحلّيّة عند الحارس: فالوصولُ إليه يثبت أنّ قفلَ الخروج مفتوح، ولا يخرج شيءٌ من الجهاز
    const real = { MAIL_MAILER: 'smtp', MAIL_HOST: '0.0.0.0', MAIL_PORT: smtp.port }, s = start('background', { ...OPEN, ...real, SCHEDULE_OWNED_BY_NODE: `${SALES}, trash:purge` }, '2026-03-11 01:29:30'); await push([lead(7)])
    ok('says in its first lines what is real now', await s.saw('worker started', (l) => l.production === true && l.outbound === 'open' && l.mailer === 'smtp' && l.meta === '127.0.0.1') && await s.saw('scheduler started', (l) => JSON.stringify(l.owned) === JSON.stringify(['trash:purge', SALES])), s.out + s.err)
    ok('runs what is named and nothing else', await s.ran(SALES) && await posted() === 1 && s.lines().filter((l) => l.event === 'schedule').every((l) => l.command === SALES), s.out); ok('mail goes where the settings say, with no outbound lock', await s.saw('job', (l) => l.result === 'done') && got.length === 1 && /^To: lead7@poc\.test$/m.test(got[0]), s.out + s.err); await s.stop()
    const t = start('worker', real); await Promise.race([t.end, wait(15000)]); ok('the same settings on a test server are refused', t.code === 1 && /real mail/.test(t.err), t.err); smtp.close()
  },
  // ── القائمةُ عند الطرفين، والرجوع ──
  async return({ ok, start, base, Q, push, lead, sale, posted, laravel, name }) {
    const { SCHEDULE, ownedByNode, mutexName } = await import(`../server/app/${CON}/schedule.js`), claimOf = (c) => mutexName(SCHEDULE.find((e) => e.command === c)) + '0130', all = SCHEDULE.map((e) => e.command)
    const php = `require '${POC}/t4/boot.php'; $app->make(Illuminate\\Contracts\\Console\\Kernel::class)->all(); $e = app(Illuminate\\Console\\Scheduling\\Schedule::class)->events(); $s = fn ($x) => collect((new ReflectionProperty($x, 'rejects'))->getValue($x))->slice($x->withoutOverlapping ? 1 : 0)->contains(fn ($r) => $r()); echo json_encode(array_values(array_map(App\\Support\\ScheduleOwnership::name(...), array_filter($e, $s))));`
    const skipped = (list) => new Promise((done) => { const p = spawn('php', ['-r', php], { cwd: POC, env: { ...base, SCHEDULE_OWNED_BY_NODE: list } }); let out = '', err = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d)); p.on('close', () => { try { done(JSON.parse(out)) } catch { done('php: ' + out + err) } }) })
    const lists = ['', ' , ,', SALES, ` ${SALES} ,cache:prune-expired`, 'whatsapp:run-campaigns', 'whatsapp:run-campaigns --templates', 'queue:prune-failed --hours=720,trash:purge', all.join(','), `${SALES},typo`, '*', 'queue:prune-failed', SALES.toUpperCase(), `${SALES},${SALES}`]
    const res = await Promise.all(lists.map(async (l) => { const L = await skipped(l); let N; try { N = ownedByNode(l).map((e) => e.command) } catch { N = [] } return [l, L, N] })); const off = res.filter(([, L, N]) => JSON.stringify(L) !== JSON.stringify(N))
    ok(`what Laravel leaves is exactly what Node takes, for ${lists.length} lists (two of them name all or repeat, four are refused by both)`, off.length === 0 && res[7][1].length === 36, JSON.stringify(off).slice(0, 600))
    // الذهاب: Node يملك، وLaravel يتخطّى ولا يطالب. ثمّ الرجوع: Laravel يستعيد أوّلًا وNode ما زال يعمل، ثمّ يُوقف
    await sale(); const P = { APP_ENV: 'production', ABAAD_NODE_PRODUCTION: name, SCHEDULE_OWNED_BY_NODE: SALES }
    ok('named: Laravel leaves the 01:30 command and its due time', !(await laravel('2026-03-11 01:30:01', SALES)).includes(SALES) && (await Q('select key from cache_locks')).length > 0 && !(await Q('select key from cache_locks')).some((r) => r.key.endsWith(claimOf(SALES))))
    await Q('delete from cache_locks'); const s = start('background', P, '2026-03-11 01:29:30'); ok('  and the single process runs it', await s.ran(SALES) && await posted() === 1, s.out + s.err)
    ok('both own it for a moment (Laravel took it back, Node not stopped yet): it is not run again', !(await laravel('2026-03-11 01:30:40', '')).includes(SALES)); await push([lead(8)]); await s.saw('job'); ok('SIGTERM: ends cleanly, no overlap lock and no taken job left', await s.stop() === 0 && (await Q("select key from cache_locks where key ~ 'schedule-[0-9a-f]{40}$'")).length === 0 && (await Q('select 1 from jobs where reserved_at is not null')).length === 0, s.out + s.err)
    ok('the next day Laravel runs it', (await laravel('2026-03-12 01:30:02', '')).includes(SALES)); await push([lead(9)]); const one = await new Promise((r) => spawn('php', ['laravel-ref/artisan', 'queue:work', 'database', '--once', '--queue=whatsapp,default'], { cwd: POC, env: { ...base, MAIL_MAILER: 'array' }, stdio: 'ignore' }).on('close', r)); ok('  and its worker takes the queue', one === 0 && (await Q('select 1 from jobs')).length === 0 && (await Q('select 1 from failed_jobs')).length === 0)
  },
}
const want = process.argv[2], queue = Object.keys(GROUPS).filter((g) => !want || want.split(',').includes(g))
try { await Promise.all([0, 1, 2, 3].map(async () => { for (let g; (g = queue.shift());) { const w = await world(g); try { await GROUPS[g](w) } catch (e) { w.ok('no exception', false, e.stack) } finally { await w.end() } } })) } finally { await db.end() }
console.log(`${n} checks — C3 background: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
