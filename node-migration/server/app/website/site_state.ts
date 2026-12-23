/** C9 — حالُ الموقع في لوحته: Commerce وReadiness وStoreReadiness وSiteAttention وPageEditor وCatalogTools وPaymobSettings::summary */
import { decrypt } from '../console/laravel_queue.js'
import { trim } from '../core/validation/php.js'
import { routeUrl, type Ctx } from '../settings/http.js'
import { allows } from '../settings/permissions.js'
import { blank, count, group, row, rows, type Row, type Settings } from './base.js'
import { availability, imageUrl, SHOWN, STORE_ORDER } from './catalog.js'
import { K } from './constants.js'
import { canonical } from './domains.js'
import { identity } from './merchant_data.js'
import * as W from './site_builder.js'
import { paymentMethods } from './site_preview.js'
import { hasCatalogue } from './site_schema.js'
import * as content from './store_content.js'
import * as lists from './store_lists.js'
import { barFrom } from './store_parts.js'
import { businessRow, cfg, theme } from './storefront.js'

type T = Ctx['t']
const C = K.SiteCommerce, PG = K.PaymentGateway, PE = K.PageEditor
const REVIEWED = `status = '${K.Review.PUBLISHED}' and comment is not null and comment <> '' and type = '${K.Review.TYPE_ORDER}'`

// ───── Paymob: ما ضُبط من البوّابة ─────
export type Gateway = Row
/** الصفُّ وأسرارُه مفكوكة */
export async function gatewayRow(bid: number): Promise<Gateway | null> {
  const g = await row('select * from payment_gateways where business_id = $1 and provider = $2 limit 1', [bid, PG.PAYMOB])
  if (g) for (const k of ['secret_key', 'hmac_secret', 'api_key']) if (g[k] !== null) g[k] = decrypt(g[k])
  return g
}
export const gatewayReady = (g: Gateway | null): boolean => g !== null && Boolean(g.active) && !blank(g.public_key) && !blank(g.secret_key) && !blank(g.hmac_secret) && !blank(g.card_integration_id)
export const linksReady = (g: Gateway) => gatewayReady(g) && !blank(g.api_key) && PG.MODES.includes(g.mode)
/** ‎Commerce::checkout‎: المتجرُ ذو القالب له سلّة */
export const takesCheckout = async (bid: number) => { const b = await businessRow(bid); return b !== null && theme(b) !== null }
export const cardEnabled = async (bid: number) => (await takesCheckout(bid)) && gatewayReady(await gatewayRow(bid))
export async function gatewaySummary(bid: number) {
  const g = await gatewayRow(bid), ready = gatewayReady(g), checkout = await takesCheckout(bid)
  const touched = g !== null && (g.active || ['public_key', 'secret_key', 'hmac_secret', 'api_key', 'card_integration_id', 'omannet_integration_id', 'apple_pay_integration_id'].some((k) => !blank(g[k])))
  return { state: ready ? 'ready' : touched ? 'partial' : 'off', card_ready: ready, apple_pay: !blank(trim(g?.apple_pay_integration_id ?? '')), checkout, online: ready && checkout }
}
export async function channel(bid: number): Promise<string> { return (await takesCheckout(bid)) ? 'checkout' : trim((await identity(bid)).whatsapp) !== '' ? C.CHANNEL_WHATSAPP : C.CHANNEL_NONE }
export async function payments(t: T, bid: number) {
  const on = await paymentMethods(bid), ready = gatewayReady(await gatewayRow(bid)), checkout = await takesCheckout(bid)
  return (K.PaymentMethods.ALL as string[]).map((m) => {
    const pos = on.includes(m), capable = C.ONLINE_CAPABLE.includes(m), online = pos && capable && checkout && ready
    const note = online ? 'تُقبض على الموقع' : !pos ? 'مطفأة في إعدادات الدفع' : !capable ? 'تُقبض عند الاستلام لا على الموقع' : !checkout ? 'متاحة في نقطة البيع فقط — لا سلّة في الموقع بعد' : 'تحتاج بوّابة دفعٍ مربوطة'
    return { label: t(m), pos, online, note: t(note) }
  })
}

