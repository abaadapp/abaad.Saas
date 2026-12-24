/**
 * T3B — قواعد الولاء وعرض الاستبدال كما في app/Support/Loyalty.php: `rules` و`quote` و`tillSettings`.
 *
 * `quote` حسابٌ بأعداد صحيحة دقيقة (Brick\Math في PHP ← BigInt هنا): كلّ عددٍ عشريّ يُقرأ كسرًا `بسط/مقام` من أقصر نصٍّ يعيد
 * الـdouble نفسه (`Baisa::exact`)، والقسمة قسمةٌ صحيحة تُسقط الباقي، والتقريب نصف-إلى-أعلى (`Baisa::halfUp`).
 * تُطابَق بمتّجهات ولّدتها PHP (t3b/data/vectors.json) قبل أيّ بيعة — انظر t3b/vectors.mjs.
 *
 * `PlanFeatures::allows(…, 'loyalty')` (محرّك الباقات والإضافات والاتفاقيّات) لا يُنقل هنا: تؤخذ نتيجته لكلّ متجر ثابتًا من
 * t3b/oracle.php (`SHOPS[bid].loyalty_allowed`).
 */

export type Rules = {
  on: boolean; redeem: boolean; earn_rate: number; min_points: number; mode: 'fixed' | 'percent'
  points: number; value: number; percent: number; min_invoice: number; max_pct: number | null; max_amount: number | null
}
export type Quote = { eligible: boolean; reason: string | null; balance: number; max_points: number; max_discount: number; points: number; discount: number }

/** (float) و(int) في PHP لنصٍّ من جدول الإعدادات */
const toFloat = (v: string): number => { const m = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(v); return m ? Number(m[0]) : 0 }
const toInt = (v: string): number => { const n = toFloat(v); return Number.isFinite(n) ? Math.trunc(n) : 0 }
/** round($x, 3) — يكفي هنا تقريبُ نصّ العدد (القيمة قادمة من نصّ إعدادٍ قصير) */
function round3(x: number): number { const [, n, s] = exact(x); if (s <= 3n) return x; const den = 10n ** (s - 3n); return Number((n * 2n + den) / (den * 2n)) / 1000 }

/** Baisa::exact — [سالب؟، بسط، أُسّ المقام العشريّ]: القيمة = بسط ÷ 10^أُسّ */
function exact(x: number): [boolean, bigint, bigint] {
  if (!Number.isFinite(x)) return [false, 0n, 0n]
  let s = Math.abs(x).toString(); let exp = 0
  const e = s.indexOf('e'); if (e >= 0) { exp = Number(s.slice(e + 1)); s = s.slice(0, e) }
  const dot = s.indexOf('.'); let scale = (dot < 0 ? 0 : s.length - dot - 1) - exp
  let n = BigInt(s.replace('.', ''))
  if (scale < 0) { n *= 10n ** BigInt(-scale); scale = 0 }
  return [x < 0, n, BigInt(scale)]
}
/** [بسط، مقام] لعددٍ غير سالب */
const frac = (x: number): [bigint, bigint] => { const [, n, s] = exact(Math.max(0, x)); return [n, 10n ** s] }
const halfUp = (a: bigint, b: bigint) => (a * 2n + b) / (b * 2n)
const milli = (x: number) => { const [n, d] = frac(x); return halfUp(n * 1000n, d) }
const remainder = (baseB: bigint, other: number) => { const [on, od] = frac(other); const left = baseB * od - on * 1000n; return left > 0n ? halfUp(left, od) : 0n }
const bmin = (a: bigint, b: bigint) => (a < b ? a : b)

