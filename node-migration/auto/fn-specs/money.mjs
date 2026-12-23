// يُثبت أداة fn-oracle على دوالّ المال المنقولة (server/app/t3/money.ts) — لا كود جديد في Node.
import { f } from '../fn-lib.mjs'
const prices = (rng, n) => { const out = [0.0005, 0.0015, 0.0025, 1.0005, 2.675, 0.1 + 0.2, 1e-9, 123456.7895, 99999.9995, 0, -1.5]; for (let i = 0; i < n; i++) { const p = Math.floor(rng() * 99999 + 1) / 1000, q = Math.floor(rng() * 40 + 1); out.push(p * q, p * q * [5, 10, 7.5, 33.333, 12.5][Math.floor(rng() * 5)] / 100, (Math.floor(rng() * 9999999) * 2 + 1) / 2000) } return out }
export default [
  { name: 'money.baisa', php: 'App\\Support\\Baisa::of', ts: ['../server/app/t3/money.ts', 'baisa'], vectors: function* (r) { for (const x of prices(r, 5000)) yield [f(x)] } },
  { name: 'money.round3', php: 'round', ts: ['../server/app/t3/money.ts', 'round3'], vectors: function* (r) { for (const x of prices(r, 5000)) yield [f(x), 3] }, toTs: (x) => x },
  { name: 'money.spread', php: 'App\\Support\\Baisa::spread', ts: ['../server/app/t3/money.ts', 'spread'], vectors: function* (r) { for (let i = 0; i < 2000; i++) { const n = 1 + Math.floor(r() * 6); const w = Array.from({ length: n }, () => Math.floor(r() * 5000)); yield [Math.floor(r() * 12000), w] } } },
  { name: 'money.lineTax', php: 'App\\Support\\VatLines::lineTax', ts: ['../server/app/t3/money.ts', 'lineTax'], vectors: function* (r) { for (let i = 0; i < 3000; i++) yield [Math.floor(r() * 500000), f([5, 15, 7.5, 12.5, 0, 33.333][Math.floor(r() * 6)]), r() < 0.5] } },
]
