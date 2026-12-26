/** C11 — هويّةُ الورقة ومقاسُها: App\Support\Color وDocument\Theme وDocument\PaperSize */
import { float14 } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'
import { normalizeColor } from '../../settings/templates.js'
import { K } from '../constants.js'

const { DEFAULTS, GEOMETRY, PRINT_CONTRAST } = K.THEME
type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => {
  const h = normalizeColor(hex, '#000000').slice(1)
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as Rgb
}
const mix = (a: string, b: string, weight: number): string => {
  const [x, y, w] = [rgb(a), rgb(b), Math.max(0, Math.min(1, weight))]
  const hex = (i: number) => roundN(Math.max(0, Math.min(255, x[i] + (y[i] - x[i]) * w)), 0).toString(16).padStart(2, '0')
  return `#${hex(0)}${hex(1)}${hex(2)}`
}
const luminance = (hex: string): number => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const readableOn = (bg: string) => (contrast('#ffffff', bg) >= contrast('#111111', bg) ? '#ffffff' : '#111111')
/** لونُ التاجر حبرًا: يُغمَّق حتى يُقرأ مطبوعًا */
function ink(color: string, on: string): string {
  let out = color
  for (let i = 0; i < 20 && contrast(out, on) < PRINT_CONTRAST; i++) out = mix(out, '#000000', 0.08)
  return out
}

export type Tokens = Record<string, string | number>
export function tokens(brand: { primary: string | null; accent: string | null }, scale: number): Tokens {
  const primary = normalizeColor(brand.primary, DEFAULTS.primary)
  const accent = normalizeColor(brand.accent, '') || mix(primary, '#ffffff', 0.3)
  const text = '#354058'
  const sheet = '#ffffff'
  return {
    primary,
    accent,
    primary_ink: ink(primary, sheet),
    accent_ink: ink(accent, sheet),
    on_primary: readableOn(primary),
    on_accent: readableOn(accent),
    primary_wash: mix(primary, sheet, 0.94),
    primary_tint: mix(primary, sheet, 0.88),
    primary_edge: mix(primary, sheet, 0.8),
    text,
    muted: mix(text, sheet, 0.42),
    faint: mix(text, sheet, 0.6),
    second: '#8898b3',
    background: sheet,
    surface: '#fafafa',
    border: '#cbd5e1',
    rule: '#cbd5e1',
    radius: GEOMETRY.radius,
    radius_lg: GEOMETRY.radius_lg,
    spacing: GEOMETRY.spacing,
    cover_height: GEOMETRY.cover_height,
    logo_height: GEOMETRY.logo_height,
    scale,
  }
}
export const css = (t: Tokens): string =>
  Object.entries(t)
    .filter(([k]) => k !== 'scale')
    .map(([k, v]) => `        --document-${k.replaceAll('_', '-')}: ${typeof v === 'number' ? float14(v) + 'pt' : v};`)
    .join('\n')
/** نصُّ CSS لكلّ مقاسٍ مولَّدٌ من Laravel: لا يدخله إلّا المقاسُ نفسُه */
export const PaperSize = {
  of: (key: string | null) => (Object.hasOwn(K.PAPER_CSS, key ?? '') ? key : 'A4') as keyof typeof K.PAPER_CSS,
  css: (key: keyof typeof K.PAPER_CSS) => K.PAPER_CSS[key],
}
