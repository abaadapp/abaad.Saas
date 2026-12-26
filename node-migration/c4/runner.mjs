// C4 — سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، وما يسأله `probe`.
import { again } from '../auto/again.mjs'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { M, POC } from './lib.mjs'
import { canon, compareResponses, gaps, hostUnify } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { actor, db, fetchPage, L, N, patch, payload, q, state } from './world.mjs'
import { issuedShape } from '../c12/issued.mjs'
const { encryptLaravelCookie } = await M('../t4/laravel_cookie.ts')
const KEY = Buffer.from(readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=base64:(.*)$/m)[1].trim(), 'base64')
const NOISE = gaps().db_noise.map((x) => x.table), gp = gaps()
const DISK = ['covers/c4.jpg', 'logos/c4.png'].map((f) => resolve(POC, 'laravel-ref/storage/app/public', f))
const PRIVATE = resolve(POC, 'laravel-ref/storage/app/private')
let base = null
/** البريدُ إلى ‎127.0.0.1‎ وحدها (sink.mjs من C10): يعمل حين يُشغَّل الخادمان بـc4/mail.sh وتُعطى الأداةُ C4_MAIL=1 */
const MAIL = process.env.C4_MAIL === '1' ? await import('../c10/sink.mjs') : null
const inbox = MAIL ? await MAIL.sink(Number(process.env.MAIL_PORT)) : null
inbox?.unref()
const codeIn = (m) => /letter-spacing[^>]*>(\d{6})</.exec(m?.html ?? '')?.[1]
let lastCode = null
const letters = () => (MAIL?.mails.splice(0) ?? []).map((m) => ({ ...m, html: m.html.replace(codeIn(m) ?? '«»', '«code»') }))
const SECONDS = /ثانية|ثواني|ثانيتين|second/ // «منذ 5 ثوانٍ» تتبدّل بين تشغيل النظامين
const SECRET = { password: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), remember_token: (v) => (/^\w{60}$/.test(v) ? '«token»' : v), nonce: (v) => (/^[0-9a-f]{64}$/.test(v) ? '«nonce»' : v), token: (v) => (/^\w{48}$/.test(v) ? '«token»' : /^[0-9a-f]{64}$/.test(v) ? '«fingerprint»' : v), otp_hash: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), token_hash: (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hash»' : v) }
const STORED = /^(logos|covers|avatars)\/\w{40}\.(jpg|png|webp)$/ // اسمُ ملفٍّ مرفوع
/** «الآن» ما كُتب منذ بدأ هذا الجانبُ من السيناريو، لا ما قرُب من الساعة: صفُّ البذرة أقدمُ منه دائمًا فيُقارَن حرفًا، ولا يعبر أحدُ الجانبين الدقيقةَ دون الآخر */
let began = 0
const fresh = (at, now) => at >= began - 1000 && at <= now + 1000
/** لحظةُ تشغيل السياسة نصًّا في الصفّ والسجلّ */
const moment = (v, now) => v.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00/g, (t) => (fresh(Date.parse(t), now) ? '«now»' : t))
/** مهلةٌ تُحسب من لحظة الطلب: تُقارَن بمدّتها إلى أقرب نصف دقيقة */
const due = (k, v, now) => { const left = (Date.parse(v + '+04:00') - now) / 30000; return k === 'expires_at' && left > 2 && left < 240 ? `«now+${Math.round(left) / 2}m»` : null }
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v !== 'string' ? v : SECRET[k] ? SECRET[k](v) : due(k, v, now) ?? (STORED.test(v) ? v.replace(/\w{40}/, '«40»') : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v) && fresh(Date.parse(v + '+04:00'), now) ? '«now»' : moment(v, now))]))
/** ‎dumpState‎ بلا ORDER BY: موضعُ الصفّ المحدَّث على القرص يتبدّل من جانبٍ إلى آخر. يُرتَّب بمعرّفه، والمعرّفُ نفسُه يبقى مقارَنًا */
const byId = (row) => (a, b) => (row(a).id - row(b).id) || JSON.stringify(a).localeCompare(JSON.stringify(b))
async function delta() {
  const now = Date.now(), out = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, await state.dumpState(NOISE)))) out[t] = { inserted: d.inserted.map((r) => stable(r, now)).sort(byId((r) => r)), updated: d.updated.map((u) => ({ before: stable(u.before, now), after: stable(u.after, now) })).sort(byId((u) => u.before)), deleted: d.deleted.map((r) => stable(r, now)).sort(byId((r) => r)) }
  return out
}
/** ما بقي في الجلسة بعد الطلب: الوميضُ والمحفوظ، بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest.issued_password) rest.issued_password = issuedShape(rest.issued_password)
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  // رمزُ البريد عشوائيّ، ومهلةُ العدّاد تنقص بالثواني
  if (rest._old_input?.code && rest._old_input.code === lastCode) rest._old_input.code = '«code»'
  return JSON.parse(canon(rest).replace(/(بعد |after |in )(89\d|900)(?= )/g, '$1«900»')) // ترتيبُ مفاتيح الجلسة لا معنى له
}
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
async function send(baseUrl, step, dflt) {
  const jar = step.as === null ? null : await actor(step.as ?? dflt)
  const headers = { Referer: L + (step.from ?? '/admin/dashboard'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  // كعكةُ الجهاز معمّاةٌ بمفتاح التطبيق كما يكتبها Laravel
  const sent = step.till ? { ck: () => `${jar.ck()}; pos_device=${encryptLaravelCookie('pos_device', step.till, KEY)}` } : jar
  let body = typeof step.body === 'function' ? step.body((lastCode = codeIn(MAIL?.mails.at(-1)) ?? null) ?? undefined) : step.body
  if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  return fetchPage(baseUrl, sent, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
/** معًا. و‎`hold`‎: قفلٌ يمسكه المختبِر حتى تقف عنده الطلباتُ كلُّها — فتكون قد قرأت ما قبله — ثمّ يُفلت: التداخلُ مفروضٌ لا مصادفة */
async function together(step, go) {
  if (!step.hold) return Promise.all(step.parallel.map(go))
  const tx = await db.connect()
  let sent = []
  try {
    await tx.query('begin'); await tx.query(step.hold)
    const until = Date.now() + 25000, /* مهلةُ الوصول إلى القفل على جهازٍ مثقل؛ والوصولُ نفسُه شرطٌ لا يُتنازل عنه */ waiting = async () => Number((await q("select count(*) as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'"))[0].n)
    let early = null
    // واحدًا بعد واحد: لا يُرسل التالي حتى يقف من قبله عند القفل. وطابورُ القفل بالوصول، فالسابقُ معلومٌ عند الجانبين — «عطّل كلٌّ صاحبَه» لا يُترك فائزُها للصدفة
    while (await waiting() < step.parallel.length) {
      if (sent.length < step.parallel.length && await waiting() >= sent.length) sent.push(go(step.parallel[sent.length]).then((r) => (early ??= r, r)))
      if (early) throw new Error(`لم تقف الطلباتُ عند القفل: ${early.status} ${early.location}`)
      if (Date.now() > until) throw Object.assign(new Error('لم تقف الطلباتُ عند القفل: معلَّقة'), { queued: true })
      await new Promise((r) => setTimeout(r, 20))
    }
    await tx.query('commit')
    return await Promise.all(sent)
  } finally { await tx.query('rollback'); tx.release(); await Promise.allSettled(sent) } // ولا يبقى طلبٌ يلوّث ما بعده
}
/** وعاملُ ‎`php -S`‎ يخدم اتّصالاته واحدًا واحدًا: قد يقع الطلبان على عاملٍ واحد فلا يتداخلان — يُعاد التهيُّؤ (لا الحكم) حتى يتداخلا */
async function side(baseUrl, def) {
  for (let i = 0; ; i++) try { return await once(baseUrl, def) } catch (e) { if (!e.queued || i === 5) throw e }
}
async function once(baseUrl, def) {
  await state.restoreBaseline()
  began = Date.now()
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  base = await state.dumpState(NOISE)
  // ملفّان على قرص public يُوضعان قبل كلّ جانب، ويُسأل بعده أبقيا
  for (const f of DISK) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, 'c4') }
  for (const [f, bytes] of Object.entries(def.files ?? {})) { mkdirSync(dirname(resolve(PRIVATE, f)), { recursive: true }); writeFileSync(resolve(PRIVATE, f), bytes) }
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  for (const step of def.steps) replies.push(step.parallel ? await together(step, (s) => send(baseUrl, s, def.as)) : await send(baseUrl, step, def.as))
  const sessions = {}
  for (const who of new Set(def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  for (const f of Object.keys(def.files ?? {})) rmSync(resolve(PRIVATE, f), { force: true })
  return { replies, sessions, mails: letters(), rows: await delta(), raw: state.raw(), disk: DISK.map((f) => existsSync(f)), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null }
}
const VOLATILE = /^(id|.*_id)$/
// ‎auto/lib.mjs‎ يعدّ جوابَ JSON لطلب XHR صفحةً ولا يقارن منه إلّا component وprops وurl: ما لا component له جوابٌ يُقارَن كلُّه
const asJson = (r) => (r.page && !r.page.component ? { ...r, page: null, json: r.page } : r)
const plain = (r) => (r.page?.props?.employee?.branches?.sort((a, b) => a - b), r) // فروعُ الموظّف في Laravel بلا ORDER BY
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها */
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).sort()]))]))
/** كلُّ ما يلتقطه auto/lib.mjs من الترويسات بقيمته كاملةً، في كلّ حالة — التحويلُ والنجاحُ منها: compareResponses لا تنظر في ترويسات 3xx */
const allHeaders = (r) => Object.fromEntries(Object.entries(r.headers).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, hostUnify(v).replace(/'nonce-[^']+'/g, "'nonce-«n»'")]))
/** ترويساتُ الأمان في كلّ ردّ (قرارُ المالك 2026-12-24، ج٤-٩): ما يخرج من Laravel قبل وسيطها يحملها Node بقيمتها، ولا يُغفَر غيرُه */
export const ALWAYS = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'strict-origin-when-cross-origin' }
const beforeSecurityHeaders = (l) => [401, 419, 429].includes(l.status) || ([302, 303].includes(l.status) && /^\/(login)?$/.test(l.location ?? ''))
export const run = again(judge)
async function judge(def) {
  // ورقةٌ تطبع «الآن» بالدقيقة (`clock`): إن بدأ الجانبُ الأوّل في دقيقةٍ وانتهى الثاني في غيرها أُعيد الزوجُ كلُّه — أيًّا كانت نتيجتُه — ولا يُحجب الوقت
  const minute = () => Math.floor(Date.now() / 60000)
  let from = minute(), l = await side(L, def), n = await side(N, def)
  while (def.clock && from !== minute()) { from = minute(); l = await side(L, def); n = await side(N, def) }
  const diffs = []
  // جلسةٌ يُنهيها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) {
    const got = n.replies.map((r) => r.status), ok = got.every((x) => x === def.node) && !Object.keys(n.rows).length
    return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node: got }], statuses: l.replies.map((r) => r.status), node: got, wrote: '' }
  }
  const parallel = def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) { eq(`ترويسات ${i}`, a.map((r) => JSON.stringify(allHeaders(r))).sort(), b.map((r) => JSON.stringify(allHeaders(r))).sort()); return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort()) }
    const [h, m] = [allHeaders(a), allHeaders(b)]
    for (const k of new Set([...Object.keys(h), ...Object.keys(m)])) if (h[k] !== m[k] && !(h[k] === undefined && m[k] === ALWAYS[k] && beforeSecurityHeaders(a))) diffs.push({ what: `ردّ ${i} header.${k}`, laravel: h[k] ?? '«غائبة»', node: m[k] ?? '«غائبة»' })
    eq(`clearHistory ${i}`, a.page?.clearHistory, b.page?.clearHistory)
    for (const d of compareResponses(asJson(plain(a)), asJson(plain(b)), gp).diffs) if (!(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node)) && !d.path.startsWith('header.')) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  if (!def.anyOrder) eq('الجلسة', l.sessions, n.sessions)
  // استعلامُ Laravel بلا ORDER BY: الصفوفُ نفسُها بترتيبٍ آخر
  const sorted = (rows) => Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map(({ id, ...r }) => JSON.stringify(r.after ? { ...r, before: { ...r.before }, after: r.after } : r)).sort()]))]))
  if (def.unordered) eq('الصفوف', sorted(l.rows), sorted(n.rows))
  else if (parallel) eq('الصفوف', loose(l.rows, def.ignore), loose(n.rows, def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  // المتزامنُ لا يُعرف أيُّهما رُدّ: يُقارَن ما قيل لهما مجموعةً
  const said = (x) => Object.values(x.sessions).map((v) => JSON.stringify([v?.toast ?? null, v?.errors ?? null])).sort()
  if (def.said) eq('ما قيل', said(l), said(n))
  diffs.push(...await gateRace(l.raw, n.raw, { parallel: parallel || !!def.unordered, def, ignore: def.ignore }, async () => (await side(L, def)).raw))
  eq('الملفّات', l.disk, n.disk)
  eq('البريد', l.mails, n.mails)
  eq('LiveStamp', l.live, n.live)
  eq('probe', l.probe, n.probe)
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, wrote }
}
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: L=${JSON.stringify(a)?.slice(0, 260)} N=${JSON.stringify(b)?.slice(0, 260)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 6)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
