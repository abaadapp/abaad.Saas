// C14 (عن c4/runner.mjs) — سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، وما يسأله `probe`.
import { again } from '../auto/again.mjs'
import { canon, compareResponses, gaps } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { diskDelta, prepareDisk } from './disk.mjs'
import { actor, fetchPage, L, N, patch, payload, q, state } from './world.mjs'
const NOISE = gaps().db_noise.map((x) => x.table), gp = gaps()
let base = null
const SECONDS = /ثانية|ثواني|ثانيتين|second/ // «منذ 5 ثوانٍ» تتبدّل بين تشغيل النظامين
/** ما يولَّد عشوائيًّا في النظامين: يُقارَن شكلُه لا حرفُه */
/** وقتُ الكتابة نفسِها يُعرض في الردّ، وبين النظامين ثوانٍ: يُقبل فرقٌ دون خمس ثوانٍ، أو دقيقةٌ واحدة لما يُعرض بالدقيقة، وكلاهما قربَ الآن */
const ticked = (d) => {
  const t = (x) => { const m = /^"(?:(\d{4}-\d\d-\d\d) )?(\d\d:\d\d)(:\d\d)?"$/.exec(String(x)); return m && { at: Date.parse(`${m[1] ?? new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 10)}T${m[2]}${m[3] ?? ':00'}+04:00`), slack: m[3] ? 5e3 : 6e4 } }
  const a = t(d.laravel), b = t(d.node)
  return Boolean(a && b && a.slack === b.slack && Math.abs(a.at - b.at) <= a.slack && Math.abs(Date.now() - a.at) < 12e4)
}
const RANDOM = [[/^628\d{10}$/, '«628+10»'], [/^([A-Z]{2,5})-\d{5}$/, '$1-«5»'], [/^SHR-\d{14}-\d{3}$/, '«SHR»'], [/(?<![A-Za-z0-9])[A-Za-z0-9]{40}(?=[.@ ]|$)/g, '«40»']]
const masked = (v) => RANDOM.reduce((s, [re, to]) => s.replace(re, to), v)
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v !== 'string' ? (v && typeof v === 'object' ? JSON.parse(masked(JSON.stringify(v))) : v) : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v) && Math.abs(Date.parse(v + '+04:00') - now) < 60000 ? '«now»' : masked(v)]))
async function delta() {
  const now = Date.now(), out = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, await state.dumpState(NOISE)))) out[t] = { inserted: d.inserted.map((r) => stable(r, now)), updated: d.updated.map((u) => ({ before: u.before, after: stable(u.after, now) })), deleted: d.deleted }
  // ترتيبُ الصفوف في اللقطة ترتيبُ القرص لا ترتيبُ الكتابة (ذاك يظهر في المعرّفات)
  const byId = (a, b) => ((a.after ?? a).id ?? 0) - ((b.after ?? b).id ?? 0)
  for (const d of Object.values(out)) for (const rows of Object.values(d)) rows.sort(byId)
  return out
}
/** ما بقي في الجلسة بعد الطلب: الوميضُ والمحفوظ، بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(masked(canon(rest))) // ترتيبُ مفاتيح الجلسة لا معنى له
}
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
async function send(baseUrl, step, dflt) {
  if (step.sql) await q(step.sql) // ما يحدث بين الخطوتين
  const jar = step.as === null ? null : await actor(step.as ?? dflt)
  const headers = { Referer: L + (step.from ?? '/admin/dashboard'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  let body = step.body
  if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Array.isArray(step.multipart) ? step.multipart : Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  return fetchPage(baseUrl, jar, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
async function side(baseUrl, def) {
  await state.restoreBaseline()
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  const disk = prepareDisk(def.files)
  base = await state.dumpState(NOISE)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  const said = [] // رسالةُ كلّ خطوة: التاليةُ تمحوها من الجلسة
  for (const step of def.steps) {
    if (step.parallel) { replies.push(await Promise.all(step.parallel.map((s) => send(baseUrl, s, def.as)))); continue }
    replies.push(await send(baseUrl, step, def.as))
    const who = step.as === null ? null : step.as ?? def.as
    const left = who ? await kept(await actor(who)) : null
    said.push(left && [left.toast ?? null, left.errors ?? null])
  }
  const sessions = {}
  for (const who of new Set(def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  if (def.after) await q(def.after)
  return { replies, said, sessions, rows: await delta(), raw: state.raw(), files: diskDelta(disk, masked), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null }
}
/**
 * ما ترتّبه Laravel بعمودٍ واحد يتساوى فيه صفّان: يردّهما أيُّ النظامين بأيّ ترتيب. تُرتَّب المتجاورةُ المتساويةُ وحدها برقمها، وما عداها يُقارَن بترتيبه.
 * أوراقُ البوتيك في صفحته (BoutiqueController::show) بالشهر، وتنبيهاتُ المخزون المنخفض في الجرس (Demo::notifications) بالكمّيّة.
 */
