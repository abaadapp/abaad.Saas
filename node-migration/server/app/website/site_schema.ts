/** C9 — مفرداتُ محرّر الموقع: Sections وBlueprints وTemplates وTheme وLayout وContent وColor، وMerchantData::seed */
import { safeLink } from '../core/validation/custom_rules.js'
import { lower, str, trim, fromJs, floatToString } from '../core/validation/php.js'
import { limitChars } from '../settings/activity.js'
import type { Ctx } from '../settings/http.js'
import { roundN } from '../t5/round.js'
import { falsy, toInt, type Row } from './base.js'
import { K } from './constants.js'
import { stripTags } from './html.js'
import type { Identity } from './merchant_data.js'

type T = Ctx['t']
const S = K.SiteSections, CAT = S.CATALOGUE as Record<string, Row>, B = K.SiteBlueprints, TPL = K.SiteTemplates, TH = K.SiteTheme, LA = K.SiteLayout, MAX_ITEMS = K.SiteContent.MAX_ITEMS as number
export const SLOTS: string[] = S.SLOTS
/** نصُّ قيمةٍ مفردة، وغيرُها فراغ */
const scalar = (v: unknown): string => (v === null || v === undefined || typeof v === 'object' ? '' : typeof v === 'number' && !Number.isInteger(v) ? floatToString(v) : str(fromJs(v)))
export const isArray = (v: unknown): v is Row => v !== null && typeof v === 'object'
/** مصفوفةُ PHP الفارغة [] لا {} */
export const php = (o: Row): any => (Object.keys(o).length ? o : [])
const pairs = (t: T, o: Row) => Object.entries(o).map(([value, label]) => ({ value, label: t(label as string) }))

// ───── Blueprints ─────
export const goalOf = (g: unknown): string => (typeof g === 'string' && Object.hasOwn(B.GOALS, g) ? g : B.STORE)
export const pagesOf = (g: string): Row[] => B.PAGES[goalOf(g)]
export const sells = (g: string) => goalOf(g) === B.STORE
export const hasCatalogue = (g: string) => goalOf(g) === B.STORE || goalOf(g) === B.CATALOG
export const sectionFits = (type: string, g: string): boolean => { const goals = CAT[type]?.goals; return goals === undefined || goals.includes(goalOf(g)) }
export const goalOptions = (t: T) => Object.entries(B.GOALS as Record<string, Row>).map(([key, g]) => ({ key, label: t(g.label), hint: t(g.hint), icon: g.icon }))
export const goalLabel = (t: T, g: string) => t(B.GOALS[goalOf(g)].label)
export const pageTemplateOptions = (t: T, goal: string) => Object.entries(B.PAGE_TEMPLATES as Record<string, Row>).map(([key, p]) => ({ key, label: t(p.label), hint: t(p.hint), sections: p.sections.filter((x: string) => sectionFits(x, goal)) }))

// ───── Sections ─────
export const exists = (type: string) => Object.hasOwn(CAT, type)
export const isSlot = (type: string) => Boolean(CAT[type]?.slot)
export const labelOf = (t: T, type: string) => t(CAT[type]?.label ?? 'قسم')
export const hintOf = (t: T, type: string) => t(CAT[type]?.hint ?? '')
export const isUnique = (type: string) => Boolean(CAT[type]?.unique)
export const sourceOf = (type: string): string | null => CAT[type]?.source ?? null
export const requires = (type: string): string | null => CAT[type]?.requires ?? sourceOf(type)
export type Available = Record<string, boolean>
export const provided = (type: string, available: Available) => { const needs = requires(type); return !needs || (available[needs] ?? true) }
const fields = (type: string, goal: string): [string, Row][] => Object.entries((CAT[type]?.fields ?? {}) as Record<string, Row>).filter(([, f]) => (f.goals === undefined || f.goals.includes(goal)) && !f.hidden)
export const defaults = (type: string, goal: string): Row => Object.fromEntries(fields(type, goal).map(([k, f]) => [k, f.default]))
export const library = (t: T, goal: string, available: Available) =>
  Object.entries(CAT).filter(([type, s]) => !s.slot && (s.goals === undefined || s.goals.includes(goal)) && provided(type, available)).map(([type, s]) => ({ type, label: t(s.label), hint: t(s.hint), group: t(s.group), unique: Boolean(s.unique), source: s.source ?? null }))
