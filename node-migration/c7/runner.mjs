// C7 — مشغّلُ السيناريوهات: نسخةٌ من أداتَي ط0 (auto/scenario.mjs وstate.mjs) بتعديلاتٍ مسمّاة (مطلوبةٌ من L-FND في PROGRESS §7). إن تبدّل الأصلُ توقّف التشغيل بوضوح.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fetchPage, jarOf as plain, L, login, q } from '../auto/lib.mjs'
export { BASE as GATE, start as openGate, stop as closeGate } from '../c6/stub.mjs'
/** جلسةُ الفاعل: ‎`admin_a:2`‎ جلسةٌ مستقلّة بدّل صاحبُها فرعَه إلى 2 بمسار Laravel (المسارُ لـC4، والجلسةُ مشتركة) */
const branched = new Map()
export async function jarOf(key) {
  const [actor, branch] = key.split(':')
  if (!branch) return plain(actor)
  if (!branched.has(key)) {
    const jar = await login(actor), r = await fetchPage(L, jar, `/admin/branch/${branch}/switch`)
    if (r.status !== 302) throw new Error(`تبديلُ الفرع ${key}: ${r.status}`)
    branched.set(key, jar)
  }
  return branched.get(key)
}
const auto = resolve(import.meta.dirname, '../auto'), copy = resolve(import.meta.dirname, 'results'); mkdirSync(copy, { recursive: true })
function patched(name, edits) {
  let s = readFileSync(resolve(auto, name), 'utf8').replace(/from '\.\/(lib|ledger|moments|links)\.mjs'/g, `from '${auto}/$1.mjs'`)
  for (const [a, b] of edits) { if (!s.includes(a)) throw new Error(`${name}: لم يعد فيه «${a}»`); s = s.replace(a, () => b) }
  writeFileSync(resolve(copy, name), `import { db as pool } from '${auto}/lib.mjs'\nimport { unordered as asSets } from '${resolve(import.meta.dirname, 'unordered.mjs')}'\nimport { stub as gate, reset as resetGate } from '${resolve(auto, '../c6/stub.mjs')}'\n` + s); return import(resolve(copy, name))
}
const state = await patched('state.mjs', [
  // صفوفُ الفرق تُرتَّب بمعرّفها لا بموضعها في ملفّ الجدول
  ['if (d.inserted.length ||', "const by = (f) => (a, b) => (f(a) < f(b) ? -1 : 1), num = (r) => (typeof r.id === 'number' ? r.id : keyOf(r)); d.inserted.sort(by(num)); d.deleted.sort(by(num)); d.updated.sort(by((u) => num(u.after)))\n    if (d.inserted.length ||"],
  // استعلاماتٌ في Laravel بلا ORDER BY ترتيبُها موضعُ الصفّ في الملفّ؛ والاستعادةُ تترك صفوفًا ميتةً يُعاد استعمالُ مكانها متى شاءت القاعدة ⇒ يُرصّ الجدول فيبدأ النظامان من الموضع نفسه
  ['const seqs = await q(', "for (const t of dirty) if (!['sessions', 'cache', 'cache_locks'].includes(t)) await q(`vacuum full public.\"${t}\"`)\n  const seqs = await q("],
])
export const { deltaOf, dropBaseline, dumpState, restoreBaseline } = state
let packed = false
/** أوّلُ لقطةٍ في التشغيل تبدأ بجداولَ مرصوصة: وإلّا قرأ أوّلُ سيناريو صفوفَه بترتيبٍ غير ترتيب ما بعده */
export async function createBaseline() {
  if (!packed) for (const { t } of await q(`select tablename as t from pg_tables where schemaname = 'public'`)) await q(`vacuum full public."${t}"`)
  packed = true
  return state.createBaseline()
}
const STAMP = `select string_agg(c.key, ',' order by c.key) as s from cache c left join fnd_base.cache b on b.key = c.key where c.key like '%live-stamp%' and b.value is distinct from c.value`
const { runScenario: run } = await patched('scenario.mjs', [
  // `replay`: جوابُ Laravel محفوظٌ من تشغيلٍ سابق — لطفرات Node وحدها (c7/mutate.mjs)
  ['{ mutate, afterNode, baseDump, kept, held, flip } = {}', '{ mutate, afterNode, baseDump, kept, held, flip, record, replay, jarFor } = {}'],
  ['const jar = await jarOf(def.actor)', 'const jar = await jarFor(def.actor)'],
  ["for (const side of ['laravel', 'node']) {", "for (const side of replay ? ['node'] : ['laravel', 'node']) {"],
  // ختمُ LiveStamp (جدول cache مستثنى من فرق القاعدة)، و`invariant`: تزامنٌ قسمتُه غير حتميّة تُقارَن خاصّيّتُه النهائيّة لا صفوفُه
  ['states[side] = await dumpState(exclude);', `states[side] = await dumpState(exclude); (states.stamp ??= {})[side] = (await q(\`${STAMP}\`))[0].s; if (def.gate) (states.gate ??= {})[side] = JSON.stringify(def.steps.some((x) => x.parallel) ? [...new Set(gate.seen.map((x) => JSON.stringify(x)))].sort() : gate.seen); if (def.invariant) (states.prop ??= {})[side] = JSON.stringify(await q(def.invariant));`],
  ['const dL = await normaliseDelta(await deltaOf(baseDump, states.laravel), def.normalise),', "if (replay) { res.laravel = replay.res; live.laravel = replay.live; clock.laravel = replay.clock; states.stamp.laravel = replay.stamp; if (def.gate) states.gate.laravel = replay.gate; if (states.prop) states.prop.laravel = replay.prop }\n  const dL = replay ? replay.dL : await normaliseDelta(await deltaOf(baseDump, states.laravel), def.normalise),"],
  ['const unordered = def.unordered', "record?.({ res: res.laravel, live: live.laravel, clock: clock.laravel, dL, stamp: states.stamp.laravel, prop: states.prop?.laravel, gate: states.gate?.laravel })\n  const prop = states.prop && (states.prop.laravel === states.prop.node ? 'same' : `L=${states.prop.laravel} N=${states.prop.node}`)\n  const unordered = def.unordered"],
  ['const rowDiffs = unordered ?', "const rowDiffs = prop ? (prop === 'same' ? [] : [{ prop }]) : unordered ?"],
  // وكلُّ ما في الجلسة: المدخلُ المحفوظ وأسماءُ الوميض (بلا ترتيبها) والرابطُ السابق (بمضيفٍ واحد)
  // نصوصُ الأخطاء لا مفاتيحُها وحدها، وخطأُ القاعدة منها: Laravel المُصلَح يقول «أعد المحاولة» (Refusal)
  ['return { errors: textsOf(messages), toast: r.toast ?? null, old: r._old_input ?? null, keys: Object.keys(r).filter((k) => !/^(_|login_|password_hash_|errors$|toast$)/.test(k)).sort() }', "return { errors: Object.fromEntries(Object.entries(messages ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))), toast: r.toast ?? null, session: Object.fromEntries(Object.entries({ ...r, ...(r._previous?.url ? { _previous: { ...r._previous, url: r._previous.url.replace(N, L) } } : {}), _flash: { new: r._flash?.new ?? [], old: [...(r._flash?.old ?? [])].sort() } }).filter(([k]) => !['_token', 'errors', 'toast'].includes(k)).sort(([a], [b]) => (a < b ? -1 : 1))) }"],
  // قوائمُ بلا ORDER BY في Laravel: مجموعةٌ لا ترتيب (unordered.mjs)
  ['if (a.parallel) { // ترتيب', "for (const r of pairs.flat()) asSets(r)\n    if (a.parallel) { // ترتيب"],
  // المبلغُ «#» كان بكسرٍ أو بلا كسر: إضافةُ 20.5 ثمّ 35 تمرّ بـ20.5، والعكسُ يمرّ بـ35 — بحسب من سبق
  ["replace(/\\d+/g, '#')", "replace(/\\d+(\\.\\d+)?/g, '#')"],
  // `prep`: تجهيزٌ على الجانبين بعد الاستعادة لحالاتٍ لا يبلغها مسار (متجرٌ بلا شجرة، حسابٌ بنكيّ من قبلها…)
  ["const t1 = performance.now(); const rr = await restoreBaseline();", "const t1 = performance.now(); const rr = await restoreBaseline(); for (const p of def.prep ?? []) await q(p); if (def.gate) resetGate(def.gate);"],
  // `gate`: ما طُلب من Paymob (بديلٌ محلّيّ، c6/stub.mjs) يُقارَن كما تُقارَن القاعدة، وللخطوة أن تبدّل حالَه؛ ومرجعُ الرابط عشوائيّ، ودقيقةُ إنشائه قد تنقلب بين الطرفين (ts-now في الأداة الأصل). والمتزامنةُ مجموعةٌ: أيُّ طلبٍ سبق فلم يَسأل البوّابةَ ثانيه؟ يتبع التوقيت
  ['const s = subst(step, vars);', 'if (step.gate) gate.mode = step.gate; const s = subst(step, vars);'],
  ["where user_id = $1 order by last_activity desc limit 1`, [jar.id]).catch(() => []))[0]?.p ?? {}", "where user_id = $1 order by last_activity desc limit 1`, [jar.id]).catch(() => []))[0]?.p ?? {}; if (r.paymentLink?.reference) r.paymentLink.reference = r.paymentLink.reference.replace(/^pay-[a-z0-9]{32}$/, '«مرجع»'); if (Math.abs(Date.parse((r.paymentLink?.created_at ?? '') + '+04:00') - Date.now()) < 432e5) r.paymentLink.created_at = 'now'"],
  // `hold`: سباقٌ حتميّ — معاملةٌ تمسك الصفوفَ وتبدّلها والطلبُ ينتظرها، ثمّ تُثبَّت: أيعيد الطلبُ الفحصَ بعد القفل؟
  ['if (st.parallel) {', `if (st.hold) {
      const c = await pool.connect()
      try { await c.query('begin'); for (const s of st.hold) await c.query(s); const r = runStep(base, jar, st, vars); await new Promise((ok) => setTimeout(ok, 700)); await c.query('commit'); out.push({ r: await r, flash: await flashOf(jar) }) } finally { c.release() }
    } else if (st.parallel) {`],
  // طلباتٌ متزامنةٌ من جلسةٍ واحدة: وميضُها لآخر من كتب، فلا يُقارَن
  ['if (a.flash && !(a.parallel && def.steps[i].anyFlash) && JSON', "// أجوبةٌ مسجَّلة: الرابطُ السابق في الجلسة من يوم التسجيل لا من هذه القاعدة\n    if (replay) for (const x of [a, b]) if (x.flash?.session) { delete x.flash.session._previous; delete x.flash.session.inertia }\n    if (a.flash && !a.parallel && JSON"],
  ['const led = {', "if (states.gate && states.gate.laravel !== states.gate.node) respDiffs.push({ path: 'paymob', laravel: states.gate.laravel, node: states.gate.node })\n  if (states.stamp.laravel !== states.stamp.node) respDiffs.push({ path: 'live-stamp', laravel: states.stamp.laravel, node: states.stamp.node })\n  if (replay) states.laravel = baseDump\n  const led = {"],
  ['const ledgerEqual = JSON', 'const ledgerEqual = replay || JSON'],
])
export const runScenario = (def, o = {}) => run(def, { jarFor: jarOf, ...o })
export const FILES = ['edges', 'views', 'ledger', 'payroll', 'receivables', 'bank', 'billing', 'paymob', 'paymob_worlds', 'links', 'together', 'closed']
export const load = async (name) => (await import(resolve(import.meta.dirname, 'scenarios', name + '.mjs'))).default
/** حكمُ السيناريو: بلا فرقٍ وبلا 501 ولا 500 — إلّا `crash`: عطبُ 500 في Laravel نفسه (LARAVEL-DIFFERENCES ج٧) تُقارَن حالتُه والقاعدةُ لا نصُّ صفحة الخطأ */
export function verdict(d, r) {
  // `refused`: حارسُ Node على صفوفٍ لا تكتبها السياساتُ المتاحة — يرفض بالاسم (501) ولا يعرض رقمًا ناقصًا
  if (d.refused) return (r.ok = r.nodeStatuses.flat().every((s) => s === 501))
  // وضعُ التصحيح في المرجع يضيف إلى ردّ JSON المرفوض أثرَه (LARAVEL-DIFFERENCES، T5A و): ليس في الإنتاج
  const debug = r.respDiffs.filter((x) => ['$.exception', '$.file', '$.line', '$.trace', '$.previous'].includes(x.path) && x.node === '«absent»')
  if (debug.length) { r.respDiffs = r.respDiffs.filter((x) => !debug.includes(x)); r.ok = !r.respDiffs.length && !r.rowDiffs.length }
  // `random`: موضعٌ في الردّ يتبع رمزًا عشوائيًّا — وما سواه والقاعدةُ يُقارَنان
  if (d.random) { r.respDiffs = r.respDiffs.filter((x) => x.path !== d.random); r.ok = !r.respDiffs.length && !r.rowDiffs.length }
  if (d.crash) { r.respDiffs = r.respDiffs.filter((x) => x.path !== 'body-html'); r.ok = !r.respDiffs.length && !r.rowDiffs.length }
  return r.ok && r.nodeStatuses.flat().every((s) => s !== 501 && (s !== 500 || d.crash))
}
export const CLOSED = '2026-11-30'
/** الدفاترُ المقفلة لملفّ closed: صفُّ الإعداد في اللقطة نفسها، بمعرّفٍ لا يحرّك التسلسل */
export async function books(q, through) {
  await q(`delete from settings where business_id = 1 and key = 'books_closed_through'`)
  if (through) await q(`insert into settings (id, business_id, key, value, created_at, updated_at) values (0, 1, 'books_closed_through', $1, now(), now())`, [through])
}
