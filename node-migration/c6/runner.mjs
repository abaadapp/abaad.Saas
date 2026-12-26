// C6 — سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، وما يسأله `probe`.
import { again } from '../auto/again.mjs'
import { canon, compareResponses, gaps } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { actor, fetchPage, L, N, patch, payload, q, state } from './world.mjs'
import { createDecipheriv, createHmac } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
import { reset, stub } from './stub.mjs'
const NOISE = gaps().db_noise.map((x) => x.table), gp = gaps()
let base = null
const SECONDS = /ثانية|ثواني|ثانيتين|second/ // «منذ 5 ثوانٍ» تتبدّل بين تشغيل النظامين
const APP_KEY = Buffer.from(readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=base64:(.*)$/m)[1].trim(), 'base64')
/** عمودٌ معمّى: متّجهُ التهيئة عشوائيّ فتُقارَن قيمتُه بعد الفكّ والتحقّق من توقيعه */
const open = (v) => { if (v === null || !/^eyJ/.test(v)) return v; const p = JSON.parse(Buffer.from(v, 'base64').toString()); if (createHmac('sha256', APP_KEY).update(p.iv + p.value).digest('hex') !== p.mac) return 'توقيعٌ فاسد'; const d = createDecipheriv('aes-256-cbc', APP_KEY, Buffer.from(p.iv, 'base64')); return '«معمّى» ' + Buffer.concat([d.update(Buffer.from(p.value, 'base64')), d.final()]) }
const SECRET = { token: (v) => (/^[A-Za-z0-9]{22}$/.test(v) ? '«رمز»' : v), secret_key: open, hmac_secret: open, api_key: open, password: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), remember_token: (v) => (/^\w{60}$/.test(v) ? '«token»' : v), reference: (v) => (/^pay-[a-z0-9]{32}$/.test(v) ? '«مرجع»' : v), token_hash: (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hash»' : v) }
/** لحظةٌ داخل عمود JSON بمنطقتها (‎toIso8601String‎) */
const moments = (v, now) => JSON.parse(JSON.stringify(v).replace(/"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00"/g, (m) => (Math.abs(Date.parse(m.slice(1, -1)) - now) < 60000 ? '"«now»"' : m)))
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v !== null && typeof v === 'object' ? moments(v, now) : typeof v !== 'string' ? v : SECRET[k] ? SECRET[k](v) : /\/[A-Za-z0-9]{40}\.\w+$/.test(v) ? v.replace(/[A-Za-z0-9]{40}(?=\.\w+$)/, '«اسم»') : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v) && Math.abs(Date.parse(v + '+04:00') - now) < 60000 ? '«now»' : v]))
async function delta() {
  const now = Date.now(), out = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, await state.dumpState(NOISE)))) out[t] = { inserted: d.inserted.map((r) => (t === 'jobs' ? job(r, now) : stable(r, now))).sort((a, b) => (a.id ?? 0) - (b.id ?? 0)), updated: d.updated.map((u) => ({ before: u.before, after: stable(u.after, now) })).sort((a, b) => (a.before.id ?? 0) - (b.before.id ?? 0)), deleted: d.deleted }
  return out
}
/** صفُّ jobs: الحمولةُ كلُّها تُقارَن عدا معرّفها العشوائيّ وثانيتِها */
function job(r, now) {
  const near = (v) => (Math.abs(Number(v) * 1000 - now) < 60000 ? '«الآن»' : v), p = JSON.parse(r.payload)
  return { ...r, available_at: near(r.available_at), created_at: near(r.created_at), payload: JSON.stringify({ ...p, uuid: /^[0-9a-f-]{36}$/.test(p.uuid) ? '«uuid»' : p.uuid, createdAt: near(p.createdAt) }) }
}
/** ما بقي في الجلسة بعد الطلب: الوميضُ والمحفوظ، بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest.issued_password) rest.issued_password = /^[a-zA-Z2-9]{10}$/.test(rest.issued_password) ? '«password»' : rest.issued_password
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(canon(rest)) // ترتيبُ مفاتيح الجلسة لا معنى له
}
/** ساعةُ ما سُجّل «قبل قليل» دقيقةٌ قد تنقلب بين تشغيل النظامين */
/** وكذا «‎2026-12-23 18:40‎» (ساعةُ مسقط) إن كانت من هذه الدقائق */
const recent = (m) => (Math.abs(Date.parse(m.replace(' ', 'T') + ':00+04:00') - Date.now()) < 180000 ? '«الآن»' : m)
const clock = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v ?? null).replace(/\d{4}-\d\d-\d\d \d\d:\d\d(?!:)/g, recent).replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, (m) => (Math.abs(Date.parse(m.replace(' ', 'T') + '+04:00') - Date.now()) < 180000 ? '«الآن»' : m)).replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00/g, (m) => (Math.abs(Date.parse(m) - Date.now()) < 180000 ? '«الآن»' : m)).replace(/(الساعة|at) \d\d:\d\d/g, '$1 «HH:MM»').replace(/pay-[a-z0-9]{32}/g, '«مرجع»').replace(/(127\.0\.0\.1(?::|%3A))\d+((?:\/|%2F)i(?:\/|%2F))[A-Za-z0-9]{22}/g, '$1«منفذ»$2«رمز»').replace(/("(?:form|edit)_token":")[0-9a-f]{8}-[0-9a-f-]{27}/g, '$1«uuid»')))
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
async function send(baseUrl, step, dflt) {
  if (step.last) step = { ...step, path: step.path.replace('{attachment}', (await q('select min(id) as id from customer_invoice_attachments'))[0].id ?? 0).replace('{payment}', (await q('select max(id) as id from customer_payments'))[0].id).replace('{invoice}', (await q('select max(id) as id from customer_invoices'))[0].id) }
  const jar = step.as === null ? null : await actor(step.as ?? dflt)
  // خطوةٌ يُبنى جسمُها ممّا تعرضه شاشةُ هذا النظام (نموذجُ التعديل)
  if (step.make) step = { ...step, ...(await step.make((path) => fetchPage(baseUrl, jar, path, { xhr: true }), q)) }
  const headers = { Referer: L + (step.from ?? '/admin/dashboard'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  for (const k of Object.keys(headers)) if (headers[k] === undefined) delete headers[k]
  let body = step.body
  if (step.raw !== undefined) { body = step.raw; headers['Content-Type'] = step.type ?? 'application/json' }
  else if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  return fetchPage(baseUrl, jar, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
/** ملفّاتُ مجلّدٍ في قرص Laravel: ما زاد وما زال، بلا أسمائها العشوائيّة. الصورةُ المصغَّرة بنوعها لا بحجمها (GD وlibvips) */
const files = (dir) => { const at = resolve(POC, 'laravel-ref/storage/app', dir); return new Map(!existsSync(at) ? [] : readdirSync(at).map((f) => [f, f.split('.').at(-1) + (/public/.test(dir) ? '' : ':' + statSync(resolve(at, f)).size)])) }
const moved = (was, is) => ({ added: [...is].filter(([f]) => !was.has(f)).map(([, x]) => x).sort(), removed: [...was].filter(([f]) => !is.has(f)).map(([, x]) => x).sort() })
async function side(baseUrl, def, audit = null) {
  const disk = def.disk && files(def.disk)
  reset(def.stub)
  await state.restoreBaseline()
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  base = await state.dumpState(NOISE)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  // الجلسةُ بعد كلّ خطوة لا بعد آخرها وحدها: وميضُ خطوةٍ يمحوه ما بعدها
  const after = []
  for (const step of def.steps) {
    if (step.sql) { await q(step.sql); continue }
    if (step.parallel) {
      replies.push(await Promise.all(step.parallel.map((s) => send(baseUrl, s, def.as))))
      // بماذا أُجيب كلُّ فاعل، بلا ترتيب: «قُبل» أو الحقلُ المرفوض (لفاعلَين مختلفَين؛ الجلسةُ الواحدة يغلب فيها آخرُ وميض)
      const actors = [...new Set(step.parallel.map((s) => s.as ?? def.as))]
      if (actors.length === step.parallel.length) after.push((await Promise.all(actors.map(async (w) => { const p = await kept(await actor(w)); return p?.errors ? 'errors: ' + Object.keys(p.errors.default?.messages ?? {}) : 'toast: ' + p?.toast?.type }))).sort())
      continue
    }
    replies.push(await send(baseUrl, step, def.as))
    const who = step.as === undefined ? def.as : step.as
    if (who) after.push(await kept(await actor(who)))
  }
  const sessions = after
  for (const r of replies.flat()) {
    r.json = clock(r.json); r.page = clock(r.page)
    // ‎creditNotes()/debitNotes()/allocations()‎ بلا ترتيبٍ في Laravel: ترتيبُها ترتيبُ صفوف الكومة، ويتبدّل باستعادة القاعدة بين النظامين
    for (const k of ['credit_notes', 'debit_notes', 'payments']) r.page?.props?.invoice?.[k]?.sort?.((x, y) => x.id - y.id)
  }
  const rows = await delta(), raw = state.raw()
  if (audit) await audit(baseUrl === L ? 'Laravel' : 'Node', rows)
  return { disk: def.disk ? moved(disk, files(def.disk)) : null, replies, sessions: clock(sessions), rows, raw, live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null, asked: stub.seen }
}
const VOLATILE = /^(id|.*_id)$/
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها */
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c)))).replace(/(messageId[^;]*;i:)\d+/g, '$1«id»')).sort()]))]))
/** إعاداتُ Laravel في المتزامن: ترتيباتُه المتتابعةُ أوّلًا (كلُّ ترتيبٍ منها مآلٌ صحيح، ولا يُنتظر أن يقع مصادفةً)، ثمّ التزامنُ نفسُه */
const orders = (xs) => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => orders(xs.filter((_, j) => j !== i)).map((rest) => [x, ...rest])))
const serial = (def) => {
  const some = def.steps.filter((s) => s.parallel), turns = some.length === 1 && some[0].parallel.length <= 3 ? orders(some[0].parallel) : []
  turns.push(...(def.turns ?? [])) // ترتيبٌ أدقُّ من طلبٍ كامل: كتابةٌ لأحدهما تقع بعد الآخر (يُذكر عند السيناريو بسببه)
  let i = 0
  return async () => { const turn = turns[i++]; return (await side(L, turn ? { ...def, steps: def.steps.flatMap((s) => (s.parallel ? turn : [s])) } : def)).raw }
}
const kept0 = new Map()
/** `cached`: جانبُ Laravel يُحسب مرّةً لكلّ سيناريو (الطفرات في Node وحده) */
export const run = again(judge)
async function judge(def, { cached = false, audit = null } = {}) {
  if (cached && !kept0.has(def.name)) kept0.set(def.name, await side(L, def))
  const l = cached ? kept0.get(def.name) : await side(L, def, audit), n = await side(N, def, audit), diffs = []
  // جلسةٌ يُنهيها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) {
    const got = n.replies.map((r) => r.status), ok = got.every((x) => x === def.node) && !Object.keys(n.rows).length
    return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node: got }], statuses: l.replies.map((r) => r.status), node: got, wrote: '' }
  }
  const parallel = def.steps.some((s) => s.parallel)
  const ignore = [...(def.ignore ?? []), 'created_by', 'cancelled_by', 'user_name', 'employee_name', 'request_key', 'request_fingerprint'] // أيُّ الفاعلَين سبق ليس من السلوك
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    if (def.statusOnly) return eq(`حالة ${i}`, a.status, b.status) // صفحةُ خطأ الإطار في وضع التصحيح
    eq(`clearHistory ${i}`, a.page?.clearHistory, b.page?.clearHistory)
    // ملفٌّ يُقدَّم: باسمه وطريقته ونوعه
    for (const h of ['content-disposition', ...(a.headers['content-disposition'] ? ['content-type'] : [])]) eq(`ترويسة ${i} ${h}`, a.headers[h], b.headers[h])
    // صفحةٌ فيها رابطٌ بمضيف النظام نفسه لا تختلف إلّا به
    const host = (t) => t?.replace(/127\.0\.0\.1:\d+/g, 'مضيف')
    for (const d of compareResponses(a, b, gp).diffs) if (!(d.path === 'body-html' && host(a.text) === host(b.text)) && !(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node))) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  if (!def.race) eq('الجلسة', l.sessions, n.sessions)
  if (def.race) { /* نتيجةُ السباق في Laravel نفسه لا تثبت: تُقارَن الحالاتُ والثوابتُ (probe) */ } else if (parallel) eq('الصفوف', loose(l.rows, ignore), loose(n.rows, ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: parallel ? ignore : [] }, serial(def)))
  eq('LiveStamp', l.live, n.live)
  eq('القرص', l.disk, n.disk)
  eq('probe', l.probe, n.probe)
  // حكمٌ مطلق لا مقارنةُ نظامين: ما يجب أن يكون في القاعدة بعد السيناريو على الجانبين
  if (def.sure) for (const [who, x] of [['Laravel', l], ['Node', n]]) if (JSON.stringify(x.probe) !== JSON.stringify(def.sure)) diffs.push({ what: `المتوقَّع في قاعدة ${who}`, laravel: def.sure, node: x.probe })
  eq('ما طُلب من Paymob', l.asked, n.asked)
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  // ما يجب أن يكتبه السيناريو (‎must: 'customer_debit_notes customer_invoices'‎): ما لم يُكتب لم يُختبر
  const said = [...new Set(l.sessions.flatMap((x) => [x?.toast?.msg, ...Object.values(x?.errors?.default?.messages ?? {}).flat()]).filter(Boolean))]
  for (const t of def.must?.split(' ') ?? []) if (!l.rows[t]) diffs.push({ what: 'لم يبلغ ما يدّعيه', laravel: t, node: said })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  // خطأُ خادمٍ عندنا وحدنا: نصُّه يغني عن سائر الفروق
  const fell = diffs.length && n.replies.flat().find((r, i) => r.status >= 500 && statuses[i] < 500)
  const crash = fell ? fell.text.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 420) : null
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, wrote, crash, said, broke: n.replies.flat().filter((r) => r.status >= 500).map((r) => '500: ' + r.text.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 330)) }
}
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: L=${JSON.stringify(a)?.slice(0, 260)} N=${JSON.stringify(b)?.slice(0, 260)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}`)
  if (r.crash) console.log('   ✗ ' + r.crash)
  for (const d of r.ok ? [] : r.diffs.slice(0, r.crash ? 0 : 6)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
