// C7 — متّجهاتُ الدوالّ الصرفة من PHP: آلافُ الحالات ببذرةٍ ثابتة، وحدودُها.   node c7/vectors.mjs [--only <دالّة>]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mulberry32 } from '../auto/fn-lib.mjs'
import '../slot.mjs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const POC = resolve(import.meta.dirname, '..')
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
// C7_SRC: نسخةٌ طافرةٌ من finance (c7/mutate.mjs)
const srv = (p) => import(pathToFileURL(resolve(process.env.C7_SRC ?? resolve(POC, 'server/app/finance'), 'support', p + '.js')).href)
const R = await srv('payroll_rules'), Pay = await srv('payroll'), A = await srv('depreciation'), Rec = await srv('receivables'), Bank = await srv('bank'), Lines = await srv('statement_file'), Dates = await srv('dates'), Sheet = await srv('sheet')
const { trans } = await import(pathToFileURL(resolve(POC, 'server/app/core/validation/translator.js')).href), { parse } = await import(pathToFileURL(resolve(POC, 'server/app/console/clock.js')).href)
const t = (s, r) => trans('ar', s, r)
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null
const rng = mulberry32(20261223), int = (a, b) => a + Math.floor(rng() * (b - a + 1)), pick = (l) => l[int(0, l.length - 1)]
const dec = (max, d = 3) => (rng() * max).toFixed(int(0, d)), day = () => new Date(Date.UTC(2024, 0, 1 + int(0, 1400))).toISOString().slice(0, 10)
const V = []
const add = (n, f, make) => { if (!only || only === f) for (let i = 0; i < n; i++) V.push([f, make(i)]) }
const fixed = (f, ...list) => { if (!only || only === f) for (const a of list) V.push([f, a]) }

