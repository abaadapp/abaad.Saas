/** Demo::trend — دالّة نقيّة بلا اعتماديّات (تُحمَّل مباشرةً في اختبارات المتّجهات). round() لصفر منازل: نصف بعيدًا عن الصفر، وهو Math.round للموجب. */
/** Demo::trend */
export function trend(curr: number, prev: number): { trend: string; up: boolean } {
  if (prev <= 0) return { trend: curr > prev ? '+100%' : curr < prev ? '−100%' : '0%', up: curr >= prev }
  const pct = ((curr - prev) / prev) * 100
  const up = pct >= 0
  return { trend: (up ? '+' : '−') + String(Math.round(Math.abs(pct))) + '%', up }
}