export function tied(rows, same) {
  const out = []
  for (let i = 0; i < rows.length;) { let j = i + 1; const k = same(rows[i]); while (k !== null && j < rows.length && same(rows[j]) === k) j++; out.push(...rows.slice(i, j).sort((a, b) => (k === null ? 0 : numberOf(a) - numberOf(b)))); i = j }
  return out
}
const numberOf = (r) => r.id ?? Number(r.key.slice(4))
const month = (s) => s.period, left = (n) => (/^low-\d+$/.test(n.key) ? (/\((-?[\d.]+) [^()]*\)$/.exec(n.text)?.[1] ?? null) : null)
function untie({ component, props }) {
  if (component === 'Admin/Boutiques/Show' && Array.isArray(props.history)) props.history = tied(props.history, month)
  if (Array.isArray(props?.notifications?.items)) props.notifications.items = tied(props.notifications.items, left)
}
const VOLATILE = /^(id|.*_id)$/
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها */
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).sort()]))]))
export const run = again(judge)
async function judge(def) {
  const l = await side(L, def), n = await side(N, def), diffs = []
  // جلسةٌ يُنهيها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) {
    const got = n.replies.map((r) => r.status), ok = got.every((x) => x === def.node) && !Object.keys(n.rows).length
    return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node: got }], statuses: l.replies.map((r) => r.status), node: got, wrote: '' }
  }
  // تفصيلُ الاستثناء في ردّ JSON من APP_DEBUG=true في المرجع وحده (لا يخرج في الإنتاج): تُقارَن الحالةُ والرسالة
  for (const r of [...l.replies, ...n.replies].flat()) if (r.status >= 400 && r.json) for (const k of ['exception', 'file', 'line', 'trace']) delete r.json[k]
  for (const r of [...l.replies, ...n.replies].flat()) if (r.json) r.json = JSON.parse(masked(JSON.stringify(r.json)))
  for (const r of [...l.replies, ...n.replies].flat()) if (r.page?.props) untie(r.page)
  if (def.statusOnly) for (const r of [...l.replies, ...n.replies]) Object.assign(r, { headers: {}, text: '', bytes: 0, page: null, json: null })
  const parallel = def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    eq(`clearHistory ${i}`, a.page?.clearHistory, b.page?.clearHistory)
    for (const d of compareResponses(a, b, gp).diffs) if (!ticked(d) && !(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node))) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  if (!def.anyOrder) { eq('الجلسة', l.sessions, n.sessions); eq('رسائلُ الخطوات', l.said, n.said) }
  if (def.probeOnly) { for (const [who, r] of [['laravel', l], ['node', n]]) if (!r.probe?.length || Object.values(r.probe[0]).some((v) => v === false || v === null)) diffs.push({ what: `ثابتةٌ مختلّة في ${who}`, laravel: l.probe, node: n.probe }) } // النتيجةُ تتبع السابق: تُقارَن الثوابتُ وحدها
  else if (parallel) eq('الصفوف', loose(l.rows, def.ignore), loose(n.rows, def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  if (!def.probeOnly) diffs.push(...await gateRace(l.raw, n.raw, { parallel, def, ignore: def.ignore }, async () => (await side(L, def)).raw))
  eq('LiveStamp', l.live, n.live)
  // المتزامنُ يفوز فيه أيُّهما: تُقارَن أسماءُ الملفّات لا محتواها
  const names = (f) => (parallel ? Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.map((x) => x.split(' ')[0])])) : f)
  eq('الملفّات', names(l.files), names(n.files))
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
