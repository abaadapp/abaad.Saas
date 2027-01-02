/**
 * صفحة الروابط — وثيقةُ المسودة: ما يُقبل فيها من أنواعٍ وحقولٍ وقيم، في مكانٍ واحد. ما ليس هنا يُرفض، وما نقص يأخذ قيمتَه الأولى.
 * لا أسعارَ ولا أسماءَ منتجاتٍ في الوثيقة: أرقامُها وحدها، وتُقرأ من المتجر عند كلّ فتح.
 */
export const LIMITS = { blocks: 40, bytes: 65_536, products: 24, areas: 30, accounts: 8, images: 8, items: 12 }
export const LOOKS = ['safi', 'layl', 'falaj', 'nila', 'fakhar', 'ward']
/** المفتاحُ ما يُحفظ، والاسمُ اسمُ الخطّ. ملفّاتُها عندنا (الدفعة الثانية)، لا من Google */
export const FONTS_AR: Record<string, string> = { plex: 'IBM Plex Sans Arabic', tajawal: 'Tajawal', almarai: 'Almarai', readex: 'Readex Pro', cairo: 'Cairo', alexandria: 'Alexandria' }
export const FONTS_EN: Record<string, string> = { plex: 'IBM Plex Sans', inter: 'Inter', poppins: 'Poppins', montserrat: 'Montserrat', dmsans: 'DM Sans', playfair: 'Playfair Display' }
export const NETWORKS = ['instagram', 'tiktok', 'snapchat', 'x', 'facebook', 'youtube']
export const DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri']
/** أيقوناتُ الترويسة وأجزاؤها التي تُخفى */
export const ICONS = ['instagram', 'map', 'call', 'whatsapp', 'email']
export const PARTS = ['logo', 'name', 'address', 'bio', 'place', 'state']
/** أشكالُ الترتيب التي ترسمها التصاميم (layouts.ts). وبلا واحدٍ منها الصفحةُ كما كانت */
/** حالُ المحلّ على شارةٍ تحت الاسم. و‎hours‎ تُقرأ من عنصر الدوام */
export const STATES = ['', 'hours', 'orders', 'limited', 'closed', 'own']
export const LANGUAGES = ['ar', 'en', 'hi', 'ur', 'bn', 'fa', 'sw', 'bal', 'fr', 'tr', 'tl', 'ml']
export const LINK_SHAPES = ['', 'card', 'tile']
/** أيقونةُ الرابط: ‎''‎ تلقائيّةٌ من منصّة الرابط */
export const LINK_ICONS = ['', 'none', 'own', 'link', 'web', 'instagram', 'whatsapp', 'tiktok', 'snapchat', 'x', 'youtube', 'facebook', 'map', 'telegram', 'call', 'email']
export const LAYOUTS = ['quiet', 'magazine', 'boutique', 'evening', 'cover', 'minimal', 'bento', 'cafe', 'salon', 'oud', 'flowers', 'services', 'market']

/** عيبٌ في حقل: موضعُه، وجملتُه بالعربيّة كما في ملفّ الترجمة */
export class Invalid extends Error {
  constructor(readonly path: string, message: string) { super(message) }
}
type Field = { first: () => unknown; read: (v: unknown, path: string) => unknown; optional?: boolean }
const bad = (path: string, message = 'قيمة غير مقبولة.'): never => { throw new Invalid(path, message) }
const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

/** ما يكتبه لوحُ المفاتيح العربيّ في الأرقام */
const latin = (v: unknown) => (typeof v === 'string' ? v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/٫/g, '.').trim() : v)
/** نصفُ رمزٍ تعبيريٍّ (قُصّ في وسطه) لا يُرمَّز في رابط: يُسقط صفحةً كاملة عند كلّ فتح */
const whole = (v: string) => v.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')

const text = (max: number, first = ''): Field => ({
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
  first: () => [],
  read: (v, path) => (!Array.isArray(v) ? bad(path) : v.length > max ? bad(path, message) : v.map((x, i) => item.read(x, `${path}.${i}`))),
})
/**
 * حقلٌ جاء بعد أوّل وثيقة: لا يُكتب ما دام فارغًا. فالوثيقةُ القديمةُ تبقى هي هي حرفًا بحرف، ورسمُها كما كان، ولا تقول «فيها ما لم يُنشر».
 */
