// C8 — نسخةُ مشغّل C4 (c4/runner.mjs) وفيها ترتيبُ الصفوف بمفتاحها: ترتيبُها على القرص ليس سلوكًا.
// سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، وما يسأله `probe`.
import { canon, compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, L, N, patch, payload, q, state } from './world.mjs'
const NOISE = gaps().db_noise.map((x) => x.table), gp = gaps()
let base = null
const SECONDS = /ثانية|ثواني|ثانيتين|second/ // «منذ 5 ثوانٍ» تتبدّل بين تشغيل النظامين
const SECRET = { password: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), remember_token: (v) => (/^\w{60}$/.test(v) ? '«token»' : v), token_hash: (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hash»' : v) }
/** رمزُ رأي الزبون عشوائيّ (Str::random 22): يُقارَن شكلُه، والثابتُ في البذور يبقى حرفيًّا */
const FIXED_TOKEN = 'AbCdEfGhIjKlMnOpQrStUv'
for (const k of ['token_hash', 'phone_hash_', 'nonce']) SECRET[k] = (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hex»' : v)
SECRET.review_token = (v) => (v === FIXED_TOKEN ? v : /^[A-Za-z0-9]{22}$/.test(v) ? '«review»' : v)
const maskReview = (s) => s.replace(/(%2F)([A-Za-z0-9]{22})(?![A-Za-z0-9%])/g, (m, a, t) => (t === FIXED_TOKEN ? m : a + '«review»'))
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v !== 'string' ? v : SECRET[k] ? SECRET[k](v) : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v) && Math.abs(Date.parse(v + '+04:00') - now) < 60000 ? '«now»' : v]))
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
  for (const [t, d] of Object.entries(await state.deltaOf(before, await rowsOf('public', changed)))) out[t] = { inserted: d.inserted.toSorted(byId).map((r) => stable(r, now)), updated: d.updated.toSorted((a, b) => byId(a.after, b.after)).map((u) => ({ before: u.before, after: stable(u.after, now) })), deleted: d.deleted.toSorted(byId) }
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
async function send(baseUrl, step, dflt) {
  const jar = step.as === null ? null : await actor(step.as ?? dflt)
  const headers = { Referer: L + (step.from ?? '/admin/dashboard'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  let body = step.body
  if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  return fetchPage(baseUrl, jar, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
async function side(baseUrl, def) {
  await state.restoreBaseline()
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  base = await mark(def)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  for (const step of def.steps) replies.push(step.parallel ? await Promise.all(step.parallel.map((s) => send(baseUrl, s, def.as))) : await send(baseUrl, step, def.as))
  const sessions = {}
  for (const who of new Set(def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  return { replies, sessions, rows: await delta(), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null }
}
const VOLATILE = /^(id|.*_id)$/
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها */
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).sort()]))]))
export async function run(def) {
  const l = await side(L, def), n = await side(N, def), diffs = []
  // جلسةٌ يُنهيها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) {
    const got = n.replies.map((r) => r.status), ok = got.every((x) => x === def.node) && !Object.keys(n.rows).length
    return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node: got }], statuses: l.replies.map((r) => r.status), node: got, wrote: '' }
  }
  const parallel = def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    eq(`clearHistory ${i}`, a.page?.clearHistory, b.page?.clearHistory)
    for (const d of compareResponses(a, b, gp).diffs) if (!(/\.(ago|time)$/.test(d.path) && SECONDS.test(d.laravel) && SECONDS.test(d.node)) && !(d.path.startsWith('header.') && a.status < 400)) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  if (!def.anyOrder) eq('الجلسة', l.sessions, n.sessions)
  if (parallel) eq('الصفوف', loose(l.rows, def.ignore), loose(n.rows, def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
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
  for (const d of r.ok ? [] : r.diffs.slice(0, 6)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? JSON.stringify([d.laravel, d.node]).slice(0, 1500)}`)
}
