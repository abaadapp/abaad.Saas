/**
 * صفحة الروابط — وثيقةُ المسودة: ما يُقبل فيها من أنواعٍ وحقولٍ وقيم، في مكانٍ واحد. ما ليس هنا يُرفض، وما نقص يأخذ قيمتَه الأولى.
 * لا أسعارَ ولا أسماءَ منتجاتٍ في الوثيقة: أرقامُها وحدها، وتُقرأ من المتجر عند كلّ فتح.
 */
export const LIMITS = { blocks: 40, bytes: 65_536, products: 24, areas: 30, accounts: 8 }
export const LOOKS = ['safi', 'layl', 'falaj', 'nila', 'fakhar', 'ward']
/** المفتاحُ ما يُحفظ، والاسمُ اسمُ الخطّ. ملفّاتُها عندنا (الدفعة الثانية)، لا من Google */
export const FONTS_AR: Record<string, string> = { plex: 'IBM Plex Sans Arabic', tajawal: 'Tajawal', almarai: 'Almarai', readex: 'Readex Pro', cairo: 'Cairo', alexandria: 'Alexandria' }
export const FONTS_EN: Record<string, string> = { plex: 'IBM Plex Sans', inter: 'Inter', poppins: 'Poppins', montserrat: 'Montserrat', dmsans: 'DM Sans', playfair: 'Playfair Display' }
export const NETWORKS = ['instagram', 'tiktok', 'snapchat', 'x', 'facebook', 'youtube']
export const DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri']

/** عيبٌ في حقل: موضعُه، وجملتُه بالعربيّة كما في ملفّ الترجمة */
export class Invalid extends Error {
  constructor(readonly path: string, message: string) { super(message) }
}
type Field = { first: () => unknown; read: (v: unknown, path: string) => unknown; fields?: Record<string, Field>; item?: Field; max?: number }
const bad = (path: string, message = 'قيمة غير مقبولة.'): never => { throw new Invalid(path, message) }
const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

/** ما يكتبه لوحُ المفاتيح العربيّ في الأرقام */
const latin = (v: unknown) => (typeof v === 'string' ? v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/٫/g, '.').trim() : v)
/** نصفُ رمزٍ تعبيريٍّ (قُصّ في وسطه) لا يُرمَّز في رابط: يُسقط صفحةً كاملة عند كلّ فتح */
const whole = (v: string) => v.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')