// ───── الجاهزيّة ─────
export async function readiness(t: T, w: W.Site) {
  const bid = w.business_id, g = W.goal(w), commerce = await W.commerceFor(g, bid), url = await canonical(bid), live = w.published_version_id !== null
  const out: Row[] = [
    { key: 'published', label: t('الموقع منشور'), ok: live, optional: false, detail: t(live ? 'ما يراه الزائر هو آخر ما نشرتَه' : 'موقعك مسوّدة — لا يفتحه زائر بعد') },
    { key: 'address', label: t('للموقع عنوان يُفتح'), ok: url !== null, optional: true, detail: url ?? t('احجز اسم متجرك لتحصل على عنوان') },
  ]
  if (!hasCatalogue(g)) return out
  const shown = (await availability(bid, (await rows(`select id from products where business_id = $1 and ${SHOWN}`, [bid])).map((p) => p.id))).size, none = (await channel(bid)) === C.CHANNEL_NONE
  return [
    ...out,
    { key: 'products', label: t('منتجات تظهر للزائر'), ok: shown > 0, optional: false, detail: shown > 0 ? t(':count منتجًا على الرفّ', { count: shown }) : t('لا صنف مُتاح — تحقّق من «يظهر في المتجر» ومن المخزون') },
    { key: 'prices', label: t('الأسعار ظاهرة'), ok: commerce.show_prices, optional: true, detail: t(commerce.show_prices ? 'الزائر يرى ثمن كل صنف' : 'الأسعار مخفيّة — يسأل عنها الزبون') },
    { key: 'ordering', label: t('طريقة يطلب بها الزبون'), ok: commerce.allow_orders && !none, optional: false, detail: t(!commerce.allow_orders ? 'زرّ الطلب مطفأ — الموقع يعرض ولا يستقبل' : none ? 'لا رقم واتساب — أضفه ليظهر زرّ الطلب' : 'الطلب يفتح محادثة واتساب باسم المنتج وسعره') },
    { key: 'payment', label: t('الدفع'), ok: false, optional: true, detail: t('يُتّفق عليه في المحادثة — لا دفع إلكتروني في أبعاد بعد') },
  ]
}
/** ‎WebCheckout::payments‎: ما يدفع به زبونُ المتجر، مفتاحًا ووسيلة */
export async function storePayments(bid: number, site: Settings, settled = false): Promise<Record<string, string>> {
  const M = K.PaymentMethods, X = K.WebCheckout
  return {
    ...(site.store_pay_cod === '1' ? { [X.PAY_COD]: M.CASH } : {}), ...(site.store_pay_transfer === '1' ? { [X.PAY_TRANSFER]: M.TRANSFER } : {}), ...((await cardEnabled(bid)) || settled ? { [X.PAY_CARD]: M.CARD } : {}),
  }
}
export async function storeReadiness(t: T, b: Row, fulfilments: string[]) {
  const bid = b.id, site = await group(bid, 'website'), i = await identity(bid), any = async (sql: string) => (await rows(`${sql} limit 1`, [bid])).length > 0, written = (k: string) => trim(site[k]) !== ''
  const step = (key: string, label: string, why: string, done: boolean, required: boolean, section = 'website') => ({ key, label: t(label), why: t(why), done, required, section })
  return [
    step('slug', 'عنوان متجرك', 'بلا عنوانٍ لا يُفتح متجرك من أيّ رابط.', !blank(b.site_slug), true),
    step('products', 'صنفٌ معروضٌ واحد على الأقل', 'متجرٌ بلا بضاعةٍ يفتحه زبونك فيجده خاليًا — ولا يعود إليه.', await any(`select 1 from products where business_id = $1 and ${SHOWN}`), true),
    step('fulfil', 'طريقة استلامٍ واحدة', 'توصيلٌ أو استلامٌ من المحلّ — بلا إحداهما لا يُتمّ أحدٌ طلبًا.', fulfilments.length > 0, true),
    step('pay', 'طريقة دفعٍ واحدة', 'بلا طريقةِ دفعٍ مفتوحة يتوقّف متجرك عن قبول الطلبات — ولا شيءَ في الصفحة يقول ذلك لزبونك.', Object.keys(await storePayments(bid, site)).length > 0, true),
    step('phone', 'رقمٌ يُتّصل به', 'يظهر في تذييل متجرك — وهو ما يفتحه زبونٌ حين يسأل عن طلبه.', trim(i.phone) !== '', true, 'business'),
    step('published', 'نشر المتجر', 'آخرُ خطوة — وقبلها لا يفتحه أحدٌ سواك.', site.store_on === '1', true),
    step('category', 'فئةٌ فيها بضاعة', 'بلا فئةٍ لا يُرسم قسم «تسوّق حسب الفئة» ولا زرُّ الاستكشاف في الواجهة.', await any(`select 1 from categories where business_id = $1 and id in (select category_id from products where business_id = $1 and ${SHOWN})`), false),
    step('hero', 'صورة الواجهة', 'أوّلُ ما تقع عليه العين — وبلا اختيارك تُؤخذ من أوّل صنفٍ مبيعًا، أيًّا كان.', lists.heroImage({ bid, site }) !== null, false),
    step('about', 'نبذة «عنّا»', 'بلا نبذةٍ لا يُرسم قسم «عنّا» أصلًا — ولا يعرف زبونك من يشتري منه.', written('store_about'), false),
    step('hours', 'ساعات العمل', 'يقرؤها زبونك قبل أن يطلب توصيلًا في وقتٍ أنت مغلقٌ فيه.', written('store_hours'), false),
    ...(fulfilments.includes(K.FlowerOrder.DELIVERY) ? [step('areas', 'مناطق التوصيل', 'بلا مناطقَ معدودة يكتب زبونك ما يشاء — وقد يكون خارج ما توصّل إليه.', written('store_delivery_areas'), false)] : []),
    ...(site.store_pay_transfer === '1' ? [step('bank', 'بيانات الحساب البنكي', 'فتحتَ التحويل البنكي — وبلا بياناتٍ لا يعرف زبونك إلى أين يحوّل.', written('store_bank'), true)] : []),
  ]
}

