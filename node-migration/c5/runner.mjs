// C5 — سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة. يُقارَن الردّ، وصفُّ جلسة كلّ فاعل، وكلُّ جدولٍ وعمود، وختمُ LiveStamp، وعدّادُ المعدّل، والدفترُ متوازنًا.
import { again } from '../auto/again.mjs'
import { canon, gaps } from '../auto/lib.mjs'
import { gate, gateRace, raced } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { db, actor, compare, hit, L, N, patch, payload, q, state } from './world.mjs'
const gp = gaps(), NOISE = gp.db_noise.map((x) => x.table)
const SECRET = { token_hash: (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hash»' : v), nonce: (v) => (/^[a-zA-Z0-9]{40}$/.test(v) ? '«nonce»' : v), session_hash: (v) => v, token: (v) => (/^[a-zA-Z0-9]{22}$/.test(v) ? '«token»' : v), remember_token: (v) => (/^[a-zA-Z0-9]{60}$/.test(v) ? '«token»' : v),
  // نصُّ JSON كما كُتب (الترميزُ يُقارَن)، ولحظاتُه وحدها بُعدًا عن الآن
  snapshot: (v, now) => v.replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, (t) => moment(t, now)) }
const AT = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\+0[04]:00)?$/
/** لحظةٌ من هذا التشغيل: تُكتب بُعدًا عن الآن بالدقائق (الثواني بين تشغيل النظامين تختلف) */
// ما في البذور من لحظاتٍ قريبة واحدٌ للنظامين (القاعدةُ تُستعاد): يُقارَن بنصّه فلا تعبر به الدقيقة. وما كُتب بتوقيت UTC (‎now()‎ بلا منطقة) يظهر أقدمَ بأربع ساعات فيبقى بُعدًا عن الآن
let seeded = 0
const moment = (v, now) => { const at = Date.parse(v.slice(0, 19).replace(' ', 'T') + (v.slice(19) || '+04:00')), d = at - now, m = Math.round(d / 60000); if (at < seeded - 2000 && (m > -200 || m < -10000)) return v; return Math.abs(d - m * 60000) < 45000 && Math.abs(m) < 100000 ? `«now${m ? (m > 0 ? '+' : '') + m + 'm' : ''}${v.slice(19)}»` : v }
const deep = (v, now) => (typeof v === 'string' ? (AT.test(v) ? moment(v, now) : v) : Array.isArray(v) ? v.map((x) => deep(x, now)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, now)])) : v)
/** حمولةُ مهمّةٍ في الطابور: معرّفُها ولحظتُها وحدهما يختلفان */
const job = (v, now) => { try { const p = JSON.parse(v); return p.uuid ? { ...p, uuid: '«uuid»', createdAt: Math.abs(p.createdAt * 1000 - now) < 60000 ? '«now»' : p.createdAt } : v } catch { return v } }
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, SECRET[k] && typeof v === 'string' ? SECRET[k](v, now) : k === 'payload' ? job(v, now) : /^(available|created)_at$/.test(k) && Number.isInteger(v) ? Math.abs(v * 1000 - now) < 60000 ? '«now»' : v : deep(v, now)]))
let base = null
/** بترتيب المعرّف: ترتيبُ الفرق من الأداة يتبع نصَّ الصفّ وفيه وقتُه */
const byId = (k) => (a, b) => (Number(k(a).id ?? 0) - Number(k(b).id ?? 0)) || (JSON.stringify(k(a)) < JSON.stringify(k(b)) ? -1 : 1)
async function delta() {
  const now = Date.now(), out = {}
  const asWritten = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, await state.dumpState(NOISE)))) out[t] = { inserted: d.inserted.sort(byId((r) => r)).map((r) => stable(r, now)), updated: d.updated.sort(byId((u) => u.before)).map((u) => ({ before: u.before, after: stable(Object.fromEntries(Object.entries(u.after).map(([k, v]) => [k, JSON.stringify(v) === JSON.stringify(u.before[k]) ? '«كما كان»' : v])), now) })), deleted: d.deleted.sort(byId((r) => r)) }, asWritten[t] = { inserted: d.inserted, updated: d.updated.map((u) => u.after) }
  for (const [t, d] of Object.entries(out)) for (const k of ['inserted', 'updated']) d[k].forEach((r, i) => plain.set(k === 'updated' ? r.after : r, asWritten[t][k][i]))
  return out
}
/**
 * وقتٌ جاء من الطلب واحدٌ في النظامين (موعدٌ في 2027): بُعدُه عن الآن يُقرَّب إلى الدقيقة فيعبر نصفَها أحدُهما وحده.
 * فما اختلف بُعدُه وتطابق نصُّه في القاعدة متطابق. وما كتبته ساعةُ كلٍّ منهما لا يتطابق نصُّه فيُحكم ببُعده.
 */
