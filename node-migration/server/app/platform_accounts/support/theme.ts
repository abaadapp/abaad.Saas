/** C12 — app/Support/Color.php وDocument/Theme.php (ما تقرؤه لقطةُ ورق المنصّة) */
import { roundN } from '../../t5/round.js'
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
const rgb = (hex: string) => { const h = normalizeColor(hex, '#000000').replace(/^#+/, ''); return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) }
const toHex = (c: number[]) => '#' + c.map((v) => roundN(Math.max(0, Math.min(255, v)), 0).toString(16).padStart(2, '0')).join('')
export const mix = (a: string, b: string, weight: number) => { const x = rgb(a), y = rgb(b), w = Math.max(0, Math.min(1, weight)); return toHex(x.map((v, i) => v + (y[i] - v) * w)) }
const luminance = (hex: string) => { const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
export const readableOn = (bg: string) => (contrast('#ffffff', bg) >= contrast('#111111', bg) ? '#ffffff' : '#111111')
export function ink(color: string, on = '#ffffff'): string {
  let out = color
  for (let i = 0; i < 20 && contrast(out, on) < T.PRINT_CONTRAST; i++) out = mix(out, '#000000', 0.08)
  return out
}
export function tokens(brand: { primary?: unknown; accent?: unknown }, scale = 1): Record<string, string | number> {
  const primary = normalizeColor(brand.primary ?? null, T.DEFAULTS.primary), raw = normalizeColor(brand.accent ?? null, ''), accent = raw !== '' ? raw : mix(primary, '#ffffff', 0.3)
  const text = '#354058', paper = '#ffffff', G = T.GEOMETRY
  return {
    primary, accent, primary_ink: ink(primary, paper), accent_ink: ink(accent, paper), on_primary: readableOn(primary), on_accent: readableOn(accent),
    primary_wash: mix(primary, paper, 0.94), primary_tint: mix(primary, paper, 0.88), primary_edge: mix(primary, paper, 0.8),
    text, muted: mix(text, paper, 0.42), faint: mix(text, paper, 0.6), second: '#8898b3', background: paper, surface: '#fafafa', border: '#cbd5e1', rule: '#cbd5e1',
    radius: G.radius, radius_lg: G.radius_lg, spacing: G.spacing, cover_height: G.cover_height, logo_height: G.logo_height, scale,
  }
}
