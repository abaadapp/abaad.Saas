/**
 * C7 — كشفُ البنك المرفوع كما يقرؤه App\Support\Sheet::spreadsheet(…)->getActiveSheet()->toArray(null, true, true, false).
 * القراءةُ كلُّها (الصيغُ والحدودُ وما لا يُحسب من معادلات) من قارئ C11؛ وهنا وجهُ ‎$formatData = true‎ وحدَه: كلُّ خليّةٍ نصٌّ بالتنسيق العامّ.
 */
import { rows, type Cell } from '../../purchases/support/sheet.js'
import { float14 } from '../../purchases/support/sheet/cell.js'

export { TooLarge } from '../../purchases/support/sheet.js'
export type Cells = (string | null)[][]
export const readSheet = (bytes: Buffer): Cells => rows(bytes).map((r) => r.map(text))

const text = (v: Cell): string | null => (v === null ? null : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'number' ? (Number.isSafeInteger(v) ? String(v || 0) : floatText(v)) : v)
/** StringHelper::convertToString لعددٍ عشريّ */
function floatText(v: number): string {
  const s = float14(v)
  if (/[^-+0-9.]/.test(s)) return s
  const positive = Math.abs(v)
  const floor = Math.floor(positive)
  const frac = /^0\.(\d+)$/.exec(float14(positive - floor))
  return frac ? `${v < 0 ? '-' : ''}${float14(floor)}.${frac[1]}` : s
}
