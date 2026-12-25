// C16 — (عن c9/runner.mjs، بزيادة الإشعار الموقَّع وذاكرةِ التطبيق وملفّاتِ القرص) سيناريو: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، وما يسأله `probe`.
import { canon, compareResponses, gaps } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { actor, calls, other, otherCalls, peek, fetchPage, L, N, patch, payload, POC, q, state, stub } from './world.mjs'
import { createDecipheriv, createHmac } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readdirSync, readFileSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
/** ما تعيده دالّتا الإرسال: الحالُ والرسالةُ ورابطُ المشاركة، والصفُّ نفسُه يُقارَن في القاعدة */
const short = (j) => (j.value?.send ? { value: { ...j.value, send: j.value.send.id } } : j)
const NOISE = gaps().db_noise.map((x) => x.table), gp = gaps()
let base = null
const SECONDS = /ثانية|ثواني|ثانيتين|second/ // «منذ 5 ثوانٍ» تتبدّل بين تشغيل النظامين
/** المشفَّرُ يُقارَن مفكوكًا */
const APP_KEY = Buffer.from(readFileSync(resolve(import.meta.dirname, '../laravel-ref/.env'), 'utf8').match(/^APP_KEY=base64:(.*)$/m)[1].trim(), 'base64')
const unseal = (v) => { try { const p = JSON.parse(Buffer.from(v, 'base64')); const d = createDecipheriv('aes-256-cbc', APP_KEY, Buffer.from(p.iv, 'base64')); return p.mac === createHmac('sha256', APP_KEY).update(p.iv + p.value).digest('hex') ? `«enc:${Buffer.concat([d.update(Buffer.from(p.value, 'base64')), d.final()])}»` : '«bad mac»' } catch { return v } }
const sealed = unseal
/** حمولةُ المهمّة: معرّفُها ووقتُها عشوائيّان، والمشفَّرةُ (بريدُ الزائر) تُفكّ */
const job = (v) => { try { const p = JSON.parse(v); if (!p.data?.command) return v; p.uuid = '«uuid»'; p.createdAt = '«at»'; const c = unseal(p.data.command); p.data.command = c; return JSON.stringify(p) } catch { return v } }
/** نصُّ عطب الشبكة نصُّ مكتبتها: cURL هناك وfetch هنا */
// نصُّ استثناء القاعدة نصُّ سائقها (PDO هنا وpg هناك)؛ يُقارَن أنّ عطبًا كُتب
const DBERR = /^(SQLSTATE\[|boom$)/
const SECRET = { idempotency_key: (v) => (/^[0-9a-f]{64}$/.test(v ?? '') ? '«h»' : v), token_hash: (v) => (/^[0-9a-f]{64}$/.test(v ?? '') ? '«h»' : v), exception: () => '«استثناء»', token: (v) => (/^[A-Za-z0-9]{22}$/.test(v ?? '') ? '«ورقة»' : v), attachment_path: (v) => (typeof v === 'string' ? v.replace(/[A-Za-z0-9]{40}(?=\.\w+$)/, '«f»') : v), webhook_key: (v) => (/^[A-Za-z0-9]{40}$/.test(v ?? '') ? '«key»' : v), name: (v) => (typeof v === 'string' ? v.replace(/^whatsapp-\d{8}-\d{6}\./, 'whatsapp-«t».') : v), path: (v) => (typeof v === 'string' ? v.replace(/[A-Za-z0-9]{40}(?=\.\w+$)/, '«f»') : v), confirmation_code: () => '«code»', payload: (v) => (typeof v === 'string' ? job(v) : v), meta_name: (v) => v.replace(/^(\w+_\d+_)[a-z0-9]{10}$/, '$1«r»'), error: (v) => (/^(cURL error \d+|fetch failed|The operation was aborted)/.test(v ?? '') ? '«net»' : v), reference: (v) => v.replace(/^pay-[a-z0-9]{32}$/, 'pay-«r»').replace(/^(web-\d+-)[a-z0-9]{18}$/, '$1«r»'), card_file: (v) => v?.replace(/[A-Za-z0-9]{40}/, '«f»') ?? v, password: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), remember_token: (v) => (/^\w{60}$/.test(v) ? '«token»' : v), access_token: sealed, app_secret: sealed, webhook_verify_token: (v) => (v ? sealed(v).replace(/^«enc:[A-Za-z0-9]{32}»$/, '«enc:token»') : v), error_message: (v) => (DBERR.test(v ?? '') ? '«عطبُ قاعدة»' : /^cURL error/.test(v ?? '') ? v.replace(/after \d+ ms/, 'after N ms').replace(/after \d+ milliseconds/, 'after N ms').replace(/https?:\/\/curl\S+/, '«url»') : v), refresh_token: sealed, verification_token: (v) => (/^[0-9a-f]{32}$/.test(v) ? '«hex»' : v) }
/** وقتٌ قريبٌ من الآن (يومان) يُقارَن ببعده عنه مقرَّبًا إلى نصف دقيقة: النظامان لا يعملان في ثانيةٍ واحدة */
const near = (v, now) => { if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v)) return v; const s = (Date.parse(v + '+04:00') - now) / 1000; return Math.abs(s) > 172800 ? v : `«now${Math.round(s / 30) * 30 || ''}»` }
const ISO = /^"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00"$/, sameTime = (d) => ISO.test(d.laravel) && ISO.test(d.node) && Math.abs(Date.parse(JSON.parse(d.laravel)) - Date.parse(JSON.parse(d.node))) < 15000
/** وقتٌ يُعرض بالدقيقة وكُتب في السيناريو نفسِه (الآن ± 5 دقائق): قد يقع بين النظامين حدُّ دقيقة */
// و«18:25» في الصندوق: يومُها اليوم
const MINUTE = /^"(?:\d{4}-\d\d-\d\d )?\d\d:\d\d"$/, dated = (x) => (/^\d\d:/.test(x) ? new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10) + ' ' + x : x), sameMinute = (d) => { if (!MINUTE.test(d.laravel) || !MINUTE.test(d.node)) return false; const [a, b] = [d.laravel, d.node].map((x) => Date.parse(dated(JSON.parse(x)).replace(' ', 'T') + ':00+04:00')); return Math.abs(a - b) <= 60000 && Math.abs(Date.now() - a) < 300000 }
/** صفحةُ 500 في المرجع صفحةُ تنقيح (APP_DEBUG)؛ وما يراه الزائرُ منها يُقارَن في t12/error_page */
export const stateless = (r) => { if (r?.json) r.json = JSON.parse(JSON.stringify(r.json).replaceAll(new URL(N).host, new URL(L).host)); if (r?.headers?.['x-inertia-location']) r.headers['x-inertia-location'] = r.headers['x-inertia-location'].replaceAll(encodeURIComponent(new URL(N).host), encodeURIComponent(new URL(L).host)).replace(/([?&]state=)\w{40}(?=&|$)/, '$1«state»'); if (r?.location) r.location = r.location.replaceAll(encodeURIComponent(new URL(N).host), encodeURIComponent(new URL(L).host)); if (r?.status >= 500) { r.text = '«500»'; r.bytes = 0; r.page = null; if (r.json) r.json = { message: 'Server Error' } } if (r?.text) r.text = r.text.replace(/(name="csrf-token" content=")\w{40}/g, '$1«t»').replaceAll(new URL(N).host, new URL(L).host).replaceAll(encodeURIComponent(new URL(N).host), encodeURIComponent(new URL(L).host)); if (r?.status >= 400) for (const k of ['json', 'page']) if (r[k]?.trace) r[k] = { message: r.status === 500 ? 'Server Error' : r[k].message }; /* APP_DEBUG في المرجع */ for (const k of ['json', 'page']) if (r?.[k]?.retry_after > 57) r[k].retry_after = 60; for (const k of ['json', 'page']) if (r?.[k]?.token) r[k].token = r[k].token.replace(/^[A-Za-z0-9]{40}/, '«f»'); if (/"token"/.test(r?.text ?? '')) r.text = r.text.replace(/[A-Za-z0-9]{40}(?=\.\w{2,4}")/g, '«f»'); for (const k of ['json']) if (r?.[k]?.confirmation_code) r[k] = { url: r[k].url.replace(/\/[A-Z0-9]{12}$/, '/«code»').replace(new URL(N).host, new URL(L).host), confirmation_code: r[k].confirmation_code.replace(/^[A-Z0-9]{12}$/, '«code»') }; if (r?.location) r.location = r.location.replace(/([?&]state=)\w{40}(?=&|$)/, '$1«state»'); return r }
/** وقتٌ بصيغة ISO داخل نصٍّ أو JSON */
const deep = (v, now) => (typeof v === 'string' ? v.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?=\+04:00)/g, (x) => near(x, now)) : Array.isArray(v) ? v.map((x) => deep(x, now)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, now)])) : v)
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'number' && Math.abs(v * 1000 - now) < 172800e3 ? `«now${Math.round((v - now / 1000) / 30) * 30 || ''}»` : typeof v !== 'string' ? deep(v, now) : k === 'value' && row.key === 'google_api_key' ? unseal(v) : SECRET[k] ? SECRET[k](v) : deep(near(v, now), now)]))
async function delta() {
  const now = Date.now(), out = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, await state.dumpState(NOISE)))) out[t] = { inserted: d.inserted.sort((a, b) => a.id - b.id).map((r) => stable(r, now)), updated: d.updated.sort((a, b) => a.after.id - b.after.id).map((u) => ({ before: stable(u.before, now), after: stable(u.after, now) })), deleted: d.deleted.sort((a, b) => a.id - b.id) }
  return out
}
/** ما بقي في الجلسة بعد الطلب: الوميضُ والمحفوظ، بلا رمزها؛ والصفحةُ السابقة بمضيفٍ واحد */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return '«لا جلسة»' // أُنهيت (خروجٌ أو إبطال) — تظهر في الفرق إن خالف نظامٌ الآخر
  const { _token, ...rest } = p
  if (rest._previous?.url) rest._previous = { ...rest._previous, url: rest._previous.url.replaceAll(new URL(N).host, new URL(L).host).replace(/(\/admin\/[^?]*\?)(.*)$/, (_, a, b) => a + b.split('&').sort().join('&')) } // سلسلةُ C4 لا ترتّب مفاتيحَ الاستعلام كما يرتّبها Symfony (PROGRESS §7)
  // رابطُ العميل يُعرض مرّةً ورمزُه عشوائيّ؛ وأنّه يفتح بابَه يُقاس بخطوةٍ تزوره (visit)
  if (rest.whatsappClientLink) rest.whatsappClientLink = JSON.parse(JSON.stringify(rest.whatsappClientLink).replaceAll(new URL(N).host, new URL(L).host).replace(/(connect\\?\/whatsapp\\?\/)[A-Za-z0-9]{40}/g, '$1«رابط»'))
  if (rest.issued_password) rest.issued_password = /^[a-zA-Z2-9]{10}$/.test(rest.issued_password) ? '«password»' : rest.issued_password
  if (rest.google_business_state?.at) rest.google_business_state = { ...rest.google_business_state, state: /^\w{40}$/.test(rest.google_business_state.state) ? '«state»' : rest.google_business_state.state, at: '«at»' }
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(canon(rest)) // ترتيبُ مفاتيح الجلسة لا معنى له
}
/** إشعارٌ من Meta: الجسمُ بايتاتُه كما هي وتوقيعُها بسرّ التطبيق (أو `sig` كما يريد السيناريو) */
export const SECRET_APP = 't11-synthetic-platform-app-secret', sign = (body, secret = SECRET_APP) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')
/** multipart إلى غير Meta: الأجزاءُ بأسمائها بلا حدٍّ عشوائيّ ولا ترويساتِ Guzzle */
const unbound = (c) => /multipart/.test(c.type ?? '') ? { ...c, type: 'multipart/form-data', body: [...c.body.matchAll(/name="([^"]+)"[\s\S]*?\r\n\r\n([\s\S]*?)\r\n--/g)].map((m) => [m[1], m[2].replace(/^pay-[a-z0-9]{32}$/, 'pay-«r»')]) } : c
const slug = (c) => JSON.parse(JSON.stringify(c).replace(/\/i\/[A-Za-z0-9]{22}(?=")/g, '/i/«ورقة»')) // رابطُ الورقة العامّ: رمزُه عشوائيّ
// ‎WhatsAppOwnApp::abaadAccess‎ يأخذ أوّلَ وصلةٍ للمنصّة بلا ORDER BY: أيُّ الرمزين يخرج يتبدّل بترتيب الصفوف في القرص، في النظامين (LARAVEL-DIFFERENCES C16-ز)
const line = (c) => (/^Bearer synthetic-token-71000000000000[12]$/.test(c.auth ?? '') && /_whatsapp_business_accounts/.test(c.url) ? { ...c, auth: 'Bearer «منصّة»' } : c)
/** بايتاتُ الـPDF حكمُها لـC15 (المحرّكُ مختلف): هنا أنّه PDF، وبقيّةُ النداء */
export const papers = [] // والبايتاتُ نفسُها لـc16/pdf.mjs: الورقتان أمام بعضهما
const paper = (c) => (Array.isArray(c.body) ? { ...c, body: c.body.map((p) => (/^JVBERi/.test(p?.body ?? '') ? (papers.push(Buffer.from(p.body, 'base64')), { ...p, body: '«pdf»' }) : p)) } : c)
let turn = 0
/** زبونُ الطلب الآليّ: يكتب، أو يضغط خيارًا من آخر رسالةٍ تفاعليّة خرجت إليه (بعنوانه أو بترتيبه) */
async function typed(step) {
  const from = step.from ?? '96891110005', m = { from, id: `wamid.G.${++turn}`, timestamp: String(Math.floor(Date.now() / 1000)) }
  if (step.say !== undefined) Object.assign(m, { type: 'text', text: { body: step.say } })
  else {
    const last = (await peek()).filter((c) => c.body?.type === 'interactive' && c.body.to === from).at(-1)?.body.interactive
    const all = last?.type === 'button' ? last.action.buttons.map((b) => ({ ...b.reply, kind: 'button_reply' })) : (last?.action?.sections ?? []).flatMap((s) => s.rows.map((r) => ({ id: r.id, title: r.title, kind: 'list_reply' })))
    const o = step.press?.id ? all.find((x) => x.id.endsWith(':' + step.press.id)) : typeof step.press === 'number' ? all.at(step.press) : all.find((x) => x.title.includes(step.press))
    if (!o) throw new Error(`لا خيارَ «${step.press?.id ?? step.press}» بين ${all.map((x) => x.id)}. آخرُ ما خرج: ${(await peek()).slice(-3).map((c) => JSON.stringify(c.body?.text?.body ?? c.body?.interactive?.body?.text ?? c.body)).join(' ⏎ ').slice(0, 900)}`)
    if (process.env.C16_JOB) console.log('press', o.title, '/', all.map((x) => x.title).join(' | '))
    Object.assign(m, { type: 'interactive', interactive: { type: o.kind, [o.kind]: { id: step.as_id ?? o.id, title: o.title } } })
  }
  if (step.twice) m.id = 'wamid.G.twice'
  return { object: 'whatsapp_business_account', entry: [{ id: '600000000000005', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: '610000000000005' }, contacts: [{ profile: { name: 'مريم' }, wa_id: from }], messages: [m] } }] }] }
}
async function hook(baseUrl, step) {
  const body = step.raw ?? (step.hook === true ? undefined : JSON.stringify(step.hook)), sig = step.sig === undefined ? sign(body ?? '', step.secret) : step.sig
  const headers = { ...(body === undefined ? {} : { 'Content-Type': step.type ?? 'application/json' }), ...(body === undefined || sig === null ? {} : { 'X-Hub-Signature-256': sig }), ...step.headers }
  const r = await fetchPage(baseUrl, null, step.path ?? '/webhooks/whatsapp', { method: step.method ?? 'POST', body, headers })
  return r
}
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
/** لا spawnSync: عاملان معًا (parallel) عمليّتان معًا حقًّا */
const proc = (cmd, args, opt) => new Promise((ok, no) => { const p = spawn(cmd, args, opt), o = { stdout: '', stderr: '' }; for (const k of ['stdout', 'stderr']) p[k].setEncoding('utf8').on('data', (d) => (o[k] += d)); p.on('error', no).on('close', (status) => ok({ ...o, status })) })
let host = null
/** أمرُ Node في مضيفٍ واحد (c16/command_host.mjs) */
async function hosted(argv, env = {}) {
  if (!host) { const p = spawn('node', ['c16/command_host.mjs'], { cwd: POC, stdio: ['pipe', 'pipe', 'inherit'] }), lines = createInterface({ input: p.stdout })[Symbol.asyncIterator](); host = { p, lines }; await lines.next(); p.unref(); p.stdin.unref?.(); p.stdout.unref?.() }
  host.p.stdin.write(JSON.stringify({ argv, env }) + '\n')
  const { value } = await host.lines.next()
  return JSON.parse(value)
}
async function send(baseUrl, step, dflt, prev = []) {
  const who = step.as === undefined ? dflt : step.as, jar = who ? await actor(who) : null
  if (step.sql) return void (await q(step.sql)) ?? { status: 0, page: null, headers: {}, location: null }
  if (step.job) { // عاملُ Laravel نفسُه هناك، وعاملُ C3 بمعالِجاتنا هنا — مهمّةٌ واحدة
    if (step.ripe) await q('update jobs set available_at = 0')
    const out = baseUrl === L ? await proc('php', ['laravel-ref/artisan', 'queue:work', '--once', '--queue=whatsapp,default', '--tries=3', '--sleep=0'], { cwd: POC, env: { ...process.env, ...step.env } }) : await proc('node', ['c16/job.mjs'], { cwd: POC, env: { ...process.env, ...step.env } })
    if (out.status) throw new Error(out.stdout.slice(-500) + out.stderr.slice(-800))
    if (process.env.C16_JOB) console.log(out.stdout.trim(), out.stderr.slice(-600))
    return { status: 0, page: null, headers: {}, location: null }
  }
  if (step.run) { // أمرٌ من المجدول: artisan هناك، ومعالِجُنا هنا. now: الساعةُ مجمَّدةً في النظامين (c3/artisan.php)
    const env = { ...process.env, ...(step.now ? { C3_NOW: step.now } : {}), ...step.env }, args = typeof step.run === 'string' ? step.run.split(' ') : step.run
    const out = baseUrl === L ? await proc('php', ['c3/artisan.php', ...args], { cwd: POC, env }) : step.now || process.env.C16_MUT ? await proc('node', ['c16/command.mjs', ...args], { cwd: POC, env }) : await hosted(args, step.env)
    if (process.env.C16_JOB) console.log(out.status, out.stdout.trim(), out.stderr?.slice(-900))
    return { status: out.status, page: null, headers: {}, location: null, text: `${out.stdout.replaceAll(resolve(POC, 'laravel-ref/storage'), '«قرص»').trim()}«خروج ${out.status}»` }
  }
  if (step.when) { // شرطُ الموعد في routes/console.php
    const [c, m, off] = step.when.split(/::| !== /), env = { ...process.env, C3_NOW: step.now, C16_WORLD: '1' }
    const out = baseUrl === L ? await proc('php', ['c16/call.php', JSON.stringify({ fn: `${c}::${m}`, args: [] })], { cwd: POC, env }) : await proc('node', ['c16/command.mjs', `--when=${step.when}`], { cwd: POC, env })
    if (out.status) throw new Error(out.stdout.slice(-500) + out.stderr.slice(-900))
    const v = out.stdout.trim().split('\n').at(-1); return { status: 0, page: null, headers: {}, location: null, text: baseUrl === L ? String(off ? JSON.parse(v).text !== off : JSON.parse(v).value) : v }
  }
  if (step.call) { // خدمةٌ لا مسارَ لها هنا: تُنادى الدالّةُ نفسُها في النظامين بوسائطها ({model,id} صفٌّ)
    const args = []; for (const a of step.call.args) args.push(a?.sql ? Number((await q(a.sql))[0].v ?? 0) : a?.last ? { model: a.model, id: Number((await q(`select max(id) v from ${{ CrmLead: 'crm_leads', CrmNote: 'crm_notes' }[a.model]}`))[0].v) } : a) // {sql}: رقمُ صفٍّ كُتب في خطوةٍ سابقة
    const arg = JSON.stringify({ ...step.call, args }), opt = { cwd: POC, env: { ...process.env, ...step.env } }, out = baseUrl === L ? await proc('php', ['c16/call.php', arg], { ...opt, env: { ...opt.env, C16_WORLD: '1' } }) : await proc('node', ['c16/call.mjs', arg], opt) // env: ضبطٌ يُقرأ من البيئة في النظامين
    if (out.status) throw new Error(out.stdout.slice(-500) + out.stderr.slice(-900))
    return { status: 0, page: null, headers: {}, location: null, json: short(JSON.parse(out.stdout.trim().split('\n').at(-1))) }
  }
  if (step.press !== undefined || step.say !== undefined) return hook(baseUrl, { ...step, hook: await typed(step) })
  if (step.hook) return hook(baseUrl, step)
  const headers = { Referer: L + (step.from ?? '/admin/dashboard'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  let body = typeof step.body === 'function' ? step.body(prev) : step.body
  // {lookup}: رقمُ صفٍّ لا يُعرف قبل البذر يدخل في المسار؛ و{fill}: قيمٌ في الجسم تُقرأ من القاعدة
  if (step.visit) return fetchPage(baseUrl, null, new URL((await payload((await actor('super')).sid)).whatsappClientLink.url).pathname, { xhr: false })
  const path = step.lookup ? step.path(Number((await q(step.lookup))[0].v ?? 0)) : step.path
  if (step.fill) for (const [k, v] of Object.entries(body)) if (step.fill[v]) body = { ...body, [k]: Number((await q(step.fill[v]))[0].v ?? 0) }
  if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  return fetchPage(baseUrl, jar, path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
/** ذاكرةُ التطبيق (عدا ختم التغيّر، وجرسِ اللوحة: خاصّيّةٌ مشتركة لم تُنقل — auto/known-gaps.json) والأقفالُ، والملفّاتُ التي كُتبت على القرص بمحتواها لا باسمها العشوائيّ */
const DISK = resolve(POC, 'laravel-ref/storage/app/private')
const files = (d = DISK, o = new Set()) => { try { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? files(resolve(d, e.name), o) : o.add(resolve(d, e.name)) } catch {} return o }
const cached = async () => (await q("select key, value, expiration from cache where key not like '%live-stamp:%' and key not like '%bell-feed:%' order by key")).map((r) => ({ ...r }))
const lockrows = async () => (await q('select key from cache_locks order by key')).map((r) => r.key)
const ticks = (rows, now) => rows.map((r) => ({ key: r.key.replace(/(instagram_oauth_state:)[0-9a-f]{64}/, '$1«h»'), value: r.value.replace(/\b1[789]\d{8}\b/g, (x) => `«now${Math.round((Number(x) - now / 1000) / 30) * 30}»`), expiration: `«now${Math.round((Number(r.expiration) - now / 1000) / 30) * 30}»` }))
export async function side(baseUrl, def) {
  // عطلٌ زرعه سيناريو سابقٌ توقّف قبل أن ينزعه يُسقط ما بعده بلا سبب
  for (const t of await q("select tgname, tgrelid::regclass::text rel from pg_trigger where not tgisinternal and tgname like 'c16\\_%'")) await q(`drop trigger ${t.tgname} on ${t.rel}`)
  await state.restoreBaseline()
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  turn = 0
  await stub(def.stub ?? []); await other(def.other ?? [])
  await q('delete from cache_locks')
  const had = files(), cache0 = new Set((await cached()).map((r) => JSON.stringify(r)))
  base = await state.dumpState(NOISE)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  for (const step of def.steps) replies.push(step.parallel ? await Promise.all(step.parallel.map((s) => send(baseUrl, s, def.as))) : await send(baseUrl, step, def.as, replies))
  const sessions = {}
  for (const who of new Set(def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  const wrote = [...files()].filter((f) => !had.has(f)), now = Date.now()
  const disk = wrote.map((f) => ({ dir: f.slice(DISK.length + 1).replace(/[^/]+$/, ''), ext: f.split('.').at(-1), bytes: readFileSync(f).toString('base64').slice(0, 400) })).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
  for (const f of wrote) unlinkSync(f)
  const rows = await delta(); def.blur?.(rows) // ورقةٌ يرسمها محرّكان: بصمتُها وحجمُها يختلفان، وتُقارَن الورقتان نفساهما (c16/senders.mjs)
  const cache = ticks((await cached()).filter((r) => !cache0.has(JSON.stringify(r))), now), locks = await lockrows()
  return { cache, locks, disk, replies, sessions, rows, raw: state.raw(), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null, calls: [...(await calls()).map(paper).map(line), ...(await otherCalls()).map(unbound)].map(slug).map((c) => ({ ...c, url: c.url.replaceAll(new URL(N).host, new URL(L).host) })).map((c) => (c.body?.special_reference ? { ...c, body: { ...c.body, special_reference: SECRET.reference(c.body.special_reference), redirection_url: c.body.redirection_url.replace(/web-(\d+)-[a-z0-9]{18}$/, 'web-$1-«r»') } } : c)) }
}
/** «nowN» مقرَّبةٌ إلى نصف دقيقة: ما وقع على حدّ التقريب يُقبل بفرق درجةٍ واحدة */
/** نصّان لا يفترقان إلّا في أوقاتٍ متقاربة: «now±N» بدرجة تقريبٍ واحدة، وتاريخٌ أو ثوانٍ (epoch) بعشرين ثانية — بينهما زمنُ تشغيل النظام الأوّل */
const TIMES = /«now(-?\d*)»|\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d|\b1[789]\d{8}\b/g
export const close = (a, b) => {
  if (a.replace(TIMES, '⏱') !== b.replace(TIMES, '⏱')) return false
  const x = [...a.matchAll(TIMES)], y = [...b.matchAll(TIMES)]
  return x.every((m, i) => { const n = y[i]; if (m[0] === n[0]) return true; if (m[1] !== undefined || n[1] !== undefined) return m[1] !== undefined && n[1] !== undefined && Math.abs(Number(m[1]) - Number(n[1])) <= 30; const v = (q) => (/^\d+$/.test(q) ? Number(q) : Date.parse(q.replace(' ', 'T') + 'Z') / 1000); return Math.abs(v(m[0]) - v(n[0])) <= 20 })
}
export const alike = (a, b) => {
  if (typeof a === 'string' && typeof b === 'string') return a === b || close(a, b)
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b
  const [k, l] = [Object.keys(a), Object.keys(b)]
  return Array.isArray(a) === Array.isArray(b) && k.length === l.length && k.every((x, i) => x === l[i] && alike(a[x], b[x]))
}
const VOLATILE = /^(id|.*_id)$/
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها */
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).sort(([x], [y]) => (x < y ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).map((x) => x.replace(/91112(277|288)/g, '«أحدُهما»')).sort().map((x) => JSON.parse(x))]))]))
export async function run(def) {
  const l = await side(L, def), n = await side(N, def), diffs = []
  // جلسةٌ يُنهيها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) {
    const got = n.replies.map((r) => r.status), ok = got.every((x) => x === def.node) && !Object.keys(n.rows).length
    return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node: got }], statuses: l.replies.map((r) => r.status), node: got, wrote: '' }
  }
  // سباقٌ لا يحسمه Laravel نفسُه (فحصٌ ثمّ إنشاءٌ بلا قفل): يُقارَن ما لا يتبدّل بالفائز
  if (def.invariant) { const [a, b] = [def.invariant(l), def.invariant(n)], ok = JSON.stringify(a) === JSON.stringify(b) && (!def.want || alike(a, def.want)); return { name: def.name, ok, diffs: ok ? [] : [{ what: `الثابت${def.want ? ` والمطلوب ${JSON.stringify(def.want)}` : ''}`, laravel: a, node: b }], statuses: l.replies.flat().map((r) => r.status), node: n.replies.flat().map((r) => r.status), wrote: JSON.stringify(a) } }
  const parallel = def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b) && !alike(a, b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    if (def.steps[i].sql || def.steps[i].job) return
    if (def.steps[i].call) return eq(`مُعادُ النداء ${i}`, slug(a.json), slug(JSON.parse(JSON.stringify(b.json).replaceAll(new URL(N).host, new URL(L).host))))
    if (def.steps[i].run || def.steps[i].when) return eq(`مخرجُ الأمر ${i}`, a.text, b.text)
    if (a.status < 300 || a.status >= 400) eq(`نوعُ المحتوى ${i}`, a.headers?.['content-type'] ?? null, b.headers?.['content-type'] ?? null) // كاملًا بـcharset؛ auto/lib يقصّه
    eq(`clearHistory ${i}`, a.page?.clearHistory, b.page?.clearHistory)
    for (const d of compareResponses(stateless(a), stateless(b), gp).diffs) if (!sameTime(d) && !sameMinute(d) && !(typeof d.laravel === 'string' && typeof d.node === 'string' && close(d.laravel, d.node)) && !(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node))) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  if (!def.anyOrder) eq('الجلسة', l.sessions, n.sessions)
  if (parallel) eq('الصفوف', loose(l.rows, def.ignore), loose(n.rows, def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))
  // سيناريو يُراد به كتابةٌ ولم تقع في Laravel لا يثبت شيئًا
  if (def.must && !l.rows[def.must]) diffs.push({ what: `لم يُكتب ${def.must} في Laravel`, laravel: JSON.stringify(Object.values(l.sessions)[0]?.errors ?? l.replies[0]?.json ?? null), node: '' })
  l.replies.flat().forEach((a, i) => { const x = a.text ?? '', y = n.replies.flat()[i].text ?? ''; if (diffs.some((d) => d.what === `ردّ ${i} body-html`)) { let k = 0; while (x[k] === y[k] && k < x.length) k++; diffs.push({ what: 'موضع', laravel: x.slice(k - 80, k + 160), node: y.slice(k - 80, k + 160) }) } })
  eq('LiveStamp', l.live, n.live)
  const kept_ = (c) => (def.unmetered ? c.filter((r) => !/[0-9a-f]{40}(:timer)?$/.test(r.key)) : c) // عدّادُ throttle على مسارَي C12: ليس في Node بعد (PROGRESS-C16 §7)
  if (!parallel) eq('الذاكرة المؤقّتة', kept_(l.cache), kept_(n.cache)) // المتزامنُ: عدّادُ throttle في Laravel نفسِه يسابق ذاتَه
  eq('الأقفال', l.locks, n.locks)
  if (!def.anyDisk) eq('القرص', l.disk, n.disk)
  eq('probe', l.probe, n.probe)
  if (!parallel) eq('النداءات الخارجيّة', l.calls, n.calls)
  if (process.env.C16_SHOW) console.log(def.name, JSON.stringify(Object.values(l.sessions).map((x) => x?.errors?.default?.messages ?? x?.toast)), Object.keys(l.rows).join())
  if (process.env.C16_ROWS) console.log(JSON.stringify(l.rows[process.env.C16_ROWS]))
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, wrote }
}
const first = (a, b, path = '') => {
  if (path && alike(a, b)) return null
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  if (typeof a === 'string' && typeof b === 'string' && a.length > 260 && a !== b) { let k = 0; while (a[k] === b[k]) k++; a = '…' + a.slice(Math.max(0, k - 60), k + 160); b = '…' + b.slice(Math.max(0, k - 60), k + 160) } // موضعُ الاختلاف لا مطلعُ النصّ
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: L=${JSON.stringify(a)?.slice(0, 260)} N=${JSON.stringify(b)?.slice(0, 260)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 6)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