// ───── ما يحتاج نظرة ─────
export async function attention(c: Ctx, b: Row) {
  const { t } = c, bid = b.id, ribbon = theme(b) === K.Business.THEME_RIBBON, NAMES = K.SiteAttention.NAMES as number, site = await group(bid, 'website'), out = []
  const item = (key: string, title: string, why: string, items: Row[], total: number, action: Row | null) => ({ key, title, why: t(why), items, more: Math.max(0, total - items.length), action })
  const edit = (p: Row) => ({ name: p.name, href: routeUrl('admin.products.edit', { id: p.id }) }), cats = `${routeUrl('admin.website.index')}/editor?row=cats`
  if (allows(c.user, 'products')) {
    const bare = await rows(`select id, name from products where business_id = $1 and ${SHOWN} and (image is null or image = '') order by name`, [bid])
    if (bare.length) out.push(item('photos', t('منتجات منشورة بلا صورة: :n', { n: bare.length }), 'الزبون يرى صورة بديلة بدل منتجك.', bare.slice(0, NAMES).map(edit), bare.length, null))
    if (ribbon) {
      const used = `id in (select category_id from products where business_id = $1 and ${SHOWN} and category_id is not null)`
      if (lists.order({ bid, site }).includes('cats')) {
        const plain = await rows(`select name from categories where business_id = $1 and card_hidden = false and (card_image is null or card_image = '') and ${used} order by ${STORE_ORDER}`, [bid])
        if (plain.length) out.push(item('card_images', t('فئات تظهر بلا صورة بطاقة: :n', { n: plain.length }), 'بطاقتها في «تسوّق حسب الفئة» خطوطٌ ملوّنة بدل صورة.', plain.slice(0, NAMES).map((x) => ({ name: x.name, href: null })), plain.length, { label: t('تسوّق حسب الفئة'), href: cats }))
      }
      const names = await rows(`select id, name from products where business_id = $1 and ${SHOWN} and (name_en is null or name_en = '') order by name`, [bid]), groups = await rows(`select id, name from categories where business_id = $1 and (name_en is null or name_en = '') and ${used} order by ${STORE_ORDER}`, [bid]), total = names.length + groups.length
      if (total) out.push(item('english', t('أسماء بلا ترجمة إنجليزية: :n', { n: total }), 'تظهر بالعربي في صفحتك الإنجليزية.', [...groups.map((x) => ({ name: x.name, href: cats })), ...names.map(edit)].slice(0, NAMES), total, null))
    }
  }
  const g = await gatewayRow(bid)
  if (!gatewayReady(g)) return out
  if (!linksReady(g!)) { if (allows(c.user, 'integrations')) out.push(item('links_off', t('روابط الدفع غير مفعّلة — ينقص مفتاح API أو البيئة'), 'لا تستطيع أن ترسل لعميلك رابطًا يدفع به.', [], 0, { label: t('إعدادات Paymob'), href: routeUrl('admin.integrations.paymob') })); return out }
  if (!allows(c.user, 'finance')) return out
  const L = K.CustomerPaymentLink, stuck = await count('select count(*) from customer_payment_links where business_id = $1 and status = $2 and error is not null', [bid, L.PENDING])
  const review = (await rows('select meta from customer_payment_links where business_id = $1 and status = $2 and meta is not null', [bid, L.PAID])).filter((l) => { const m = JSON.parse(l.meta) ?? {}; return (m.extra_transactions && Object.keys(m.extra_transactions).length) || m.provider_refund != null }).length
  if (stuck + review) out.push(item('links_trouble', t('روابط دفع تحتاج نظرة: :n', { n: stuck + review }), 'دفعةٌ رُدّت أو استُرجعت أو وصلت مرّتين — والسببُ مكتوبٌ تحت كلّ رابط.', [], 0, { label: t('روابط الدفع'), href: routeUrl('admin.finance.paymentLinks') }))
  return out
}