export const schema = (t: T, type: string, goal: string) =>
  fields(type, goal).map(([key, f]) => ({
    key, label: t(f.label), type: f.type, hint: f.hint != null ? t(f.hint) : null, advanced: Boolean(f.advanced), family: f.family ?? null,
    options: f.options ? f.options.map(([value, label]: [string, string]) => ({ value, label: t(label) })) : null, min: f.min ?? null, max: f.max ?? null,
    item: f.item ? Object.entries(f.item as Record<string, Row>).filter(([, i]) => !i.hidden).map(([k, i]) => ({ key: k, label: t(i.label), type: i.type, hint: i.hint != null ? t(i.hint) : null, advanced: Boolean(i.advanced), max: i.max ?? null })) : null,
  }))
export const groups = (t: T): string[] => S.GROUPS.map((g: string) => t(g))
export const networks = (t: T) => Object.entries(S.NETWORKS as Record<string, Row>).map(([value, n]) => ({ value, label: t(n.label) }))
export const NETWORKS = S.NETWORKS as Record<string, Row>
/** حقولُ الصور في القسم: المفردةُ، وما في قوائمه */
export function imageFields(type: string): { flat: string[]; lists: Record<string, string[]> } {
  const flat: string[] = [], lists: Record<string, string[]> = {}
  for (const [key, f] of Object.entries((CAT[type]?.fields ?? {}) as Record<string, Row>)) {
    if (f.type === 'image') flat.push(key)
    else for (const [sub, i] of Object.entries((f.item ?? {}) as Record<string, Row>)) if (i.type === 'image') (lists[key] ??= []).push(sub)
  }
  return { flat, lists }
}

// ───── Color وTheme ─────
export function color(v: unknown, fallback: string): string {
  const raw = lower(trim(scalar(v)))
  if (/^#[0-9a-f]{3}$/.test(raw)) return '#' + [...raw.slice(1)].map((c) => c + c).join('')
  return /^#[0-9a-f]{6}$/.test(raw) ? raw : fallback
}
const rgb = (hex: string) => { const h = color(hex, '#000000'); return [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) }
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((n) => { const c = n / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
export const readableOn = (bg: string) => (contrast('#ffffff', bg) >= contrast('#111111', bg) ? '#ffffff' : '#111111')
export function mix(a: string, b: string, weight: number): string {
  const x = rgb(a), y = rgb(b), w = Math.max(0, Math.min(1, weight))
  return '#' + x.map((v, i) => roundN(Math.max(0, Math.min(255, v + (y[i] - v) * w)), 0).toString(16).padStart(2, '0')).join('')
}
export const lighten = (hex: string, n: number) => mix(hex, '#ffffff', n)
export const darken = (hex: string, n: number) => mix(hex, '#000000', n)
export type Theme = { primary: string; background: string; text: string; font: string; radius: string; button: string }
const choose = (v: unknown, allowed: Row, fallback: string) => { const raw = scalar(v); return Object.hasOwn(allowed, raw) ? raw : fallback }
export function normalizeTheme(input: Row, current: Row = {}): Theme {
  const base = { ...TH.DEFAULTS, ...Object.fromEntries(Object.entries(current ?? {}).filter(([k]) => Object.hasOwn(TH.DEFAULTS, k))) }
  const out = {
    primary: color(input.primary, base.primary), background: color(input.background, base.background), text: color(input.text, base.text),
    font: choose(input.font, TH.FONTS, base.font), radius: choose(input.radius, TH.RADII, base.radius), button: choose(input.button, TH.BUTTONS, base.button),
  }
  if (contrast(out.text, out.background) < TH.MIN_CONTRAST) out.text = readableOn(out.background)
  return out
}
export function themeTokens(input: Row) {
  const t = normalizeTheme(input), dark = luminance(t.background) < 0.4, shade = dark ? lighten : darken
  return { ...t, on_primary: readableOn(t.primary), surface: shade(t.background, dark ? 0.06 : 0.03), border: shade(t.background, dark ? 0.14 : 0.1), muted: mix(t.text, t.background, 0.45), radius_px: TH.RADIUS_PX[t.radius] }
}
export const themeOptions = (t: T) => ({ fonts: pairs(t, TH.FONTS), radii: pairs(t, TH.RADII), buttons: pairs(t, TH.BUTTONS) })

// ───── Layout وTemplates ─────
const layoutDefaults = (): Row => ({ ...Object.fromEntries(Object.entries(LA.ALLOWED as Record<string, string[]>).map(([k, v]) => [k, v[0]])), heading_font: '' })
export function normalizeLayout(input: Row, current: Row = {}): Row {
  const base = layoutDefaults(), out: Row = {}
  for (const k of Object.keys(base)) if (Object.hasOwn(current ?? {}, k)) base[k] = current[k]
  for (const [k, allowed] of Object.entries(LA.ALLOWED as Record<string, string[]>)) { const raw = scalar(input[k]); out[k] = allowed.includes(raw) ? raw : scalar(base[k]) }
  const font = scalar(input.heading_font)
  return { ...out, heading_font: Object.hasOwn(TH.FONTS, font) ? font : scalar(base.heading_font) }
}
export function layoutOptions(t: T) {
  const one = (key: string) => ({ key, label: t(LA.LABELS[key].label), options: pairs(t, LA.LABELS[key].options) })
  return { primary: LA.PRIMARY.map(one), advanced: LA.ADVANCED.map(one) }
}
export const templateKey = (k: unknown): string => (typeof k === 'string' && Object.hasOwn(TPL.CATALOGUE, k) ? k : TPL.DEFAULT)
export const templateTheme = (k: unknown): Theme => normalizeTheme(TPL.CATALOGUE[templateKey(k)].theme)
export const templateLayout = (k: unknown): Row => normalizeLayout(TPL.CATALOGUE[templateKey(k)].layout ?? {})
/** ما يخصّ القالبَ من حقول القسم */
export function applyTemplate(template: unknown, type: string, data: Row): Row { const preset: Row = TPL.CATALOGUE[templateKey(template)].presets?.[type] ?? {}; return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Object.hasOwn(preset, k) ? preset[k] : v])) }
export const templateOptions = (t: T) => Object.entries(TPL.CATALOGUE as Record<string, Row>).map(([key, s]) => {
  const theme = themeTokens(s.theme)
  return { key, label: t(s.label), hint: t(s.hint), theme, tokens: { ...templateLayout(key), ...theme }, legacy: Boolean(s.legacy), swatch: [theme.primary, theme.background, theme.text], featured: TPL.FEATURED.includes(key) }
})

