// C6 — دوالُّ الحساب والبحث أمام PHP نفسها، آلافَ الحالات ببذرةٍ ثابتة.   node c6/vectors.mjs [--replay يعيد نواتج PHP السابقة، للطفرات]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { M, OUT, POC } from './lib.mjs'
let seed = 20261223
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const int = (n) => Math.floor(rnd() * n), pick = (a) => a[int(a.length)], cases = []
const add = (fn, ...args) => cases.push({ fn, args })

// ── compute: نصوصٌ وأعداد، أنصافُ البيسة، خصمٌ فوق السعر وسالب، نسبٌ شاذّة، بنودٌ تسقط، وحقولٌ غائبة ──
// أكبرُ مبلغِ بندٍ تقبله أعمدةُ القاعدة numeric(12,3): ما فوقها يردّه PostgreSQL عند الجانبين، وفوق ‎2^53‎ بيسة تفقد أعدادُ JS دقّتها
const QTY = [1, 2, 3, 0, 0.0004, 0.0005, 1.5, '2.5', 7, 999, '0', null, -1, 0.333, 12.3455, 9999.999]
const PRICE = [0, 1, 0.001, 0.0005, 12.335, '45.750', 1.115, 2.3335, 99999.999, 33.333, null, 100, 7.0005]
const RATE = [0, 5, 10, 7.5, 0.1, 33.33, 100, 150, -3]
const line = () => {
  const l = { description: pick(['بند', '', 'x']), quantity: rnd() < 0.6 ? pick(QTY) : Number((rnd() * 50).toFixed(int(5))), unit_price: rnd() < 0.6 ? pick(PRICE) : Number((rnd() * 500).toFixed(int(6))) }
  if (rnd() < 0.5) l.discount = rnd() < 0.5 ? pick([0, 1, 0.0005, 99, '1.5', -5, null]) : Number((rnd() * 60).toFixed(4))
  if (rnd() < 0.4) l.tax_rate = pick([...RATE, null, '5.00'])
  if (rnd() < 0.2) l.loyalty_discount = pick([0.5, 3, -1, 100, '0.25'])
  if (rnd() < 0.5) l.product_id = pick([5, null, 12])
  if (rnd() < 0.2) l.addon_id = pick([3, 0, null, '7', ''])
  if (rnd() < 0.1) l.order_item_id = 9
  if (rnd() < 0.1) l.details = pick([[], { note: 'م' }, null])
  if (rnd() < 0.1) l.group = pick(['a', null])
  if (rnd() < 0.1) l.parent = pick(['a', null])
  if (rnd() < 0.03) delete l.quantity
  if (rnd() < 0.03) delete l.unit_price
  if (rnd() < 0.03) delete l.description
  return l
}
for (let i = 0; i < 12000; i++) add('compute', Array.from({ length: int(5) }, line), pick(RATE), rnd() < 0.5)

// ── البحث: كلُّ محرفٍ في نطاقات العربيّة واللاتينيّة والفواصل، ثمّ نصوصٌ مركّبة ──
for (const [a, b] of [[1, 0x24f], [0x300, 0x36f], [0x370, 0x3ff], [0x590, 0x6ff], [0x1680, 0x1680], [0x180b, 0x180f], [0x2000, 0x206f], [0x3000, 0x3000], [0xfb50, 0xfdff], [0xfe70, 0xfeff]]) for (let c = a; c <= b; c++) { const ch = String.fromCodePoint(c); add('fold', `أ${ch}B${ch}`); add('fold', ch) }
const BITS = [...'أإآٱىةؤئبتABçİß٣۴5%_! \t', 'َ', 'ّ', 'ـ', '\u00a0', '  ', 'ΑΣ', 'ΟΔΟΣ ']
for (let i = 0; i < 3000; i++) { const s = Array.from({ length: int(14) }, () => pick(BITS)).join(''); add('fold', s); add('words', s + ' ' + s) }
add('fold', null); add('words', null)

for (const v of [0, 1, 1.5, 1.25, 0.001, 10, 100, 2.501, 999999.999, 0.1 + 0.2, 7.0005, 1.0004]) add('qty', v)
for (let i = 0; i < 2000; i++) { add('qty', Number((rnd() * 1000).toFixed(int(4)))); const x = rnd() < 0.5 ? (int(200000) - 100000) / 2000 : (rnd() - 0.5) * 10 ** int(8); add('round', x, 1); add('round', x, 3) }

const [inF, outF] = ['in', 'out'].map((x) => resolve(OUT, `vectors.${x}.jsonl`))
if (!process.argv.includes('--replay')) {
  writeFileSync(inF, cases.map((c) => JSON.stringify(c)).join('\n') + '\n')
  const p = spawnSync('php', [resolve(POC, 'c6/oracle.php'), inF, outF], { encoding: 'utf8', maxBuffer: 1 << 26 })
  if (p.status !== 0) { console.log('FAIL  [c6] أوراكل PHP: ' + (p.stderr + p.stdout).slice(0, 1500)); process.exit(1) }
}
const lines = await M('lines.ts'), pure = await M('pure.ts')
const FN = { compute: lines.compute, fold: (s) => pure.fold(s ?? ''), words: (s) => pure.wordsOf(s ?? ''), qty: pure.qty, round: pure.roundTo }
/** ‎[]‎ و‎{}‎ الفارغان سواء، و‎-0‎ صفر، والمفاتيحُ بلا ترتيب */
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? (Object.keys(v).length ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : []) : v === 0 ? 0 : v)
const want = readFileSync(outF, 'utf8').trimEnd().split('\n'), count = {}, bad = []
cases.forEach((c, i) => {
  count[c.fn] = (count[c.fn] ?? 0) + 1
  const got = JSON.stringify(canon(FN[c.fn](...c.args))), php = JSON.stringify(canon(JSON.parse(want[i])))
  if (got !== php) bad.push({ ...c, php, got })
})
for (const b of bad.slice(0, 8)) console.log('  ✗', JSON.stringify(b).slice(0, 900))
console.log(`${bad.length || want.length !== cases.length ? 'FAIL' : 'PASS'}  [c6] متّجهات PHP — ${Object.entries(count).map(([k, n]) => `${k} ${n}`).join('، ')}؛ ${bad.length} فرق`)
process.exit(bad.length ? 1 : 0)
