// T11 — عدّة المقارنة للإشعارات وصندوق المحادثات: الطلب نفسه على Laravel وعلى AdonisJS من حالةٍ واحدة في القاعدة،
// ثمّ مقارنة الردّ (الحالة والترويسات والجسم) وفرق القاعدة صفًّا صفًّا (قبل/بعد) بعد استعادة الحالة بين النظامين.
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, L, N, POC } from '../t2/lib.mjs'
import { check, results, groups, finish, same, canon, jarOf, dropJar, get as pageGet, compare } from '../t5a/lib.mjs'
export { q, db, L, N, POC, check, results, groups, finish, same, canon, jarOf, dropJar, pageGet }

export const IDS = JSON.parse(readFileSync(resolve(POC, 't11/data/ids.json'), 'utf8'))
export const SECRET = process.env.META_WHATSAPP_APP_SECRET, VERIFY = process.env.META_WHATSAPP_VERIFY_TOKEN
export const OWN_SECRET = 'synthetic-b-app-secret', OWN_VERIFY = 'synthetic-b-verify-token', OWN_KEY = IDS.ownKey
export const sign = (body, secret = SECRET) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')

// جداول يمسّها هذا المسار — تُلتقط وتُستعاد كاملةً (صغيرة). cache: مفاتيح واتساب فقط. sessions مستثناة (انظر LARAVEL-DIFFERENCES: Laravel وحده يكتب الجلسة).
export const TABLES = ['whatsapp_connections', 'whatsapp_messages', 'whatsapp_chats', 'whatsapp_chat_messages', 'whatsapp_chat_attachments', 'whatsapp_chat_reads', 'whatsapp_message_prices', 'whatsapp_inbound_messages', 'whatsapp_optouts', 'jobs', 'failed_jobs', 'activity_logs', 'settings', 'instagram_data_deletions', 'instagram_events', 'instagram_connections']
const where = { cache: "(key like '%whatsapp%' or key like '%instagram%')" }

export async function snap() {
  const s = {}
  for (const t of [...TABLES, 'cache']) {
    s[t] = await q(`select * from "${t}" ${where[t] ? 'where ' + where[t] : ''} order by ${t === 'cache' ? 'key' : 'id'}`)
  }
  s.__seq = {}
  for (const t of TABLES) { const r = (await q(`select pg_get_serial_sequence('"${t}"', 'id') s`))[0]; if (r?.s) s.__seq[t] = (await q(`select last_value::bigint v, is_called from ${r.s}`))[0] }
  return s
}
export async function restore(s) {
  for (const t of [...TABLES].reverse()) await q(`delete from "${t}"`)
  await q(`delete from cache where ${where.cache}`)
  for (const t of [...TABLES, 'cache']) {
    if (!s[t].length) continue
    await q(`insert into "${t}" select * from json_populate_recordset(null::"${t}", $1::json)`, [JSON.stringify(s[t])])
  }
  for (const [t, v] of Object.entries(s.__seq)) { const r = (await q(`select pg_get_serial_sequence('"${t}"', 'id') s`))[0]; await q(`select setval('${r.s}', ${v.v}, ${v.is_called})`) }
}

