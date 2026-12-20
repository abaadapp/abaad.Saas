/**
 * T3 — حساب المال كما تحسبه PHP في أبعاد، دالّةً دالّة. كلّ دالّة هنا تُطابَق بمتّجهات ولّدتها PHP نفسها
 * (t3/data/vectors.json) قبل أيّ بيعة — انظر t3/vectors.mjs.
 *
 * Laravel يحسب البيعة بأعداد double ويقرّب بـround(x, 3)، والضريبة وحدها بالبيسة أعدادًا صحيحة (Baisa/VatLines).
 * الـdouble في JavaScript هو نفسه في PHP (IEEE 754)، فالفرق الوحيد الممكن هو خوارزميّة التقريب وكتابة العدد نصًّا.
 */

/** أقصر نصٍّ عشريّ يعيد الـdouble نفسه → [سالب؟، أرقام بلا فاصلة، عدد الخانات بعد الفاصلة] */
export function digits(x: number): [boolean, bigint, number] {
  let s = Math.abs(x).toString()
  let exp = 0
  const e = s.indexOf('e')
  if (e >= 0) { exp = Number(s.slice(e + 1)); s = s.slice(0, e) }
  const dot = s.indexOf('.')
  let scale = dot < 0 ? 0 : s.length - dot - 1
  let n = BigInt(s.replace('.', ''))
  scale -= exp
  if (scale < 0) { n *= 10n ** BigInt(-scale); scale = 0 }
  return [x < 0, n, scale]
}

/** round($x, 3) في PHP 8.4: تقريب نصف-إلى-أعلى على القيمة العشريّة التي يكتبها العدد (لا على كسره الثنائيّ) */
export function round3(x: number): number {
  if (!Number.isFinite(x) || x === 0) return x
  const [neg, n, scale] = digits(x)
  if (scale <= 3) return x
  const den = 10n ** BigInt(scale - 3)
  const q = (n * 2n + den) / (den * 2n)
  const v = Number(q) / 1000
  return neg ? -v : v
}

/** Baisa::of — المبلغ بالبيسة عددًا صحيحًا (السالب صفر) */
export function baisa(x: number): number {
  if (!Number.isFinite(x) || x <= 0) return 0
  const [, n, scale] = digits(x)
  const den = 10n ** BigInt(scale)
  return Number((n * 1000n * 2n + den) / (den * 2n))
}

/** نصّ الـdouble كما تكتبه PHP عند تحويله إلى نصّ (precision=14) — وهو ما يصل PostgreSQL من PDO */
export function float14(x: number): string {
  if (x === 0) return Object.is(x, -0) ? '-0' : '0'
  const p = Number(x.toPrecision(14))
  const a = Math.abs(p)
  if (a !== 0 && (a < 1e-4 || a >= 1e15)) {
    const [m, e] = p.toExponential().split('e')
    return `${m.includes('.') ? m : m + '.0'}E${Number(e) >= 0 ? '+' : ''}${Number(e)}`.replace('E+', 'E+')
  }
  return String(p)
}

/** VatLines::lineTax — ضريبة سطرٍ بالبيسة، نصف-إلى-أعلى */
export function lineTax(netB: number, rate: number, inclusive: boolean): number {
  if (netB <= 0 || rate <= 0) return 0
  const [, rn, scale] = digits(rate)
  const rd = 10n ** BigInt(scale)
  const num = BigInt(netB) * rn
  const den = inclusive ? rd * 100n + rn : rd * 100n
  return Number((num * 2n + den) / (den * 2n))
}

/** Baisa::spread — توزيع مبلغٍ على أوزان بلا ضياع بيسة: القسمة الصحيحة ثمّ الباقي للأثقل فالأثقل */
export function spread(amount: number, weights: number[]): number[] {
  const shares = weights.map(() => 0)
  const sum = weights.reduce((s, w) => s + Math.max(0, w), 0)
  if (amount <= 0 || sum <= 0) return shares
  amount = Math.min(amount, sum)
  weights.forEach((w, k) => { shares[k] = Number((BigInt(Math.max(0, w)) * BigInt(amount)) / BigInt(sum)) })
  let left = amount - shares.reduce((s, v) => s + v, 0)
  // uasort في PHP 8 ثابت: المتساويان يبقيان على ترتيبهما
  const order = weights.map((w, k) => [w, k]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (const [w, k] of order) {
    if (left <= 0) break
    const add = Math.min(Math.max(0, w) - shares[k], left)
    shares[k] += add
    left -= add
  }
  return shares
}

/** VatLines::document — ضريبة المستند: الخصم يُوزَّع على السطور ثمّ تُحسب ضريبة كلّ سطر */
export function documentTax(rows: { net: number; rate: number }[], discountB: number, inclusive: boolean): number {
  const nets = rows.map((r) => Math.max(0, Math.trunc(r.net)))
  const shares = spread(discountB, nets)
  return rows.reduce((t, r, i) => t + lineTax(nets[i] - shares[i], r.rate, inclusive), 0)
}

/** number_format($v, 3, '.', ',') — لمبلغٍ بالعملة الافتراضيّة (ثلاث خانات) */
export function amount3(v: number): string {
  const r = round3(Math.abs(v))
  const [whole, frac = ''] = r.toFixed(3).split('.')
  const sign = v < 0 && r !== 0 ? '-' : ''
  return sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + frac
}
