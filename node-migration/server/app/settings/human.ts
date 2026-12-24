/** Carbon::diffForHumans (لغتان) — نقلٌ بقواعد DateTime::diff ثمّ أوّل وحدةٍ غير صفريّة؛ متّجهاتها من Carbon نفسه (t12/data/diff-vectors.json). */
const EN: Record<string, string> = {
  second: 'second',
  minute: 'minute',
  hour: 'hour',
  day: 'day',
  week: 'week',
  month: 'month',
  year: 'year',
}
const AR: Record<string, [string, string, string, string]> = {
  second: ['ثانية', 'ثانيتين', 'ثواني', 'ثانية'],
  minute: ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'],
  hour: ['ساعة', 'ساعتين', 'ساعات', 'ساعة'],
  day: ['يوم', 'يومين', 'أيام', 'يوم'],
  week: ['أسبوع', 'أسبوعين', 'أسابيع', 'أسبوع'],
  month: ['شهر', 'شهرين', 'أشهر', 'شهر'],
  year: ['سنة', 'سنتين', 'سنوات', 'سنة'],
}
type Parts = [number, number, number, number, number, number]
/** 'YYYY-MM-DD HH:MM:SS' (توقيت التطبيق) ⇒ أجزاء */
const parts = (s: string): Parts => {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(s)!
  return [+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]]
}
const epoch = (p: Parts) => Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4], p[5]) / 1000

/** DateTime::diff بين الأقدم والأحدث (الإشارة خارجًا) */
function diff(a: Parts, b: Parts) {
  // PHP 8.1+: أكبر عددٍ من الأشهر يُضاف إلى الأقدم (مع تجاوز نهاية الشهر) دون أن يتخطّى الأحدث؛ والباقي أيّام وساعات
  let m = (b[0] - a[0]) * 12 + (b[1] - a[1])
  const at = (n: number) => Date.UTC(a[0], a[1] - 1 + n, a[2], a[3], a[4], a[5]) / 1000
  while (m > 0 && at(m) > epoch(b)) m--
  let rest = epoch(b) - at(m)
  const d = Math.floor(rest / 86400)
  rest -= d * 86400
  const h = Math.floor(rest / 3600)
  rest -= h * 3600
  const i = Math.floor(rest / 60)
  return { y: Math.floor(m / 12), mo: m % 12, d, h, i, s: rest - i * 60 }
}

export function diffForHumans(thenLocal: string, nowLocal: string, locale: string): string {
  const a = parts(thenLocal)
  const b = parts(nowLocal)
  const future = epoch(a) > epoch(b)
  const r = future ? diff(b, a) : diff(a, b)
  let unit = 'second'
  let n = r.s
  if (r.y > 0) {
    unit = 'year'
    n = r.y
  } else if (r.mo > 0) {
    unit = 'month'
    n = r.mo
  } else if (r.d >= 7) {
    unit = 'week'
    n = Math.floor(r.d / 7)
  } else if (r.d > 0) {
    unit = 'day'
    n = r.d
  } else if (r.h > 0) {
    unit = 'hour'
    n = r.h
  } else if (r.i > 0) {
    unit = 'minute'
    n = r.i
  }
  if (locale === 'en') return `${n} ${EN[unit]}${n === 1 ? '' : 's'} ${future ? 'from now' : 'ago'}`
  const f = AR[unit]
  const word = n === 1 ? f[0] : n === 2 ? f[1] : n >= 3 && n <= 10 ? f[2] : f[3]
  const body = n === 1 || n === 2 ? word : `${n} ${word}`
  return future ? `${body} من الآن` : `منذ ${body}`
}
