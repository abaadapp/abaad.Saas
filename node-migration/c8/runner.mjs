// C8 — نسخةُ مشغّل C4 (c4/runner.mjs) وفيها ترتيبُ الصفوف بمفتاحها: ترتيبُها على القرص ليس سلوكًا.
// سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، وما يسأله `probe`.
import { again } from '../auto/again.mjs'
import { canon, compareResponses, gaps } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { request } from 'node:http'
import { inflateRawSync } from 'node:zlib'
import { actor, fetchPage, L, N, openCookie, patch, payload, q, state } from './world.mjs'
const NOISE = gaps().db_noise.map((x) => x.table), gp = gaps()
let base = null
const SECONDS = /ثانية|ثواني|ثانيتين|second/ // «منذ 5 ثوانٍ» تتبدّل بين تشغيل النظامين
const SECRET = { token: (v) => (/^[A-Za-z0-9]{22}$/.test(v) ? '«رمز»' : v), password: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), remember_token: (v) => (/^\w{60}$/.test(v) ? '«token»' : v), token_hash: (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hash»' : v) }
/** رمزُ رأي الزبون عشوائيّ (Str::random 22): يُقارَن شكلُه، والثابتُ في البذور يبقى حرفيًّا */
const FIXED_TOKEN = 'AbCdEfGhIjKlMnOpQrStUv'
for (const k of ['token_hash', 'phone_hash_', 'nonce']) SECRET[k] = (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hex»' : v)
// مهمّةُ الطابور: معرّفُها عشوائيّ وساعتُها ثوانٍ
SECRET.payload = (v) => v.replace(/"uuid":"[0-9a-f-]{36}"/, '"uuid":"«uuid»"').replace(/"createdAt":\d+/, '"createdAt":«now»')
SECRET.review_token = (v) => (v === FIXED_TOKEN ? v : /^[A-Za-z0-9]{22}$/.test(v) ? '«review»' : v)
const maskReview = (s) => s.replace(/(%2F)([A-Za-z0-9]{22})(?![A-Za-z0-9%])/g, (m, a, t) => (t === FIXED_TOKEN ? m : a + '«review»'))
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, ['available_at', 'created_at'].includes(k) && typeof v === 'number' && Math.abs(v * 1000 - now) < 60000 ? '«now»' : typeof v !== 'string' ? v : SECRET[k] ? SECRET[k](v) : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v) && Math.abs(Date.parse(v + '+04:00') - now) < 60000 ? '«now»' : k === 'expires_at' && Math.abs(Date.parse(v + '+04:00') - now - 90 * 86400e3) < 60000 ? '«+90d»' : k === 'snapshot' ? v.replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, (t) => (Math.abs(Date.parse(t.replace(' ', 'T') + '+04:00') - now) < 60000 ? '«now»' : t)) : v]))
const byId = (a, b) => (a.id ?? 0) - (b.id ?? 0)
/** صفوفُ جداولَ بعينها من مخطّط: القاعدةُ كلُّها تُقارَن بتجزئتها، ولا يُقرأ إلّا ما تبدّل */
async function rowsOf(schema, tables) {
  if (!tables.length) return {}
  const found = await q(tables.map((t) => `select '${t}'::text t, coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) rows from ${schema}."${t}" x`).join(' union all '))
  return Object.fromEntries(found.map((r) => [r.t, r.rows]))
}
let pristine = null
/** حالُ البدء: لقطةُ الأساس، وما بدّله `before` بعدها */
async function mark(def) {
  pristine ??= await state.tableHashes()
  if (!def.before) return { hashes: pristine, kept: {} }
  const hashes = await state.tableHashes()
  return { hashes, kept: await rowsOf('public', Object.keys(hashes).filter((t) => hashes[t] !== pristine[t] && !NOISE.includes(t))) }
}
async function delta() {
  const now = Date.now(), out = {}, hashes = await state.tableHashes()
  const changed = Object.keys(hashes).filter((t) => hashes[t] !== base.hashes[t] && !NOISE.includes(t))
  const before = { ...(await rowsOf('fnd_base', changed.filter((t) => !base.kept[t]))), ...base.kept }
  for (const [t, d] of Object.entries(await state.deltaOf(before, await rowsOf('public', changed)))) out[t] = { inserted: d.inserted.toSorted(byId).map((r) => stable(r, now)), updated: d.updated.toSorted((a, b) => byId(a.after, b.after)).map((u) => ({ before: u.before, after: { ...u.after, ...stable(Object.fromEntries(Object.entries(u.after).filter(([k, v]) => v !== u.before[k])), now) } })), deleted: d.deleted.toSorted(byId) }
  return out
}
/** ما بقي في الجلسة بعد الطلب: الوميضُ والمحفوظ، بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest.issued_password) rest.issued_password = /^[a-zA-Z2-9]{10}$/.test(rest.issued_password) ? '«password»' : rest.issued_password
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(maskReview(canon(rest))) // ترتيبُ مفاتيح الجلسة لا معنى له
}
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
/** ما يحقّ له أن يختلف في صفحةٍ: رمزُ CSRF ورمزُ الصفحة ومنفذُ الخادم وساعةُ القراءة */
const plain = (t) => t.replaceAll(new URL(L).host, '«host»').replaceAll(new URL(N).host, '«host»').replace(/(csrf-token" content="|name="_token" value=")[^"]+/g, '$1«t»').replace(/nonce="[^"]+"/g, 'nonce="«n»"').replace(/\b\d\d:\d\d:\d\d\b/g, '«now»')
/** طلبٌ على نطاق بوّابة العملاء: ومن الردّ كعكةُ الجهاز وترويساتُه الأمنيّة */
async function portal(baseUrl, step, jar, headers, body) {
  delete headers.Referer
  const { status, headers: h, text } = await new Promise((done, fail) => {
    const r = request(baseUrl + step.path, { method: step.method, headers: { ...headers, Host: step.host, Cookie: jar.ck() } }, (res) => { const b = []; res.on('data', (x) => b.push(x)).on('end', () => done({ status: res.statusCode, headers: res.headers, text: Buffer.concat(b).toString('utf8') })) })
    r.on('error', fail); r.end(body)
  })
  let json = null; try { json = JSON.parse(text) } catch { /* ليس JSON */ }
  if (json?.trace) for (const k of ['exception', 'file', 'line', 'trace']) delete json[k] // وضعُ التصحيح
  if (json?.updated) json.updated = /^\d\d:\d\d:\d\d$/.test(json.updated) ? '«now»' : json.updated
  if (json?.wait) json.wait = json.wait > 0
  // كلُّ كعكة: الجهازُ والجلسةُ ورمزُها، بصفاتها؛ وقيمتُها تُفكّ ويُقنَّع العشوائيُّ منها
  const cookies = (h['set-cookie'] ?? []).map((x) => { const [pair, ...rest] = x.split('; '), i = pair.indexOf('='), v = openCookie(pair.slice(0, i), pair.slice(i + 1)); return [pair.slice(0, i), /^([0-9a-f]{64}|[A-Za-z0-9]{40})$/.test(v ?? '') ? '«token»' : v, ...rest.map((a) => (/^expires=/i.test(a) ? (Date.parse(a.slice(8)) < Date.now() ? 'past' : 'future') : a.toLowerCase().replace(/^max-age=(7775|31535|7)(999|199)$/, (m, a, b) => ({ 7775999: 'max-age=7776000', 31535999: 'max-age=31536000', 7199: 'max-age=7200' })[a + b] ?? m))).toSorted()] }).toSorted((a, b) => (a[0] < b[0] ? -1 : 1))
  const secure = Object.fromEntries(['x-content-type-options', 'referrer-policy', 'x-frame-options', 'strict-transport-security', 'vary', 'link', 'content-type', 'pragma', 'x-ratelimit-limit', 'x-ratelimit-remaining'].map((k) => [k, h[k] ?? null])), waits = [Number(h['retry-after'] ?? 0) > 0, Number(h['x-ratelimit-reset'] ?? 0) > 0]
  return { status, location: h.location ?? null, headers: { 'content-type': h['content-type'] ?? '' }, text: json ? '' : plain(text), bytes: text.length, page: null, json: null, portal: { html: json ? null : plain(text), body: json, cookies, secure, waits, robots: h['x-robots-tag'], /* 404 لعنوانٍ لا مسارَ له يردّه الإطارُ لا البوّابة (C9)، وهو بلا هذه الترويسة */ cache: status === 404 && !h['x-robots-tag'] ? null : h['cache-control']?.split(', ').toSorted().join(), csp: h['content-security-policy']?.replace(/nonce-\w+/, 'nonce') } }
}
/** ملفُّ Excel: أجزاؤه كلُّها بنصّها — الحاويةُ (الضغط) ليست سلوكًا، وساعةُ إنشائه تُقنَّع */
function partsOf(b) {
  const out = {}; let at = b.readUInt32LE(b.lastIndexOf('PK\x05\x06', undefined, 'latin1') + 16)
  while (b.readUInt32LE(at) === 0x02014b50) {
    const [method, size, name, extra, note, from] = [b.readUInt16LE(at + 10), b.readUInt32LE(at + 20), b.readUInt16LE(at + 28), b.readUInt16LE(at + 30), b.readUInt16LE(at + 32), b.readUInt32LE(at + 42)]
    const start = from + 30 + b.readUInt16LE(from + 26) + b.readUInt16LE(from + 28), raw = b.subarray(start, start + size)
    out[b.toString('utf8', at + 46, at + 46 + name)] = (method ? inflateRawSync(raw) : raw).toString('utf8').replace(/(<dcterms:\w+ [^>]*>)\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/g, '$1«now»')
    at += 46 + name + extra + note
  }
  return out
}
async function download(baseUrl, step, jar, headers) {
  const r = await fetch(baseUrl + step.path, { redirect: 'manual', headers: { ...headers, ...(jar ? { Cookie: jar.ck() } : {}) } }), body = Buffer.from(await r.arrayBuffer()), h = r.headers
  const token = h.getSetCookie().filter((x) => x.startsWith('download_token=')).map((x) => x.toLowerCase().split('; ').filter((a) => !a.startsWith('expires=')).toSorted())
  const isBook = body.toString('latin1', 0, 2) === 'PK'
  return { status: r.status, location: h.get('location') && new URL(h.get('location')).pathname, headers: { 'content-type': h.get('content-type') ?? '' }, text: isBook || r.status === 500 ? '' : body.toString('utf8').replaceAll(baseUrl, L), bytes: 0, page: null, json: null, portal: { name: h.get('content-disposition'), secure: ['x-content-type-options', 'referrer-policy', 'x-frame-options', 'strict-transport-security'].map((k) => h.get(k)), token, parts: isBook ? partsOf(body) : null } }
}
async function send(baseUrl, step, dflt) {
  if (step.wait) await new Promise((r) => setTimeout(r, step.wait)) // إزاحةٌ بين متزامنين (c8/deadlocks.mjs)
  const jar = step.as === null ? null : await actor(step.as ?? dflt)
  const headers = { Referer: L + (step.from ?? '/admin/dashboard'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  let body = step.body
  if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  if (step.file) return download(baseUrl, step, jar, headers)
  if (step.host) return portal(baseUrl, step, jar, headers, body)
  return fetchPage(baseUrl, jar, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
export async function side(baseUrl, def) {
  // مفتاحٌ لا يعرفه العالم يصنع رابطًا يردّه النظامان 404 معًا: نجاحٌ لا يُثبت شيئًا
  if (/undefined|NaN/.test(JSON.stringify(def.steps) + (def.before ?? ''))) throw new Error(`مفتاحٌ مجهول في سيناريو «${def.name}»`)
  await state.restoreBaseline()
  pristine ??= await state.tableHashes() // قبل ‎before‎: وإلّا حُسبت تهيئةُ أوّل سيناريو كتابةً
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  base = await mark(def)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  for (const step of def.steps) {
    if (step.sql) for (const s of [step.sql].flat()) await q(s) // ضبطٌ بين خطوتين (سياسةٌ تُطفأ)
    // ‎around‎: دالّةٌ تُطلق الطلبَ وفي يدها قفل (c8/deadlocks.mjs)
    replies.push(step.around ? await step.around(() => send(baseUrl, step, def.as)) : step.parallel ? await Promise.all(step.parallel.map((s) => send(baseUrl, s, def.as))) : await send(baseUrl, step, def.as))
  }
  const sessions = {}
  for (const who of new Set(def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  return { replies, sessions, rows: await delta(), raw: state.raw(), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null }
}
const VOLATILE = /^(id|.*_id)$/
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها */
export const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).sort()]))]))
/**
 * ج٨-٧ (فرقٌ مقصود): ردُّ ‎429‎ — و‎419‎ في بوّابة العميل — بلا ترويسات أمانٍ في Laravel، وهي في Node دائمًا. فحيث غابت عند Laravel **يجب** أن تكون عند Node بقيمتها، ويسقط ما نقص؛
 * وما لم يغب عنده يُقارَن كالعادة. تُردّ أسماءُ ما نقص.
 */
