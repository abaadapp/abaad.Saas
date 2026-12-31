/**
 * صفحة الروابط — المسودةُ الأولى لكلّ نوع نشاط: ترتيبٌ جاهز، يُعبَّأ ممّا كتبه التاجرُ في أبعاد وحدَه. ما لا نعرفه يبقى فارغًا فلا يظهر في
 * الصفحة وينبَّه عليه في المحرّر: لا دوامَ يُخمَّن، ولا رسومَ توصيل، ولا رقم.
 */
import { randomBytes } from 'node:crypto'
import { trans } from '../core/validation/translator.js'
import { whatsappPhone } from '../core/validation/custom_rules.js'
import { group, row, rows } from '../website/base.js'
import { availability, SHOWN } from '../website/catalog.js'
import { identity } from '../website/merchant_data.js'
import { siteLocale } from '../website/site_preview.js'
import { BLANK, designOf } from './designs.js'
import { defaults, empty, LIMITS, read, safeUrl, VERSION, type Block, type Document } from './document.js'

type Kind = { order: string[]; look: string; shape: string; avatar: string; ask: string; list: string }
export const KINDS: Record<string, Kind> = {
  shop: { order: ['whatsapp', 'products', 'hours', 'delivery', 'map', 'social', 'registration'], look: 'safi', shape: 'center', avatar: 'circle', ask: 'اطلب عبر واتساب', list: 'منتجات مختارة' },
  food: { order: ['whatsapp', 'menu', 'hours', 'map', 'delivery', 'social'], look: 'fakhar', shape: 'center', avatar: 'circle', ask: 'اطلب عبر واتساب', list: 'قائمة الأسعار' },
  salon: { order: ['whatsapp', 'menu', 'hours', 'map', 'social'], look: 'ward', shape: 'cover', avatar: 'circle', ask: 'احجز موعدك عبر واتساب', list: 'الخدمات والأسعار' },
  services: { order: ['whatsapp', 'link', 'hours', 'map', 'social', 'registration'], look: 'nila', shape: 'side', avatar: 'soft', ask: 'اطلب عرض سعر', list: '' },
}
export const isKind = (v: unknown): v is string => typeof v === 'string' && Object.hasOwn(KINDS, v)

const PICKED = 6
const cut = (s: string | null | undefined, max: number) => [...(s ?? '').replace(/<[^>]*>?/g, '').replace(/[<>]/g, '').trim()].slice(0, max).join('')
/** ما يُرى من أحدث المنتجات: المتاحُ قبل النافد، وما له صورةٌ قبل ما لا صورةَ له */
async function newest(bid: number): Promise<number[]> {
  const list = await rows(`select id, coalesce(image, '') <> '' as pictured from products p where business_id = $1 and ${SHOWN} order by id desc limit 60`, [bid])
  const have = await availability(bid, list.map((p) => Number(p.id))), rank = (p: any) => (have.has(Number(p.id)) ? 0 : 2) + (p.pictured ? 0 : 1)
  return [...list].sort((a, b) => rank(a) - rank(b)).slice(0, PICKED).map((p) => Number(p.id))
}
/** رابطُ الخريطة لمن ربط فرعًا واحدًا بخرائط Google. وعند أكثرَ من فرعٍ لا نختار له */
async function place(bid: number): Promise<string> {
  const linked = await rows('select g.maps_url from branch_google_places g join branches b on b.id = g.branch_id where b.business_id = $1 and b.deleted_at is null and g.unlinked_at is null', [bid])
  return linked.length === 1 ? (safeUrl(String(linked[0].maps_url ?? ''), ['https', 'http']) ?? '') : ''
}
/** ‎design‎ تصميمٌ من designs.ts، و‎blank‎ صفحةٌ فارغةٌ بترويستها. وبلا تصميمٍ ترتيبُ نوع النشاط كما كان */
export async function firstDraft(bid: number, kind: string, design?: string): Promise<Document> {
  const k = KINDS[kind], [me, site, lang] = [await identity(bid), await group(bid, 'website'), await siteLocale(bid)], t = (s: string) => trans(lang, s), doc = empty()
  const shape = design === undefined || design === BLANK ? null : designOf(design), order = design === BLANK ? [] : (shape?.order ?? k.order)
  // النصوصُ الجاهزةُ عندنا بالعربيّة وترجمتُها: تُكتب الإنجليزيّةُ معها، فمن أضاف اللغةَ الثانية وجدها
  const english = (s: string) => (lang === 'ar' && s !== '' ? trans('en', s) : '')
  const named = await row('select name_en from businesses where id = $1', [bid])
  const cr = await row("select value from settings where business_id = $1 and key = 'cr_number' limit 1", [bid])
  // المحفوظُ «سطرٌ لكل منطقة» بلا رسوم: الأسماءُ وحدَها، والرسومُ يكتبها هو
  const areas = site.store_delivery_areas.split(/\r?\n/).map((a) => cut(a, 60)).filter((a) => a !== '').slice(0, LIMITS.areas)
  const largest = order.includes('menu') ? await row(`select c.id, c.name from categories c join products p on p.category_id = c.id and p.business_id = c.business_id where c.business_id = $1 and p.deleted_at is null and p.active and p.published group by c.id, c.name order by count(*) desc, c.id limit 1`, [bid]) : null
  const fill: Record<string, () => Promise<Record<string, unknown>> | Record<string, unknown>> = {
    whatsapp: () => ({ text: t(k.ask), text_en: english(k.ask), number: whatsappPhone(site.store_whatsapp.trim() || me.phone) ?? '968' }),
    products: async () => ({ title: t(k.list || 'منتجات مختارة'), title_en: english(k.list || 'منتجات مختارة'), view: shape?.view ?? 'grid', ids: await newest(bid) }),
    menu: () => ({ title: largest ? cut(largest.name, 60) : t(k.list || 'قائمة الأسعار'), title_en: largest ? '' : english(k.list || 'قائمة الأسعار'), category_id: largest ? Number(largest.id) : null }),
    social: () => ({ accounts: /^[A-Za-z0-9._]{1,30}$/.test(me.instagram) ? [{ network: 'instagram', handle: me.instagram }] : [] }),
    delivery: () => ({ areas: areas.map((name) => ({ name, fee: '', duration: '' })) }),
    map: async () => ({ title: cut(me.address, 80), url: await place(bid) }),
    registration: () => ({ kind: 'cr', number: cut(cr?.value, 30) }),
    link: () => ({}),
    offer: () => ({}),
    contact: () => ({ phone: whatsappPhone(me.phone) ?? '', email: /^[^\s@<>"'?&#/:]+@[^\s@<>"'?&#/:]+\.[^\s@<>"'?&#/:]+$/.test(me.email) ? me.email : '' }),
  }
  const first = defaults(), blocks: Block[] = []
  for (const type of order) blocks.push({ id: `b${randomBytes(4).toString('hex')}`, type, hidden: false, data: { ...(first[type] as object), ...(await fill[type]?.()) } })
  Object.assign(doc.header, { name: cut(me.name, 80), name_en: lang === 'ar' ? cut(named?.name_en, 80) : '', bio: cut(me.tagline, 160), place: cut(me.city, 60), shape: k.shape, avatar: k.avatar }, shape?.header)
  Object.assign(doc.look, { key: k.look }, shape?.look)
  // ومن أخفى أسعارَه في موقعه لا تظهر هنا قبل أن يختار
  Object.assign(doc.page, { locale: lang, prices: site.store_show_prices !== '0' })
  return read({ ...doc, v: VERSION, blocks })
}