const plain = new WeakMap()
function level(a, b, x, y) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || !x || !y) return
  for (const k of Object.keys(a)) if (typeof a[k] === 'string' && typeof b[k] === 'string') { if (a[k] !== b[k] && a[k].startsWith('«now') && b[k].startsWith('«now') && typeof x[k] === 'string' && x[k] === y[k]) a[k] = b[k] = x[k] } else level(a[k], b[k], x[k], y[k])
}
/** ما بقي في الجلسة بعد الطلب بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
const kept = async (jar) => {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  // الصفحةُ السابقة بلا مضيفها: لكلّ نظامٍ منفذُه
  if (_previous) rest._previous = { ..._previous, url: _previous.url && String(_previous.url).replace(/^https?:\/\/[^/]+/, '') }
  if (rest.url?.intended) rest.url = { ...rest.url, intended: rest.url.intended.replace(/^https?:\/\/[^/]+/, '') }
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(canon(rest))
}
const counters = async () => (await q("select key, value from cache where key like '%cache-pos-%' and key not like '%:timer' order by key")).map((r) => `${r.key.replace(/^.*?cache-(pos-)/, '$1')}=${r.value}`)
/** عدّاداتُ المعرّفات تعود كذلك: كتابةٌ تراجعت معاملتُها تستهلك معرّفًا ولا تترك صفًّا، فلا تراها استعادةُ الجداول */
let sequences = null
async function rewind() {
  const now = await q("select sequencename as s, last_value as v from pg_sequences where schemaname = 'public'")
  if (!sequences) { sequences = new Map(now.map((r) => [r.s, r.v])); return }
  const moved = now.filter((r) => sequences.get(r.s) !== r.v)
  if (moved.length) await q(moved.map((r) => { const v = sequences.get(r.s) ?? null; return `select setval('public."${r.s}"', ${v ?? 1}, ${v !== null})` }).join(' union all '))
}
/** المتزامنة: ما يُسأل عنه (lazy) يُحسب قبل انطلاقها كلِّها معًا */
async function together(url, list, as, replies) {
  const ready = await Promise.all(list.map(async (x) => (x.lazy ? { ...(await x.lazy(replies)), as: x.as } : x)))
  return Promise.all(ready.map((x) => hit(url, x, as)))
}
/** سباقٌ محسوم: يُقفل ما يقفله ‎held.lock‎، ثمّ ينطلق الطلبُ ويقرأ ما قبل القفل ويقف عنده، فيُثبَّت ‎held.then‎ ويمضي */
async function held(url, s, as) {
  const c = await db.connect()
  try {
    await c.query('begin'); for (const sql of s.held.lock) await c.query(sql)
    const going = hit(url, s, as)
    for (let i = 0; ; i++) {
      if ((await q("select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'")).length) break
      if (i > 400) throw new Error('الطلبُ لم يقف عند القفل'); await new Promise((ok) => setTimeout(ok, 25))
    }
    for (const sql of s.held.then) await c.query(sql)
    await c.query('commit'); return await going
  } catch (e) { await c.query('rollback'); throw e } finally { c.release() }
}
/** عطبُ قاعدةٍ على الجهتين سواء: الكتابةُ على هذا الجدول تُرفض بقيد */
const plant = (table) => q(`create or replace function c5_fault() returns trigger language plpgsql as $$ begin raise exception 'c5 fault' using errcode = '23514'; end $$; create trigger c5_fault before insert or update on "${table}" for each row execute function c5_fault()`)
export async function side(url, def) {
  seeded ||= Date.now()
  await state.restoreBaseline(); await rewind()
  await q("delete from cache where key like '%cache-pos-%'")
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  base = await state.dumpState(NOISE)
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = []
  if (def.fault) await plant(def.fault)
  try { for (const step of def.steps) {
    const s = typeof step === 'function' ? await step(replies) : step.lazy ? { ...(await step.lazy(replies)), as: step.as } : step
    if (s.sql) { await q(s.sql); replies.push({ status: 0, headers: {}, text: '' }) } else if (s.parallel) replies.push(await together(url, s.parallel, def.as, replies))
    else {
      const r = await (s.held ? held : hit)(url, s, def.as), who = s.as === undefined ? def.as : s.as
      // ما قيل للمستخدم بعد كلّ خطوة: الخطوةُ التالية تمحوه من الجلسة
      const p = who && def.steps.length > 1 ? await payload((await actor(who)).sid) : null
      replies.push({ ...r, path: s.path, said: p && { toast: p.toast, errors: p.errors, old: p._old_input } })
    }
  } } finally { if (def.fault) await q(`drop trigger if exists c5_fault on "${def.fault}"; drop function if exists c5_fault()`) }
  const sessions = {}
  for (const who of new Set([def.as, ...def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)])) if (who) sessions[who] = await kept(await actor(who))
  const ledger = await q('select e.id, sum(l.debit) d, sum(l.credit) c from journal_entries e join journal_lines l on l.journal_entry_id = e.id group by e.id having sum(l.debit) <> sum(l.credit)')
  return { replies, sessions, rows: await delta(), raw: state.raw(), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null, counters: await counters(), ledger }
}
const VOLATILE = /^(id|.*_id)$/
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).sort()]))]))
/** سباقٌ فائزُه واحد: أيُّهما سبق صدفة، فيُكتب «الفائز» مكان معرّفه — إن كان هو نفسُه في الطلب وكلِّ صفٍّ كُتب معه، وإلّا بقي الرقمُ فظهر الفرق */
const winner = (rows) => {
  const o = rows.orders?.inserted.length ? rows.orders.inserted : (rows.order_edits?.inserted ?? []), who = new Set(Object.values(rows).flatMap((d) => d.inserted).map((r) => r.created_by).filter((v) => v != null))
  if (!o.length || who.size !== 1 || !o.every((r) => who.has(r.user_id))) return rows
  return Object.fromEntries(Object.entries(rows).map(([t, d]) => [t, { ...d, inserted: d.inserted.map((r) => (r.created_by != null ? { ...r, created_by: '«الفائز»' } : r)) }]))
}
/** ما في الردّ من لحظةٍ أو توقيعٍ يُقارَن معناه */
const pdf = (t) => { const b = /\/MediaBox\s*\[\s*([\d.-]+) [\d.-]+ ([\d.]+)/.exec(t); return JSON.stringify({ pdf: true, pages: (t.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length, mm: b && Math.round(((b[2] - b[1]) * 25.4) / 72) }) }
const soften = (r) => ({ ...r, ...(r.headers['content-type'] === 'application/pdf' ? { text: pdf(r.text), bytes: 0 } : {}), json: r.json ? deep(r.json.html ? { ...r.json, html: r.json.html.replaceAll(/http:\/\/127\.0\.0\.1:\d+/g, 'http://host') } : r.json, Date.now()) : r.json }) // روابطُ الورقة من مضيف الطلب، ولكلّ نظامٍ منفذُه
export const run = again(once)
async function once(def) {
  const l = await side(L, def), n = await side(N, def)
  let r = await raced(def, judge(def, l, n), async () => judge(def, await side(L, def), n))
  // سباقٌ له في Laravel أكثرُ من مآلٍ صحيح (‎outcomes‎، والسببُ عند السيناريو): مآلُ Node يجب أن يكون واحدًا ممّا يصل إليه Laravel نفسُه
  for (let i = 0; i < (def.outcomes ?? 0) && !r.ok; i++) r = judge(def, await side(L, def), n)
  return r
}
export function judge(def, l, n) {
  const diffs = []
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  // جلسةٌ يهدمها Laravel: Node لا يهدمها بل يردّ الكتابة 409 بلا أثر (T4C)
  if (def.node) { const ok = node.every((x) => x === def.node) && (!def.nodeTo || n.replies.flat().every((r) => def.nodeTo.test(r.location ?? ''))) && !Object.keys(n.rows).length; return { name: def.name, ok, diffs: ok ? [] : [{ what: 'حكم Node', laravel: def.node, node }], statuses, node, wrote: '' } }
  // نصٌّ لا يُنقل عمدًا (تسريبُ SQL): يُقارَن ما حوله
  const mask = (v) => (!def.mask ? v : typeof v === 'string' ? v.replace(def.mask, '«رفض»') : JSON.parse(JSON.stringify(v ?? null).replace(def.mask, '«رفض»')))
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => `${r.status} ${JSON.stringify(def.bodies ? def.bodies(r) : null)}`).sort(), b.map((r) => `${r.status} ${JSON.stringify(def.bodies ? def.bodies(r) : null)}`).sort())
    for (const d of compare(soften(a), soften(b), gp)) if (!(d.path.startsWith('header.content') && a.status >= 300 && a.status < 400)) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
    if (a.headers['content-type'] === 'application/pdf') eq(`ورقة ${i}`, soften(a).text, soften(b).text)
    eq(`ما قيل ${i}`, mask(canon(a.said ?? null)), mask(canon(b.said ?? null)))
    eq(`كعكاتُ الجهاز ${i}`, devices(a, def.cookies), devices(b, def.cookies))
  })
  // في السباق يُقارَن ما قيل للمتسابقين مجموعًا: مَن سمع أيَّها صدفة
  const heard = (s) => (def.mask ? mask(JSON.stringify(s)) : def.race ? Object.values(s).map((p) => (def.late ?? String)(JSON.stringify([p?.toast, p?.errors, p?._flash]))).sort() : s)
  eq('الجلسة', heard(l.sessions), heard(n.sessions))
  // سطورُ الإضافات في فاتورة العميل: Laravel يقرأ إضافات البند بلا ORDER BY (C5-9)، فترتيبُها ترتيبُ القاعدة. السطرُ الأوّل في موضعه وما بعده مجموعةً
  const lined = (rows) => { const d = rows.customer_invoice_items; if (d?.inserted.length > 2) d.inserted = [d.inserted[0], ...d.inserted.slice(1).map(({ id, sort_order, ...r }) => r).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)), { ترتيب: d.inserted.map((r) => r.sort_order).sort((a, b) => a - b) }] }
  lined(l.rows); lined(n.rows)
  for (const [t, d] of Object.entries(l.rows)) for (const k of ['inserted', 'updated']) d[k].forEach((r, i) => { const a = k === 'updated' ? r.after : r, o = n.rows[t]?.[k][i], b = k === 'updated' ? o?.after : o; if (b) level(a, b, plain.get(a), plain.get(b)) })
  // المستمعُ مسجَّلٌ مرّتين في Laravel (C5-10): محاولتُه الثانية يردّها الفهرسُ الفريد وتستهلك رقمًا من التسلسل
  for (const side of [l, n]) side.rows.whatsapp_messages?.inserted.forEach((r) => delete r.id)
  diffs.push(...gate(l.raw, n.raw, { parallel: def.steps.some((s) => s.parallel), def, ignore: def.ignore }))
  if (def.steps.some((s) => s.parallel)) eq('الصفوف', loose(winner(l.rows), def.ignore), loose(winner(n.rows), def.ignore)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  eq('LiveStamp', l.live, n.live); eq('probe', l.probe, n.probe); eq('عدّاد المعدّل', l.counters, n.counters)
  if (n.ledger.length) diffs.push({ what: 'قيدٌ غيرُ متوازن في Node', laravel: l.ledger, node: n.ledger })
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, wrote, laravel: l, nodeReplies: n.replies }
}
const devices = (r, which = /^pos_/) => (r.cookies ?? []).filter((c) => which.test(c)).sort().map((c) => c.replace(/=[^;]*/, '=«v»').replace(/expires=([^;]+)/i, (_, at) => 'expires=' + Math.round((Date.parse(at) - Date.now()) / 3600000) + 'h').replace(/max-age=63071999/i, 'max-age=63072000').toLowerCase().split(/; ?/).sort().join('; '))
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  const l = JSON.stringify(a) ?? '', n = JSON.stringify(b) ?? ''
  if (l === n) return null
  let i = 0; while (i < l.length && l[i] === n[i]) i++ // النصُّ الطويل يُعرض من حيث يفترق
  const from = Math.max(0, i - 60), cut = (s) => (l.length > 220 || n.length > 220 ? '…' + s.slice(from, from + 220) : s)
  return `${path}: L=${cut(l)} N=${cut(n)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 5)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