function perPoint(r: Rules, eligibleB: bigint): [bigint, bigint] {
  const per = BigInt(Math.max(1, Math.trunc(r.points)))
  if (r.mode === 'percent') { const [pn, pd] = frac(r.percent ?? 0); return [eligibleB * pn, pd * 100n * per] }
  const [vn, vd] = frac(r.value)
  return [vn * 1000n, vd * per]
}
function worthBaisa(r: Rules, points: number, eligibleB: bigint): number {
  if (points <= 0 || r.points <= 0) return 0
  const [vn, vd] = perPoint(r, eligibleB)
  return Number((BigInt(points) * vn) / vd)
}
function capBaisa(r: Rules, baseB: bigint, remB: bigint): bigint {
  let cap = remB
  if (r.max_pct !== null && r.max_pct !== undefined) { const [mn, md] = frac(r.max_pct); cap = bmin(cap, (baseB * mn) / (md * 100n)) }
  if (r.max_amount !== null && r.max_amount !== undefined) { const [an, ad] = frac(r.max_amount); cap = bmin(cap, (an * 1000n) / ad) }
  return cap < 0n ? 0n : cap
}
/** أقلّ عددٍ من النقاط يساوي الخصم نفسه — لا تُخصم نقطةٌ لا تزيد العميلَ بيسة */
function fewest(r: Rules, points: number, eligibleB: bigint): number {
  const worth = worthBaisa(r, points, eligibleB)
  if (points <= 0 || worth <= 0) return 0
  const [vn, vd] = perPoint(r, eligibleB)
  const few = Number((BigInt(worth) * vd + vn - 1n) / vn)
  return Math.max(1, Math.min(points, few))
}

/** Loyalty::quote */
export function quote(r: Rules, balanceIn: number | null, base: number, other = 0, requested: number | null = null): Quote {
  const balance = Math.max(0, Math.trunc(balanceIn ?? 0))
  const none = (why: string): Quote => ({ eligible: false, reason: why, balance, max_points: 0, max_discount: 0, points: 0, discount: 0 })
  if (!r.on) return none('off')
  if (!r.redeem) return none('redeem_off')
  const baseB = milli(Math.max(0, base))
  const remB = remainder(baseB, Math.max(0, other))
  if (balance <= 0 || balance < r.min_points) return none('below_min_points')
  if (remB === 0n) return none('nothing_to_discount')
  const [minN, minD] = frac(r.min_invoice)
  if (remB * minD < minN * 1000n) return none('below_min_invoice')
  const capB = capBaisa(r, baseB, remB)
  const [vn, vd] = perPoint(r, remB)
  if (vn <= 0n) return none('nothing_to_discount')
  const byCap = (capB * vd) / vn
  const max = fewest(r, byCap < BigInt(balance) ? Number(byCap) : balance, remB)
  if (max <= 0) return none('nothing_to_discount')
  const points = requested === null ? max : fewest(r, Math.max(0, Math.min(requested, max)), remB)
  return { eligible: true, reason: null, balance, max_points: max, max_discount: worthBaisa(r, max, remB) / 1000, points, discount: worthBaisa(r, points, remB) / 1000 }
}

/** Loyalty::rules — من إعدادات المتجر المقروءة (مفتاح ← قيمة) والافتراضات؛ `allowed` نتيجة PlanFeatures للمتجر */
export function rulesFrom(saved: Record<string, string | null>, defaults: Record<string, string>, allowed: boolean): Rules {
  const v = (key: string) => String(saved[key] ?? defaults[key])
  const optional = (raw: string, ceiling: number | null = null): number | null => {
    if (raw.trim() === '') return null
    const value = Math.max(0, round3(toFloat(raw)))
    return ceiling === null ? value : Math.min(ceiling, value)
  }
  const on = v('loyalty_enabled') !== '0' && allowed
  const value = Math.max(0, toFloat(v('loyalty_redeem_value')))
  const percent = Math.max(0, Math.min(100, toFloat(v('loyalty_redeem_percent'))))
  const mode = v('loyalty_redeem_mode') === 'percent' ? 'percent' : 'fixed'
  return {
    on,
    redeem: on && v('loyalty_redeem_enabled') !== '0' && (mode === 'percent' ? percent > 0 : value > 0),
    earn_rate: Math.max(0, toFloat(v('loyalty_earn_rate'))),
    min_points: Math.max(0, toInt(v('loyalty_redeem_min'))),
    mode,
    points: Math.max(1, toInt(v('loyalty_redeem_points'))),
    value, percent,
    min_invoice: Math.max(0, toFloat(v('loyalty_redeem_min_invoice'))),
    max_pct: optional(v('loyalty_redeem_max_pct'), 100),
    max_amount: optional(v('loyalty_redeem_max_amount')),
  }
}
