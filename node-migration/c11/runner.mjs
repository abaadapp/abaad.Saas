// C11 — سيناريو كتابة: الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة (القاعدةُ والقرص)؛ يُقارَن الردّ، وصفُّ الجلسة كلّه، وكلُّ جدولٍ وعمود، والملفّات، وختمُ LiveStamp، وفحوصُ الدفتر والمخزون على الجانبين.
import { again } from '../auto/again.mjs'
import { canon, compareResponses, gaps, sha } from '../auto/lib.mjs'
import { gate, gateRace } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { unzip } from '../c2/unzip.mjs'
import { crc32, inflateRawSync } from 'node:zlib'
import { ledgerNew, stockNew } from '../auto/ledger.mjs'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { canon as same } from './canon.mjs'
import { db, sleep } from '../t2/lib.mjs'
import { actor, disk, DISK, fetchPage, L, N, patch, payload, q, rewind, state, xsrf } from './world.mjs'
const TABLES = ['purchase_orders', 'supplier_invoices', 'goods_receipt_notes', 'supplier_settlement_payments', 'supplier_settlements', 'journal_entries', 'suppliers', 'products']
const PUBLIC = resolve(DISK, '../public')
const gp = gaps(), NOISE = gp.db_noise.map((x) => x.table)
const within = (at, now) => at >= now - 1500 && at <= Date.now() + 1500
const near = (v, now) => /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d$/.test(v) && within(Date.parse(v.replace(' ', 'T') + '+04:00'), now)
const FILE = /^((?:purchase-orders|purchase-receipts|receipts|supplier-invoices|expenses)\/\d+\/)[A-Za-z0-9]{40}(\.\w+)?$/
const clean = (v, now) => (typeof v !== 'string' ? v : near(v, now) ? '«now»' : v.replace(FILE, '$1«name»$2').replace(/"(since|at)":"([^"]+)"/g, (m, k, at) => (within(Date.parse(at), now) ? `"${k}":"«now»"` : m)))
const stable = (row, now) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, clean(v, now)]))
const byId = (a, b) => ((a.key ?? a.id) < (b.key ?? b.id) ? -1 : 1) // ترتيبُ الصفوف في الجدول يتبدّل بالتحديث ولا معنى له
/** `now` لحظةُ بدء الجانب: ما كُتب بعدها «الآن»، وما قبلها من البذرة يبقى بحرفه */
async function delta(base, now_, now) {
  const out = {}
  for (const [t, d] of Object.entries(await state.deltaOf(base, now_))) out[t] = { inserted: d.inserted.sort(byId).map((r) => stable(r, now)), updated: d.updated.sort((a, b) => a.before.id - b.before.id).map((u) => ({ before: u.before, after: stable(u.after, now) })), deleted: d.deleted.sort(byId) }
  return out
}
/** ما بقي في الجلسة بعد الطلب: الوميضُ والمحفوظ، بلا رمزها ولا الصفحة السابقة (مضيفُها مختلف) */
async function kept(jar) {
  const p = jar?.sid ? await payload(jar.sid) : null
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(canon(rest))
}
/** حقولُ الحاوية التي لا يقرؤها unzip ويقرؤها Excel: ما خالف المواصفة منها */
function badZip(buf) {
  const end = buf.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1')), bad = [], want = (what, a, b) => { if (a !== b) bad.push(`${what}: ${a} ≠ ${b}`) }
  let at = buf.readUInt32LE(end + 16); const from = at, count = buf.readUInt16LE(end + 10); let n = 0
  for (; buf.readUInt32LE(at) === 0x02014b50; n++) {
    const off = buf.readUInt32LE(at + 42), name = buf.toString('utf8', at + 46, at + 46 + buf.readUInt16LE(at + 28)), start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28)
    const body = inflateRawSync(buf.subarray(start, start + buf.readUInt32LE(at + 20)))
    want('توقيع ' + name, buf.readUInt32LE(off), 0x04034b50)
    if (!buf.readUInt16LE(at + 14)) bad.push('تاريخ ' + name) // يومٌ صفرٌ ليس تاريخًا
    for (const [what, a, b] of [['إصدار', 20, 20], ['طريقة', 8, 8], ['مجموع', crc32(body), null], ['مضغوط', buf.readUInt32LE(at + 20), null], ['حجم', body.length, null]]) {
      const [local, dir, size] = { إصدار: [4, 6, 2], طريقة: [8, 10, 2], مجموع: [14, 16, 4], مضغوط: [18, 20, 4], حجم: [22, 24, 4] }[what]
      want(`${what} ${name}`, buf.readUIntLE(off + local, size), a); want(`${what} ${name} في الفهرس`, buf.readUIntLE(at + dir, size), b ?? a)
    }
    at += 46 + buf.readUInt16LE(at + 28) + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32)
  }
  want('عدد', count, n); want('عددُ القرص', buf.readUInt16LE(end + 8), n); want('طولُ الفهرس', buf.readUInt32LE(end + 12), at - from); want('آخرُه', at, end)
  return bad
}
/** ترويساتٌ تُزاد على طلبات Node (اختيارُ الطفرة) */
export const NODE = { headers: null }
async function send(base, step, dflt) {
  const who = step.as === undefined ? dflt : step.as, jar = who === null ? null : await actor(who)
  const headers = { Referer: L + (step.from ?? '/admin/purchases'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  let body = step.body
  if (step.files) {
    body = new FormData()
    const add = (k, v) => (v !== null && typeof v === 'object' ? Object.entries(v).forEach(([i, x]) => add(`${k}[${i}]`, x)) : body.append(k, v === null ? '' : String(v)))
    for (const [k, v] of Object.entries(step.body ?? {})) add(k, v)
    for (const [k, f] of Object.entries(step.files)) body.append(k, new Blob([f.bytes], { type: f.type }), f.name)
  } else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  if (base === N && NODE.headers) Object.assign(headers, NODE.headers)
  const r = same(await fetchPage(base, jar, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers }))
  if (r.status === 200 && /export\/xlsx/.test(step.path)) {
    const file = Buffer.from(await (await fetch(base + step.path, { headers: { Cookie: jar.ck(), ...(base === N ? NODE.headers : {}) } })).arrayBuffer())
    if (base === N) r.bad = badZip(file)
    r.parts = [...unzip(file)].map(([k, v]) => [k, v.replace(/\d{4}-\d\d-\d\dT[\d:]+\+04:00/g, '«now»')])
  } else if (r.status === 200 && /attachment|receipt-file/.test(step.path)) r.parts = [sha(r.text), (r.headers?.['content-type'] ?? '').toLowerCase().replace(/\s/g, ''), r.headers?.['x-content-type-options'], r.headers?.['content-disposition']]
  return r
}
let start = null
/** طلباتٌ تصطفّ عند قفلٍ يمسكه الاختبار بترتيبها، ثمّ يُترك: كلٌّ منها جاز فحصَه الأوّلَ قبل أن يكتب من سبقه */
async function queued(base, steps, lock, dflt) {
  const holder = await db.connect(), replies = [], left = new Set()
  try {
    await holder.query('begin'); await holder.query(lock)
    for (const s of steps) {
      left.add(s); replies.push(send(base, s, dflt).finally(() => left.delete(s)))
      for (let i = 0; left.has(s) && (await q(`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`))[0].n < left.size; i++) { if (i > 500) throw new Error(`لم يبلغ القفل: ${base}${s.path} ${JSON.stringify(await q(`select state, wait_event_type, wait_event, left(query, 120) as query from pg_stat_activity where datname = current_database() and state <> 'idle'`))}`); await sleep(20) }
    }
  } finally { await holder.query('commit'); holder.release() }
  return Promise.all(replies)
}
const repeated = async () => (await q(`select what from (select 'رقمُ أمر ' || number as what, business_id from purchase_orders union all select 'مرجعُ معاملة ' || reference, business_id from transactions where reference is not null union all select 'إعداد ' || key, business_id from settings where business_id is not null) w group by business_id, what having count(*) > 1`)).map((r) => 'تكرّر ' + r.what)
/** قيدُ سندِ مورّدٍ لا سندَ له */
const orphans = async () => (await q(`select id from journal_entries j where sourceable_type like '%SupplierInvoice' and not exists (select 1 from supplier_invoices i where i.id = j.sourceable_id)`)).map((r) => `قيدٌ يتيم ${r.id}`)
const orders = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => orders([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])))
export async function side(base, def) {
  // متزامنٌ يقرّر ترتيبُه نتيجتَه (either): مرجعُه كلُّ ترتيبٍ ممكنٍ في Laravel واحدًا بعد واحد، ويجب أن يساوي Node أحدَها
  if (def.either && base === L) { const alts = []; for (const order of orders(def.steps[0].parallel)) alts.push(await side(L, { ...def, either: false, steps: order.map((s) => ({ ...s })) })); return { alts } }
  if (def.read) {
    const reply = await send(base, def.steps[0], def.as)
    if (reply.status === 302 && def.as) await fetchPage(L, await actor(def.as), '/admin/suppliers') // وميضُ التحويل لا يُترك للصفحة التالية
    return { replies: [reply], sessions: {}, rows: {}, files: {}, live: [], broken: [] }
  }
  await rewind()
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  const placed = [[PUBLIC, def.pub], [DISK, def.disk]].flatMap(([dir, fs]) => Object.entries(fs ?? {}).map(([f, b]) => [resolve(dir, f), b])).map(([at, b]) => { mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, b); return at })
  start = await state.dumpState(NOISE)
  const [{ first }] = await q('select pg_current_xact_id()::text as first')
  const had = def.steps.some((s) => s.parallel) ? await repeated() : [] // ومنها ما في البذرة نفسها
  const lost = new Set(await orphans()), began = Date.now()
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), files = disk(), replies = []
  for (const step of def.steps) replies.push(...(def.held ? await queued(base, step.parallel, def.held, def.as) : [step.parallel ? await Promise.all(step.parallel.map((s) => send(base, s, def.as))) : await send(base, step, def.as)]))
  for (const f of placed) rmSync(f, { force: true })
  const sessions = {}
  for (const who of new Set(def.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  // معاملةٌ تُركت بلا commit يختمها ما بعدها على الاتّصال نفسه: صفوفُها عندئذٍ برقم معاملة كتابةِ الجلسة
  const open = base !== N ? [] : (await q(`select distinct t from (${TABLES.map((t) => `select '${t}' as t, xmin::text as at from ${t}`).join(' union all ')}) w where at::bigint > ${first} and at in (select xmin::text from sessions)`)).map((r) => `كُتب ${r.t} في معاملة الجلسة`)
  const end = await state.dumpState(NOISE), after = disk()
  const name = (f) => f.replace(FILE, '$1«name»$2')
  // أرقامٌ لا قيدَ فرادةٍ عليها: لا تتكرّر ولو تزامن أصحابُها
  const twice = def.steps.some((s) => s.parallel) ? (await repeated()).filter((x) => !had.includes(x)) : []
  return {
    replies, sessions, rows: await delta(start, end, began), raw: state.raw(),
    files: { added: Object.keys(after).filter((f) => !(f in files)).map((f) => `${name(f)} ${after[f].length}`).sort(), removed: Object.keys(files).filter((f) => !(f in after)).sort() },
    live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`),
    // أوّلُ حركةٍ لصنفٍ لا رفَّ له تضع رصيدَه في الفرع الأوّل بلا حركة (BranchStock::ensureAllocated): ليس خللًا
    broken: [...(await orphans()).filter((x) => !lost.has(x)), ...open, ...twice, ...ledgerNew(start, end), ...stockNew(start, end).violations.filter((v) => start.branch_stocks.some((b) => String(b.product_id) === /=(\d+)\|(\d+)/.exec(v)?.[2]))],
  }
}
const VOLATILE = /^(id|.*_id|number|reference|request_key|request_fingerprint|description)$/
/** المتزامنُ لا ترتيبَ له: تُقارَن الصفوفُ مجموعةً بلا معرّفاتها وأرقامها */
const loose = (rows) => Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c))))).sort()]))]))
const sorted = (o) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))
// طلباتٌ معًا: من سبق يتبدّل في Laravel نفسه (رقما سجلّي النشاط). يُحفظ جوابُ Node ويُسأل Laravel ثانيةً حتّى يبلغ المآلَ نفسَه كاملًا، ولا يُستثنى شيء (كما في auto/scenario.mjs)
export const run = again(async (def) => {
  const l = await side(L, def), n = await side(N, def), first = await compare(def, l, n)
  if (first.ok || !def.steps.some((s) => s.parallel)) return first
  for (let i = 0; i < 20; i++) { const r = await compare(def, await side(L, def), n); if (r.ok) { console.log(`# ${def.name}: مآلُ Node يساوي مآلَ Laravel في إعادته ${i + 1}`); return r } }
  return first
})
// فروقٌ معروفةٌ تضعها طبقةُ Node المشتركة لا هذا القسم (PROGRESS-C11 §7): بقيمتيها حرفًا، وتُعدّ وتُطبع في كلّ تشغيل، وما سواها فرقٌ يُسقط
const SHARED_HEADERS = [
  { h: 'vary', l: 'X-Inertia', n: ['x-inertia', null], on: (s) => s !== 409, why: 'vary: غائبٌ أو بحروفٍ صغيرة، وفي Laravel «X-Inertia»' },
  { h: 'vary', l: null, n: ['x-inertia', 'X-Inertia'], on: () => true, why: 'vary: زائدٌ حيث لا يرسله Laravel' },
  { h: 'content-type', l: 'text/html; charset=utf-8', n: [null], on: (s) => s >= 300 && s < 400, why: 'content-type: غائبٌ مع التحويل' },
  { h: 'content-type', l: 'application/json', n: ['application/json; charset=utf-8'], on: () => true, why: 'content-type: لاحقةُ charset زائدةٌ على JSON' },
  // غيابُ ترويسات الأمان وCache-Control لا يُستثنى هنا: على migration/integration يكتبها المخرجُ المشترك، فنقصُها فرق (C13)
  // وتضعها هناك على ما يسبق الوسيطَ أيضًا: قرارُ المالك 2026-12-24 (ج٤-٩)
  ...[['x-frame-options', 'SAMEORIGIN'], ['x-content-type-options', 'nosniff'], ['referrer-policy', 'strict-origin-when-cross-origin']].map(([h, v]) => ({ h, l: null, n: [v], on: (s) => [302, 303, 401, 419, 429].includes(s), why: h + ': زائدٌ حيث لا يرسله Laravel (ج٤-٩)' })),
  { h: 'link', n: [null], on: () => true, why: 'link: غائب، وفي Laravel تحميلٌ مسبقٌ لملفّات الواجهة' },
  { h: 'x-request-id', l: null, on: () => true, why: 'x-request-id: يزيده Node' },
]
export const SHARED_SEEN = new Map()
// compareResponses يتجاوز ترويساتِ 3xx، ومعظمُ الكتابات 302، ويقارن أوّلَ القيمة وحدَه: فهنا كلُّ ترويسةٍ محفوظةٍ بقيمتها
export function headerDiffs(a, b) {
  const diffs = []
  for (const h of new Set([...Object.keys(a.headers ?? {}), ...Object.keys(b.headers ?? {})])) {
    const [x, y] = [a.headers?.[h] ?? null, b.headers?.[h] ?? null]
    if (x === y) continue
    const k = SHARED_HEADERS.find((s) => s.h === h && (s.l === undefined || s.l === x) && (!s.n || s.n.includes(y)) && s.on(a.status))
    if (k) SHARED_SEEN.set(k.why, (SHARED_SEEN.get(k.why) ?? 0) + 1)
    else diffs.push({ path: h, laravel: x, node: y })
  }
  return diffs
}
export function compare(def, l, n) {
  if (l.alts) {
    const tries = l.alts.map((a) => {
      const diffs = [], eq = (what, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) diffs.push({ what, laravel: x, node: y }) }
      eq('الحالات', a.replies.map((r) => r.status).sort(), n.replies.flat().map((r) => r.status).sort()); eq('الصفوف', loose(a.rows), loose(n.rows)); eq('الجلسات', sorted(a.sessions), sorted(n.sessions)); eq('الملفّات', a.files, n.files); eq('الدفتر والمخزون', [], [...a.broken, ...n.broken]); diffs.push(...gate(a.raw, n.raw, { parallel: true, def, ignore: def.ignore }))
      return diffs
    })
    const diffs = tries.reduce((x, y) => (y.length < x.length ? y : x)), said = [...new Set(l.alts.flatMap((a) => Object.values(a.sessions).map((s) => s?.toast?.msg ?? '')))].join(' | ')
    return { name: def.name, ok: !diffs.length, diffs, statuses: l.alts[0].replies.map((r) => r.status), node: n.replies.flat().map((r) => r.status), said, wrote: `ترتيبات ${l.alts.length}` }
  }
  if (def.mask) l = { ...l, sessions: JSON.parse(def.mask(JSON.stringify(l.sessions))), rows: JSON.parse(def.mask(JSON.stringify(l.rows))) } // فرقٌ مقصودٌ موثَّق: ما يقوله Laravel يُبدَّل بما يجب أن يقوله Node
  const diffs = [], parallel = !def.held && def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  // سباقٌ يقرّر التوقيتُ حكمَه في Laravel نفسه (قيدُ الفرادة ⇒ 500 لمن تأخّر، أو يجده فيعيده): يُقارَن ما بقي في الجداول المسمّاة وحدها
  if (def.race) for (const s of [l, n]) { s.rows = Object.fromEntries(def.race.map((t) => [t, s.rows[t] ?? null])); if (s.replies.flat().some((r) => ![302, 500].includes(r.status))) diffs.push({ what: 'حالةٌ غير متوقَّعة', laravel: null, node: s.replies.flat().map((r) => r.status) }) }
  else l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    for (const d of compareResponses(a, b, gp).diffs) if (!d.path.startsWith('header.') && !(d.path === 'body-html' && (a.status === 422 || a.status >= 500 || a.parts)) && !(a.status === 422 && /^\$\.(exception|file|line|trace)$/.test(d.path))) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
    for (const d of headerDiffs(a, b)) diffs.push({ what: `ترويسة ${i} ${a.status} ${d.path}`, laravel: d.laravel, node: d.node })
    if (a.parts || b.parts) eq(`ملفّ ${i}`, a.parts, b.parts)
    if (b.bad?.length) diffs.push({ what: `حاويةُ الملفّ ${i}`, laravel: null, node: b.bad })
  })
  if (!parallel) eq('الجلسة', l.sessions, n.sessions)
  if (parallel) eq('الصفوف', loose(l.rows), loose(n.rows)); else for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null)
  if (l.raw && n.raw) diffs.push(...gate(l.raw, n.raw, { parallel, def, ignore: def.ignore, tables: def.race }))
  eq('الملفّات', l.files, n.files); eq('LiveStamp', l.live, n.live)
  // ورقةُ البوتيك تُسدَّد بصافيها: مبلغُ المصروف غيرُ قيده في الجانبين (والقيدُ نفسُه مقارَنٌ في الصفوف)
  if (def.net) for (const r of [l, n]) r.broken = r.broken.filter((b) => !b.startsWith('doc≠entry expenses'))
  if (l.broken.length || n.broken.length) diffs.push({ what: 'الدفتر والمخزون', laravel: l.broken, node: n.broken })
  // فرقٌ مقصودٌ موثَّق لا يُقارَن بـLaravel: ما يجب أن يقوله Node نفسُه
  if (def.intended) diffs.length = 0
  const wrong = def.expect?.(n); if (wrong) diffs.push({ what: 'المتوقَّع من Node', laravel: null, node: wrong })
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  const said = (r) => Object.values(r.sessions).map((s) => s?.errors?.default?.messages ? Object.values(s.errors.default.messages).flat()[0] : s?.toast?.msg ?? '').join(' | ')
  if (def.says && !said(l).includes(def.says)) diffs.push({ what: 'المتوقَّع من Laravel', laravel: said(l), node: def.says })
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, said: said(l), wrote: Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ') }
}
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: L=${JSON.stringify(a)?.slice(0, 260)} N=${JSON.stringify(b)?.slice(0, 260)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote} «${r.said.slice(0, 90)}»`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 5)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