const oddNumbers = [null, '', '0', '-0', '.', '-', '+', '5.', '.5', '-.0005', '1.0005', '1.0004', '0.9995', '-1.0005', '1e3', '1E-3', 'abc', ' 12.5 ', '--5', '+7.1239', '0005', '999999999.9995', 0, -0.0005, 1.0005, 0.1 + 0.2, 1234567.8915, '1,5', '٥']
fixed('of', ...oddNumbers.map((x) => [x]))
add(2500, 'of', () => [pick([dec(1000, 6), '-' + dec(50, 5), rng() * 500, int(-900, 900)])])
fixed('dec', [0], [1], [-1], [999], [1000], [-1000], [-999]); add(800, 'dec', () => [int(-2e6, 2e6)])
fixed('percent', [0, '5'], [3333, '12.5'], [1, '50'], [1, '49.999'], [500, '0.1'], [1, '100']); add(1500, 'percent', () => [int(0, 3e6), dec(100)])
fixed('divide', [5, 2], [1, 2], [0, 3], [7, 12], [6, 12]); add(500, 'divide', () => [int(0, 1e6), int(1, 40)])
fixed('accrual', [0], [-5], [6], [5], [1]); add(800, 'accrual', () => [int(-10, 9e5)])
const item = () => ({ amount: dec(20), penalty_notice_on: pick([null, '', day(), '2026-12-01', '2026-12-01 10:00:00']), penalty_hearing_on: pick([null, day(), '2026-12-01', '2026-12-02']), penalty_days: pick([null, '0', dec(6, 2), '5', '5.009', '5.01', '0.009', '0.01']) })
add(3000, 'penalty', () => [item(), int(0, 9e5), pick([28, 30, 31, 0])])
const rate = () => ({ party: pick(['employer', 'employee']), wage_basis: pick(['gross', 'basic']), ceiling: pick([null, dec(400).padEnd(1, '0'), '3000.000']), rate_percent: dec(20) })
add(1500, 'social', () => [Array.from({ length: int(0, 5) }, rate), int(0, 9e5), int(-1000, 2e5)])
const pline = () => ({ basic: dec(500, 5), allowances: dec(90, 4), overtime: dec(20), deductions: dec(300), sp_employee: pick([null, dec(9)]), net: dec(500), paid_amount: pick(['0', dec(500)]), paid: rng() < 0.2 })
add(1500, 'net', () => [pline()]); add(800, 'remaining', () => [pline()])
const asset = () => { const cost = Number(dec(5000)) + 1; return { status: pick(['نشط', 'نشط', 'نشط', 'مباع']), cost: cost.toFixed(3), salvage_value: pick(['0', (rng() * cost).toFixed(3)]), accumulated: pick(['0', (rng() * cost * 1.1).toFixed(3)]), life_months: pick([0, 1, 7, 36, int(1, 120)]), purchased_at: day(), depreciated_through: pick([null, null, day()]) } }
add(3000, 'due', () => [asset(), day()]); add(500, 'monthly', () => [asset()])
fixed('bucket', ...[-1, 0, 1, 30, 31, 60, 61, 90, 91, 5000].map((x) => [x]))
add(800, 'overdue', () => { const d = day(); return [d, new Date(Date.parse(d) + int(-3, 95) * 864e5 + int(0, 86399) * 1e3).toISOString().slice(0, 19).replace('T', ' ')] })
fixed('name', [{}], [{ label: '0', bank_name: 'x' }], [{ label: 'أ', bank_name: 'ب' }], [{ bank_name: 'NBO', iban: 'OM12' }], [{ bank_name: 'NBO', iban: 'O' }], [{ bank_name: 'ن', iban: '' }], [{ account_name: 'ح' }], [{ account_name: '0' }])
const dates = ['2026-1-5', '2026-12-10', '20261210', '1735689600', '5 December 2026', '2026-12-10 14:30', '10/12/2026', '2026/12/10', 'Dec 5, 2026', '2026-12-10T10:00:00', '12-10-2026', '10.12.2026', '45000', '46301.5', '45000.999', '59', '60', '61', '1', '1.5', '0', '0.5', 'abc', '31/12/2026', '2026-02-30', '٢٠٢٦-١٢-١٠', '10 ديسمبر 2026']
fixed('column', ...dates.filter((d) => !/abc|31\/12|٢|ديسمبر|^4|^5|^6|^1$|^1\.|^0/.test(d)).map((d) => [d]), [null])
fixed('date', ...dates.map((d) => [d])); add(400, 'date', () => [pick([String(int(1, 60000)), (rng() * 60000).toFixed(4), day()])])
const heads = ['التاريخ', ' تاريخ ', 'Date', 'VALUE DATE', 'البيان', 'المرجع', 'رقم المرجع', 'المبلغ', 'Amount', 'value', 'مدين', 'دائن', 'Credit Amount', 'x', null, '']
add(600, 'detect', () => [Array.from({ length: int(1, 7) }, () => pick(heads))])
const money = ['5', '-5.5', '1,250.500', ' 7 ', '1 000', '', null, 'x', '٥', '1e2', '\u00a012', '--1', '.5']
add(800, 'amount', () => { const at = () => pick([null, 0, 1, 2]); return [[pick(money), pick(money), pick(money)], { date: 0, desc: null, ref: null, amount: pick([null, null, 0, 2]), debit: at(), credit: at() }] })
add(300, 'print', () => [day(), pick([rng() * 100 - 50, 0.0005, -0.0004, 1234.5]), pick([null, ' R ', 'x']), pick([null, '', ' وصف '])])
// ملفّاتُ CSV: فواصلُ واقتباسٌ وأسطرٌ وترميزات
const cell = () => pick(['التاريخ', '2026-10-06', '650.500', '-120.000', '007', '1e3', '0', '-0', '+5', '5.', '.5', 'true', 'FALSE', '', '', ' ', 'نصّ مع مسافة', '"مقتبس"', '"فيه, فاصلة"', '"سطر\nثانٍ"', '"ضعف ""داخله"""', '"ذيل"بعده', '"آخره سطر\n"', '"a\\"b"', ' "قبله"', '12345678901234567', '1234567.891', '99999999999999.5', '0.1', '1.10', 'a\\"b', '#N/A', '1,5', '"x', '123 '])
const line = (d, n, safe) => Array.from({ length: n }, () => { let c = cell(); if (safe && /^"x$|\\/.test(c)) c = 'x'; return c }).join(d)
const encode1256 = (s) => { const map = new Map(); const dec = new TextDecoder('windows-1256'); for (let i = 0; i < 256; i++) map.set(dec.decode(Uint8Array.of(i)), i); return Buffer.from([...s].map((c) => map.get(c) ?? 63)) }
add(2500, 'csv', (i) => {
  const d = pick([',', ',', ';', '\t', '|']), n = int(1, 5), eol = pick(['\n', '\n', '\r\n', '\r']), rows = Array.from({ length: int(0, 7) }, () => (rng() < 0.12 ? '' : line(d, rng() < 0.8 ? n : int(1, 6), i % 5 !== 0)))
  const s = pick(['', '', '\uFEFF', `sep=${d}${eol}`]) + rows.join(eol).replace(/^a\\/, 'x') + pick(['', eol]) // «a\\» في أوّل الملفّ توقيعُ مكتبةٍ في libmagic فيرفضه Laravel: استثناءٌ معلَن (PROGRESS §4)
  return [(i % 7 === 0 && !s.startsWith('\uFEFF') ? encode1256(s) : Buffer.from(s)).toString('base64')]
})
add(120, 'xlsx', () => [Array.from({ length: int(1, 6) }, () => Array.from({ length: int(1, 5) }, () => pick(['التاريخ', '2026-10-06', 650.5, -120, 46301, 46301.25, 0.1 + 0.2, 1234567.891, '007', null, '', ' x ', 'أ&ب<ج>', 'سطر\nثانٍ', true, false, 1e21, 12])))])

const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a === b : JSON.stringify(a) === JSON.stringify(b))
const TS = {
  of: R.of, dec: R.dec, percent: R.percent, divide: R.divide, accrual: R.eosbAccrual, penalty: (i, b, d) => R.penaltyProblem(t, i, b, d), social: R.socialProtection,
  net: Pay.computeNet, remaining: Pay.remaining, bucket: Rec.bucketOf, name: (a) => Bank.displayName({ __: t }, { label: null, bank_name: null, iban: null, account_name: null, ...a }), column: Dates.dateColumn,
  overdue: (due, now) => Rec.daysOverdue(due, parse(now)),
  due: (a, th) => A.dueThrough({ ...a, cost: Number(a.cost), salvage_value: Number(a.salvage_value), accumulated: Number(a.accumulated) }, th), monthly: (a) => A.monthlyDepreciation(Number(a.cost), Number(a.salvage_value), a.life_months),
  detect: Lines.detectColumns, amount: Lines.rowAmount, date: Lines.parseDate, print: Lines.fingerprint, csv: (b) => Sheet.readSheet(Buffer.from(b, 'base64')),
}
const { C7_RECORD, C7_REPLAY } = process.env // يحفظ أجوبة PHP، أو يعيدها بلا PHP لطفرات TypeScript
let stdout
if (C7_REPLAY) stdout = readFileSync(C7_REPLAY, 'utf8')
else {
  const p = spawnSync('php', [resolve(import.meta.dirname, 'oracle.php')], { input: V.map(([f, a]) => JSON.stringify({ f, a })).join('\n') + '\n', encoding: 'utf8', maxBuffer: 1 << 28 })
  if (p.status !== 0) { console.log('FAIL oracle: ' + (p.stderr + p.stdout).slice(-600)); process.exit(1) }
  stdout = p.stdout
}
if (C7_RECORD) writeFileSync(C7_RECORD, stdout)
const out = stdout.trimEnd().split('\n').map((l) => JSON.parse(l)), sum = {}
if (out.length !== V.length) { console.log(`FAIL oracle: ${out.length} جوابًا لـ${V.length} متّجهًا`); process.exit(1) }
V.forEach(([f, a], i) => {
  const s = (sum[f] ??= { n: 0, bad: 0, named: 0 }); s.n++
  let got, threw, want = out[i].o
  try { got = f === 'xlsx' ? Sheet.readSheet(Buffer.from(want.file, 'base64')) : TS[f](...a) } catch (e) { threw = e }
  if (f === 'xlsx') want = want.rows
  if (threw?.constructor?.name === 'NotPorted') { s.named++; return }
  if (out[i].t !== undefined ? threw === undefined : threw !== undefined || !same(want, got)) { if (s.bad++ < 4) console.log(`   ✗ ${f}(${f === 'csv' ? JSON.stringify(Buffer.from(a[0], 'base64').toString()) : JSON.stringify(a).slice(0, 300)})\n      php ${out[i].t ?? JSON.stringify(want)?.slice(0, 400)}\n      ts  ${threw ? String(threw).slice(0, 200) : JSON.stringify(got)?.slice(0, 400)}`) }
})
// المعلَنُ رفضُه وحدَه يُرفض: عددُه ثابتٌ ببذرته
const NAMED = {}
let bad = 0; for (const [f, s] of Object.entries(sum)) if (s.named !== (NAMED[f] ?? 0)) s.bad += Math.abs(s.named - (NAMED[f] ?? 0))
for (const [f, s] of Object.entries(sum)) { bad += s.bad; console.log(`${s.bad ? 'FAIL' : 'PASS'} ${f}: ${s.n} متّجهًا، ${s.bad} فروق${s.named ? `، ${s.named} مرفوضٌ بالاسم (501)` : ''}`) }
console.log(`${bad ? 'FAIL' : 'ok'} vectors: ${V.length} متّجهًا في ${Object.keys(sum).length} دالّة، ${bad} فروق`)
process.exit(bad ? 1 : 0)
