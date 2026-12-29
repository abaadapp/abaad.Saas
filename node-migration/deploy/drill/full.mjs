// التحويلُ الكاملُ والرجوعُ منه، والبيعُ والرسائلُ والبريدُ والأوامرُ المجدولة جاريةٌ طوال الوقت: لا شيء يضيع ولا يجري مرّتين. على النسخة المعزولة وحدها.
//   DRILL_DIR=… PW_FILE=… FULL='bash …/full.sh' KILL_WEB='…' KILL_BG='…' PHP=… AS='runuser -u abaad --' LOGS=<سجلُّ عامل Node>,<سجلُّ عامل Laravel> node full.mjs
//   cron مقلَّد: schedule:run الحقيقيّ في أوّل كلّ دقيقة ومرّةً ثانيةً في وسطها (كأنّ له سطرين)
import { exec, execSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
const { DRILL_DIR: D, PHP, AS, FULL } = process.env, B = 'https://app.abaadapp.om', A = D + '/abaad', pg = createRequire(D + '/opt/abaad-node/app/x.js')('pg'), [NODELOG] = process.env.LOGS.split(',')
const env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(A + '/.env', 'utf8'))?.[1].replace(/^"|"$/g, ''), SECRET = env('META_WHATSAPP_APP_SECRET'), LINE = '100000000000001'
if (env('DB_PORT') === '5432' || !/127\.0\.0\.1/.test(env('META_GRAPH_URL') ?? '') || env('MAIL_MAILER') !== 'smtp' || env('MAIL_HOST') !== '127.0.0.1') throw new Error('not an isolated copy')
const c = new pg.Client({ host: '127.0.0.1', port: Number(env('DB_PORT')), user: 'abaad_poc', database: env('DB_DATABASE') }); await c.connect(); const q = async (s, p) => (await c.query(s, p)).rows, n = async (s, p) => Number((await q(s, p))[0].n), wait = (ms) => new Promise((r) => setTimeout(r, ms))
const run = (x) => new Promise((r) => exec(x, { encoding: 'utf8', maxBuffer: 1e8 }, (e, o, x2) => r({ code: e?.code ?? 0, out: o + x2 }))), t0 = Date.now(), note = (x) => console.log(`${String(Math.round((Date.now() - t0) / 1000)).padStart(4)}s  ${x}`)
class Till { j = {}
  async go(p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(this.j).map(([k, v]) => `${k}=${v}`).join('; '), 'x-xsrf-token': decodeURIComponent(this.j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); this.j[k] = v.join('=') } await r.arrayBuffer(); return r } }
const J = { 'content-type': 'application/json', accept: 'application/json' }, PW = readFileSync(process.env.PW_FILE, 'utf8').trim(), tills = []
for (let i = 0; i < 3; i++) { const v = new Till(); await v.go('/login'); const r = await v.go('/login', { method: 'POST', headers: J, body: JSON.stringify({ email: 'admin_a@poc.test', password: PW }) }); if (r.status >= 400) throw new Error('login ' + r.status); tills.push(v) }
const [good] = await q('select p.id, p.name from products p join branch_stocks s on s.product_id = p.id where p.business_id = 1 and p.deleted_at is null group by p.id having sum(s.quantity) > 2000 order by sum(s.quantity) desc limit 1'), stock = async () => Number((await q('select sum(quantity)::int s from branch_stocks where product_id = $1', [good.id]))[0].s)
const top = await n('select coalesce(max(id),0) n from orders'), failed0 = await n('select count(*) n from failed_jobs'), before = await stock(), served = {}, uuids = [], wamids = [], mails = []; let retries = 0, over = false, quiet = false
const until = async (kind, call) => { for (;;) { let r; try { r = await call() } catch { r = null } if (r && r.status < 500) { const k = `${kind} ${r.status} ${r.headers.get('x-request-id') ? 'node' : 'laravel'}`; served[k] = (served[k] ?? 0) + 1; return } retries++; await wait(80) } }
const selling = tills.map(async (v) => { while (!over) { const u = randomUUID(); uuids.push(u); await until('sale', () => v.go('/pos/checkout', { method: 'POST', headers: J, body: JSON.stringify({ items: [{ id: good.id, name: good.name, qty: 1 }], payment_method: 'نقدي', client_uuid: u }) })); await wait(400) } })
const writing = (async () => { while (!over) { const id = `wamid.FULL.${randomUUID()}`; wamids.push(id); const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'W', changes: [{ field: 'messages', value: { metadata: { phone_number_id: LINE }, messages: [{ id, from: `9689${String(2000000 + wamids.length)}`, type: 'text', timestamp: String(Math.floor(Date.now() / 1000)), text: { body: 'مرحبا' } }] } }] }] })
  await until('message', () => fetch(B + '/webhooks/whatsapp', { method: 'POST', headers: { ...J, 'x-hub-signature-256': 'sha256=' + createHmac('sha256', SECRET).update(body).digest('hex') }, body }).then(async (r) => { await r.arrayBuffer(); return r })); await wait(400) } })()
