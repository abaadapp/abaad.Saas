// C13 — مُدخلا المجدول والعامل (bin/scheduler.ts وbin/worker.ts وbin/command.ts) عمليّاتٍ حقيقيّة: مطفآن في الأصل، ولا يخرجان من الجهاز، ولا يلمسان ما ليس لهما، ولا يعمل شيءٌ مرّتين.
//   node c3/daemons.mjs
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { q, db } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
const POC = resolve(import.meta.dirname, '..'), TS = resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), HOLD = resolve(POC, 'laravel-ref/.deploy-hold'), MAIL = resolve(POC, 'laravel-ref/storage/logs/mail-node.log')
const bin = process.env.C3_BIN ? (n) => [resolve(process.env.C3_BIN, `${n}.js`)] : (n) => ['--import', TS, resolve(POC, `server/bin/${n}.ts`)] // C3_BIN: النسخةُ المبنيّة
const env = (o = {}) => ({ ...process.env, SCHEDULE_OWNED_BY_NODE: '', QUEUE_OWNED_BY_NODE: '', NODE_OUTBOUND: '', APP_LOCALE: 'ar', ...o })
const run = (name, args, o) => { const p = spawnSync('node', [...bin(name), ...args], { cwd: resolve(POC, 'server'), encoding: 'utf8', env: env(o), timeout: 120000 }); return { code: p.status, out: p.stdout + p.stderr, lines: p.stdout.split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l) } catch { return {} } }) } }
const start = (name, args, o) => { const p = spawn('node', [...bin(name), ...args], { cwd: resolve(POC, 'server'), env: env(o) }); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); return { p, text: () => out, end: new Promise((ok) => p.on('close', (code) => ok({ code, out }))) } }
const until = async (f, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 200)) } return false }
let n = 0, bad = 0
const ok = (what, yes, more = '') => { n++; if (!yes) bad++; console.log(`${yes ? 'PASS' : 'FAIL'}  ${what}${yes ? '' : ` — ${String(more).slice(-700)}`}`) }
const php = (code) => { const p = spawnSync('php', ['-r', `require 't4/boot.php'; Illuminate\\Support\\Facades\\Queue::setDefaultDriver('database'); config(['queue.default' => 'database']); ${code}`], { cwd: POC, encoding: 'utf8' }); if (p.status) throw new Error(p.stdout + p.stderr); return p.stdout }
const count = async (sql) => Number((await q(sql))[0].n)
await state.createBaseline(); rmSync(MAIL, { force: true })
try {
  // ── مطفآن في الأصل
  { const jobs = await count('select count(*) n from jobs'); const r = run('scheduler', ['once']); ok('المجدولُ مطفأٌ بلا SCHEDULE_OWNED_BY_NODE', r.code === 0 && /stays off/.test(r.out) && !r.lines.some((l) => l.message === 'ran'), r.out); const w = run('worker', ['once']); ok('العاملُ مطفأٌ بلا QUEUE_OWNED_BY_NODE', w.code === 0 && /stays off/.test(w.out) && (await count('select count(*) n from jobs')) === jobs, w.out) }
  { const r = run('scheduler', ['list'], { SCHEDULE_OWNED_BY_NODE: '*' }); const l = JSON.parse(r.out); ok('الكلُّ: 36 مدخلًا، وما لم يُنقل يُسمّى', l.owned.length + l.not_ported.length === 36 && String(l.not_ported) === 'purge:check', r.out) }
  { const r = run('scheduler', ['once'], { SCHEDULE_OWNED_BY_NODE: 'payment-links:expire,nope:x' }); ok('اسمٌ لا يعرفه المجدولُ يوقفه', r.code !== 0 && /no such schedule entry: nope:x/.test(r.out), r.out) }
  { const r = run('command', ['purge:check']); ok('أمرٌ لم يُنقل يُردّ برمزٍ يخصّه', r.code === 64 && /not ported/.test(r.out), r.out); const o = run('command', ['payment-links:expire', '--zz']); ok('خيارٌ لا يعرفه الأمرُ يُرفض', o.code === 1 && /does not exist/.test(o.out), o.out) }
  // ── موعدٌ واحدٌ يعمل مرّةً واحدة: ‎whatsapp:run-campaigns‎ كلَّ دقيقة
  await q("update whatsapp_campaigns set status = 'done'")
  { const r = run('scheduler', ['once'], { SCHEDULE_OWNED_BY_NODE: 'whatsapp:run-campaigns' }); ok('شرطُ الموعد كاذبٌ فلا يعمل ولا يُطالَب به', r.code === 0 && !r.lines.some((l) => l.message === 'ran') && (await count("select count(*) n from cache_locks where key like '%schedule-%'")) === 0, r.out) }
  const shop = (await q("select id from businesses order by id limit 1"))[0].id
  await q(`insert into whatsapp_campaign_templates (business_id, waba_id, meta_name, title, language, body, variables, category, status, created_at, updated_at) values (${shop}, '1', 'x', 'x', 'ar', 'x', '[]', 'MARKETING', 'APPROVED', now(), now())`)
  await q(`insert into whatsapp_campaigns (business_id, template_id, name, message, audience, status, created_at, updated_at) select ${shop}, max(id), 'x', '{}', '{}', 'sending', now(), now() from whatsapp_campaign_templates`)
  { // دقيقةٌ واحدة لمجدولَين معًا: يعمل عند أحدهما
    if (new Date().getSeconds() > 40) await new Promise((r) => setTimeout(r, (61 - new Date().getSeconds()) * 1000))
    const two = await Promise.all([0, 1].map(() => start('scheduler', ['once'], { SCHEDULE_OWNED_BY_NODE: 'whatsapp:run-campaigns' }).end)), all = two.map((r) => r.out).join('\n'), ran = (all.match(/"message":"ran"/g) ?? []).length
    ok('مجدولان في دقيقةٍ واحدة: الأمرُ مرّةً واحدة', ran === 1 && /already-ran/.test(all), all); ok('وخرج الأمرُ بسلام', /"command":"whatsapp:run-campaigns","code":0/.test(all), all); ok('وقفلُ التداخل حُرّر', (await count(`select count(*) n from cache_locks where key ~ 'schedule-[0-9a-f]{40}$'`)) === 0) }
  { writeFileSync(HOLD, 'x'); await q("delete from cache_locks where key like '%schedule-%'"); const r = run('scheduler', ['once'], { SCHEDULE_OWNED_BY_NODE: 'whatsapp:run-campaigns' }); rmSync(HOLD); ok('والنشرُ جارٍ: لا يعمل ولا يُستهلك الموعد', /"why":"held"/.test(r.out) && (await count("select count(*) n from cache_locks where key like '%schedule-%'")) === 0, r.out) }
  { await q("insert into sessions (id, payload, last_activity) values ('c13-old', 'e30=', 1000), ('c13-new', 'e30=', extract(epoch from now())::int)"); const r = run('scheduler', ['once'], { SCHEDULE_OWNED_BY_NODE: 'subscriptions:expire' }); const left = (await q("select id from sessions where id like 'c13-%'")).map((x) => x.id); ok('الجلساتُ المنتهية تُكنس والحيّةُ تبقى', String(left) === 'c13-new', r.out + left) }
  { // يبقى يعمل حتّى يُطلب منه أن يقف، ويعمل على رأس الدقيقة
    await q("delete from cache_locks where key like '%schedule-%'"); const d = start('scheduler', [], { SCHEDULE_OWNED_BY_NODE: 'whatsapp:run-campaigns' }); const ran = await until(() => /"message":"ran"/.test(d.text()), 100000); d.p.kill('SIGTERM'); const e = await d.end; ok('المجدولُ الدائم يعمل على رأس الدقيقة ويقف بـSIGTERM', ran && e.code === 0 && /scheduler off/.test(e.out), e.out) }
  // ── العامل: ما أدرجه Laravel يعالجه Node
  await q('delete from jobs')
  const order = (await q('select id, number from orders order by id limit 1'))[0]
  php(`Illuminate\\Support\\Facades\\Mail::to('owner@poc.test')->send(new App\\Mail\\NewOrderMail(App\\Models\\Order::find(${order.id}))); Illuminate\\Support\\Facades\\Mail::to('team@poc.test')->queue(new App\\Mail\\WebsiteLeadMail(7, ['name' => 'سالم', 'business_name' => 'ورد & هدايا', 'phone' => '9', 'email' => 's@poc.test', 'activity' => 'ورد', 'locale' => 'العربية', 'message' => "سطر\\n<b>ثان</b>"]));`)
  const archive = Number((await q(`insert into business_archives (business_id, archive_type, period_start, period_end, status, created_at, updated_at) values (${shop}, 'monthly', '2025-01-01', '2025-01-31', 'بانتظار', now(), now()) returning id`))[0].id)
  php(`App\\Jobs\\BuildBusinessArchive::dispatch(${archive});`); await q(`insert into jobs (queue, attempts, available_at, created_at, payload) values ('default', 0, 0, 0, '{"uuid":"u","displayName":"App\\\\Jobs\\\\PurgeBusiness","job":"x","maxTries":1,"data":{"commandName":"x","command":"x"}}')`)
  ok('أدرج Laravel ثلاثَ مهامّ', (await count('select count(*) n from jobs')) === 4)
  { const [a, b] = await Promise.all([start('worker', ['once'], { QUEUE_OWNED_BY_NODE: '1' }).end, start('worker', ['once'], { QUEUE_OWNED_BY_NODE: '1' }).end]), all = a.out + b.out, done = (all.match(/"result":"done"/g) ?? []).length
    ok('عاملان معًا: واحدٌ يأخذ الطابور والثاني يُردّ', done === 3 && /another Node worker/.test(all) && [a.code, b.code].sort().join() === '0,1', all); ok('وما لا معالجَ له يبقى ويُقال', (await count('select count(*) n from jobs')) === 1 && /PurgeBusiness/.test(all), all) }
  const mails = existsSync(MAIL) ? readFileSync(MAIL, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []
  const want = JSON.parse(php(`app()->setLocale('ar'); $m = [new App\\Mail\\NewOrderMail(App\\Models\\Order::find(${order.id})), new App\\Mail\\WebsiteLeadMail(7, ['name' => 'سالم', 'business_name' => 'ورد & هدايا', 'phone' => '9', 'email' => 's@poc.test', 'activity' => 'ورد', 'locale' => 'العربية', 'message' => "سطر\\n<b>ثان</b>"])]; echo json_encode(array_map(fn ($x) => [$x->envelope()->subject, $x->render()], $m));`).trim().split('\n').at(-1))
  const tidy = (h) => h.replace(/\s+/g, ' ').replace(/> /g, '>').replace(/ </g, '<').trim()
  ok('البريدان: العنوانُ والمتنُ كما في Laravel، وفي السجلّ لا في الشبكة', mails.length === 2 && mails.every((m, i) => m.subject === want[i][0] && tidy(m.html) === tidy(want[i][1])), JSON.stringify([mails.map((m) => [m.subject, tidy(m.html).slice(0, 300)]), want.map((w) => [w[0], tidy(w[1]).slice(0, 300)])]))
  ok('والمرسَلُ إليه وعنوانُ الردّ', mails[0]?.to === 'owner@poc.test' && mails[1]?.to === 'team@poc.test' && mails[1]?.replyTo?.[0]?.address === 's@poc.test')
  { const a = (await q('select status, storage_path from business_archives where id = $1', [archive]))[0]; ok('والأرشيفُ بُني', a.status === 'جاهز', JSON.stringify(a)); if (a.storage_path) rmSync(resolve(POC, 'laravel-ref/storage/app/private', a.storage_path), { force: true }) }
  { const d = start('worker', [], { QUEUE_OWNED_BY_NODE: '1' }); const up = await until(() => /worker on/.test(d.text())); d.p.kill('SIGTERM'); const e = await d.end; ok('العاملُ الدائم يقف بـSIGTERM', up && e.code === 0 && /worker off/.test(e.out), e.out) }
  // ── لا يخرج من الجهاز: عنوانٌ غيرُ محلّيٍّ يُرفض قبل أن يُفتح
  { const seen = []; const s = createServer((req, res) => { seen.push(req.url); res.end('{}') }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); s.close(); const r = run('command', ['domains:check']); ok('أمرٌ يسأل DNS لا يخرج', r.code === 0 || /refused/.test(r.out), r.out) }
  { const r = spawnSync('node', ['--import', TS, '--input-type=module', '-e', `const { localOnly } = await import('${resolve(POC, 'server/app/console/local_only.ts')}'); localOnly(); for (const u of ['http://203.0.113.9/', 'https://graph.facebook.com/']) await fetch(u).then(() => console.log('OPEN'), (e) => console.log('refused', e.cause?.code)); process.exit(0)`], { cwd: resolve(POC, 'server'), encoding: 'utf8', env: env({ HTTP_PROXY: '', HTTPS_PROXY: '', http_proxy: '', https_proxy: '', NODE_USE_ENV_PROXY: '' }) }); ok('وصلةٌ إلى الخارج تُرفض قبل فتحها', !/OPEN/.test(r.stdout) && (r.stdout.match(/refused/g) ?? []).length === 2 && /outbound refused/.test(r.stderr), r.stdout + r.stderr) }
} finally { rmSync(HOLD, { force: true }); rmSync(MAIL, { force: true }); await state.restoreBaseline(); await state.dropBaseline() }
console.log(`${bad ? 'FAIL' : 'PASS'}  [c3] المجدولُ والعامل: ${n} فحصًا، ${bad} ساقط`)
await db.end(); process.exit(bad ? 1 : 0)
