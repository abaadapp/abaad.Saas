// C10 — سيناريو على مستوى الكعكة: زائرٌ بلا جلسة يمرّ بخطواته على Laravel ثمّ على Node من لقطةٍ واحدة، ويُقارَن بايتًا ببايت بعد تسمية ما لا يثبت
// (المعرّفات والرموز تُسمّى بترتيب ظهورها: «r40#1»…): الردّ، وكلُّ كعكةٍ بخصائصها وقيمتها بعد الفكّ، وصفُّ الجلسة نصًّا، وكلُّ جدول، والكاش، والبريد.
import { createHmac } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { compareResponses, fetchPage, gaps, hostUnify, L, N, POC, q } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import * as state from '../auto/state.mjs'
import { mails } from './sink.mjs'
const { decryptLaravelCookie, encryptLaravelCookie } = await import('../server/app/t4/laravel_cookie.ts')
export const ENV = Object.fromEntries(readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').split('\n').map((l) => /^([A-Z_0-9]+)=(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].replace(/^"(.*)"$/, '$1')]))
const KEY = Buffer.from(ENV.APP_KEY.replace('base64:', ''), 'base64')
export const K = JSON.parse(readFileSync(resolve(POC, 't4/data/constants.json'), 'utf8'))
export const PASSWORD = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
export const SID = K.SESSION_COOKIE, REMEMBER = K.REMEMBER_COOKIE
export const encrypt = (name, value) => encryptLaravelCookie(name, value, KEY)
export const supportFingerprint = (id, token) => createHmac('sha256', ENV.APP_KEY).update(`${id}|${token ?? ''}`).digest('hex')

export class Client {
  c = {}; set = []
  ck = () => Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join('; ')
  open = (name) => (this.c[name] ? decryptLaravelCookie(name, this.c[name], KEY) : null)
  take(res) {
    this.set = []
    for (const line of res.setCookie ?? []) {
      const [pair, ...attrs] = line.split('; '); const i = pair.indexOf('='); const name = pair.slice(0, i), raw = pair.slice(i + 1)
      const life = Number(/Max-Age=(-?\d+)/i.exec(line)?.[1] ?? NaN)
      this.set.push({ name, value: decryptLaravelCookie(name, raw, KEY), attrs: attrs.map((a) => (/^expires=/i.test(a) ? 'expires' : /^max-age/i.test(a) ? `max-age≈${Math.round(life / 60) * 60}` : a.toLowerCase())) })
      if (life <= 0) delete this.c[name]; else this.c[name] = raw
    }
  }
}
async function send(base, client, step) {
  const headers = { 'User-Agent': 'c10-runner/1.0 تجربة', Referer: step.referer === null ? undefined : L + (step.referer ?? '/login'), ...step.headers }
  const write = (step.method ?? 'GET') !== 'GET'
  if (write && step.csrf !== false && client.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(client.c['XSRF-TOKEN'])
  let body
  if (step.form) { body = new URLSearchParams(step.form).toString(); headers['Content-Type'] = 'application/x-www-form-urlencoded' }
  else if (step.json) { body = JSON.stringify(step.json); headers['Content-Type'] = 'application/json' }
  else if (step.multipart) { body = new FormData(); for (const [k, v] of step.multipart) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  for (const k of Object.keys(headers)) if (headers[k] === undefined) delete headers[k]
  headers['User-Agent'] = Buffer.from(headers['User-Agent']).toString('latin1')
  const real = globalThis.fetch; let setCookie = []
  globalThis.fetch = async (u, o) => { const r = await real(u, o); if (String(u).startsWith(base + step.path)) setCookie = r.headers.getSetCookie(); return r }
  try {
    const r = await fetchPage(base, Object.keys(client.c).length ? client : null, step.path, { xhr: step.xhr ?? false, method: step.method ?? 'GET', body, headers })
    return { ...r, setCookie }
  } finally { globalThis.fetch = real }
}
/** يُسمّي ما يتبدّل بين تشغيلين، بترتيب ظهوره. ‎`now`‎ ساعةُ الطيّ: وقتٌ على حدّ دقيقتين يُطوى على جهتيه إن اختلفت الساعتان، ولو تطابقت القيمتان حرفًا */
export function namer(now = Date.now()) {
  const seen = new Map(), counts = {}
  const name = (kind, v) => { if (!seen.has(v)) { counts[kind] = (counts[kind] ?? 0) + 1; seen.set(v, `«${kind}#${counts[kind]}»`) } return seen.get(v) }
  return (s) => hostUnify(s.replaceAll('127.0.0.1:' + new URL(N).port, '127.0.0.1:' + new URL(L).port))
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, (v) => name('uuid', v)).replace(/\b\d{4}-\d\d-\d\d-\d{6}\b/g, '«stamp»').replace(/"owner": "[\w-]{16}"/g, '"owner": "«owner»"')
    .replace(/(recovery:door:)[0-9a-f]{64}/g, '$1«door»') // أبوابٌ تنتهي في الثانية نفسها لا ترتيبَ بينها
    .replace(/\$2[aby]\$(\d\d)\$[./A-Za-z0-9]{53}/g, '«bcrypt$1»')
    .replace(/(?<![A-Za-z0-9])(?:[0-9a-f]{64}|[A-Za-z0-9]{60}|[A-Za-z0-9]{48}|[A-Za-z0-9]{40})(?![A-Za-z0-9])/g, (v) => (/^(login_web|remember_web)/.test(v) || /^(.)\1+$/.test(v) || // ما كتبه السيناريو بيده يبقى كما هو: يُرى أبقي أم تبدّل
       v === K.LOGIN_KEY.slice(10) ? v : name(`r${v.length}`, v)))
    .replace(/(?<=letter-spacing:10px[^>]*>)\d{6}/g, '«otp»')
    .replace(/\b1[789]\d{17}\b/g, (v) => name('stamp', v))
    .replace(/\b\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d+)?/g, (v) => { const d = Math.round((Date.parse(v.replace(' ', 'T') + '+04:00') - now) / 60000); return Math.abs(d) < 60 * 24 * 3 ? `«now${d >= 0 ? '+' : ''}${Math.round(d / 2) * 2}m»` : v })
    .replace(/(?<!support-reply-\d{1,6}-)\b1[789]\d{8}\b/g, (v) => { const d = Number(v) - now / 1000; return Math.abs(d) < 4e8 ? `«unix${d >= 0 ? '+' : ''}${Math.round(d / 60)}m»` : v })
    .replace(/\b2[01]\d{8}\b/g, '«forever»')
    .replace(/(بعد |after |in |انتظر |Wait )\d+( ثانية| ثوانٍ| second)/gi, '$1«n»$2')
    .replace(/((?:\\+u0638\\+u0631|Wait) )\d+( (?:\\+u062b|second))/g, '$1«n»$2')
    .replace(/((?:\\+u062f|after|in) )\d+( (?:\\+u062b|second))/g, '$1«n»$2')
}
/** حقولُ التتبّع التي يضيفها APP_DEBUG إلى خطأ JSON — لا وجودَ لها في الإنتاج */
const plain = (j) => { if (j && typeof j === 'object' && 'trace' in j && 'exception' in j) { const { exception, file, line, trace, ...rest } = j; return rest } if (j && typeof j.at === 'string' && 'midnight' in j) return { ...j, at: '«h:i:s»' }; return j }
const live = (v) => v.replace(/s:19:\\?"\d{19}\\?"/g, '«stamp»')
async function delta(base) {
  const d = await state.deltaOf(base, await state.dumpState(['migrations']))
  // كنسُ الجلسات المنتهية عند Laravel قرعةٌ (2 من كلّ 100 طلب) وNode لا يكنس: المنتهي لا يُعدّ في الجانبين
  const dead = (r) => r && Number(r.last_activity) < Date.now() / 1000 - 7200
  if (d.sessions) d.sessions = { inserted: d.sessions.inserted.filter((r) => !dead(r)), updated: d.sessions.updated.filter((u) => !dead(u.after)), deleted: d.sessions.deleted.filter((r) => !dead(r)) }
  const out = {}
  // ذاكرتان لا أثرَ لهما في الجواب: الجرس (bell-feed) يكتبه رسمُ `notifications` المشتركة (known-gaps)، وأوّلُ سنةٍ فيها بيع (period-first-year) يحسبها C2 كلَّ مرّة
  const masked = (r) => JSON.stringify({ ...r, id: 0, payload: r.payload && Buffer.from(r.payload, 'base64').toString('utf8').replace(/[A-Za-z0-9]{40}/g, '') })
  const order = (t, rows) => rows.sort((a, b) => (typeof a.id === 'number' ? a.id - b.id : masked(a) < masked(b) ? -1 : 1))
  // أبوابُ الاستعادة مفاتيحُها بصماتُ رموزٍ عشوائيّة: تُرتَّب بنوعها ووقتها لا ببصمتها
  const door = (r) => r.key.replace(/(recovery:\w+):[0-9a-f]{64}(.*)/, (_, k, turn) => `${k}${turn}:${r.expiration}`)
  const mine = (t, rows) => (t === 'cache' ? rows.filter((r) => !/bell-feed:|period-first-year:/.test(r.key)).sort((a, b) => (door(a) < door(b) ? -1 : 1)) : order(t, rows))
  for (const t of Object.keys(d).sort()) out[t] = { inserted: mine(t, d[t].inserted), updated: d[t].updated.map((u) => Object.fromEntries(Object.keys(u.after).filter((k) => JSON.stringify(u.after[k]) !== JSON.stringify(u.before[k])).map((k) => [k, u.after[k]]).concat([['·key', u.key]]))).sort((a, b) => (String(a['·key']) < String(b['·key']) ? -1 : 1)), deleted: d[t].deleted.map((r) => r.id ?? r.key ?? r) }
  for (const t of Object.keys(out)) if (!Object.values(out[t]).some((x) => x.length)) delete out[t]
  return out
}
const openRows = (t, rows) => rows.map((r) => (t === 'sessions' && r.payload ? { ...r, payload: Buffer.from(r.payload, 'base64').toString('utf8') } : r))
/** ‎--mix=0|1‎: جهةُ Node تصير تناوبًا بين النظامين (الزوجيُّ من الطلبات على Laravel والفرديُّ على Node، أو العكس) على الكعكات والصفوف نفسها */
const MIX = process.argv.find((a) => a.startsWith('--mix='))?.slice(6)
const DISK = resolve(POC, 'laravel-ref/storage/app/private/backups')
/** ما على قرص النسخ: اسمُه بلا وقته، ومحتواه بعد فكّ ضغطه */
const onDisk = () => (existsSync(DISK) ? readdirSync(DISK, { recursive: true }).filter((f) => /\.(json|gz)$/.test(f)).sort().map((f) => { const b = readFileSync(resolve(DISK, f)); return { name: f, size: b.length, text: (f.endsWith('.gz') ? gunzipSync(b) : b).toString('utf8') } }) : [])
/** نسختا المتجر من النظامين حرفًا بحرف، بعد طيّ لحظة التصدير */
let during = [0, 0]
const ownStamps = (t) => t.replace(/\b\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\b/g, (v) => { const at = Date.parse(v.replace(' ', 'T') + '+04:00'); return at >= during[0] - 1500 && at <= during[1] + 1500 ? '«now»' : v })
const plainBackup = (t) => recent(t).replace(/\b\d{4}-\d\d-\d\d-\d{6}\b/g, '«stamp»').replace(/("exported_at": ?")[^"]+/, '$1«now»')
/** ختمٌ كتبه السيناريو نفسُه (آخرُ عشر دقائق بتوقيت مسقط): وقتُ كلِّ جهةٍ لها؛ وما كان أقدمَ يُقارَن حرفًا */
const ownStamps = (t) => t.replace(/"(\w+_at)":"(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)"/g, (m, k, d, h) => { const ago = Date.now() - Date.parse(`${d}T${h}+04:00`); return ago > -2000 && ago < 600000 ? `"${k}":"«الآن»"` : m })
function firstGap(a, b) { [a, b] = [ownStamps(plainBackup(a)), ownStamps(plainBackup(b))]; if (a === b) return null; let i = 0; while (a[i] === b[i]) i++; return [a.slice(Math.max(0, i - 160), i + 120), b.slice(Math.max(0, i - 40), i + 120)] }
/**
 * جلسةٌ منتهيةٌ عند Laravel: قرعةُ الكنس (2 من 100) تحذف صفَّها في الطلب نفسه الذي عدّه «موجودًا»، فيُكتب بـUPDATE على لا شيء وتضيع الجلسةُ الجديدة (LARAVEL-DIFFERENCES C10-8).
 * ‎`def.aged`‎: تُكشف القرعةُ بعينها — كعكةٌ حيّةٌ بلا صفّ بعد طلبٍ خدمه Laravel — فتُعاد الجهةُ وتُقال؛ وما ضاع كلَّ مرّةٍ يبقى فرقًا.
 */
async function side(base, def) {
  for (let left = def.aged && (base === L || MIX !== undefined) ? 5 : 0; ; left--) {
    const r = await once(base, def)
    if (left <= 0 || (await q('select 1 from sessions where id = $1', [r.seen.client.open(SID)])).length) return r
    console.log(`# قرعةُ كنس الجلسات في Laravel أصابت «${def.name}»: تُعاد الجهة`)
  }
}
async function once(base, def) {
  if (def.disk) rmSync(DISK, { recursive: true, force: true })
  await state.restoreBaseline(); mails.length = 0
  const client = new Client(), others = {}, replies = [], cookies = []
  const at = base === L ? 'laravel' : 'node'
  const ctx = { client, base, at, q, others }
  for (const sql of [def.before ?? []].flat()) await q(sql)
  const before = await state.dumpState(['migrations'])
  let turn = 0
  for (const raw of def.steps) {
    const step = typeof raw === 'function' ? await raw(ctx) : raw
    if (!step) continue
    if (step.sql) { await q(step.sql, step.params ?? []); continue }
    if (step.cookies) { for (const [k, v] of Object.entries(step.cookies)) v === null ? delete client.c[k] : (client.c[k] = v); continue }
    if (step.parallel) {
      // مجموعةُ الردود لا ترتيبُها؛ والحالةُ النهائيّة هي الحكم
      const got = await Promise.all(step.parallel.map((x) => send(base, client, x)))
      replies.push(...got.sort((x, y) => (x.status - y.status) || String(x.location).localeCompare(String(y.location)))); continue
    }
    const who = step.client ? (others[step.client] ??= new Client()) : client
    const mixed = MIX !== undefined && base === N ? (turn++ % 2 === Number(MIX) ? L : N) : base
    const res = await send(step.on ? { laravel: L, node: N }[step.on] : mixed, who, step)
    who.take(res); cookies.push(who.set); replies.push(res)
    // البحثُ والإرسالُ يقعان في Node بعد الردّ (وخادمُ المرجع لا يُنهي الاتّصال قبل أن يفرغ): يُنتظران قبل الخطوة التالية
    if (step.method === 'POST' && /^\/(recovery\/(start|resend)|forgot-password)$/.test(step.path)) await settled(mixed === N && !step.on)
    if (step.keep) ctx[step.keep] = res
  }
  await new Promise((r) => setTimeout(r, 30)) // ختمُ التغيّر بعد الردّ
  const broken = def.invariant ? await def.invariant({ q, replies }) : null
  const files = def.disk ? onDisk() : []
  const d = await delta(before), kept = state.raw()
  for (const t of Object.keys(d)) { d[t].inserted = openRows(t, d[t].inserted); d[t].updated = openRows(t, d[t].updated) }
  const sent = mails.map((m) => ({ ...m }))
  const at_ = Date.now(), raw = JSON.stringify({ cookies, replies: replies.map((r) => ({ status: r.status, location: r.location })), db: d, mails: sent }, null, 1)
  const record = (phase) => live(namer(at_ - phase)(raw))
  return { files, broken, replies, record, raw: kept, seen: { d, sent, client } }
}
/** ينتظر حتى يهدأ عملُ ما بعد الردّ: لا جملةَ جاريةً في القاعدة ولا جديدَ في البريد طوال 400 ميلّي */
async function settled(node) {
  if (!node) return
  const seen = async () => JSON.stringify([mails.length, await q("select (select max(id) from activity_logs) a, (select max(id) from password_recovery_otps) o, (select string_agg(token, ',') from password_reset_tokens) t").catch(() => [])])
  for (let last = '', same = 0; same < 4; ) { await new Promise((r) => setTimeout(r, 150)); const now = await seen(); same = now === last ? same + 1 : 0; last = now }
}
let warm = false
export async function run(def) {
  if (!warm) { warm = true; await fetchPage(L, null, '/login', { xhr: true }) } // إصدارُ الأصول يُقرأ مرّةً قبل اللقطة
  const l = await side(L, def), n = await side(N, def), gp = gaps(), diffs = []
  during = [l.raw.clock[0], n.raw.clock[1]]
  const clock = Date.now()
  l.replies.forEach((r, i) => {
    const norm = (x) => { const f = namer(clock); return { ...x, location: x.location && f(x.location), page: x.page && JSON.parse(f(JSON.stringify(x.page))), json: x.json && plain(JSON.parse(f(JSON.stringify(x.json)))), text: f(x.text) } }
    const c = compareResponses(norm(r), norm(n.replies[i]), gp, { noGaps: def.guest !== false && !r.page?.props?.auth?.user })
    // صفحةُ 500 عند المرجع صفحةُ تتبّع (APP_DEBUG=true): تُقارَن الحالةُ والآثار لا نصُّها
    const crashed = r.status === 500 && n.replies[i].status === 500
    for (const d of c.diffs) if (!(crashed && /body-html|^\$/.test(d.path))) diffs.push({ step: i, ...d })
  })
  // الجهتان تُقاسان بعد ثوانٍ إحداهما من الأخرى، فوقتٌ واحدٌ قد يقع على جهتَي حدّ الطيّ: يكفي أن يتطابق السجلّان في طورٍ من أربعة
  // ‎`def.foreign`‎: صفحةُ عاملٍ آخر تُقرأ لخاصّيّةٍ من هنا — يُقارَن ردُّها كلُّه، وطبقةُ جلستها لصاحبها
  if (!def.foreign && [0, 30000, 60000, 90000].every((p) => l.record(p) !== n.record(p))) {
    const a = l.record(0).split('\n'), b = n.record(0).split('\n'); let shown = 0
    for (let i = 0; i < Math.max(a.length, b.length) && shown < 6; i++) if (a[i] !== b[i]) { diffs.push({ path: `record:${i}`, laravel: a.slice(Math.max(0, i - 2), i + 1).join('⏎').slice(-500), node: (b[i] ?? '').slice(0, 500) }); shown++ }
  }
  for (const d of gate(l.raw, n.raw, { parallel: def.steps.some((s) => s?.parallel), def, ignore: def.ignore, without: ['sessions', 'cache', 'cache_locks'] })) diffs.push({ path: d.what, laravel: d.laravel, node: d.node })
  if (def.disk) {
    // نسخٌ متتابعة: الثانيةُ الواحدة تجمع نسختين في ملفٍّ واحد، فعددُ الملفّات صدفةُ توقيت؛ والأخيرةُ تحمل أثرَ ما قبلها كلَّه
    if (def.disk === 'last') for (const x of [l, n]) x.files = x.files.slice(-1)
    const names = (x) => [...new Set(x.files.map((f) => plainBackup(f.name)))].join(' ')
    if (names(l) !== names(n)) diffs.push({ path: 'disk', laravel: names(l), node: names(n) })
    else if (l.files.length === n.files.length) l.files.forEach((f, i) => { const g = firstGap(f.text, n.files[i].text); if (g) diffs.push({ path: `disk:${plainBackup(f.name)}`, laravel: g[0], node: g[1] }) })
    // جسمُ ‎.gz‎ هو ملفُّ القرص نفسُه؛ وبايتاتُ الضغط تختلف بين مكتبتَي zlib فلا تُقارَن
    for (const x of [l, n]) x.replies.forEach((r, i) => { if (r.ctype === 'application/gzip' && !x.files.some((f) => f.size === r.bytes)) diffs.push({ step: i, path: 'gz-bytes', laravel: x === l ? 'L' : '', node: x === n ? 'N' : '' }) })
    for (let i = diffs.length - 1; i >= 0; i--) if (diffs[i].path === 'body-html' && l.replies[diffs[i].step].ctype === 'application/gzip') diffs.splice(i, 1)
    l.replies.forEach((r, i) => { if (/attachment/.test(r.headers['content-disposition'] ?? '') && r.ctype === 'application/json') { const g = firstGap(r.text, n.replies[i].text); if (g) diffs.push({ step: i, path: 'text', laravel: g[0], node: g[1] }) } })
  }
  // سباقٌ لا يُحسم ترتيبُه: لا تُقارَن الحالتان، بل يُسأل كلُّ نظامٍ عن الثابت نفسِه
  // عمرُ إشعارٍ بالثواني في الجهتين: Node سُئل بعد Laravel بثوانٍ. وما بلغ الدقيقةَ يُعيده world.mjs ولا يُقبل
  const secs = (v) => /^"?(الآن|منذ (ثانية|ثانيتين|\d+ (ثانية|ثوان|ثواني))|just now|\d+ seconds? ago)"?$/.test(String(v))
  for (let i = diffs.length - 1; i >= 0; i--) if (/\.notifications\.items\[\d+\]\.time$/.test(diffs[i].path) && secs(diffs[i].laravel) && secs(diffs[i].node)) diffs.splice(i, 1)
  if (def.invariant) diffs.splice(0, diffs.length, ...[['laravel', l], ['node', n]].filter(([, x]) => x.broken).map(([k, x]) => ({ path: 'invariant', laravel: k, node: x.broken })))
  const expect = def.expect?.({ laravel: l, node: n }) ?? null
  if (expect) diffs.push({ path: 'expect', laravel: expect, node: '' })
  return { name: def.name, diffs, status: l.replies.map((r) => r.status), l, n }
}
