// T5-0 — دوالّ التقريب والتكلفة والحالة والتحقّق في Node تُطابَق بما قالته Laravel في كلّ حالة (t5/data/vectors.json). يخرج بـ1 عند أيّ اختلاف.
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'
const POC = resolve(import.meta.dirname, '..')
// الوحدات .ts تستورد بعضها بامتداد .js — يحلّها محمّل ts-exec نفسه الذي يشغّل AdonisJS
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
const R = await import(resolve(POC, 'server/app/t5/round.js'))
const Val = await import(resolve(POC, 'server/app/t5/validate.js'))
const V = JSON.parse(readFileSync(resolve(POC, 't5/data/vectors.json'), 'utf8'))
const bad = {}; const total = {}; let failed = 0
const eq = (k, got, want, ctx) => { total[k] = (total[k] ?? 0) + 1; if (JSON.stringify(got) !== JSON.stringify(want)) { failed++; (bad[k] ??= []).length < 5 && bad[k].push({ ctx, got, want }) } }
for (const [p, d, want] of V.selling) eq('selling', R.sellingPrice(Number(p), Number(d)), want, [p, d])
for (const [qty, alert, tracked, s1, s2, s3] of V.status) { eq('status', R.statusFor(qty, alert), s1, [qty, alert]); eq('status_at', R.statusAt(tracked, qty, alert), s2, [qty, alert, tracked]); eq('status_attr', R.statusAt(tracked, qty, alert), s3, [qty, alert, tracked]) }
for (const [q, w, n, eff, u1, u2] of V.recipe) { const e = R.effectiveQuantity(Number(q), Number(w)); eq('recipe_eff', e, eff, [q, w]); eq('recipe_units_n', R.units(e * n), u1, [q, w, n]); eq('recipe_units_1', R.units(e), u2, [q, w]) }
for (const [x, want] of V.units) eq('units', R.units(x), want, [x])
for (const [onHand, cost, qty, line, wantCost, wantQty] of V.weighted) eq('weighted', [String(R.weightedCost(onHand, Number(cost), qty, line)), onHand + qty].join('|'), [String(Number(wantCost)), wantQty].join('|'), [onHand, cost, qty, line])
for (const [qty, cost, per, wq, wc] of V.purchase) { const g = R.purchaseUnit(qty, cost, per); eq('purchase_qty', g.qty, wq, [qty, per]); eq('purchase_cost', g.cost, wc, [cost, per]) }
const rules = Val.T5C.RULES; const attrs = Val.T5C.ATTRIBUTES
for (const [loc, data, input, want] of V.validation) {
  const prepared = Val.prepare(data)
  eq('validation_input', prepared, input, [loc, data])
  eq('validation', Val.validate(prepared, rules, loc, attrs), Array.isArray(want) ? {} : want, [loc, data])
}
for (const [k, s, want] of V.numerals) eq('numerals', Val.normalizeNumbers({ [k]: s })[k] ?? null, want, [k, s])
console.log(JSON.stringify({ total, failed, bad }, null, 1))
console.log('vectors', Object.values(total).reduce((a, b) => a + b, 0))
process.exit(failed ? 1 : 0)
