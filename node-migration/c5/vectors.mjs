// C5 — دوالُّ الصندوق المجرّدة أمام نظائرها في PHP (c5/vectors.php): متّجهاتٌ عشوائيّةٌ ببذرةٍ ثابتة ومعها الحدود.   node c5/vectors.mjs [اسم دالّة]
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mulberry32 } from '../auto/fn-lib.mjs'
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'c5/results'); mkdirSync(OUT, { recursive: true })
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
// وحداتٌ تقرأ ملفّاتِ التطبيق عند تحميلها: يكفيها مسارُه، ولا خادمَ يُقلَع
const core = createRequire(resolve(POC, 'server/package.json')).resolve('@adonisjs/core/services/app')
const { setApp } = await import(pathToFileURL(core).href); setApp({ makePath: (...p) => resolve(POC, 'server', ...p), booted: () => {}, container: { make: async () => ({}) } })
const M = (f) => import(pathToFileURL(resolve(POC, 'server/app', f)).href)
const [Receipts, Loyalty, Stock, Flags, Coupons, Custom, Lines, Money, Round, Quote, Php, Ret, Json] = await Promise.all(['pos/support/receipts.js', 'pos/support/loyalty.js', 'pos/support/till_stock.js', 'pos/support/flags.js', 'pos/support/coupons.js', 'pos/support/custom.js', 'pos/support/lines.js', 't3/money.js', 't5/round.js', 't3/loyalty.js', 'reports/php.js', 't3d/ret.js', 'pos/support/json.js'].map(M))
const rng = mulberry32(5), pick = (a) => a[Math.floor(rng() * a.length)], chance = (p) => rng() < p, int = (a, b) => a + Math.floor(rng() * (b - a + 1))
const money = (max = 200) => (chance(0.1) ? 0 : chance(0.3) ? int(0, max) : Math.round(rng() * max * 1000) / 1000)
const times = (n, fn) => Array.from({ length: n }, fn)
const CH = [...'أإآٱىةؤئابتسنمو ابجدABCxyz0123٠١٢٣٤٥٦٧٨٩۰۱۲۳۴٥۶۷۸۹ًٌٍَُِّْـٰ  \t\u00a0-_+().،/%é']
const text = (n = 14) => times(int(0, n), () => pick(CH)).join('')
const phone = () => pick([() => '9' + times(7, () => int(0, 9)).join(''), () => '+968 9' + times(7, () => int(0, 9)).join(''), () => '00968' + int(1e7, 99999999), () => [...String(int(1e7, 99999999))].map((d) => '٠١٢٣٤٥٦٧٨٩'[d]).join(''), () => '(' + int(100, 999) + ') ' + int(1000, 9999), () => text(10), () => '', () => null, () => '+971 50 ' + int(1e6, 9999999), () => ' ' + int(1, 99999)])()
const rules = () => ({ on: chance(0.95), redeem: chance(0.95), earn_rate: 5, min_points: pick([0, 0, 50, 100, 333]), mode: pick(['fixed', 'percent']), points: pick([1, 3, 7, 100, 100, 250]), value: pick([0, 0.1, 1, 1.255, 0.333, 5]), percent: pick([0, 1, 5, 12.5, 33.333, 100]), min_invoice: pick([0, 0, 5, 20.5]), max_pct: pick([null, null, 0, 10, 33.333, 50, 100]), max_amount: pick([null, null, 0, 1.5, 3.333, 50]) })
const loose = () => { const r = rules(); for (const k of Object.keys(r)) { if (chance(0.15)) delete r[k]; else if (chance(0.15)) r[k] = pick([null, 'x', String(r[k]), -5, true, false, '', 1e9, [], '1e2']) } return r }
const customer = () => { const m = pick([null, 1, 2, 2, 6, 12, 12, 12]); return { notes: pick([null, '', ' ', 'ملاحظة', '0']), alert_type: pick([null, 'warning', 'block', 'x', '']), alert_reason: pick([null, 'سبب', '']), birth_month: m, birth_day: m === null ? pick([null, 5]) : pick([null, 1, 28, 29, 30, 31, int(1, 28)]), birth_year: pick([null, 1990]) } }
const day = () => pick(['2026-12-23 10:00:00', '2026-12-31 23:59:59', '2027-01-01 00:00:00', '2028-02-28 12:00:00', '2028-02-29 00:00:00', '2027-02-28 09:00:00', '2027-02-01 00:00:00'])
const { C } = await M('pos/constants.js')
const settings = () => Object.fromEntries([...C.FLAGS.TOGGLES, C.FLAGS.BIRTHDAY_DAYS].filter(() => chance(0.5)).map((k) => [k, k === C.FLAGS.BIRTHDAY_DAYS ? pick(['0', '7', '30', '999', 'x', '', '-3', '12.9']) : pick(['0', '1', '', '2'])]))
const shelf = () => { let at = 0; return times(pick([0, 1, 5, 40, 90, 300]), () => ({ id: (at += int(1, 3)), qty: int(-5, 500), stock_status: pick(['متوفر', 'منخفض', 'نفد المخزون', 'غير مرتبط بالمخزون']) })) }
const known = (list) => { const x = Stock.index(list), h = x.h.join(''); return pick([() => ({}), () => ({ v: x.v }), () => ({ v: 'old', b: x.b, h }), () => ({ v: 'old', b: x.b, h: chance(0.5) ? 'f'.repeat(h.length) : 'f'.repeat(C.STOCK.HASH) + h.slice(C.STOCK.HASH) }), () => ({ v: 'old', b: x.b + 1, h }), () => ({ v: 'old', b: String(x.b), h: h.slice(1) }), () => ({ v: 'old', b: x.b, h: 'Z' + h.slice(1) }), () => ({ v: 7, b: x.b, h }), () => ({ v: 'old', b: x.b, h: null })])() }
const field = () => ({ id: pick([1, 2, '3', 0, null]), label: pick(['لون', 'x']), label_en: pick([null, '', 'Colour']), type: pick(['select', 'multi_select', 'checkbox', 'number', 'short_text', 'long_text']), internal: chance(0.3), values: times(int(0, 3), () => ({ label: pick(['أحمر', '12.5', '']), label_en: pick([null, 'Red', '']), ...(chance(0.5) ? { option_id: pick([1, 2, 0]) } : {}) })) })
const details = () => pick([() => null, () => ({ v: C.CUSTOM.SNAPSHOT_VERSION, mode: 'value', template: { id: 1, name: 'باقة', name_en: pick([null, 'Bouquet']) }, base_label: { label: 'القيمة', label_en: 'Base' }, base_value: pick([1, 2.5, 0]), fields: times(int(0, 4), field) }), () => ({ mode: 'value', flower_value: pick([7, 2.25, '3']), colors: pick([[' أحمر ', '', 'أبيض'], [], null]), packaging_label: pick(['ذهبيّ', '', null]), florist_notes: 'هدوء', notes: ' x ' }), () => ({})])()
const row = (id) => ({ id, name: text(8), points: int(0, 50), context: { alert: null, birthday_in: pick([null, 3]), note: pick([null, 'أ/ب "ج"']) } })
const lines = () => times(int(1, 6), () => ({ net: int(-10, 90000), rate: pick([0, 5, 5, 10, 12.5, 100]) }))
const at = (d) => Php.parseLocal?.(d) ?? Date.parse(d.replace(' ', 'T') + 'Z')
const S = {
  fold: [() => times(2500, () => [text()]).concat([[null], ['']]), Receipts.fold],
  words: [() => times(800, () => [text(40)]), Receipts.words],
  phoneNeedle: [() => times(2500, () => [String(phone() ?? '')]).concat([['00'], ['0012'], ['12\n'], ['1.2/3']]), Receipts.phoneNeedle],
  phoneKeys: [() => times(2500, () => [phone(), phone()]), Receipts.phoneKeys],
  cap: [() => times(4000, () => [rules(), money(), money()]), Loyalty.cap],
  claimed: [() => times(3000, () => [loose()]).concat([[null], ['x'], [[]], [7]]), Loyalty.claimedRules],
  follows: [() => times(4000, () => { const r = rules(), base = money(), other = chance(0.3) ? money(20) : 0, n = pick([0, 50, 100, 300, 777]), q = Quote.quote(r, n, base, other, n); return [r, chance(0.7) ? q.points : n, chance(0.7) ? q.discount : money(5), base, other] }), Loyalty.follows],
  sameRules: [() => times(3000, () => { const a = rules(), b = chance(0.8) ? { ...a } : rules(); if (chance(0.5)) { const k = pick(Object.keys(a)); b[k] = pick([rules()[k], typeof a[k] === 'number' ? a[k] + 1e-10 : a[k], typeof a[k] === 'number' ? a[k] + 1e-6 : null]) } return [a, b] }), Loyalty.sameRules],
  bucketsFor: [() => times(400, () => [int(0, 20000)]).concat(times(40, (_, i) => [2 ** i % 100000])), Stock.bucketsFor],
  index: [() => times(150, () => [shelf()]), (l) => { const { b, h, v } = Stock.index(l); return { b, h, v } }],
  answer: [() => times(600, () => { const l = shelf(); return [l, known(l), '1:1'] }), Stock.answer],
  birthday: [() => times(3000, () => [customer(), day()]), (c, d) => Flags.daysToBirthday(c, at(d))],
  context: [() => times(4000, () => [customer(), settings(), day()]), (c, s, d) => Flags.context(c, s, at(d))],
  customerHash: [() => times(600, () => [times(int(0, 6), (_, i) => row(i + 1))]), Flags.bucketHash],
  discountFor: [() => times(3000, () => [{ type: pick(['نسبة', 'مبلغ', 'x']), value: money(60), min_order: pick([0, 0, 10.5, 100]) }, money()]), Coupons.discountFor],
  identity: [() => times(2000, () => [chance(0.2) ? null : { id: int(1, 9), phone: phone() }, phone()]), Coupons.identity],
  kept: [() => times(6000, () => { const points = int(1, 900), gross_baisa = pick([0, int(1, 90000)]); return [{ points, discount_baisa: pick([0, int(1, 9000)]), gross_baisa }, int(0, 90000), pick([0, int(0, 9000)]), int(0, points)] }), Ret.kept],
  document: [() => times(5000, () => [lines(), pick([0, int(0, 200000)]), chance(0.5)]), Money.documentTax],
  baisa: [() => times(3000, () => [pick([money(), rng() * 100, 1.0005, 0.0005, 2.0015, -3, 1e-7, 123456.7895])]), Money.baisa],
  effective: [() => times(3000, () => [money(20), pick([0, 5, 12.5, 33.33, 100, 7.777])]), (q, w) => Lines.effective({ quantity: q, wastage_percent: w })],
  units: [() => times(3000, () => [pick([money(50), rng() * 9, 3.00004, 3.00005, 2.99999, 0])]), Round.units],
  view: [() => ['ar', 'en'].flatMap((l) => times(800, () => [l, details()])), (d, l) => Custom.view({ locale: l }, d)],
  resumeFields: [() => times(1500, () => [details()]), Custom.resumeFields],
  // النصُّ نفسُه لا معناه: ‎5.0‎ و‎1.0e+15‎ و‎-0.0‎ و‎\/‎ وحدودُ العلمَين
  json: [() => { const f = (x) => ({ $f: String(x) }), all = ['-0', 0, 5, -5, 1.5, 0.0001, 0.00009999, 0.00001, -0.00002, 1e14, 999999999999999, 1e15, 1.5e15, 1.25e20, -1e16, 123456.789, 0.1, 1 / 3].map(f), ints = [0, 7, -3, 1e15, 9007199254740991, -9007199254740991]; return [{}, { u: 1 }, { s: 1 }, { z: 1 }, { u: 1, s: 1, z: 1 }].flatMap((o) => [...all, ...ints, null, true, false, 'أ/ب "ج"\n\u2028é😀', '', [], all, [ints, [all[2]]], { 'ا/x': all[2], b: [null, { c: all[11] }] }].map((v) => [v, o])) }, (v, o) => { const real = (x) => (Array.isArray(x) ? x.map(real) : x && typeof x === 'object' ? ('$f' in x ? Json.float(Number(x.$f)) : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, real(y)]))) : x); return Json.json(real(v), { unicode: Boolean(o.u), slashes: Boolean(o.s), zero: Boolean(o.z) }) }],
}
const cases = []
for (const [f, [make]] of Object.entries(S)) if (!process.argv[2] || process.argv[2].startsWith('--') || process.argv[2] === f) for (const a of make()) cases.push(f === 'view' ? { f, a: [a[1]], l: a[0] } : { f, a })
const inF = resolve(OUT, 'vectors.in.jsonl'), outF = resolve(OUT, 'vectors.out.jsonl')
writeFileSync(inF, cases.map((c) => JSON.stringify(c)).join('\n') + '\n')
const p = spawnSync('php', [resolve(POC, 'c5/vectors.php'), inF, outF], { encoding: 'utf8', maxBuffer: 1 << 26 })
if (p.status !== 0) { console.log('FAIL  [c5] أوراكل المتّجهات: ' + (p.stderr + p.stdout).slice(0, 1500)); process.exit(1) }
const dec = (v) => (Array.isArray(v) ? v.map(dec) : v && typeof v === 'object' ? ('$f' in v ? Number(v.$f) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v)
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? (Object.keys(v).length ? Object.fromEntries(Object.entries(v).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, x]) => [k, canon(x?.value !== undefined && x.constructor.name === 'PhpFloat' ? x.value : x)])) : []) : v)
const want = readFileSync(outF, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l)), stats = {}, expected = want.map((w) => (w.throws ? null : JSON.stringify(canon(dec(w.out)))))
/** null = مطابق */
function check(i) {
  const c = cases[i], w = want[i]
  let got
  try { got = c.l ? S[c.f][1](...c.a, c.l) : S[c.f][1](...c.a) } catch (e) { return w.throws ? null : { a: c.a, php: dec(w.out), ts: String(e) } }
  return w.throws ? { a: c.a, php: w.throws, ts: got } : JSON.stringify(canon(got ?? null)) !== expected[i] ? { a: c.a, php: dec(w.out), ts: got } : null
}
let failed = 0
const mut = () => (globalThis.__mut ??= { set: new Set(), hit: new Set() }), reach = new Map()
cases.forEach((c, i) => {
  const s = (stats[c.f] ??= { at: i, n: 0, bad: [], threw: 0 }); mut().hit.clear()
  s.n++; if (want[i].throws) s.threw++
  const bad = check(i); if (bad) s.bad.push(bad)
  for (const m of mut().hit) if (!reach.get(m)?.has(c.f)) reach.set(m, (reach.get(m) ?? new Set()).add(c.f))
})
for (const [f, s] of Object.entries(stats)) { for (const b of s.bad.slice(0, 3)) console.log('  ✗', JSON.stringify(b).slice(0, 600)); if (s.bad.length) failed++; console.log(`${s.bad.length ? 'FAIL' : 'PASS'}  [c5] ${f} — ${s.n} متّجهًا، ${s.bad.length} فرقًا${s.threw ? `، ${s.threw} رميًا في PHP` : ''}`) }
// ‎--mutants‎ على البناء المفخَّخ (c5/mutate.mjs build): كلُّ طفرةٍ تمرّ بها دالّةٌ مجرّدة تُفسَد وتُعاد متّجهاتُ دوالّها حتى يظهر فرق
if (process.argv.includes('--mutants')) {
  const killed = {}
  for (const [m, fns] of reach) {
    mut().set = new Set([m])
    for (const f of fns) { const { at, n } = stats[f]; for (let i = at; i < at + n && !killed[m]; i++) if (check(i)) killed[m] = `متّجهات ${f}` }
    mut().set = new Set()
  }
  writeFileSync(resolve(OUT, 'killed.vectors.json'), JSON.stringify(killed, null, 1))
  console.log(`[c5] طفراتُ المتّجهات: يمرّ بها ${reach.size}، قُتل ${Object.keys(killed).length}`)
  if (!reach.size) failed++
}
process.exit(failed ? 1 : 0)
