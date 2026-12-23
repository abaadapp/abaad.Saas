// C1 — الإعلانات المولَّدة بمعاملات البيئة الثانية (متجرٌ وصفٌّ ومستخدمٌ وإعداداتٌ ويومٌ آخر) أمام القواعد التي قيّمها Laravel فيها: قيمةٌ متجمّدة من البيئة الأولى تظهر فرقًا.
//   C1_ENV=2 php c1/inventory.php && node c1/generated_env2.mjs
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC, V } from './lib/codec.mjs'
import { toRules } from './lib/load.mjs'
const { SITES } = await V('generated/index.ts'), { DbRule } = await V('rule.ts')
const sites = JSON.parse(readFileSync(resolve(POC, 'c1/results/rules-env2.json'), 'utf8')).sites
const shape = (r) => typeof r === 'function' ? 'closure' : Array.isArray(r) ? r.map(shape) : r instanceof DbRule ? [String(r), r.using.map((u) => u.map((w) => ({ ...w, v: w.v === undefined ? null : String(w.v), w: w.w ?? null })))]
  : r && typeof r === 'object' ? [r.constructor.name, Object.entries(r).map(([k, v]) => [k, v instanceof Set ? [...v] : shape(v)])] : r === null || r === undefined ? null : String(r)
const text = (m) => ['ar', 'en'].map((l) => (Array.isArray(m?.[l]) ? m[l] : Object.entries(m?.[l] ?? {})).map(([k, v]) => [k, shape(v)]))
let n = 0, bad = 0
for (const s of sites) for (const set of s.sets) {
  n++
  const [load, name] = SITES[s.id]
  const platform = /^SuperAdmin|^ProfileController.*#2$/.test(s.id) && set.context !== 'merchant'
  const g = (await load())[name]({ context: set.context, bid: 2, id: 990003, userId: platform ? 990009 : 15, today: '2028-03-04', ...Object.fromEntries(Object.entries(set.params ?? {}).map(([k, v]) => [k, v.v])) })
  const mine = [Object.entries(g.rules).map(([k, r]) => [k, shape(r)]), text(g.messages), text(g.attributes)]
  const want = [toRules(set.rules).map(([k, r]) => [k, shape(r)]), text(set.messages), text(set.attributes)]
  if (JSON.stringify(mine) === JSON.stringify(want)) continue
  bad++
  const [a, b] = [mine, want].map((x) => x.flatMap((y) => y.map((z) => JSON.stringify(z)))), k = b.findIndex((x, i) => x !== a[i])
  if (bad <= 12) console.log(`DIFF ${s.id} [${set.context}]\n  laravel=${b[k]?.slice(0, 400)}\n  ts     =${a[k]?.slice(0, 400)}`)
}
console.log(`generated env2: ${n} إعلانًا بمعاملاتٍ أخرى، ${bad} فرق`)
process.exit(bad ? 1 : 0)