const text = (max: number, first = ''): Field => ({
  max,
  first: () => first,
  read: (v, path) => {
    if (typeof v !== 'string') return bad(path)
    // محارفُ التحكّم تسقط إلّا السطرَ الجديد؛ والوسمُ يُرفض: لا HTML من التاجر، وما قُبل يُهرَّب عند العرض أيضًا
    // eslint-disable-next-line no-control-regex
    const clean = whole(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim()
    if (/<[a-z/!?]/i.test(clean)) return bad(path, 'اكتب نصًّا عاديًّا بلا وسوم HTML.')
    return [...clean].length > max ? bad(path, 'النص أطول من المسموح.') : clean
  },
})
const flag = (first: boolean): Field => ({ first: () => first, read: (v, path) => (typeof v === 'boolean' ? v : bad(path)) })
const one = (values: string[]): Field => ({ first: () => values[0], read: (v, path) => (typeof v === 'string' && values.includes(v) ? v : bad(path)) })
const colour: Field = { first: () => null, read: (v, path) => (v === null ? null : typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : bad(path, 'اللون غير صالح.')) }
const phone = (first = ''): Field => ({
  first: () => first,
  read: (v, path) => {
    const s = latin(v), digits = typeof s === 'string' ? s.replace(/[\s()+-]/g, '') : bad(path)
    return /^[0-9]{0,15}$/.test(digits as string) ? digits : bad(path, 'رقم الهاتف غير صالح.')
  },
})
/** الروابطُ المقبولة. تُقرأ بقارئ المتصفّح نفسِه، فلا يمرّ ما يراه المتصفّحُ `javascript:` ولا نراه */
export function safeUrl(v: string, schemes: string[]): string | null {
  // eslint-disable-next-line no-control-regex
  if (v.length > 500 || /[\u0000-\u0020\u007F<>"'`\\]/.test(v)) return null
  const scheme = /^([a-z]+):/i.exec(v)?.[1].toLowerCase()
  if (!scheme || !schemes.includes(scheme)) return null
  if (scheme === 'tel') return /^tel:\+?[0-9-]{3,20}$/i.test(v) ? v : null
  if (scheme === 'mailto') return /^mailto:[^@/?&#]+@[^@/?&#]+\.[^@/?&#]+$/i.test(v) ? v : null
  if (!/^https?:\/\/[^/]/i.test(v)) return null
  try {
    const u = new URL(v)
    return u.username === '' && u.password === '' && u.hostname !== '' ? v : null
  } catch { return null }
}
const url = (schemes: string[]): Field => ({
  first: () => '',
  read: (v, path) => {
    if (typeof v !== 'string') return bad(path)
    const s = v.trim()
    // ما لم يُكتب بعدُ ليس خطأً: المحرّرُ يبدأ الحقلَ بـ ‎https://‎
    if (/^(https?:\/\/)?$/i.test(s)) return ''
    return safeUrl(s, schemes) ?? bad(path, 'الرابط غير صالح. ابدأه بـ https:// أو tel: أو mailto:')
  },
})
const LINK = url(['https', 'http', 'tel', 'mailto']), WEB = url(['https', 'http'])
const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
const stamp = (pattern: RegExp, whole: (v: string) => string): Field => ({
  first: () => null,
  read: (v, path) => {
    if (v === null) return null
    if (typeof v !== 'string' || !pattern.test(v)) return bad(path, 'التاريخ غير صالح.')
    // ‎2026-02-31‎ يقبله النمطُ ولا يقبله التقويم
    const at = new Date(whole(v))
    return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(v) ? v : bad(path, 'التاريخ غير صالح.')
  },
})
const day = stamp(/^20\d\d-\d\d-\d\d$/, (v) => `${v}T00:00:00Z`)
const minute = stamp(/^20\d\d-\d\d-\d\dT\d\d:\d\d$/, (v) => `${v}:00Z`)
const list = (max: number, item: Field, message: string): Field => ({
  max, item,
  first: () => [],
  read: (v, path) => (!Array.isArray(v) ? bad(path) : v.length > max ? bad(path, message) : v.map((x, i) => item.read(x, `${path}.${i}`))),
})
const object = (fields: Record<string, Field>): Field => ({
  fields,
  first: () => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.first()])),
  read: (v, path) => {
    if (!isObject(v)) return bad(path)
    const at = (k: string) => (path === '' ? k : `${path}.${k}`)
    for (const k of Object.keys(v)) if (!Object.hasOwn(fields, k)) bad(at(k), 'حقل غير معروف.')
    return Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, Object.hasOwn(v, k) ? f.read(v[k], at(k)) : f.first()]))
  },
})
/** أرقامُ منتجات: بلا تكرار، وبترتيب التاجر. أهي لمتجره؟ يُسأل في ‎owned.ts‎ */
const products: Field = {
  first: () => [],
  read: (v, path) => {
    if (!Array.isArray(v) || !v.every(isId)) return bad(path)
    const ids = [...new Set(v)]
    return ids.length > LIMITS.products ? bad(path, 'الحد 24 منتجًا في القسم.') : ids
  },
}
const category: Field = { first: () => null, read: (v, path) => (v === null || isId(v) ? v : bad(path)) }
const fee: Field = { first: () => '', read: (given, path) => { const v = latin(given); return typeof v === 'string' && /^(\d{1,6}(\.\d{1,3})?)?$/.test(v) ? v : bad(path, 'اكتب الرسوم رقمًا، مثل 1.500') } }
/**
 * يومٌ من فترتين على الأكثر، كلٌّ ‎['HH:MM', 'HH:MM']‎. والنهايةُ قبل البداية (أو مثلُها) في اليوم التالي: ‎18:00 ← 02:00‎.
 * والفترتان لا تتداخلان، ولا تلتفّ الثانيةُ على أوّل الأولى
 */
