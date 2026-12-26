// C16 — طفراتُ المولَّد: كلُّ شرطٍ في شيفرة القسم يُقلب في خادم Node الحيّ (وفي عامل المهامّ)، ويجب أن يفترق جانبُ Node عن نفسِه السليمة — وهي المطابِقةُ لـLaravel في writes/pages — في سيناريو واحدٍ على الأقلّ:
// الردّ، والجلسة، وكلُّ جدول، والذاكرة، والأقفال، والقرص، والنداءاتُ الخارجة.   bash c16/mutate.sh   (لا يُشغَّل مباشرةً: يلزمه خادمٌ بنسخةٍ مُطفَّرة)
//   C16_SENDERS=1: إرسالا المنصّة وحدهما بعالمهما (c16/senders.mjs)
//   C16_IDS=ملفّ JSON بأرقامٍ تُعاد وحدها   C16_SHARD=k/n   C16_CAP=200 (أكثرُ ما يُجرَّب للطفرة الواحدة من حالاتٍ بلغتها، الأخصُّ أوّلًا)   C16_ONLY=نمطُ الشرط
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import section, { actorsOf } from './scenarios.mjs'
import senders from './scenarios_senders.mjs'
import { igGraph } from './scenarios_panel.mjs'
import { cases as pages, users } from './pages.mjs'
import { cases as headerCases, shape as headerShape } from './headers.mjs'
import { alike, side, stateless } from './runner.mjs'
import { actor, fetchPage, id, N, OUT, POC, q, seedSenders, state, stub, world } from './world.mjs'
const SENDERS = !!process.env.C16_SENDERS, scenarios = SENDERS ? senders : section
const HAND = !!process.env.C16_HAND, [k, n] = (process.env.C16_SHARD ?? '0/1').split('/').map(Number), CAP = Number(process.env.C16_CAP ?? (process.env.C16_HAND ? 2000 : 200)), only = new RegExp(process.env.C16_ONLY ?? (process.env.C16_HAND ? '.' : SENDERS ? 'SignupQuoteWhatsApp|InvoiceSends|SendSignupQuote|SendPlatformInvoice|SubscriptionFile|SignupDocuments' : 'WhatsApp|Instagram|ChannelAutomations|AutomationsController|KeywordMatch|Integration|^config|^view'))
const LIST = JSON.parse(readFileSync(resolve(POC, 'server/app/t11/gen/generated/mutants.json'))), HITS = resolve(OUT, 'hits.txt'), DONE = resolve(OUT, `mut-${k}.jsonl`)
process.env.C16_HITS = HITS
const control = async (m) => (await fetch(`http://127.0.0.1:${process.env.C16_MUT_PORT}/${m}`, { signal: AbortSignal.timeout(5000) })).json()
const revive = () => spawnSync('bash', ['c16/up.sh', 'node'], { cwd: POC, env: process.env })
const arm = async (m) => { process.env.C16_MUT = String(m); rmSync(HITS, { force: true }); for (let i = 0; ; i++) { try { await control(m); await fetch(`${N}/webhooks/whatsapp`, { signal: AbortSignal.timeout(8000) }); await control(m); return } catch (e) { if (i === 4) throw e; revive() } } }
const reached = async () => new Set([...(await control(-1)), ...(existsSync(HITS) ? readFileSync(HITS, 'utf8').split(',').filter(Boolean).map(Number) : [])])
/** ما يراه المقارِن من جانب Node */
const page = async (c) => {
  await state.restoreBaseline(); await stub(igGraph())
  for (const s of [c.before ?? []].flat()) await q(s)
  await q("delete from cache where key like '%whatsapp-inbox-%'")
  const r = stateless(await fetchPage(N, c.who === null ? null : await actor(c.who), c.path, { xhr: !c.raw && !c.json && !c.html, headers: c.json ? { Accept: 'application/json' } : {} }))
  return { status: r.status, page: r.page, json: r.json, location: r.location, text: c.raw || c.html ? r.text : null, headers: HAND ? Object.fromEntries(Object.entries(r.headers ?? {}).filter(([h]) => /^(cache-control|content-type|content-length|location|link|vary|x-ratelimit|retry-after)/.test(h))) : 0, disposition: r.headers?.['content-disposition'] ?? null, type: r.headers?.['content-type'] ?? null }
}
/** الجداولُ مرتَّبةً بأسمائها، والمعدَّلُ بأعمدته التي تبدّلت وحدها (وقتُ البذرة يشيخ أثناء التشغيل) */
const lean = (rows) => Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, { ...d, updated: d.updated.map(({ before, after }) => ({ id: after.id, ...Object.fromEntries(Object.entries(after).filter(([c, v]) => !alike(v, before[c]) || c === 'updated_at')) })) }]))
const shape = async (c) => {
  if (c.head) { await state.restoreBaseline(); await stub([]); await q("delete from cache where key like '%whatsapp-inbox-%'"); return headerShape(N, c.head) }
  if (c.page) return page(c)
  const r = await side(N, c.def); r.replies.flat().forEach((x) => x && stateless(x))
  const parallel = c.def.steps.some((s) => s.parallel)
  return { r: r.replies.map((x) => (Array.isArray(x) ? x.map((y) => y.status).sort() : x && { status: x.status, page: x.page, json: x.json, location: x.location, text: x.status < 400 && !x.page && !x.json ? x.text : null })), sessions: c.def.anyOrder ? 0 : r.sessions, rows: parallel ? Object.fromEntries(Object.entries(r.rows).map(([t, d]) => [t, [d.inserted.length, d.updated.length, d.deleted.length]])) : lean(r.rows), live: r.live.length, cache: parallel ? 0 : r.cache, locks: r.locks, disk: c.def.anyDisk ? 0 : r.disk, probe: r.probe, calls: parallel ? r.calls.length : r.calls }
}
const plain = (x) => JSON.parse(JSON.stringify(x ?? null, (_, v) => (typeof v === 'number' && v > 17e8 && v < 2e9 ? String(v) : v))) // الثواني نصٌّ لتسعَها مهلةُ close()
const once = async (c, m) => {
  await arm(m)
  let t; const stop = new Promise((_, no) => (t = setTimeout(() => no(new Error('timeout')), 25000)))
  try { return plain(await Promise.race([shape(c), stop])) } catch (e) { if (e.message === 'timeout') revive(); return { broke: e.message.slice(0, 80) } } finally { clearTimeout(t) }
}
const first = (a, b, p = '') => { if (alike(a, b)) return null; if (a && b && typeof a === 'object' && typeof b === 'object') for (const x of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[x], b[x], `${p}.${x}`); if (d) return d } return `${p}: ${JSON.stringify(a)?.slice(0, 160)} ≠ ${JSON.stringify(b)?.slice(0, 160)}` }
const t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(0)
await world([...new Set([...(SENDERS ? ['super', 'psales'] : actorsOf(scenarios({}))), ...users])], async () => {
  if (SENDERS) await seedSenders()
  const all = [...scenarios(id).map((def) => ({ def, name: def.name, cost: def.steps.filter((s) => s.job || s.call || s.run || s.when).length })), ...(SENDERS ? [] : pages()).flatMap((c) => c.as.map((who) => ({ ...c, who, page: true, cost: 0, name: `${c.path} ${c.note ?? ''} [${who}]` })))].flatMap((c) => (HAND && c.page && !c.raw && !c.json && !c.note ? [c, { ...c, html: true, name: c.name + ' html' }] : [c]))
  if (HAND) all.push(...headerCases().map((c) => ({ head: c, cost: 0, name: `ترويسات ${c.method ?? 'GET'} ${c.path.slice(0, 60)} [${c.as ?? ''}] ${Object.keys(c.headers ?? {})}` })))
  if (process.env.C16_CASES) all.splice(0, all.length, ...all.filter((c) => new RegExp(process.env.C16_CASES).test(c.name)))
  const base = [], hit = new Map(), size = []
  for (let i = 0; i < all.length; i++) { base[i] = await once(all[i], -1); const h = await reached(); size[i] = h.size; for (const m of h) (hit.get(m) ?? hit.set(m, []).get(m)).push(i) }
  // حالةٌ لا يتطابق تشغيلان متتاليان منها (رمزٌ عشوائيّ) لا تقتل طفرة؛ وما افترق عن أساسٍ قديم يُقاس بأساسٍ أُخذ الآن
  const steady = new Map(), firm = async (i) => { if (!steady.has(i)) { const a = await once(all[i], -1), d = first(a, await once(all[i], -1)); if (d) console.error(`# لا يثبت: ${all[i].name} — ${d}`); steady.set(i, !d) } return steady.get(i) }
  const differs = async (i, m) => { if (/^config/.test(LIST[m]) && !all[i].cost) revive(); const x = await once(all[i], m); if (process.env.C16_DEBUG) console.error(`? ${LIST[m]} | ${all[i].name} | ${first(x, base[i])} | ${JSON.stringify(x).slice(0, 700)}`); if (alike(x, base[i])) return false; base[i] = await once(all[i], -1); return !alike(x, base[i]) && firm(i) }
  const dead = base.filter((b) => b.broke); if (dead.length) { console.error('# أساسٌ معطوب', dead.length, dead[0]); process.exitCode = 1; return }
  if (process.env.C16_FIRM) { for (let i = 0; i < all.length; i++) await firm(i); return }
  console.error(`# الأساس ${all.length} حالة ${sec()}ث`)
  const scope = Object.entries(LIST).filter(([, w]) => only.test(w)).map(([i]) => Number(i))
  const done = process.env.C16_RESUME && existsSync(DONE) ? new Set(readFileSync(DONE, 'utf8').trim().split('\n').map((l) => JSON.parse(l).m)) : null // C16_RESUME=1: يُكمل ما توقّف
  if (!done) writeFileSync(DONE, ''); if (k === 0) writeFileSync(resolve(OUT, 'mut-missed.json'), JSON.stringify(scope.filter((m) => !hit.has(m)).map((m) => LIST[m]), null, 1))
  const ids = process.env.C16_IDS ? new Set(JSON.parse(readFileSync(process.env.C16_IDS))) : null // إعادةُ أرقامٍ بعينها
  const mine = scope.filter((m) => hit.has(m) && (!ids || ids.has(m))).filter((m, i) => i % n === k && !done?.has(m))
  for (const m of mine) {
    const xs = hit.get(m).sort((a, b) => all[a].cost - all[b].cost || size[a] - size[b]), pick = xs.length <= CAP ? xs : [...xs.slice(0, CAP / 2), ...xs.slice(CAP / 2).filter((_, i, r) => i % Math.ceil(r.length / (CAP / 2)) === 0)]
    if (/^config/.test(LIST[m])) pick.sort((a, b) => all[b].cost - all[a].cost).splice(6) // الإعدادُ يُقرأ مرّةً في عمر العمليّة: المهامُّ (عمليّةٌ جديدة) أوّلًا، وغيرُها بإقلاعٍ جديد
    let by = null
    for (const i of pick) if (await differs(i, m)) { by = all[i].name; break }
    appendFileSync(DONE, JSON.stringify({ m, at: LIST[m], by, reached: xs.length, tried: pick.length }) + '\n')
  }
  // ناجيةٌ لا يفسّرها c16/equivalents.json (الموضعُ ← السبب) تُسقط الخطوة
  const why = Object.keys(JSON.parse(readFileSync(resolve(import.meta.dirname, 'equivalents.json')))), excused = (raw) => { const at = raw.replace(/^(hand\/[\w/]+\.ts):\d+/, '$1'); /* سطرُ المكتوب بيد يتبدّل، وشرطُه لا */ return why.some((w) => (w.endsWith('*') ? at.startsWith(w.slice(0, -1)) : at === w || at.startsWith(w + ' '))) }, left = readFileSync(DONE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => !r.by && !excused(r.at))
  for (const r of left) console.log(`   ✗ نجت بلا سبب: ${r.at} (${r.reached})`)
  if (left.length) process.exitCode = 1
  console.log(JSON.stringify({ shard: k, scope: scope.length, mine: mine.length, shaky: [...steady].filter(([, v]) => !v).map(([i]) => all[i].name), sec: sec() }))
})
process.exit(process.exitCode ?? 0)
