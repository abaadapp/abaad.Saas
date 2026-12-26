/** C12 — app/Support/Color.php وDocument/Theme.php (ما تقرؤه لقطةُ ورق المنصّة) */
import { K } from '../constants.js'
const T = K.Theme
type Color = string
export function normalizeColor(value: unknown, fallback: string): Color {
  const raw = (value === null || value === undefined || typeof value === 'object' ? '' : value === true ? '1' : value === false ? '' : String(value)).replace(/^[ \n\r\t\v\0]+|[ \n\r\t\v\0]+$/g, '').toLowerCase()
  const m = /^#([0-9a-f]{3})\n?$/.exec(raw)
  if (m) return '#' + [...m[1]].map((c) => c + c).join('')
  return /^#[0-9a-f]{6}\n?$/.test(raw) ? raw : fallback
}
/** Theme::normalize($input) بلا قيمٍ حاليّة */
export const normalizeTheme = (input: { primary?: unknown; accent?: unknown }) => ({
  primary: normalizeColor(input.primary ?? null, T.DEFAULTS.primary),
  accent: 'accent' in input ? normalizeColor(input.accent, '') : T.DEFAULTS.accent,
})
