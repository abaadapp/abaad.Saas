// C9 — (عن c4/runner.mjs، بزيادة بديل الشبكة ونداءاته) سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، وما يسأله `probe`.
import { again } from '../auto/again.mjs'
import { canon, compareResponses, gaps } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { actor, calls, fetchPage, L, N, patch, payload, POC, q, state, stub } from './world.mjs'
import { createDecipheriv, createHmac } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
const SECRET = { payload: (v) => (typeof v === 'string' ? job(v) : v), meta_name: (v) => v.replace(/^(\w+_\d+_)[a-z0-9]{10}$/, '$1«r»'), error: (v) => (/^(cURL error \d+|fetch failed|The operation was aborted)/.test(v ?? '') ? '«net»' : v), reference: (v) => v.replace(/^(web-\d+-)[a-z0-9]{18}$/, '$1«r»'), card_file: (v) => v?.replace(/[A-Za-z0-9]{40}/, '«f»') ?? v, password: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), remember_token: (v) => (/^\w{60}$/.test(v) ? '«token»' : v), access_token: sealed, refresh_token: sealed, verification_token: (v) => (/^[0-9a-f]{32}$/.test(v) ? '«hex»' : v) }
/** وقتٌ قريبٌ من الآن (يومان) يُقارَن ببعده عنه مقرَّبًا إلى نصف دقيقة: النظامان لا يعملان في ثانيةٍ واحدة */
const near = (v, now) => { if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v)) return v; const s = (Date.parse(v + '+04:00') - now) / 1000; return Math.abs(s) > 172800 ? v : `«now${Math.round(s / 30) * 30 || ''}»` }
/** وقتٌ يُعرض بالدقيقة كُتب الآن في النظامين، والدقيقةُ انقلبت بينهما */
const MINUTE = /^"\d{4}-\d\d-\d\d \d\d:\d\d"$/, wall = (x) => Date.parse(JSON.parse(x).replace(' ', 'T') + ':00+04:00')
const onTheMinute = (d) => MINUTE.test(d.laravel) && MINUTE.test(d.node) && wall(d.node) - wall(d.laravel) === 60000 && Math.abs(Date.now() - wall(d.node)) < 90000
const ISO = /^"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00"$/, sameTime = (d) => ISO.test(d.laravel) && ISO.test(d.node) && Math.abs(Date.parse(JSON.parse(d.laravel)) - Date.parse(JSON.parse(d.node))) < 15000 || onTheMinute(d)
const stateless = (r) => { if (r?.text) r.text = r.text.replace(/(name="csrf-token" content=")\w{40}/g, '$1«t»').replaceAll(new URL(N).host, new URL(L).host).replaceAll(encodeURIComponent(new URL(N).host), encodeURIComponent(new URL(L).host)); if (r?.status >= 400) for (const k of ['json', 'page']) if (r[k]?.trace) r[k] = { message: r.status === 500 ? 'Server Error' : r[k].message }; /* APP_DEBUG في المرجع */ for (const k of ['json', 'page']) if (r?.[k]?.retry_after > 57) r[k].retry_after = 60; for (const k of ['json', 'page']) if (r?.[k]?.token) r[k].token = r[k].token.replace(/^[A-Za-z0-9]{40}/, '«f»'); if (/"token"/.test(r?.text ?? '')) r.text = r.text.replace(/[A-Za-z0-9]{40}(?=\.\w{2,4}")/g, '«f»'); if (r?.location) r.location = r.location.replace(/([?&]state=)\w{40}(?=&|$)/, '$1«state»'); return r }
/** وقتٌ بصيغة ISO داخل نصٍّ أو JSON */
const deep = (v, now) => (typeof v === 'string' ? v.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?=\+04:00)/g, (x) => near(x, now)) : Array.isArray(v) ? v.map((x) => deep(x, now)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, now)])) : v)
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'number' && Math.abs(v * 1000 - now) < 172800e3 ? `«now${Math.round((v - now / 1000) / 30) * 30 || ''}»` : typeof v !== 'string' ? deep(v, now) : k === 'value' && row.key === 'google_api_key' ? unseal(v) : SECRET[k] ? SECRET[k](v) : deep(near(v, now), now)]))
async function delta() {
  const now = Date.now(), out = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, await state.dumpState(NOISE)))) out[t] = { inserted: d.inserted.sort((a, b) => a.id - b.id).map((r) => stable(r, now)), updated: d.updated.sort((a, b) => a.after.id - b.after.id).map((u) => ({ before: stable(u.before, now), after: stable(u.after, now) })), deleted: d.deleted.sort((a, b) => a.id - b.id) }
  // رابطُ اللوحة في مهمّة البريد يحمل عنوانَ الخادم الذي كتبها
  if (out.jobs) out.jobs = JSON.parse(JSON.stringify(out.jobs).replaceAll(new URL(N).host, new URL(L).host))
  return out
}
/** ما بقي في الجلسة بعد الطلب: الوميضُ والمحفوظ، بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest.issued_password) rest.issued_password = /^[a-zA-Z2-9]{10}$/.test(rest.issued_password) ? '«password»' : rest.issued_password
  if (rest.google_business_state?.at) rest.google_business_state = { ...rest.google_business_state, state: /^\w{40}$/.test(rest.google_business_state.state) ? '«state»' : rest.google_business_state.state, at: '«at»' }
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(canon(rest)) // ترتيبُ مفاتيح الجلسة لا معنى له
}
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
async function send(baseUrl, step, dflt, prev = []) {
  const jar = step.as === null ? null : await actor(step.as ?? dflt)
  if (typeof step.path === 'function') step = { ...step, path: await step.path(q) } // معرّفٌ وُلد في السيناريو نفسه
  if (step.ask) step = { ...step, body: await step.ask(q) }
  if (step.sql) return void (await q(step.sql)) ?? { status: 0, page: null, headers: {}, location: null }
  if (step.run === 'fulfil') { // الأمرُ المجدول نفسُه هناك، والدالّةُ المولَّدة هنا
    const out = baseUrl === L ? spawnSync('php', ['laravel-ref/artisan', 'store:fulfil-paid-intents'], { cwd: POC, encoding: 'utf8', env: { ...process.env, ...step.env } }) : spawnSync('node', ['c9/fulfil.mjs'], { cwd: POC, encoding: 'utf8', env: { ...process.env, ...step.env } })
    if (out.status) throw new Error(out.stdout.slice(-800) + out.stderr.slice(-800))
    return { status: 0, page: null, headers: {}, location: null, text: out.stdout.trim().split('\n').at(-1).trim() }
  }
  const headers = { Referer: L + (step.from ?? '/admin/dashboard'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  let body = typeof step.body === 'function' ? step.body(prev) : step.body
  if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  return fetchPage(baseUrl, jar, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
/** نصُّ عطب الشبكة نصُّ مكتبةٍ لا نصُّنا (الفرق ج): cURL هناك وfetch هنا */
const wire = (x) => JSON.parse(JSON.stringify(x).replace(/cURL error \d+: [^"]*|fetch failed/g, '«عطبُ شبكة»').replace(/\bweb-(\d+)-[a-z0-9]{18}\b/g, 'web-$1-«r»' /* مرجعُ الدفعة العشوائيّ في نصّ السجلّ */))
export async function side(baseUrl, def) {
  await state.restoreBaseline()
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  await stub(def.stub ?? [])
  base = await state.dumpState(NOISE)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  // الجلسةُ بعد كلّ خطوة: رسالةُ الأولى وأخطاؤها تزول بالثانية
  const between = []
  for (const [i, step] of def.steps.entries()) {
    replies.push(step.parallel ? await Promise.all(step.parallel.map((s) => send(baseUrl, s, def.as))) : await send(baseUrl, step, def.as, replies))
    const who = step.as ?? def.as; if (who && !step.parallel && i < def.steps.length - 1) between.push(await kept(await actor(who)))
  }
  const sessions = {}
  for (const who of new Set(def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  return { replies, between, sessions, rows: wire(await delta()), raw: state.raw(), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null, calls: JSON.parse(JSON.stringify(await calls()).replace(/(abaad_offer_\d+_)[a-z0-9]{10}/g, '$1«r»')).map((c) => (c.body?.special_reference ? { ...c, body: { ...c.body, special_reference: SECRET.reference(c.body.special_reference), redirection_url: c.body.redirection_url.replace(/web-(\d+)-[a-z0-9]{18}$/, 'web-$1-«r»') } } : c)) }
}
/** «nowN» مقرَّبةٌ إلى نصف دقيقة: ما وقع على حدّ التقريب يُقبل بفرق درجةٍ واحدة */
export const alike = (a, b) => {
  if (typeof a === 'string' && typeof b === 'string') { const t = (x) => /^«now(-?\d*)»$/.exec(x), [x, y] = [t(a), t(b)]; return a === b || Boolean(x && y && Math.abs(Number(x[1]) - Number(y[1])) <= 30) }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b
  const [k, l] = [Object.keys(a), Object.keys(b)]
  return Array.isArray(a) === Array.isArray(b) && k.length === l.length && k.every((x, i) => x === l[i] && alike(a[x], b[x]))
}
const VOLATILE = /^(id|.*_id)$/
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها */
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).sort(([x], [y]) => (x < y ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).map((x) => x.replace(/91112(277|288)/g, '«أحدُهما»')).sort().map((x) => JSON.parse(x))]))]))
/** المتزامنُ له أكثرُ من مآلٍ صحيح (أيُّ الطلبين كتب آخرًا): يُعاد حتّى خمسًا، ويُشترط أن يبلغ النظامان المآلَ نفسَه كاملًا في مرّةٍ منها */
export const run = again(judge)
async function judge(def) {
  let r; const kept = {}
  for (let i = 0; i < (def.steps.some((s) => s.parallel) ? 5 : 1); i++) if ((r = await once(def, kept)).ok) break
  return r
}
async function once(def, kept) {
  const l = await side(L, def), n = (kept.n ??= await side(N, def)), diffs = []
  // جلسةٌ يُنهيها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) {
    const got = n.replies.map((r) => r.status), ok = got.every((x) => x === def.node) && !Object.keys(n.rows).length
    return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node: got }], statuses: l.replies.map((r) => r.status), node: got, wrote: '' }
  }
  const parallel = def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b) && !alike(a, b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    if (def.steps[i].sql) return
    if (def.steps[i].run) return eq(`مخرجُ الأمر ${i}`, a.text, b.text)
    eq(`clearHistory ${i}`, a.page?.clearHistory, b.page?.clearHistory)
    for (const d of compareResponses(stateless(a), stateless(b), gp).diffs) if (!sameTime(d) && !(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node))) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  // طلبان معًا في جلسةٍ واحدة: رسالةُ آخرِ من حفظ تبقى. تُقبل إحدى الرسائل المسمّاة في السيناريو (بنوعها) وحدَها، وما سواها من الجلسة يُقارَن كما هو
  for (const x of def.lastSaid ? [l, n] : []) for (const v of Object.values(x.sessions)) if (v?.toast && def.lastSaid.some(([msg, type]) => new RegExp(`^${msg}$`).test(v.toast.msg) && v.toast.type === type)) v.toast = { msg: '«رسالةُ أحد المتزامنين»', type: '' }
  if (!def.anyOrder) { eq('الجلسة', l.sessions, n.sessions); l.between.forEach((s, i) => eq(`الجلسة بعد الخطوة ${i}`, s, n.between[i])) }
  if (parallel) eq('الصفوف', loose(l.rows, def.ignore), loose(n.rows, def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  // سيناريو يُراد به كتابةٌ ولم تقع في Laravel لا يثبت شيئًا
  if (def.must && !l.rows[def.must]) diffs.push({ what: `لم يُكتب ${def.must} في Laravel`, laravel: JSON.stringify(Object.values(l.sessions)[0]?.errors ?? l.replies[0]?.json ?? null), node: '' })
  l.replies.flat().forEach((a, i) => { const x = a.text ?? '', y = n.replies.flat()[i].text ?? ''; if (diffs.some((d) => d.what === `ردّ ${i} body-html`)) { let k = 0; while (x[k] === y[k] && k < x.length) k++; diffs.push({ what: 'موضع', laravel: x.slice(k - 80, k + 160), node: y.slice(k - 80, k + 160) }) } })
  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))
  eq('LiveStamp', l.live, n.live)
  eq('probe', l.probe, n.probe)
  { const bag = (x) => (parallel ? [...(x ?? [])].map((c) => JSON.stringify(c)).sort() : x); eq('النداءات الخارجيّة', bag(l.calls), bag(n.calls)) }
  if (process.env.C9_ROWS) console.log(JSON.stringify(l.rows[process.env.C9_ROWS]))
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, wrote }
}
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  if (typeof a === 'string' && typeof b === 'string' && a.length > 260) { let i = 0; while (i < a.length && a[i] === b[i]) i++; if (i > 200) return `${path} @${i}: L=…${JSON.stringify(a.slice(i - 60, i + 200))} N=…${JSON.stringify(b.slice(i - 60, i + 200))}` }
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: L=${JSON.stringify(a)?.slice(0, 260)} N=${JSON.stringify(b)?.slice(0, 260)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 6)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