const tsLike = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(\.\d+)?$/
/** فرق جدولٍ: صفوفٌ مضافة/محذوفة/معدَّلة (بأعمدتها المتغيّرة فقط). الأختام القريبة من «الآن» (±180ث) تُقنَّع «now» لأنّ النظامين لا يتطابقان بالثانية */
export function delta(a, b, win = null) {
  const out = {}
  const nowMs = Date.now()
  // نافذة الطلب الفعليّة لهذا النظام (ms): الأختام تُقنَّع إن وقعت داخلها فقط؛ بلا نافذة ⇒ السلوك القديم ±180ث من الآن
  const lo = win ? win.lo - 2000 : null, hi = win ? win.hi + 2000 : null
  const mask = (v, col) => {
    if (col === 'confirmation_code' && typeof v === 'string') return '«code»'
    if (typeof v === 'string' && tsLike.test(v)) {
      const ms = Date.parse(v.replace(' ', 'T') + 'Z') - 4 * 3600 * 1000 // Asia/Muscat = UTC+4
      return (win ? ms >= lo && ms <= hi : Math.abs(ms - nowMs) < 180000) ? '«now»' : v
    }
    return v
  }
  for (const t of Object.keys(a).filter((k) => k !== '__seq')) {
    const key = t === 'cache' ? 'key' : 'id'
    const A = new Map(a[t].map((r) => [r[key], r])), B = new Map(b[t].map((r) => [r[key], r]))
    const d = { added: [], removed: [], changed: [] }
    for (const [k, r] of B) {
      if (!A.has(k)) { d.added.push(Object.fromEntries(Object.entries(r).map(([c, v]) => [c, mask(v, c)]))); continue }
      const o = A.get(k), ch = {}
      for (const c of Object.keys(r)) { const x = o[c], y = r[c]; if (JSON.stringify(x) !== JSON.stringify(y)) ch[c] = [mask(x, c), mask(y, c)] }
      // اختلافُ ختمٍ إلى ختمٍ «الآن» كلاهما: يبقى «تغيّر» لا قيمةٌ
      if (Object.keys(ch).length) d.changed.push({ [key]: k, ...ch })
    }
    for (const [k, r] of A) if (!B.has(k)) d.removed.push(r)
    if (d.added.length || d.removed.length || d.changed.length) out[t] = d
  }
  // الصفوف المضافة: معرّفها يتبع تسلسلًا يُعاد إلى ما كان — فيتطابق؛ لكن cache.expiration يُقنَّع بنافذةٍ ±5ث
  const sec = Math.floor(nowMs / 1000)
  const near = (x, add) => win ? x - add >= Math.floor(lo / 1000) - 1 && x - add <= Math.ceil(hi / 1000) + 1 : Math.abs(x - sec - add) < 8
  const bucket = (x) => near(x, 3600) ? '«now+1h»' : near(x, 60) ? '«now+1m»' : null
  const maskRow = (r) => { const b = bucket(Number(r.expiration)); if (b) r.expiration = b; const m = /^i:(\d{10});$/.exec(String(r.value)); if (m) { const vb = bucket(Number(m[1])); if (vb) r.value = `i:${vb};` } }
  for (const r of out.cache?.added ?? []) maskRow(r)
  for (const r of out.cache?.changed ?? []) for (const c of ['expiration', 'value']) if (Array.isArray(r[c])) { const t = { expiration: 0, value: String(r[c][1]) }; if (c === 'expiration') { const b = bucket(Number(r[c][1])); if (b) r[c][1] = b } else { const m = /^i:(\d{10});$/.exec(t.value); if (m) { const vb = bucket(Number(m[1])); if (vb) r[c][1] = `i:${vb};` } } }
  return out
}

const HDRS = ['content-type', 'cache-control', 'vary', 'x-content-type-options', 'x-frame-options', 'referrer-policy']
export async function http(base, method, path, { body, headers = {} } = {}) {
  let r, text
  try { r = await fetch(base + path, { method, redirect: 'manual', headers, body, signal: AbortSignal.timeout(Number(process.env.T11_REQ_TIMEOUT_MS ?? 45000)) }); text = await r.text() } catch (e) {
    throw new Error(`REQUEST_FAILED ${method} ${base === L ? 'laravel' : 'node'} ${path}: ${e.name} ${e.message}`)
  }
  return { status: r.status, text, h: Object.fromEntries(HDRS.map((k) => [k, r.headers.get(k)])), np: r.headers.get('x-t11-not-ported'), loc: r.headers.get('location') }
}