const opt = (f: Field): Field => ({ ...f, optional: true })
const spare = (f: Field, v: unknown) => f.optional === true && JSON.stringify(v) === JSON.stringify(f.first())
const object = (fields: Record<string, Field>): Field => ({
  first: () => Object.fromEntries(Object.entries(fields).flatMap(([k, f]) => (f.optional ? [] : [[k, f.first()]]))),
  read: (v, path) => {
    if (!isObject(v)) return bad(path)
    const at = (k: string) => (path === '' ? k : `${path}.${k}`)
    for (const k of Object.keys(v)) if (!Object.hasOwn(fields, k)) bad(at(k), 'حقل غير معروف.')
    return Object.fromEntries(Object.entries(fields).flatMap(([k, f]) => { const x = Object.hasOwn(v, k) ? f.read(v[k], at(k)) : f.first(); return spare(f, x) ? [] : [[k, x]] }))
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

/** صورةٌ رُفعت للصفحة: مسارُها في قرص المتجر. أهي لهذا المتجر؟ يُسأل عند الحفظ وعند الرسم */
export const IMAGE = /^bio\/\d{1,12}\/[a-f0-9]{40}\.webp$/
const image: Field = { first: () => '', read: (v, path) => (v === '' || (typeof v === 'string' && IMAGE.test(v)) ? v : bad(path, 'الصورة غير صالحة.')) }
/** كيف تقف الصورةُ في مكانها: نقطتُها المهمّة (من مئة)، وأتملأ المكانَ أم تُرى كلُّها، وخلفيّةٌ للشعار إن ضاع على خلفيّته. أعدادٌ لا ملفٌّ ثانٍ */
const focus: Field = {
  first: () => null,
  read: (v, path) => {
    if (v === null) return null
    const percent = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 100
    if (!isObject(v) || !percent(v.x) || !percent(v.y) || !['cover', 'contain'].includes(v.fit as string) || !['', 'light', 'dark'].includes((v.back ?? '') as string) || Object.keys(v).some((k) => !['x', 'y', 'fit', 'back'].includes(k))) return bad(path)
    return { x: v.x, y: v.y, fit: v.fit, ...(v.back ? { back: v.back } : {}) }
  },
}
const email: Field = { first: () => '', read: (v, path) => { const s = typeof v === 'string' ? latin(v) as string : (bad(path) as never); return s === '' || (s.length <= 120 && /^[^\s@<>"'`\\?&#/:]+@[^\s@<>"'`\\?&#/:]+\.[^\s@<>"'`\\?&#/:]+$/.test(s)) ? s : bad(path, 'البريد غير صالح.') } }
const instagramName: Field = { first: () => '', read: (v, path) => { const h = typeof v === 'string' ? v.trim().replace(/^@+/, '') : (bad(path) as never); return /^[A-Za-z0-9._]{0,30}$/.test(h) ? h : bad(path, 'اكتب اسم الحساب وحده، بلا رابط.') } }
const some = (values: string[]): Field => ({ first: () => [], read: (v, path) => (Array.isArray(v) && v.every((x) => typeof x === 'string' && values.includes(x)) ? [...new Set(v)] : bad(path)) })
const hex = opt(colour), pic = opt(image), at = opt(focus), web = opt(WEB), anyLink = opt(LINK)
/** النصُّ الإنجليزيّ لما كُتب بالعربيّة. فارغُه يأخذ العربيّ عند الرسم، فلا يظهر مكانٌ فارغ */
const en = (max: number) => opt(text(max))
const both = (name: string, max: number, first = '') => ({ [name]: text(max, first), [`${name}_en`]: en(max) })

const header = object({ ...both('name', 80), ...both('bio', 280), ...both('place', 60), headline: opt(text(60)), headline_en: en(60), logo_focus: at, cover_focus: at,
  badges: opt(flag(false)), country: opt(text(40)), country_en: en(40), state: opt(one(STATES)), state_text: opt(text(30)), state_text_en: en(30), note: opt(text(30)), note_en: en(30),
  languages: opt({ first: () => [], read: (v, path) => { const got = some(LANGUAGES).read(v, path) as string[]; return got.length > 4 ? bad(path, 'أربع لغات على الأكثر.') : got } }), shape: one(['center', 'side', 'cover']), avatar: one(['circle', 'soft', 'square', 'free']), instagram: flag(true), map: flag(true), call: flag(true),
  logo: pic, logo_url: anyLink, phone: opt(phone()), ig: opt(instagramName), map_url: web, email: opt(email), icons: opt(some(ICONS)), hide: opt(some(PARTS)), cover: pic, cover_a: hex, cover_b: hex })
const look = object({ key: one(LOOKS), background: colour, accent: colour, font_ar: one(Object.keys(FONTS_AR)), font_en: one(Object.keys(FONTS_EN)), corners: { ...one(['sharp', 'mid', 'soft', 'none', 'pill']), first: () => 'mid' }, button: one(['fill', 'line', 'soft', 'raised']),
  layout: opt(one(['', ...LAYOUTS])), spacing: opt(one(['', 'tight', 'airy'])), ink: hex, card: hex, btn: hex, btn_ink: hex, background_to: hex, image: pic })
const page = object({ ...both('title', 80), ...both('description', 200), locale: one(['ar', 'en']), badge: flag(true), prices: flag(true), both: opt(flag(false)) })
const align = one(['start', 'center'])
/** العناصر */
export const BLOCKS: Record<string, Field> = {
  whatsapp: object({ ...both('text', 40, 'اطلب عبر واتساب'), number: phone('968'), ...both('message', 300) }),
  link: object({ ...both('text', 80), url: LINK, desc: opt(text(100)), desc_en: en(100), shape: opt(one(LINK_SHAPES)), icon: opt(one(LINK_ICONS)), image: pic, focus: at }),
  products: object({ ...both('title', 60), view: one(['grid', 'list', 'strip']), ids: products, order: flag(true) }),
  menu: object({ ...both('title', 60), category_id: category }),
  offer: object({ ...both('text', 120), url: LINK, ends_at: minute }),
  social: object({ accounts: list(LIMITS.accounts, object({ network: one(NETWORKS), handle: { first: () => '', read: (v, path) => { const h = typeof v === 'string' ? v.trim().replace(/^@+/, '') : (bad(path) as never); return /^[A-Za-z0-9._-]{0,60}$/.test(h) ? h : bad(path, 'اكتب اسم الحساب وحده، بلا رابط.') } } }), 'الحد 8 حسابات.') }),
  map: object({ ...both('title', 80), url: WEB }),
  hours: object({ ...both('title', 60), days: object(Object.fromEntries(DAYS.map((d) => [d, hoursOfDay]))), closed_on: day, ...both('note', 120) }),
  delivery: object({ ...both('title', 60), areas: list(LIMITS.areas, object({ ...both('name', 60), fee, ...both('duration', 40) }), 'الحد 30 منطقة.') }),
  registration: object({ kind: one(['cr', 'license']), number: text(30) }),
  divider: object({ shape: one(['line', 'short', 'dots', 'space']) }),
  text: object({ ...both('title', 60), ...both('body', 1000), align }),
  image: object({ image, ...both('alt', 120), ...both('caption', 120), url: LINK, focus: at }),
  gallery: object({ ...both('title', 60), images: list(LIMITS.images, object({ image, ...both('alt', 120), url: LINK, focus: at }), 'الحد 8 صور.') }),
  video: object({ ...both('title', 100), url: WEB, image, focus: at }),
  items: object({ ...both('title', 60), view: one(['grid', 'list']), items: list(LIMITS.items, object({ ...both('name', 80), ...both('note', 120), price: fee, image, url: LINK, focus: at }), 'الحد 12 صنفًا في القسم.') }),
  product: object({ product: { first: () => null, read: (v, path) => (v === null || isId(v) ? v : bad(path)) }, ...both('name', 80), price: fee, image, url: LINK, button: opt(text(20)), button_en: en(20), ad: opt(flag(false)), focus: at }),
  contact: object({ ...both('title', 60), phone: phone(), email }),
}

/** قيمُ كلّ نوعٍ حين يُضاف */
export const defaults = (): Record<string, unknown> => Object.fromEntries(Object.entries(BLOCKS).map(([k, f]) => [k, f.first()]))

export type Block = { id: string; type: string; hidden: boolean; data: Record<string, any>; from?: string; until?: string }
/** ‎v‎ رقمُ شكل الوثيقة. بلا رقمٍ وثيقةٌ من قبلُ: تُرسم كما كانت. و2: كلُّ ما يُتوقّع ضغطُه يُضغط. يُكتب عند أوّل حفظ */
export const VERSION = 2
export type Document = { v?: number; header: Record<string, any>; look: Record<string, any>; page: Record<string, any>; blocks: Block[] }
const blocks: Field = {
  first: () => [],
  read: (v, path) => {
    if (!Array.isArray(v)) return bad(path)
    if (v.length > LIMITS.blocks) return bad(path, 'الحد 40 عنصرًا في الصفحة.')
    const seen = new Set<string>()
    return v.map((b, i) => {
      const at = `${path}.${i}`
      if (!isObject(b)) return bad(at)
      for (const k of Object.keys(b)) if (!['id', 'type', 'hidden', 'data', 'from', 'until'].includes(k)) bad(`${at}.${k}`, 'حقل غير معروف.')
      const { id, type, hidden = false, data = {} } = b
      // موعدُ الظهور بتوقيت مسقط، وكلُّ طرفٍ اختياريّ. ولا يُكتب ما لم يُحدَّد
      const from = minute.read(b.from ?? null, `${at}.from`) as string | null, until = minute.read(b.until ?? null, `${at}.until`) as string | null
      if (from && until && until <= from) return bad(`${at}.until`, 'وقت الانتهاء بعد وقت البداية.')
      if (typeof id !== 'string' || !/^[a-z0-9]{1,16}$/.test(id) || seen.has(id)) return bad(`${at}.id`)
      seen.add(id)
      if (typeof type !== 'string' || !Object.hasOwn(BLOCKS, type)) return bad(`${at}.type`, 'نوع العنصر غير معروف.')
      if (typeof hidden !== 'boolean') return bad(`${at}.hidden`)
      return { id, type, hidden, data: BLOCKS[type].read(data, `${at}.data`), ...(from ? { from } : {}), ...(until ? { until } : {}) }
    })
  },
}
const version: Field = { first: () => 0, read: (v, path) => (v === 0 || v === VERSION ? v : bad(path)) }
const DOCUMENT = object({ v: opt(version), header, look, page, blocks })
export const empty = (): Document => DOCUMENT.first() as Document
/** الوثيقةُ نظيفةً كاملةَ الحقول، أو ‎Invalid‎ بموضع أوّل عيب */
export function read(value: unknown): Document {
  if (!isObject(value)) bad('draft')
  const doc = DOCUMENT.read(value, '') as Document
  return Buffer.byteLength(JSON.stringify(doc)) > LIMITS.bytes ? bad('draft', 'الصفحة أكبر من المسموح. احذف بعض العناصر.') as never : doc
}
/**
 * وثيقةٌ محفوظةٌ تُقرأ للعرض: لا تُرفض كلُّها لعيبٍ في جزءٍ منها. نسخةٌ نُشرت قبل أن تتبدّل القائمة، أو عادت من نسخةٍ احتياطيّة: الجزءُ المعيبُ
 * يأخذ قيمَه الأولى، والعنصرُ المعيبُ يسقط وحدَه. والحقلُ المعيبُ في الترويسة والمظهر والصفحة يسقط وحدَه أيضًا: صفحةٌ كتبها إصدارٌ أحدث ثمّ رُجع عنه
 * تفقد ما لا يُعرف هنا، لا ألوانَها كلَّها
 */
export function salvage(value: unknown): Document {
  const v = isObject(value) ? value : {}, part = (f: Field, x: unknown): any => {
    try { return f.read(x ?? {}, '') } catch { /* يُقرأ حقلًا حقلًا */ }
    const sound = Object.entries(isObject(x) ? x : {}).filter(([k, one]) => { try { f.read({ [k]: one }, ''); return true } catch { return false } })
    try { return f.read(Object.fromEntries(sound), '') } catch { return f.first() }
  }
  // كلُّ عنصرٍ يُقرأ مرّةً وحدَه، والمكرّرُ يسقط بمعرّفه: لا تُعاد قراءةُ ما قبله معه، وهي تُطلب مع كلّ فتح
  const kept: Block[] = [], seen = new Set<string>()
  for (const b of (Array.isArray(v.blocks) ? v.blocks : []).slice(0, LIMITS.blocks)) { try { const [one] = blocks.read([b], '') as Block[]; if (!seen.has(one.id)) { seen.add(one.id); kept.push(one) } } catch { /* يسقط وحدَه */ } }
  return { ...(v.v === VERSION ? { v: VERSION } : {}), header: part(header, v.header), look: part(look, v.look), page: part(page, v.page), blocks: kept }
}

/** كلُّ موضعِ صورةٍ في الوثيقة: الحاملُ واسمُ الحقل. لمن يسأل «أهي لهذا المتجر» و«أما زالت مذكورة» */
export function images(doc: Document): [Record<string, any>, string][] {
  const out: [Record<string, any>, string][] = []
  const see = (o: Record<string, any> | undefined, k: string) => { if (o?.[k]) out.push([o, k]) }
  see(doc.header, 'logo'); see(doc.header, 'cover'); see(doc.look, 'image')
  for (const b of doc.blocks) {
    see(b.data, 'image')
    for (const x of [...(Array.isArray(b.data.images) ? b.data.images : []), ...(Array.isArray(b.data.items) ? b.data.items : [])]) see(x, 'image')
  }
  return out
}
/** الوثيقةُ بالإنجليزيّة: ما كُتب له ‎_en‎ يحلّ محلَّ أصله، وما لم يُكتب يبقى بالعربيّة */
export function inEnglish<T>(value: T): T {
  if (Array.isArray(value)) return value.map(inEnglish) as T
  if (!isObject(value)) return value
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) out[k] = inEnglish(v)
  for (const [k, v] of Object.entries(value)) if (k.endsWith('_en') && typeof v === 'string' && v !== '') out[k.slice(0, -3)] = v
  return out as T
}