// ───── Content: ما يُحفظ في القسم نظيفًا ─────
const isNum = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v))
const cleanText = (v: unknown, max: number): string => limitChars(trim(stripTags(scalar(v).replace(/<(script|style|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, ''))).replace(/\n{3,}/g, '\n\n'), Math.max(1, max))
const listOf = (v: unknown): any[] => (isArray(v) ? Object.values(v) : [])
const intOf = (v: unknown): number => (typeof v === 'object' && v !== null ? (Object.keys(v).length ? 1 : 0) : toInt(v))
function clean1(f: Row, v: unknown): any {
  switch (f.type) {
    case 'text': return cleanText(v, f.max ?? 255)
    case 'textarea': return cleanText(v, f.max ?? 2000)
    case 'link': case 'image': { const raw = trim(scalar(v)); return safeLink(raw) ? limitChars(raw, 500) : '' }
    case 'number': return Math.max(f.min ?? 0, Math.min(f.max ?? Number.MAX_SAFE_INTEGER, toInt(isNum(v) ? v : (f.default ?? 0))))
    case 'select': case 'layout': { const raw = scalar(v); return (f.options ?? []).some(([k]: [string]) => k === raw) ? raw : scalar(f.default) }
    case 'toggle': return /^(1|true|on|yes)$/i.test(scalar(v).trim())
    case 'date': { const raw = trim(scalar(v)); return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '' }
    case 'list': {
      if (!isArray(v) || !f.item) return []
      const out: Row[] = []
      for (const r of listOf(v).slice(0, MAX_ITEMS)) {
        if (!isArray(r)) continue
        const item = Object.fromEntries(Object.entries(f.item as Record<string, Row>).map(([k, i]) => [k, Object.hasOwn(r, k) ? clean1(i, r[k]) : i.default]))
        if (Object.values(item).some((x) => (typeof x === 'string' ? trim(x) !== '' : !falsy(x)))) out.push(item)
      }
      return out
    }
    case 'products': return [...new Set(listOf(v).map(intOf).filter((n) => n > 0))].slice(0, MAX_ITEMS)
    case 'social': {
      const seen = new Set<string>(), out = []
      for (const r of listOf(v)) {
        if (!isArray(r)) continue
        const network = scalar(r.network), handle = cleanText(r.value ?? '', 120).replace(/^@+/, '')
        if (!Object.hasOwn(NETWORKS, network) || handle === '' || seen.has(network)) continue
        seen.add(network)
        out.push({ network, value: handle })
      }
      return out
    }
    default: return f.default
  }
}
/** الحقولُ المخفيّةُ تُحفظ كذلك، وما ليس لهذا النوع من المواقع يسقط */
export const clean = (type: string, input: Row, goal: string): Row =>
  Object.fromEntries(Object.entries((CAT[type]?.fields ?? {}) as Record<string, Row>).filter(([, f]) => f.goals === undefined || f.goals.includes(goal)).map(([k, f]) => [k, Object.hasOwn(input, k) ? clean1(f, input[k]) : f.default]))

// ───── MerchantData::seed ─────
export function seed(t: T, type: string, i: Identity, goal: string): Row {
  const data = defaults(type, goal), name = i.name !== '' ? i.name : t('متجرنا'), or = (a: string, b: string) => (falsy(a) ? b : a), shop = hasCatalogue(goal)
  const filled: Record<string, () => Row> = {
    [S.HEADER]: () => ({ show_cart: sells(goal), show_whatsapp: i.whatsapp !== '' }),
    [S.FOOTER]: () => ({ about: or(i.about, i.tagline), copyright: t('جميع الحقوق محفوظة — :name', { name }), show_payments: sells(goal) }),
    hero: () => ({ title: or(i.tagline, name), subtitle: or(i.about, t('تسوّق من :name — جودةٌ تثق بها وخدمةٌ قريبة.', { name })), cta_label: t(shop ? 'تسوّق الآن' : 'تواصل معنا'), cta_href: shop ? '/shop' : '/contact' }),
    image_text: () => ({ title: t('من نحن'), body: or(i.about, t(':name نشاطٌ يخدم زبائنه منذ سنوات، ويحرص على جودة ما يقدّمه.', { name })) }),
    contact: () => ({ title: t('تواصل معنا'), phone: i.phone, whatsapp: i.whatsapp, email: i.email, address: i.address }),
    map: () => ({ address: i.address }),
    social: () => ({ accounts: i.instagram !== '' ? [{ network: 'instagram', value: i.instagram }] : [] }),
    whatsapp: () => ({ number: i.whatsapp, message: t('مرحبًا، أودّ الاستفسار عن') }),
    benefits: () => ({ title: t('لماذا نحن'), items: [{ icon: 'truck', title: t('توصيل سريع'), text: t('نوصل طلبك في وقته.') }, { icon: 'shield-check', title: t('جودة مضمونة'), text: t('ما نبيعه نستعمله.') }, { icon: 'headphones', title: t('خدمة قريبة'), text: t('نردّ على استفسارك في يومه.') }] }),
    stats: () => ({ items: [{ value: '+1000', label: t('عميل') }, { value: '+5', label: t('سنوات خبرة') }, { value: '24س', label: t('زمن الردّ') }] }),
    faq: () => ({ items: [{ q: t('كم يستغرق التوصيل؟'), a: t('نوصل داخل المدينة خلال يومٍ إلى يومين.') }, { q: t('ما طرق الدفع المتاحة؟'), a: t('نقبل النقد والبطاقة والتحويل البنكي.') }] }),
    promo: () => ({ title: t('عرض هذا الأسبوع'), text: t('خصمٌ على منتجاتٍ مختارة — لمدّةٍ محدودة.') }),
  }
  const mine = filled[type]?.() ?? {}
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Object.hasOwn(mine, k) ? mine[k] : v]))
}
/** ‎WebsitePage::normalizeSlug‎ — \p{Arabic} في PCRE امتدادُ الكتابة لا الكتابةُ وحدها */
export function normalizeSlug(raw: string): string {
  const s = trim(lower(raw)).replace(/[^\p{Script_Extensions=Arabic}a-z0-9\-/]+/gu, '-').replace(/\/{2,}/g, '/').replace(/^\/+|\/+$/g, '').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '')
  return s === '' ? '/' : `/${s}`
}
export const textFields = (type: string): [string, boolean][] => Object.entries((CAT[type]?.fields ?? {}) as Record<string, Row>).map(([k, f]) => [k, f.type === 'text' || f.type === 'textarea'])
