// C5 — سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة. يُقارَن الردّ، وصفُّ جلسة كلّ فاعل، وكلُّ جدولٍ وعمود، وختمُ LiveStamp، وعدّادُ المعدّل، والدفترُ متوازنًا.
import { canon, gaps } from '../auto/lib.mjs'
import { actor, compare, hit, L, N, patch, payload, q, state } from './world.mjs'
const gp = gaps(), NOISE = gp.db_noise.map((x) => x.table)
const SECRET = { token_hash: (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hash»' : v), nonce: (v) => (/^[a-zA-Z0-9]{40}$/.test(v) ? '«nonce»' : v), session_hash: (v) => v }
const AT = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\+04:00)?$/
/** لحظةٌ من هذا التشغيل: تُكتب بُعدًا عن الآن بالدقائق (الثواني بين تشغيل النظامين تختلف) */
const moment = (v, now) => { const d = Date.parse(v.slice(0, 19).replace(' ', 'T') + '+04:00') - now, m = Math.round(d / 60000); return Math.abs(d - m * 60000) < 45000 && Math.abs(m) < 100000 ? `«now${m ? (m > 0 ? '+' : '') + m + 'm' : ''}»` : v }
const deep = (v, now) => (typeof v === 'string' ? (AT.test(v) ? moment(v, now) : v) : Array.isArray(v) ? v.map((x) => deep(x, now)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, now)])) : v)
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, SECRET[k] && typeof v === 'string' ? SECRET[k](v) : deep(v, now)]))
let base = null
async function delta() {
  const now = Date.now(), out = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, await state.dumpState(NOISE)))) out[t] = { inserted: d.inserted.map((r) => stable(r, now)), updated: d.updated.map((u) => ({ before: u.before, after: stable(Object.fromEntries(Object.entries(u.after).map(([k, v]) => [k, JSON.stringify(v) === JSON.stringify(u.before[k]) ? '«كما كان»' : v])), now) })), deleted: d.deleted }
  return out
}
/** ما بقي في الجلسة بعد الطلب بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(canon(rest))
}
const counters = async () => (await q("select key, value from cache where key like '%cache-pos-%' and key not like '%:timer' order by key")).map((r) => `${r.key.replace(/^.*?cache-(pos-)/, '$1')}=${r.value}`)
async function side(url, def) {
  await state.restoreBaseline()
  await q("delete from cache where key like '%cache-pos-%'")
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  base = await state.dumpState(NOISE)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  for (const step of def.steps) {
    const s = typeof step === 'function' ? await step(replies) : step
    if (s.sql) { await q(s.sql); replies.push({ status: 0, headers: {}, text: '' }) } else replies.push(s.parallel ? await Promise.all(s.parallel.map((x) => hit(url, x, def.as))) : await hit(url, s, def.as))
  }
  const sessions = {}
  for (const who of new Set([def.as, ...def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)])) if (who) sessions[who] = await kept(await actor(who))
  const ledger = await q('select e.id, sum(l.debit) d, sum(l.credit) c from journal_entries e join journal_lines l on l.journal_entry_id = e.id group by e.id having sum(l.debit) <> sum(l.credit)')
  return { replies, sessions, rows: await delta(), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null, counters: await counters(), ledger }
}
const VOLATILE = /^(id|.*_id)$/
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).sort()]))]))
const TICKET = /^v1\.[\w-]+\.[\w-]{43}$/
/** ما في الردّ من لحظةٍ أو توقيعٍ يُقارَن معناه */
const soften = (r) => { const now = Date.now(), body = (v) => (typeof v === 'string' && TICKET.test(v) ? { ticket: { ...JSON.parse(Buffer.from(v.split('.')[1], 'base64url')), n: '«n»', iat: 0, exp: 0, srv: 0 } } : Array.isArray(v) ? v.map(body) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'updated_at' && /^\d\d:\d\d:\d\d$/.test(x) ? '«time»' : body(x)])) : v); return { ...r, json: r.json ? body(deep(r.json, now)) : r.json, page: r.page ? { ...r.page, props: body(r.page.props) } : r.page } }
export async function run(def) {
  const l = await side(L, def), n = await side(N, def), diffs = []
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  // جلسةٌ يهدمها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) { const ok = node.every((x) => x === def.node) && !Object.keys(n.rows).length; return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node }], statuses, node, wrote: '' } }
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => `${r.status} ${JSON.stringify(def.bodies ? def.bodies(r) : null)}`).sort(), b.map((r) => `${r.status} ${JSON.stringify(def.bodies ? def.bodies(r) : null)}`).sort())
    for (const d of compare(soften(a), soften(b), gp)) if (!(d.path.startsWith('header.content') && a.status >= 300 && a.status < 400)) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
    eq(`كعكاتُ الجهاز ${i}`, devices(a), devices(b))
  })
  eq('الجلسة', l.sessions, n.sessions)
  if (def.steps.some((s) => s.parallel)) eq('الصفوف', loose(l.rows, def.ignore), loose(n.rows, def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  eq('LiveStamp', l.live, n.live); eq('probe', l.probe, n.probe); eq('عدّاد المعدّل', l.counters, n.counters)
  if (n.ledger.length) diffs.push({ what: 'قيدٌ غيرُ متوازن في Node', laravel: l.ledger, node: n.ledger })
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, wrote }
}
const devices = (r) => (r.cookies ?? []).filter((c) => /^pos_/.test(c)).map((c) => c.replace(/=[^;]*/, '=«v»').replace(/expires=[^;]+/i, 'expires').toLowerCase().split(/; ?/).sort().join('; '))
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: L=${JSON.stringify(a)?.slice(0, 220)} N=${JSON.stringify(b)?.slice(0, 220)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 5)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