// بريدٌ يُدرجه Laravel في الطابور، لكلٍّ عنوانٌ لا يتكرّر: يُعدّ حيث خرج
writeFileSync('/tmp/full-push.php', `<?php chdir('${A}'); require 'vendor/autoload.php'; $a = require 'bootstrap/app.php'; $a->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap(); foreach (explode(',', $argv[1]) as $t) Illuminate\\Support\\Facades\\Mail::to($t)->queue(new App\\Mail\\WebsiteLeadMail(1, ['name' => 'x', 'business_name' => 'x', 'phone' => '96890000000', 'email' => 's@poc.test', 'activity' => 'x', 'message' => 'x', 'locale' => 'ar', 'received_at' => '2026-03-01 09:00', 'source' => 'x', 'lead_url' => 'https://x.test/1']));`)
// صندوقُ بريدٍ على الجهاز يعدّ ما وصل من النظامين
const inbox = [], box = createServer((s) => { let data = false, to = '', buf = ''; s.on('error', () => {}); s.write('220 drill\r\n'); s.on('data', (d) => { buf += d; for (let i; (i = buf.indexOf(data ? '\r\n.\r\n' : '\r\n')) >= 0;) { const x = buf.slice(0, i); buf = buf.slice(i + (data ? 5 : 2)); if (data) { data = false; inbox.push(to); s.write('250 ok\r\n'); continue } if (/^RCPT TO:/i.test(x)) to = /<([^>]*)>/.exec(x)[1]; if (/^DATA/i.test(x)) { data = true; s.write('354 go\r\n') } else if (/^QUIT/i.test(x)) { s.write('221 bye\r\n'); s.end() } else s.write('250 ok\r\n') } }) }); await new Promise((r) => box.listen(Number(env('MAIL_PORT')), '127.0.0.1', r))
const run36 = Date.now().toString(36), posting = (async () => { let k = 0; while (!over) { const some = Array.from({ length: 6 }, () => `m${run36}x${k++}@drill.test`), r = await run(`${AS} ${PHP} /tmp/full-push.php ${some.join(',')}`); if (r.code) throw new Error('push: ' + r.out.slice(0, 600)); mails.push(...some); await wait(1500) } })()
// حملةٌ موعدُها بعيد: أمرُ الحملات يجري كلَّ دقيقةٍ ما دامت، ولا يرسل شيئًا
const [camp] = await q("insert into whatsapp_campaigns (business_id, name, message, audience, status, scheduled_at, created_at, updated_at) values (1, 'drill', '{}', '{}', 'scheduled', '2099-01-01', now(), now()) returning id")
const cronlog = []; let lastBeat = ''
const cron = (async () => { while (!quiet) { const d = new Date(), key = d.toISOString().slice(0, 16) + (d.getUTCSeconds() >= 30 ? 'b' : 'a'); if (key !== lastBeat && d.getUTCSeconds() % 30 >= 1) { lastBeat = key; const minute = new Date(d.getTime() + 4 * 36e5).toISOString().slice(0, 16).replace('T', ' '); run(`cd ${A} && ${AS} ${PHP} artisan schedule:run`).then((r) => { for (const m of r.out.replace(/\x1b\[[0-9;]*m/g, '').matchAll(/Running \[(?:'[^']*' )*?'artisan' ([^\]]+)\]/g)) cronlog.push([minute, m[1].trim()]) }) } await wait(200) } })()
const from = new Date(Date.now() + 4 * 36e5 + 60e3).toISOString().slice(0, 16).replace('T', ' '), crashed = []
const step = async (what, cmd, want, ms) => { note(what); const r = await run(cmd), fine = want.test(r.out); console.log(r.out.trim().split('\n').map((l) => '        ' + l.slice(0, 160)).join('\n')); if (!fine) { bad++; console.log(`FAIL  ${what}`) } const s = await run(`${FULL} show`); if (!/ONE OWNER FOR EACH: yes/.test(s.out)) { bad++; console.log('FAIL  owners: ' + s.out) } await wait(ms) }; let bad = 0
if (!/READY$/.test((await run(`${FULL} check`)).out.trim())) throw new Error('the copy is not ready')
note('Laravel alone'); await wait(process.env.QUICK ? 5e3 : 65e3)
// INSTALL='bash …/install.sh': حزمةٌ جديدةٌ وNode يخدم، والرجوعُ إلى السابقة (deploy/server/next). وإلّا فالتحويلُ نفسُه
const I = process.env.INSTALL
if (I && process.env.QUICK) { // دون خمس دقائق
  await step('go, the package before', `${FULL} go`, /FULL: Node serves everything/, 5e3)
  await step('install', `${I} go`, /INSTALLED-OK/, 30e3)
  await step('back to the package before', `${I} back`, /BACK-OK/, 15e3)
  await step('back to Laravel', `${FULL} back`, /BACKGROUND: Laravel owns/, 5e3)
} else if (I) {
  await step('go, the package before', `${FULL} go`, /FULL: Node serves everything/, 65e3)
  await step('install', `${I} go`, /INSTALLED-OK/, 95e3)
  await step('install again changes nothing', `${I} go`, /INSTALLED already/, 1e3)
  await step('back to the package before', `${I} back`, /BACK-OK/, 65e3)
  await step('install, second', `${I} go`, /INSTALLED-OK/, 65e3)
  await step('back to Laravel, from the new one', `${FULL} back`, /BACKGROUND: Laravel owns/, 20e3)
} else {
await step('go', `${FULL} go`, /FULL: Node serves everything/, 130e3)
await step('back', `${FULL} back`, /BACKGROUND: Laravel owns/, 70e3)
await step('go again', `${FULL} go`, /FULL: Node serves everything/, 65e3)
await step('Node’s screens killed', `${process.env.KILL_WEB}; sleep 3; ${FULL} show`, /screens: +laravel/, 30e3)
await step('back after it', `${FULL} back`, /BACKGROUND: Laravel owns/, 20e3)
await step('go, third', `${FULL} go`, /FULL: Node serves everything/, 65e3)
crashed.push(new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 16).replace('T', ' '))
await step('Node’s worker killed, and what systemd does then', `${process.env.KILL_BG}; sleep 1; ${FULL} background-back`, /BACKGROUND: Laravel owns/, 65e3)
await step('back, last', `${FULL} back`, /screens: +laravel/, 5e3)
}
over = true; await Promise.all([...selling, writing, posting]); const to = new Date(Date.now() + 4 * 36e5 - 60e3).toISOString().slice(0, 16).replace('T', ' ')
for (let i = 0; i < 120 && (await n('select count(*) n from jobs where available_at <= extract(epoch from now())')) > 0; i++) await wait(1000)
quiet = true; await cron; await wait(8000)
// البريد: كلُّ عنوانٍ وصل صندوقَ التمرين مرّةً، من أيّ الطرفين
const nodeLog = readFileSync(NODELOG, 'utf8'), byNode = [...nodeLog.matchAll(/WebsiteLeadMail","result":"done"/g)].length, by = { node: byNode, laravel: inbox.length - byNode }, seen = {}; for (const m of inbox) seen[m] = (seen[m] ?? 0) + 1
const twice = Object.entries(seen).filter(([, k]) => k > 1), lost = mails.filter((m) => !seen[m])
// المواعيد: (الدقيقة، الأمر) مرّةً واحدةً من الطرفين معًا
const due = {}; for (const [m, x] of cronlog) (due[`${m} ${x}`] ??= []).push('laravel'); for (const l of nodeLog.split('\n')) { let j; try { j = JSON.parse(l) } catch { continue } if (j.event === 'schedule' && j.result === 'ran' && j.due >= from) (due[`${j.due} ${j.command}`] ??= []).push('node') }
const doubled = Object.entries(due).filter(([, v]) => v.length > 1), EVERY = ['whatsapp:run-campaigns'], gaps = []; let minutes = 0
for (let t = Date.parse(from.replace(' ', 'T') + ':00Z'); t <= Date.parse(to.replace(' ', 'T') + ':00Z'); t += 6e4) { minutes++; const m = new Date(t).toISOString().slice(0, 16).replace('T', ' '); for (const x of EVERY) if (!due[`${m} ${x}`]) gaps.push(`${m} ${x}`) }
// التشغيلُ الذي بدأ قبل الدقيقة بلحظةٍ يعمل لها ويُنسب هنا إلى التي قبلها: فالحكمُ لصفّ المطالبة في القاعدة، يتركه من شغّل الموعد أيًّا كان
const claimed = new Set((await q("select right(key, 4) hm from cache_locks where key ~ 'framework/schedule-[0-9a-f]{40}[0-9]{4}$' and substr(key, position('schedule-' in key), 49) = (select substr(key, position('schedule-' in key), 49) from cache_locks where key ~ 'framework/schedule-[0-9a-f]{40}[0-9]{4}$' group by 1 order by count(*) desc limit 1)")).map((r) => r.hm))
const owners = Object.values(due).flat().reduce((a, x) => ({ ...a, [x]: (a[x] ?? 0) + 1 }), {}), late = gaps.filter((g) => !claimed.has(g.slice(11, 16).replace(':', '')) && !crashed.some((m) => g.startsWith(m) || g.startsWith(new Date(Date.parse(m.replace(' ', 'T') + ':00Z') + 6e4).toISOString().slice(0, 16).replace('T', ' '))))
const [o] = await q('select count(*)::int n, count(distinct client_uuid)::int uuids, count(distinct number)::int numbers from orders where id > $1', [top])
const got = { sales: uuids.length, orders: o.n, uuids: o.uuids, numbers: o.numbers, stockTaken: before - await stock(), withoutEntry: await n("select count(*) n from orders o where o.id > $1 and not exists (select 1 from journal_entries j where j.sourceable_id = o.id and j.sourceable_type = 'App\\Models\\Order')", [top]), sameEntryTwice: await n("select count(*) n from (select sourceable_id, source from journal_entries where sourceable_type = 'App\\Models\\Order' and sourceable_id > $1 and reverses_id is null group by 1, 2 having count(*) > 1) x", [top]), unbalanced: await n('select count(*) n from (select e.id from journal_entries e join journal_lines l on l.journal_entry_id = e.id group by e.id having round(sum(debit) - sum(credit), 3) <> 0) x'),
  messages: wamids.length, stored: await n('select count(*) n from whatsapp_inbound_messages where wamid = any($1)', [wamids]), mails: mails.length, mailsSentTwice: twice.length, mailsLost: lost.length, jobsLeft: await n('select count(*) n from jobs where available_at <= extract(epoch from now())'), jobsFailed: (await n('select count(*) n from failed_jobs')) - failed0, dueMinutes: minutes, tasksRunTwice: doubled.length, minutesNobodyRan: late.length, locksLeft: await n("select count(*) n from cache_locks where key ~ 'framework/schedule-[0-9a-f]{40}$' and expiration > extract(epoch from now())") }
console.log(served, { retries, mail: by, schedule: owners, aroundTheCrash: gaps.length - late.length }); console.log(got); if (doubled.length || late.length || twice.length || lost.length) console.log({ doubled: doubled.slice(0, 5), late: late.slice(0, 5), twice: twice.slice(0, 5), lost: lost.slice(0, 5) })
const ok = !bad && got.orders === got.sales && got.uuids === got.sales && got.numbers === got.sales && got.stockTaken === got.sales && !got.withoutEntry && !got.sameEntryTwice && !got.unbalanced && got.stored === got.messages && !twice.length && !lost.length && !got.jobsLeft && !got.jobsFailed && !doubled.length && !late.length && !got.locksLeft && by.node > 0 && by.laravel > 0 && owners.node > 0 && owners.laravel > 0
await q('delete from whatsapp_campaigns where id = $1', [camp.id]); console.log(ok ? 'PASS  the full switch and the way back: nothing lost, nothing twice' : 'FAIL'); box.close(); await c.end(); process.exit(ok ? 0 : 1)