// صفوف عدّاد الخنق تُكتب قبل المتحكّم في كلّ طلب (حتى المرفوض)، فلا تُحتسب «كتابة» عند فحص wantWrites/501؛ وتبقى داخل مقارنة الفرق نفسها
const thr = (k) => /whatsapp-(inbox-(poll|reply|follow-up)|order-resend)|instagram-meta/.test(k)
export function stripThr(d) {
  const rest = { ...d }
  if (rest.cache) { const c = { ...rest.cache, added: rest.cache.added.filter((r) => !thr(r.key)), changed: rest.cache.changed.filter((r) => !thr(r.key)) }; if (c.added.length || c.removed.length || c.changed.length) rest.cache = c; else delete rest.cache }
  return rest
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
/**
 * يقارن حالةً واحدة: fn(base) يُنفّذ الطلب (أو سلسلةً) ويعيد ردًّا؛ تُلتقط القاعدة قبل وبعد لكلّ نظام وتُستعاد بينهما.
 * opts.may501: يُقبل ردّ 501 من Node (مع سببه) بلا كتابة ما دام Laravel يردّ شيئًا (يُسجَّل في مجموعة `<g>-501`).
 */
export async function both(group, name, fn, opts = {}) {
  const s0 = await snap()
  let l, n, s1, s2
  let wl, wn
  try { let t = Date.now(); l = await fn(L); wl = { lo: t, hi: Date.now() }; s1 = await snap(); await restore(s0); t = Date.now(); n = await fn(N); wn = { lo: t, hi: Date.now() }; s2 = await snap(); await restore(s0) } catch (e) {
    await restore(s0)
    if (/KILLED_BY/.test(String(e?.message))) throw e
    check(group, `${name} ⇒ EXCEPTION`, false, { error: String(e?.message ?? e).slice(0, 300) })
    return { l: { status: 0, text: '', h: {} }, n: { status: 0, text: '', h: {} }, dl: {}, dn: {} }
  }
  const dl = delta(s0, s1, wl), dn = delta(s0, s2, wn)
  if (opts.may501 && n.status === 501 && n.np) {
    const rest = stripThr(dn)
    check(`${group}-501`, `${name} ⇒ Laravel ${l.status} | Node 501: ${decodeURIComponent(n.np)}`, Object.keys(rest).length === 0, { dn })
    return { l, n, dl, dn }
  }
  const diffs = []
  if (l.status !== n.status) diffs.push({ key: 'status', l: l.status, n: n.status })
  const ct = (x) => (x.h['content-type'] ?? '')
  for (const k of HDRS) if (!(opts.skipHeaders ?? []).includes(k) && l.h[k] !== n.h[k]) diffs.push({ key: 'h:' + k, l: l.h[k], n: n.h[k] })
  if (l.text !== n.text) diffs.push({ key: 'body', l: l.text.slice(0, 200), n: n.text.slice(0, 200) })
  if (!eq(dl, dn)) diffs.push({ key: 'db', l: dl, n: dn })
  if (opts.expect !== undefined && l.status !== opts.expect) diffs.push({ key: 'expected-status', l: l.status, want: opts.expect })
  if (opts.wantWrites === true && Object.keys(stripThr(dl)).length === 0) diffs.push({ key: 'no-writes-on-laravel', note: 'الحالة تتوقّع كتابةً ولم يكتب Laravel شيئًا' })
  if (opts.wantWrites === false && Object.keys(stripThr(dl)).length !== 0) diffs.push({ key: 'unexpected-writes', dl })
  check(group, `${name} ⇒ ${l.status}`, diffs.length === 0, { diffs: diffs.slice(0, 4) })
  return { l, n, dl, dn }
}

/**
 * صفحةٌ أو JSON من جلسة مستخدم على النظامين: الردّ (t5a compare) + فرق القاعدة. opts.json يقارن الجسم نصًّا؛ opts.may501 يقبل 501 موثَّقًا بلا كتابة.
 * أخطاء HTML (403/404) تُقارَن حالةً ونوعَ محتوى فقط (صفحة خطأ Laravel إطارٌ لا بيانات).
 */
export async function pageBoth(group, name, user, path, opts = {}) {
  const jar = await jarOf(user)
  const modes = opts.modes ?? (opts.json ? [false] : [false, true])
  for (const xhr of modes) {
    const s0 = await snap()
    const hd = { ...(opts.json ? { Accept: 'application/json' } : {}), ...(opts.headers ?? {}) }
    let l, n, s1, s2, wl, wn
    try {
      let t = Date.now(); l = await pageGet(L, jar, path, { xhr, headers: hd }); wl = { lo: t, hi: Date.now() }; s1 = await snap(); await restore(s0)
      t = Date.now(); n = await pageGet(N, jar, path, { xhr, headers: hd }); wn = { lo: t, hi: Date.now() }; s2 = await snap(); await restore(s0)
    } catch (e) { await restore(s0); check(group, `${name} [${xhr ? 'XHR' : 'HTML'}] ⇒ EXCEPTION`, false, { error: `${path}: ${String(e?.message ?? e).slice(0, 300)}` }); continue }
    n.text = n.text.replaceAll(`127.0.0.1:${new URL(N).port}`, `127.0.0.1:${new URL(L).port}`)
    const dl = delta(s0, s1, wl), dn = delta(s0, s2, wn)
    const tag = `[${xhr ? 'XHR' : 'HTML'}]`
    if (opts.may501 && n.status === 501 && n.text.startsWith('T11: not ported')) { check(`${group}-501`, `${name} ${tag} ⇒ Laravel ${l.status} | Node 501: ${n.text.slice(0, 120)}`, Object.keys(dn).length === 0, { dn }); continue }
    const errPage = !opts.json && l.status >= 400 && !l.page
    const d = errPage ? (l.status === n.status ? [] : [{ key: 'status', laravel: l.status, node: n.status }]) : compare(l, n, { masks: opts.masks ?? [], json: !!opts.json })
    if (!eq(dl, dn)) d.push({ key: 'db', l: dl, n: dn })
    if (opts.expect !== undefined && l.status !== opts.expect) d.push({ key: 'expected-status', l: l.status, want: opts.expect })
    if (opts.wantWrites === true && Object.keys(stripThr(dl)).length === 0) d.push({ key: 'no-writes-on-laravel' })
    if (opts.wantWrites === false && Object.keys(stripThr(dl)).length !== 0) d.push({ key: 'unexpected-writes', dl })
    check(group, `${name} ${tag} ⇒ ${l.status}${l.location ? '→' + l.location : ''}`, d.length === 0, { diffs: d.slice(0, 5) })
  }
}