const hoursOfDay: Field = {
  first: () => [],
  read: (v, path) => {
    if (!Array.isArray(v) || v.length > 2) return bad(path, 'فترتان في اليوم على الأكثر.')
    const mins = (t: unknown, p: string): number => { const m = typeof t === 'string' ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t) : null; return m ? Number(m[1]) * 60 + Number(m[2]) : (bad(p, 'الوقت غير صالح.') as never) }
    const spans = v.map((s, i) => {
      if (!Array.isArray(s) || s.length !== 2) return bad(`${path}.${i}`) as never
      const from = mins(s[0], `${path}.${i}.0`), to = mins(s[1], `${path}.${i}.1`)
      return { from, to: to <= from ? to + 1440 : to, given: [s[0], s[1]] }
    }).sort((a, b) => a.from - b.from)
    if (spans.length === 2 && (spans[1].from < spans[0].to || spans[1].to > spans[0].from + 1440)) bad(path, 'الفترتان متداخلتان.')
    return spans.map((s) => s.given)
  },
}

const header = object({ name: text(80), bio: text(160), place: text(60), shape: one(['center', 'side', 'cover']), avatar: one(['circle', 'soft', 'square']), instagram: flag(true), map: flag(true), call: flag(true) })
const look = object({ key: one(LOOKS), background: colour, accent: colour, font_ar: one(Object.keys(FONTS_AR)), font_en: one(Object.keys(FONTS_EN)), corners: { ...one(['sharp', 'mid', 'soft']), first: () => 'mid' }, button: one(['fill', 'line']) })
const page = object({ title: text(80), description: text(200), locale: one(['ar', 'en']), badge: flag(true), prices: flag(true) })
/** العناصرُ الأحد عشر في النسخة الأولى */
export const BLOCKS: Record<string, Field> = {
  whatsapp: object({ text: text(40, 'اطلب عبر واتساب'), number: phone('968'), message: text(300) }),
  link: object({ text: text(60), url: LINK }),
  products: object({ title: text(60), view: one(['grid', 'list', 'strip']), ids: products, order: flag(true) }),
  menu: object({ title: text(60), category_id: category }),
  offer: object({ text: text(120), url: LINK, ends_at: minute }),
  social: object({ accounts: list(LIMITS.accounts, object({ network: one(NETWORKS), handle: { first: () => '', read: (v, path) => { const h = typeof v === 'string' ? v.trim().replace(/^@+/, '') : (bad(path) as never); return /^[A-Za-z0-9._-]{0,60}$/.test(h) ? h : bad(path, 'اكتب اسم الحساب وحده، بلا رابط.') } } }), 'الحد 8 حسابات.') }),
  map: object({ title: text(80), url: WEB }),
  hours: object({ title: text(60), days: object(Object.fromEntries(DAYS.map((d) => [d, hoursOfDay]))), closed_on: day, note: text(120) }),
  delivery: object({ title: text(60), areas: list(LIMITS.areas, object({ name: text(60), fee, duration: text(40) }), 'الحد 30 منطقة.') }),
  registration: object({ kind: one(['cr', 'license']), number: text(30) }),
  divider: object({ shape: one(['line', 'short', 'dots', 'space']) }),
}

/** قيمُ كلّ نوعٍ حين يُضاف */
export const defaults = (): Record<string, unknown> => Object.fromEntries(Object.entries(BLOCKS).map(([k, f]) => [k, f.first()]))

export type Block = { id: string; type: string; hidden: boolean; data: Record<string, any> }
export type Document = { header: Record<string, any>; look: Record<string, any>; page: Record<string, any>; blocks: Block[] }
const blocks: Field = {
  first: () => [],
  read: (v, path) => {
    if (!Array.isArray(v)) return bad(path)
    if (v.length > LIMITS.blocks) return bad(path, 'الحد 40 عنصرًا في الصفحة.')
    const seen = new Set<string>()
    return v.map((b, i) => {
      const at = `${path}.${i}`
      if (!isObject(b)) return bad(at)
      for (const k of Object.keys(b)) if (!['id', 'type', 'hidden', 'data'].includes(k)) bad(`${at}.${k}`, 'حقل غير معروف.')
      const { id, type, hidden = false, data = {} } = b
      if (typeof id !== 'string' || !/^[a-z0-9]{1,16}$/.test(id) || seen.has(id)) return bad(`${at}.id`)
      seen.add(id)
      if (typeof type !== 'string' || !Object.hasOwn(BLOCKS, type)) return bad(`${at}.type`, 'نوع العنصر غير معروف.')
      if (typeof hidden !== 'boolean') return bad(`${at}.hidden`)
      return { id, type, hidden, data: BLOCKS[type].read(data, `${at}.data`) }
    })
  },
}
const DOCUMENT = object({ header, look, page, blocks })
export const empty = (): Document => DOCUMENT.first() as Document
/** الوثيقةُ نظيفةً كاملةَ الحقول، أو ‎Invalid‎ بموضع أوّل عيب */
export function read(value: unknown): Document {
  if (!isObject(value)) bad('draft')
  const doc = DOCUMENT.read(value, '') as Document
  return Buffer.byteLength(JSON.stringify(doc)) > LIMITS.bytes ? bad('draft', 'الصفحة أكبر من المسموح. احذف بعض العناصر.') as never : doc
}
/**
 * وثيقةٌ محفوظةٌ تُقرأ للعرض: لا تُرفض كلُّها لعيبٍ في جزءٍ منها. نسخةٌ نُشرت قبل أن تتبدّل القائمة، أو عادت من نسخةٍ احتياطيّة: الجزءُ المعيبُ
 * يأخذ قيمَه الأولى، والعنصرُ المعيبُ يسقط وحدَه
 */