// ───── PageEditor وCatalogTools ─────
export const editorLabel = (key: string): string => {
  for (const fields of Object.values(PE.FIELDS as Record<string, Row[]>)) for (const f of fields) if (f.key === key) return f.label
  return ({ store_pages: 'الصفحات', store_sections: 'ترتيب الأقسام', store_shelf_order: 'ترتيب المنتجات', store_about_image: 'صورة «من نحن»', store_seo_title: 'عنوان البحث', store_seo_desc: 'وصف البحث', store_seo_title_en: 'عنوان البحث بالإنجليزية', store_seo_desc_en: 'وصف البحث بالإنجليزية', store_headline: 'العنوان الكبير', store_hero_image_fit: 'عرض صورة الواجهة', store_banner_image_fit: 'عرض صورة الشريط', store_block_image_fit: 'عرض صورة القسم' } as Row)[key] ?? ''
}
export async function editorValues(bid: number): Promise<Settings> {
  const site = { ...(await group(bid, 'website')), ...(await content.draft(bid)) }, out: Settings = {}
  for (const fields of Object.values(PE.FIELDS as Record<string, Row[]>)) for (const f of fields) { out[f.key] = site[f.key] ?? ''; if (f.fit !== undefined) out[f.fit] = site[f.fit] ?? '' }
  return out
}
export async function editorRows(bid: number) {
  const draft = await content.draft(bid), live = await group(bid, 'website'), site = { ...live, ...draft }, shown = await rows(`select category_id from products where business_id = $1 and ${SHOWN}`, [bid]), some = shown.length > 0
  const cats = [...new Set(shown.map((p) => p.category_id).filter((c) => c))], written = (s: string) => trim(site[`store_block_title${s}`] ?? '') !== '' && trim(site[`store_block_text${s}`] ?? '') !== ''
  const chosen = lists.picksAllowed(bid) ? lists.ids(live.store_picks, K.RibbonPicks.MAX) : [], quiet = PE.SILENT as Row
  const speaks: Row = {
    cats: cats.length > 0 && (await count('select count(*) from categories where business_id = $1 and card_hidden = false and id = any($2)', [bid, cats])) > 0, best: some, new: some, banner: some, block: site.store_block_on === '1' && (written('') || written('_en')),
    about: trim(site.store_about) !== '' || trim(site.store_about_en) !== '', reviews: (await count(`select count(*) from reviews where business_id = $1 and ${REVIEWED}`, [bid])) > 0, picks: chosen.length > 0 && (await count(`select count(*) from products where business_id = $1 and ${SHOWN} and id = any($2)`, [bid, chosen])) > 0,
  }
  const one = (key: string, on: boolean, silent: string | null = null, fields: Row[] | null = null, tier: string = PE.ADVANCED) => {
    const s = PE.ROWS[key]
    return { key, label: s.label, hint: s.hint, fixed: s.fixed, group: tier, on, silent, source: s.source === null ? null : { label: s.source[0], route: s.source[1] }, fields: fields ?? PE.FIELDS[key] }
  }
  const bar = barFrom(draft[K.StoreVisualBar.KEY] ?? '').on, up = lists.upsellSettings(bid)
  return [
    ...(bar ? [one(PE.VISUAL_BAR, true, null, null, PE.MAIN)] : []), ...[PE.HERO, PE.COLLECTIONS, PE.MENU, PE.FOOT].map((k) => one(k, true, null, null, PE.MAIN)), one(PE.HEAD, true),
    ...lists.draftLayout(bid, draft.store_sections ?? '').map((s) => one(s.key, s.on, s.on && !speaks[s.key] ? quiet[s.key] : null)), one(PE.IMAGES, true),
    ...(up ? [one(PE.UPSELLS, true, null, PE.FIELDS[PE.UPSELLS].map((f: Row) => ({ ...f, max: up.limit })))] : []), ...(bar ? [] : [one(PE.VISUAL_BAR, true)]),
  ]
}
export async function catalogTools(bid: number) {
  if (!cfg.has('ribbon_catalog_editor_businesses', bid)) return null
  const n = new Map((await rows(`select category_id, count(*) as n from products where business_id = $1 and ${SHOWN} and category_id is not null group by category_id`, [bid])).map((r) => [r.category_id, r.n]))
  const cats = await rows(`select id, name, name_en, card_hidden, card_image, sort_order from categories where business_id = $1 order by ${STORE_ORDER}`, [bid]), names = new Map(cats.map((c) => [c.id, c.name]))
  const shown = await rows(`select id, name, image, category_id from products where business_id = $1 and ${SHOWN}`, [bid]), site = await group(bid, 'website')
  const out: Row = {
    categories: cats.map((c) => ({ id: c.id, name: c.name, name_en: blank(c.name_en) ? null : c.name_en, shown_count: n.get(c.id) ?? 0, card_hidden: c.card_hidden, card_image: blank(c.card_image) ? null : c.card_image, sort_order: c.sort_order })),
    new_arrivals: lists.newArrivals({ bid, site }, shown as (Row & { id: number })[]).map((p) => ({ id: p.id, name: p.name, image: productImage(p), category: names.get(p.category_id) ?? null })),
  }
  if (lists.arrivalsAllowed(bid)) { const d = await content.draft(bid); out.new_arrivals_mode = lists.modeOf(d.store_new_arrivals_mode); out.new_arrival_ids = lists.ids(d.store_new_arrivals, K.StorePage.NEW_ARRIVALS) }
  return out
}
/** ‎$product->image‎ (الوصول يصنع الرابط) لصنفٍ له صورةٌ حقيقيّة، وإلّا null */
export const productImage = (p: Row): string | null => (blank(p.image) ? null : imageUrl(p.image, K.ImageVariants.DISPLAY))
/** ‎$product->image‎: فراغٌ بلا صورة */
export const modelImage = (p: Row): string => (!p.image || p.image === '0' ? '' : imageUrl(p.image, K.ImageVariants.DISPLAY))
