// T3 — دوالّ الحساب في Node تُطابَق بما قالته PHP لكلّ مُدخل (t3/data/vectors.json). يخرج بـ1 عند أيّ اختلاف.
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..')
const M = await import(resolve(POC, 'server/app/t3/money.ts'))
const V = JSON.parse(readFileSync(resolve(POC, 't3/data/vectors.json'), 'utf8'))
const out = {}; const bad = {}
const check = (name, n, ok, show) => { out[name] = out[name] ?? { total: 0, failed: 0 }; out[name].total++; if (!ok) { out[name].failed++; (bad[name] = bad[name] ?? []).length < 5 && bad[name].push(show()) } }
for (const [x, want] of V.round3) { const got = M.round3(Number(x)); check('round3', 1, got === Number(want), () => [x, want, got]) }
for (const [x, want] of V.baisa) { const got = M.baisa(Number(x)); check('baisa', 1, got === want, () => [x, want, got]) }
for (const [x, want] of V.float14) { const got = M.float14(Number(x)); check('float14', 1, got === want, () => [x, want, got]) }
for (const [net, rate, ex, inc] of V.tax) { const a = M.lineTax(net, rate, false); const b = M.lineTax(net, rate, true); check('lineTax', 1, a === ex && b === inc, () => [net, rate, ex, inc, a, b]) }
for (const [amount, w, want] of V.spread) { const got = M.spread(amount, w); check('spread', 1, JSON.stringify(got) === JSON.stringify(want), () => [amount, w, want, got]) }
for (const [x, want] of V.format) { const got = M.amount3(Number(x)); check('amount3', 1, want.startsWith(got + ' '), () => [x, want, got]) }
// بديلٌ للمقارنة: التقريب الشائع في JavaScript — كم مرّةً يخالف PHP؟
let naive = 0; for (const [x, want] of V.round3) if (Math.round(Number(x) * 1000) / 1000 !== Number(want)) naive++
console.log(JSON.stringify({ out, bad, naive_Math_round_mismatches: naive, of: V.round3.length }, null, 1))
process.exit(Object.values(out).some((o) => o.failed) ? 1 : 0)
