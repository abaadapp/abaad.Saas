// T3B — `quote` في Node تُطابَق بما قالته `Loyalty::quote` في PHP لكلّ حالة (t3b/data/vectors.json). يخرج بـ1 عند أيّ اختلاف.
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..')
const M = await import(resolve(POC, 'server/app/t3/loyalty.ts'))
const V = JSON.parse(readFileSync(resolve(POC, 't3b/data/vectors.json'), 'utf8'))
let failed = 0; let eligible = 0; const bad = []; const reasons = {}
for (const [r, balance, base, other, requested, want] of V.quote) {
  const rules = { ...r, value: Number(r.value), percent: Number(r.percent), min_invoice: Number(r.min_invoice), max_pct: r.max_pct === null ? null : Number(r.max_pct), max_amount: r.max_amount === null ? null : Number(r.max_amount), earn_rate: 5 }
  const g = M.quote(rules, balance, Number(base), Number(other), requested)
  const got = [g.eligible, g.reason, g.balance, g.max_points, g.max_discount, g.points, g.discount]
  const exp = [want[0], want[1], want[2], want[3], Number(want[4]), want[5], Number(want[6])]
  if (want[0]) eligible++; reasons[want[1] ?? 'eligible'] = (reasons[want[1] ?? 'eligible'] ?? 0) + 1
  if (JSON.stringify(got) !== JSON.stringify(exp)) { failed++; if (bad.length < 5) bad.push({ r, balance, base, other, requested, want: exp, got }) }
}
console.log(JSON.stringify({ quote: { total: V.quote.length, failed, eligible, reasons }, bad }, null, 1))
process.exit(failed ? 1 : 0)
