/** صفحة الروابط — الألوانُ والخطوطُ والزوايا. قيمُ المظاهر الستّة من التصميم المعتمد. وما يختاره التاجرُ لونًا يُحسب له لونُ نصٍّ يُقرأ فوقه */
import { FONTS_AR, FONTS_EN } from './document.js'

type Look = { ground: string; card: string; ink: string; soft: string; line: string; tile: string; accent: string; night?: boolean }
export const LOOK: Record<string, Look> = {
  safi: { ground: '#f5f5f4', card: '#ffffff', ink: '#111111', soft: '#62666d', line: '#e8e8e6', tile: '#f2f2f0', accent: '#111111' },
  layl: { ground: '#0d0e10', card: '#17191c', ink: '#f3f4f5', soft: '#a3a8b0', line: '#2a2d32', tile: '#23262a', accent: '#f3f4f5', night: true },
  falaj: { ground: '#eaf1ee', card: '#ffffff', ink: '#12211d', soft: '#53635e', line: '#d8e4df', tile: '#eef4f1', accent: '#0d5247' },
  nila: { ground: '#ebeff7', card: '#ffffff', ink: '#141c2e', soft: '#566079', line: '#d9e0ee', tile: '#eff2f9', accent: '#24407a' },
  fakhar: { ground: '#f5eeeb', card: '#ffffff', ink: '#2a1914', soft: '#6f5a53', line: '#e8dbd6', tile: '#f7f1ee', accent: '#8a3b22' },
  ward: { ground: '#f7eef1', card: '#ffffff', ink: '#2b1520', soft: '#725763', line: '#ecdbe2', tile: '#f9f2f5', accent: '#7a2648' },
}

// ───── التباين (WCAG 2) ─────
export const READABLE = 4.5
const light = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string): number => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
/** أوّلُ لونٍ يُقرأ فوق الخلفيّة. والأسودُ الخالصُ آخرًا: بينه وبين الأبيض لا لونَ يفلت من 4.5، وبين ‎#111111‎ والأبيض يفلت رماديٌّ وسط */
export const readable = (on: string, ...wanted: string[]): string => [...wanted, '#ffffff', '#111111', '#000000'].find((c) => contrast(c, on) >= READABLE)!

const CORNERS: Record<string, [string, string, string]> = { sharp: ['4px', '6px', '8px'], mid: ['11px', '16px', '22px'], soft: ['18px', '30px', '30px'], none: ['0px', '0px', '0px'], pill: ['999px', '999px', '30px'] }
const AVATAR: Record<string, string> = { circle: '50%', soft: '22px', square: '6px', free: '0' }

/** ‎a‎ بنسبة ‎k‎ فوق ‎b‎ */
const blend = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(Number.parseInt(a.slice(i, i + 2), 16) * k + Number.parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('')}`

/** متغيّراتُ الصفحة. كلُّها من قوائمَ مغلقةٍ أو لونٍ سداسيٍّ مفحوص، فلا نصَّ من التاجر في الأنماط */
export function variables(look: Record<string, any>, header: Record<string, any>): Record<string, string> {
  const l = LOOK[look.key], ground = look.background ?? l.ground, accent = look.accent ?? l.accent, [r0, r1, r2] = CORNERS[look.corners]
  const all: Record<string, string> = {
    ground, card: l.card, ink: l.ink, soft: l.soft, line: l.line, tile: l.tile, accent,
    'on-accent': readable(accent, l.accent === accent && l.night ? '#111111' : '#ffffff'),
    // ما يُكتب على الخلفيّة نفسِها: السجلُّ والوسمُ وزرُّ الإطار
    'on-ground': readable(ground, l.soft), 'accent-on-ground': readable(ground, accent, l.ink), 'rule': readable(ground, l.soft),
    open: l.night ? '#7fd6a8' : '#17784b', shut: l.night ? '#f0b7a8' : '#a33a1f',
    r0, r1, r2, avatar: AVATAR[header.avatar],
  }
  // لونُ نصٍّ أو بطاقةٍ اختاره صاحبُ الصفحة: ما يُشتقّ منهما يُشتقّ من جديد. ما اختاره يُحترم ولو ضعف تباينُه، والمحرّرُ ينبّهه
  if (look.ink || look.card) {
    const card = look.card ?? l.card, ink = look.ink ?? readable(card, l.ink), mix = (n: number) => `color-mix(in srgb,${ink} ${n}%,${card})`, dark = contrast(card, '#ffffff') >= READABLE
    Object.assign(all, { card, ink, soft: mix(72), line: mix(13), tile: mix(6), open: dark ? '#7fd6a8' : '#17784b', shut: dark ? '#f0b7a8' : '#a33a1f' })
  }
  // لونُ الزرّ ونصُّه. وما يُكتب به على الخلفيّة (الزرُّ بإطار) لونٌ يُقرأ عليها
  if (look.btn || look.btn_ink) { const btn = look.btn ?? accent; Object.assign(all, { btn, 'btn-ink': look.btn_ink ?? readable(btn, '#ffffff'), 'btn-on-ground': readable(ground, btn, all.ink) }) }
  // الزرُّ الهادئ: صبغةٌ من اللون على البطاقة، ونصٌّ يُقرأ فوقها أيًّا كان اللون
  if (look.button === 'soft') { const tint = blend(all.btn ?? accent, all.card, 0.14); Object.assign(all, { tint, 'on-tint': readable(tint, all.btn ?? accent, all.ink) }) }
  return all
}

// ───── الخطوط ─────
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-200B,U+2010-2027,U+202F-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const ARABIC = 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFC'
/** ما ليس له وزنُ 600 عندنا يأخذ 700 */
const NO_600 = ['ar-tajawal', 'ar-almarai']
export const FONTS_AT = '/fonts/bio'
/** ‎light‎: وزنان لكلّ خطٍّ لا ثلاثة، والثقيلُ يقوم مقامَ نصف الثقيل: ملفٌّ أقلّ على من يفتح بشبكة جوال */
const face = (family: string, file: string, range: string, light = false) =>
  (light ? [400, 700] : [400, 600, 700]).filter((w) => w !== 600 || !NO_600.includes(file)).map((w) => `@font-face{font-family:${family};font-weight:${w};font-display:swap;src:url(${FONTS_AT}/${file}-${w}.woff2) format("woff2");unicode-range:${range}}`).join('')
/** الخطّان المختاران وحدهما: اللاتينيُّ لحروفه وأرقامه، والعربيُّ لما سواها. المدى يقسم بينهما في السطر الواحد */
export function fontFaces(look: Record<string, any>, light = false): string {
  if (!Object.hasOwn(FONTS_AR, look.font_ar) || !Object.hasOwn(FONTS_EN, look.font_en)) throw new Error('bio: unknown font')
  return face('bio-en', `en-${look.font_en}`, LATIN, light) + face('bio-ar', `ar-${look.font_ar}`, ARABIC, light)
}