/**
 * وثيقةٌ كتبها إصدارٌ أحدثُ من هذا (‎v‎): رُجع إلى هذا بعد أن عدّل التجّارُ صفحاتِهم. يُقرأ منها ما يُعرف ويُترك ما لا يُعرف، حقلًا حقلًا،
 * فتبقى الصفحةُ مفتوحةً لزبائنها. ولا يُكتب فوقها هنا أبدًا (pages.ts saveDraft): ما فيها لصاحبها حين يعود الأحدث.
 */
export const newer = (value: unknown): boolean => isObject(value) && value.v !== undefined
const soft = (f: Field, x: unknown): any => {
  if (f.fields) return Object.fromEntries(Object.entries(f.fields).map(([k, g]) => [k, isObject(x) && Object.hasOwn(x, k) ? soft(g, x[k]) : g.first()]))
  if (f.item) return Array.isArray(x) ? x.slice(0, f.max).map((y) => soft(f.item!, y)) : f.first()
  try { return f.read(f.max && typeof x === 'string' ? [...x].slice(0, f.max).join('') : x, '') } catch { return f.first() }
}
function older(v: Record<string, unknown>, at: Date): Document {
  const now = new Date(at.getTime() + 4 * 3600e3).toISOString().slice(0, 16), kept: Block[] = [], seen = new Set<string>()
  for (const b of (Array.isArray(v.blocks) ? v.blocks : []).slice(0, LIMITS.blocks)) {
    // ما له موعدُ ظهورٍ لا يظهر خارجَه
    if (!isObject(b) || typeof b.id !== 'string' || seen.has(b.id) || (typeof b.from === 'string' && b.from > now) || (typeof b.until === 'string' && b.until <= now)) continue
    const data = isObject(b.data) ? b.data : {}, card = b.type === 'product' && isId(data.product), type = card ? 'products' : b.type
    if (typeof type !== 'string' || !Object.hasOwn(BLOCKS, type)) continue
    try { const [one] = blocks.read([{ id: b.id, type, hidden: b.hidden === true, data: soft(BLOCKS[type], card ? { ids: [data.product] } : data) }], '') as Block[]; seen.add(one.id); kept.push(one) } catch { /* يسقط وحدَه */ }
  }
  return { header: soft(header, v.header), look: soft(look, v.look), page: soft(page, v.page), blocks: kept }
}
export function salvage(value: unknown, at = new Date()): Document {
  if (newer(value)) return older(value as Record<string, unknown>, at)
  const v = isObject(value) ? value : {}, part = (f: Field, x: unknown): any => { try { return f.read(x ?? {}, '') } catch { return f.first() } }
  // كلُّ عنصرٍ يُقرأ مرّةً وحدَه، والمكرّرُ يسقط بمعرّفه: لا تُعاد قراءةُ ما قبله معه، وهي تُطلب مع كلّ فتح
  const kept: Block[] = [], seen = new Set<string>()
  for (const b of (Array.isArray(v.blocks) ? v.blocks : []).slice(0, LIMITS.blocks)) { try { const [one] = blocks.read([b], '') as Block[]; if (!seen.has(one.id)) { seen.add(one.id); kept.push(one) } } catch { /* يسقط وحدَه */ } }
  return { header: part(header, v.header), look: part(look, v.look), page: part(page, v.page), blocks: kept }
}
