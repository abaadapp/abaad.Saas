// ط0 — «أهو الوقتُ نفسه؟» بين تشغيلين تفصلهما ثوانٍ (Laravel ثمّ Node). بلا نافذةٍ حول «الآن»: كانت ±12 ساعة، وفرقُ مسقط عن UTC أربعٌ، فخطأ المنطقة كان يختفي فيها.
//   متساويان إن تطابقا حرفًا، أو كان بُعدُ كلٍّ منهما عن بداية طلبه واحدًا (بسماحيّة مدّة الطلب نفسها، لا أكثر من دقيقة). ومنتصفُ الليل تاريخٌ لا لحظة: يُقارن حرفًا.
const at = (v) => Date.parse(v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00') + (/([+-]\d\d(:?\d\d)?|Z)$/.test(v) ? '' : 'Z'))
const midnight = (v) => /[T ]00:00:00(\.0+)?([+-]|Z|$)/.test(v)
const isMoment = (meta, t, c, v) => typeof v === 'string' && /timestamp/.test(meta[t]?.cols[c] ?? '')
const isUnix = (t, c, v) => t === 'jobs' && /^(available|created|reserved)_at$/.test(c) && typeof v === 'number'
/** بدايةُ تشغيلٍ مسجَّل لم يُحفظ وقتُه (c7/mutate.mjs يعيد فرق Laravel من ملفّ): أقدمُ created_at في ما أدرجه، بتوقيت مسقط */
export function recordedClock(delta) {
  const made = Object.values(delta).flatMap((d) => d.inserted).map((r) => r.created_at).filter((v) => typeof v === 'string' && !midnight(v)).map((v) => at(v) - 4 * 3600e3).sort((a, b) => a - b)
  return made.length ? [made[0], made.at(-1)] : [0, 0]
}
/** clock: { laravel: [بداية، نهاية], node: [بداية، نهاية] } بالمللي ثانية */
export function moments(meta, clock) {
  const [L, N] = [clock.laravel, clock.node]
  const slack = Math.min(60000, Math.max(L[1] - L[0], N[1] - N[0]) + 1500) // ثانيةٌ ونصف لقصّ أجزاء الثانية
  const same = (a, b) => Math.abs(a - L[0] - (b - N[0])) <= slack
  /** صفُّ Node وقد حلّت فيه قيمةُ Laravel حيث الوقتان واحد؛ فما بقي مختلفًا فرقٌ حقيقيّ */
  const settle = (t, a, b) => Object.fromEntries(Object.entries(b).map(([c, y]) => {
    const x = a?.[c]
    if (x === y || x == null || y == null) return [c, y]
    if (isMoment(meta, t, c, x) && isMoment(meta, t, c, y)) return [c, !midnight(x) && !midnight(y) && same(at(x), at(y)) ? x : y]
    if (isUnix(t, c, x) && isUnix(t, c, y)) return [c, same(x * 1000, y * 1000) ? x : y]
    return [c, y]
  }))
  /** لمتعدّد الصفوف (لا صفَّ مقابل): رمزٌ واحد لما وقع أثناء الطلب بتوقيت مسقط، أو بعده بدقائق صحيحة؛ وغيره حرفًا. ‎known‎: قيمٌ حرفيّة وردت على الجانبين */
  const token = (side, t, c, v, known) => {
    const unix = isUnix(t, c, v)
    if (!unix && !isMoment(meta, t, c, v)) return v
    if (!unix && midnight(v)) return v
    const zoned = !unix && /([+-]\d\d(:?\d\d)?|Z)$/.test(v)
    const off = (unix ? v * 1000 : at(v) - (zoned ? 0 : 4 * 3600e3)) - clock[side][0], minutes = Math.round((off - slack / 2) / 60000)
    if (off - minutes * 60000 < -1500 || off - minutes * 60000 > slack) return v
    return !minutes ? '«الآن»' : known?.has(v) ? v : `«الآن${minutes > 0 ? '+' : ''}${minutes}د»`
  }
  return { settle, token, slack }
}