const SAFE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN' }
export function harden(a, b) {
  const owed = a.status === 429 || (a.status === 419 && a.portal?.secure && !Array.isArray(a.portal.secure))
  // وعنوانٌ لا مسارَ له (404 من الإطار قبل كلّ وسيط) كذلك: بلا الثلاث معًا في Laravel، وبها في Node
  const bare = (s) => s && !Array.isArray(s), unrouted = a.status === 404 && bare(a.portal?.secure) && bare(b.portal?.secure) && b.portal.secure['x-content-type-options'] && Object.keys(SAFE).every((k) => !a.portal.secure[k])
  // وزائرٌ يُردّ إلى الدخول عن ملفّ (ج٤-٩، قرارُ المالك): بلا الثلاث في Laravel، وبها كلِّها في Node
  if (a.status === 302 && b.status === 302 && a.location === '/' && b.location === '/' && Array.isArray(a.portal?.secure) && a.portal.secure.every((h) => h === null)) {
    const lost = Object.entries(SAFE).filter(([, v], i) => { if (b.portal.secure[i] !== v) return true; a.portal.secure[i] = v; return false }).map(([k]) => k); return lost
  }
  if (!(owed || unrouted) || b.status !== a.status) return []
  const missing = new Set()
  for (const [l, n] of [[a.headers, b.headers], [a.portal?.secure, b.portal?.secure]]) if (l && n) for (const [k, v] of Object.entries(SAFE)) {
    if (l === a.headers && a.portal?.secure) continue // البوّابةُ تقرأ ترويساتِها في secure
    if (l[k]) continue
    if (k === 'x-frame-options' && b.portal?.csp?.includes('frame-ancestors')) continue // الصفحةُ سمّت من يؤطّرها: تُقارَن كالعادة
    if (n[k] === v) l[k] = v; else missing.add(k)
  }
  return [...missing]
}
/** «الساعة 11:56» وقتُ ما كتبه السيناريو نفسُه قبل ثانية: يقع بين النظامين حدُّ دقيقةٍ واحدة، وما عداه في النصّ حرفٌ بحرف */
const AT = /الساعة (\d\d):(\d\d)/g, nextMinute = (d) => {
  if (typeof d.laravel !== 'string' || typeof d.node !== 'string' || d.laravel.replace(AT, '⏱') !== d.node.replace(AT, '⏱')) return false
  const [x, y] = [d.laravel, d.node].map((s) => [...s.matchAll(AT)].map((m) => Number(m[1]) * 60 + Number(m[2])))
  return x.length > 0 && x.every((v, i) => { const g = (y[i] - v + 1440) % 1440; return g <= 1 })
}
/** صفحةُ فاتورةٍ كُتب مستندُها في السيناريو: رمزُ رابطها عشوائيّ (ومنه رسمُ QR)، ولحظاتُ آخر ثلاث دقائق تفترق بثانية */
const recently = (t) => t.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(\+04:00|Z)/g, (m) => (Math.abs(Date.parse(m) - Date.now()) < 180000 ? '«now»' : m)).replace(/(\/i\/|%2Fi%2F)[A-Za-z0-9]{22}/g, '$1«رمز»').replace(/(data:image\/svg\+xml;base64,)[A-Za-z0-9+/=]{400,}/g, '$1«qr»').replace(/(<svg[^>]*(?:qr|shape-rendering)[^>]*>).*?<\/svg>/gs, '$1«qr»</svg>')
const paperless = (r) => (r?.page ? { ...r, page: JSON.parse(recently(JSON.stringify(r.page))) } : r)
export const run = again(judge)
async function judge(def) {
  const l = await side(L, def), n = await side(N, def), diffs = []
  // جلسةٌ يُنهيها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) {
    const got = n.replies.map((r) => r.status), ok = got.every((x) => x === def.node) && !Object.keys(n.rows).length
    return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node: got }], statuses: l.replies.map((r) => r.status), node: got, wrote: '' }
  }
  // مستمعُ الحال مسجَّلٌ مرّتين في Laravel (ج٨-٦): الثاني يردّه المفتاحُ الفريد ويستهلك رقمًا من التسلسل. فتُقارَن رسائلُ الواتساب بترتيبها لا بأرقامها، في ما يُسمّى وحده
  if (def.gaps) for (const { rows } of [l, n]) { const at = new Map((rows.whatsapp_messages?.inserted ?? []).map((r, i) => [r.id, i + 1])); for (const r of rows.whatsapp_messages?.inserted ?? []) r.id = at.get(r.id); for (const r of rows.jobs?.inserted ?? []) r.payload = r.payload.replace(/(messageId\\+";i:)(\d+)/, (_, a, b) => `${a}«${at.get(Number(b))}»`) }
  const parallel = def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    let b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    eq(`clearHistory ${i}`, a.page?.clearHistory, b.page?.clearHistory)
    harden(a, b).forEach((d) => diffs.push({ what: `ردّ ${i} ${d}`, laravel: null, node: 'غائبةٌ أو بغير قيمتها' }))
    eq(`بوّابة ${i}`, a.portal, b.portal)
    for (const d of compareResponses(a, b, gp).diffs) if (!(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node)) && !nextMinute(d)) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
    if (/^(policy|stock|cod)\//.test(def.name)) [a, b] = [a, b].map(paperless)
    for (const d of compareResponses(a, b, gp).diffs) if (!(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node))) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  if (!def.anyOrder) eq('الجلسة', l.sessions, n.sessions)
  if (parallel) eq('الصفوف', loose(l.rows, def.ignore), loose(n.rows, def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))
  eq('LiveStamp', l.live, n.live)
  eq('probe', l.probe, n.probe)
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  // سيناريو يقول إنّه يبلغ جدولًا ولم يكتب فيه Laravel (زيادةً، أو ‎~‎ تعديلًا، أو ‎table.column‎: زيادةً لعمودها قيمة) لا يُثبت شيئًا: يسقط ولو تطابق النظامان
  for (const t of def.must ?? []) if (!l.rows[t.replace('~', '').split('.')[0]]?.[t.startsWith('~') ? 'updated' : 'inserted']?.some((r) => !t.includes('.') || (r[t.split('.')[1]] ?? null) !== null)) diffs.push({ what: 'لم يبلغ ما يدّعيه', laravel: t, node: null })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  // ما رُفض يُسمّى في السطر: اتّفاقُ النظامين على الرفض لا يُثبت الكتابة
  const refused = Object.values(l.sessions).flatMap((s) => Object.keys(s?.errors?.default?.messages ?? {}))
  return { laravel: l, name: def.name, ok: !diffs.length, diffs, statuses, node, wrote: wrote || (refused.length ? `رُفض: ${refused}` : '') }
}
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  if (typeof a === 'string' && typeof b === 'string' && a !== b && a.length > 200) { let i = 0; while (a[i] === b[i]) i++; return `${path} @${i}: L=${JSON.stringify(a.slice(Math.max(0, i - 60), i + 160))} N=${JSON.stringify(b.slice(Math.max(0, i - 60), i + 160))}` }
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: L=${JSON.stringify(a)?.slice(0, 260)} N=${JSON.stringify(b)?.slice(0, 260)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 6)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? JSON.stringify([d.laravel, d.node]).slice(0, 1500)}`)
}
