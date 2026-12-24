// C3 — مطابقةُ الدوالّ الصغيرة بـPHP على آلاف المتّجهات (بذرةٌ ثابتة).   node --import …/ts-exec c3/fn.mjs [--mutant]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { f, mulberry32 } from '../auto/fn-lib.mjs'
const POC = resolve(import.meta.dirname, '..'), RES = resolve(POC, 'results/c3-fn'); mkdirSync(RES, { recursive: true })
const DIR = `../server/app/${process.env.C3_CONSOLE ?? 'console'}`
const T = await import('./fn-specs.js'); const { parsePolicy } = await import(DIR + '/support/policies.js'); const { phone } = await import(DIR + '/commands/subscriptions_notify.js'); const { jsonDecode, jsonEncode } = await import(DIR + '/support/str.js')
const mutant = process.argv.includes('--mutant'); const r = mulberry32(20261223); const pick = (a) => a[Math.floor(r() * a.length)]; const int = (a, b) => a + Math.floor(r() * (b - a + 1))
const many = (n, g) => Array.from({ length: n }, g)
const amounts = [0, -0, 0.001, 0.0005, 0.004, 0.005, 0.045, 1.005, 999.9995, 1234567.891, -1.5, -0.0004, 1e9, 0.1 + 0.2]
const money = () => (r() < 0.2 ? pick(amounts) : Number((r() * 10 ** int(0, 7)).toFixed(int(0, 5))) * (r() < 0.1 ? -1 : 1))
const letters = ['ا', 'ب', 'ة', ' ', 'a', 'Z', '.', '،', '—', '日', '한', '🌹', 'ً', '\n', 'é', '0']
const text = (max) => many(int(0, max), () => pick(letters)).join('')
const d = (y, m, k) => `${y}-${String(m).padStart(2, '0')}-${String(k).padStart(2, '0')}`; const date = () => d(int(2025, 2028), int(1, 12), int(1, 28))
const last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const near = () => { const y = pick([2026, 2028]), m = int(1, 12), one = () => { const k = r() < 0.7 ? m : int(1, 12); return r() < 0.3 ? null : d(y, k, pick([1, last(y, k), int(1, last(y, k))])) }; return [one(), one(), d(y, m, 1)] }
const ends = () => { const m = pick([1, 3, 5, 7, 8, 10, 12]); return [pick([null, d(2026, m, 31), d(2026, m, 1)]), pick([null, d(2026, m, 31), d(2026, m, 1)]), d(2026, m, 1)] }
const js = (k) => { const t = int(0, k > 0 ? 7 : 5); return t === 0 ? 'null' : t === 1 ? pick(['true', 'false']) : t === 2 ? String(int(-1e6, 1e6)) : t === 3 ? pick(['1.50', '2.0', '1e3', '0.1', '1E-7', '123456789012345678', '-0.0', '1e25', '100000000000000000000', '3.14159265358979']) : t < 6 ? JSON.stringify(text(6)) : t === 6 ? '[' + many(int(0, 3), () => js(k - 1)).join(',') + ']' : '{' + many(int(1, 3), (_, i) => JSON.stringify('k' + i + pick(['', 'ع', '/'])) + ': ' + js(k - 1)).join(', ') + '}' }
const SPECS = [
  ['Money::amount', 'C3Fn::amount', T.amount, many(6000, () => [f(money()), { code: pick(['OMR', 'USD', 'KWD']), decimals: int(0, 4), symbol: 'x', before: false }])],
  ['Str::limit', 'Illuminate\\Support\\Str::limit', T.limit, many(4000, () => [text(40), int(1, 30), pick(['...', '', '…'])])],
  ['mb_strwidth, every code point', 'C3Fn::widths', T.widths, many(1088, (_, i) => [i * 1024])],
  ['__ replacements', '__', T.say, many(4000, () => [many(int(1, 6), () => pick([':name', ':n', ':N', ':Name', ':NAME', ' و', ':names', '%', ':d من :t', ':x'])).join(''), Object.fromEntries(many(int(1, 3), () => [pick(['name', 'n', 'd', 't', 'names']), pick(['سعيد', 'ali b', ':n', '', 'é', 7])]))])],
  ['round(,6)', 'C3Fn::round6', T.round6, many(4000, () => [f(r() * 10 ** int(-3, 6))])],
  ['InvoiceLoyalty::floor', 'C3Fn::floor6', T.floor6, many(4000, () => [f(r() < 0.5 ? int(0, 500) + pick([0, -1e-7, 1e-7, -4e-7, -6e-7, 0.9999995, 0.9999994]) : r() * 1000)])],
  ['PayrollDraft::share', 'C3Fn::portion', T.portion, [...many(5000, near), ...many(500, ends)]],
  ['AccountingPolicies::parse', 'C3Fn::policy', parsePolicy, [...['2026-01-01T00:00:00Z', '2026-02-30T00:00:00Z', '2026-01-01T24:00:00Z', '2026-01-01T00:60:00Z', '2026-01-01 00:00:00', '2026-13-01T00:00:00Z', '2026-01-01T00:00:00+04:00', '2026-01-01T00:00:00+0400', '2028-02-29T10:00:00-03:30', '', '1', null].map((v) => [v]), ...many(2000, () => [`${d(int(2024, 2028), int(1, 12), int(1, 31))}T${String(int(0, 24)).padStart(2, '0')}:${String(int(0, 60)).padStart(2, '0')}:00${pick(['Z', '+04:00', '-05:30', '+00:00', '+14:00'])}`])]],
  ['WhatsAppPhone::normalize', 'C3Fn::phone', phone, [[null], [''], ['  '], ...many(4000, () => [many(int(0, 18), () => pick(['0', '1', '9', '6', '8', '٠', '٩', '۵', ' ', '-', '+', 'a', '0'])).join('')])]],
  ['json round trip', 'C3Fn::json', (s) => jsonEncode(jsonDecode(s)), many(4000, () => [js(3)])],
]
const dec = (v) => (Array.isArray(v) ? v.map(dec) : v && typeof v === 'object' ? ('$f' in v ? (v.$f === '-0' ? -0 : Number(v.$f)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v)
let bad = 0, n = 0
for (const [name, php, ts, vecs] of SPECS) {
  const slug = name.replace(/\W+/g, '_'), inF = resolve(RES, slug + '.in'), outF = resolve(RES, slug + '.out'); writeFileSync(inF, vecs.map((v) => JSON.stringify(v)).join('\n') + '\n')
  if (!process.env.C3_FN_CACHED || !existsSync(outF)) {
  const p = spawnSync('php', ['-d', `auto_prepend_file=${resolve(import.meta.dirname, 'fn-oracle-extra.php')}`, resolve(POC, 'auto/fn-oracle.php'), '--fn', php, '--in', inF, '--out', outF], { encoding: 'utf8' }); if (p.status) throw new Error(name + ': ' + p.stderr + p.stdout)
  }
  const want = readFileSync(outF, 'utf8').trim().split('\n').map((l) => JSON.parse(l)); let miss = 0; const ex = []
  vecs.forEach((v, i) => { let got; try { got = ts(...dec(v)) } catch (e) { got = 'threw ' + e.message } if (mutant && i % 97 === 0) got = typeof got === 'number' ? got + 1 : got + 'x'
    const w = 'throws' in want[i] ? 'threw' : dec(want[i].out); const same = JSON.stringify(w) === JSON.stringify(got); if (!same) { miss++; if (ex.length < 4) ex.push([v, w, got]) } })
  n += vecs.length; bad += mutant ? (miss ? 0 : 1) : miss
  console.log(`${(mutant ? miss > 0 : miss === 0) ? 'PASS' : 'FAIL'}  [c3-fn] ${name}: ${vecs.length} vectors, ${miss} differences`); if (miss && !mutant) for (const e of ex) console.log('   ✗ ' + JSON.stringify(e).slice(0, 300))
}
console.log(`${n} checks — C3 function vectors: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
