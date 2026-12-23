/** C9 — حفظُ المتجر ونشرُه: MarketingController::saveStore وorderDesk، وAdmin\Website\StorePublishController */
import * as rules from '../core/validation/generated/admin_marketing_marketing_controller.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { ValidationException } from '../core/validation/index.js'
import type { PhpValue } from '../core/validation/php.js'
import { roundN } from '../t5/round.js'
import { Abort, back, modelNotFound, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { idParam } from '../settings/rows.js'
import { exec, group, log, NOW, row, rows, saveGroup, toInt, type Row, type Settings } from './base.js'
import { K } from './constants.js'
import * as domains from './domains.js'
import { isNumeric, str, trim } from './json.js'
import * as sched from './schedule.js'
import * as content from './store_content.js'
import * as lists from './store_lists.js'
import * as parts from './store_parts.js'
import { businessRow, slug as cleanSlug, theme } from './storefront.js'

const W = K.OrderWindow, T = K.StoreTerms, D = K.DeliverySchedule, F = K.FlowerOrder
const CONFIGURE = 'website.configure'
const FLAGS = ['store_on', 'store_show_prices', 'store_allow_orders', 'store_pay_cod', 'store_pay_transfer', 'store_paid_receipt', 'store_gift_card', 'store_block_on', 'store_seo_index', W.ON, W.MESSAGE_ON, T.ON, D.ON, K.StoreBranches.CHOICE]
const FIT_KEYS = ['store_catalog_fit', 'store_hero_image_fit', 'store_banner_image_fit', 'store_block_image_fit']
const refuse = (c: Ctx, errors: Record<string, string>): never => { throw ValidationException.withMessages(errors, c.locale) }
const fulfilled = (raw: string): string[] => { const asked = raw.split(',').map(trim); return F.FULFILLMENT.filter((f: string) => asked.includes(f)) }
/** ‎CheckoutFields::fulfilments‎ */
export const fulfilments = (site: Settings): string[] => { const picked = fulfilled(site.store_fulfil); return picked.length ? picked : F.FULFILLMENT }

function instagramHandle(c: Ctx, raw: string): string {
  const handle = trim(raw).replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, '').split('?')[0].split('/')[0].replace(/^@+/, '')
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? handle : refuse(c, { store_instagram: c.t('اكتب اسم حساب إنستغرام وحده — مثل ribbon.om — أو الصق رابط حسابك.') })
}

export const saveStore: Handler = async (c, request) => {
  const { bid, t } = c, given = (key: string) => request.all.has(key), input = (key: string) => str(request.input(key))
  const business = (await businessRow(bid))!, themed = () => { if (theme(business) === null) throw new Abort(403) }
  const data: Row = await request.validateSet(rules.saveStore({ bid }))
  const draft = await content.draft(bid)

  if (given('store_new_arrivals_mode') || given('store_new_arrivals')) Object.assign(data, await lists.arrivalsValidated(c, request, draft))
  if (given(K.ShelfOrder.KEY)) data[K.ShelfOrder.KEY] = await lists.shelfValidated(c, request.input(K.ShelfOrder.KEY))
  if (K.RibbonPicks.KEYS.some(given)) Object.assign(data, await lists.picksValidated(c, request))
  if (given(K.RibbonUpsells.KEY)) data[K.RibbonUpsells.KEY] = await lists.upsellsValidated(c, request)
  if (given(K.PaidReceipt.KEY) && !may(c.user, CONFIGURE)) throw new Abort(403)
  if (given(K.StoreHeader.SHORTCUTS)) data[K.StoreHeader.SHORTCUTS] = await parts.shortcutsValidated(c, request)

  // ما تشير إليه الأجزاءُ بعضُها إلى بعض يُقرأ ممّا يُحفظ الآن، ثمّ من المسودة
  const latest = (key: string): string => str((Object.hasOwn(data, key) ? data[key] : (draft[key] ?? '')) as PhpValue)
  const collections = () => parts.collectionsFrom(latest(K.StoreCollections.KEY)), pages = () => parts.pagesFrom(latest(K.StoreCustomPages.KEY))
  const part = async (key: string, read: (raw: PhpValue) => string | Promise<string>) => { if (given(key)) { themed(); data[key] = await read(request.input(key)) } }
  await part(K.StoreCollections.KEY, (raw) => parts.collectionsValidated(c, raw))
  await part(K.StoreCustomPages.KEY, (raw) => parts.pagesValidated(c, raw, collections()))
  await part(K.StoreVisualBar.KEY, (raw) => parts.barValidated(c, raw, collections(), pages()))
  await part(K.StoreNav.MENU, (raw) => parts.menuValidated(c, raw, collections(), pages()))
  await part(K.StoreHeader.ROW, (raw) => parts.rowValidated(c, raw, collections()))
  await part(K.StoreFooter.KEY, (raw) => parts.footerValidated(c, raw, collections()))

  if (data.store_instagram != null && trim(str(data.store_instagram)) !== '') data.store_instagram = instagramHandle(c, str(data.store_instagram))
  if (FIT_KEYS.some(given)) themed()

  if (given('store_fulfil')) {
    const picked = fulfilled(input('store_fulfil'))
    if (!picked.length) return { back: true, errors: { store_fulfil: t('اختر طريقة استلامٍ واحدةً على الأقل.') }, input: false }
    data.store_fulfil = picked.join(',')
    const shown = (f: string) => (data[`store_field_${f}`] ?? '') !== K.CheckoutFields.OFF
    if (picked.includes(F.DELIVERY) && !shown('area') && !shown('address'))
      return { back: true, errors: { store_field_address: t('متجرٌ يوصّل يسأل عن المنطقة أو العنوان — لا يُخفيان معًا.') }, input: false }
  }
  const site = await group(bid, 'website')
  await orderDesk(c, request, data, site)

  const cardOn = given('store_gift_card') ? request.boolean('store_gift_card') : site.store_gift_card === '1'
  if (cardOn) {
    const price = trim(given('store_gift_card_price') ? input('store_gift_card_price') : site.store_gift_card_price)
    if (price === '' || !isNumeric(price) || roundN(Number(price), 3) <= 0) refuse(c, { store_gift_card_price: t('اكتب سعر كرت الهدية قبل تفعيله — سعرًا أكبر من صفر.') })
  }

  const slug: string | null = given('site_slug') ? cleanSlug(input('site_slug')) : business.site_slug
  if (request.filled('site_slug') && slug === null) refuse(c, { site_slug: t('العنوان حروفٌ إنجليزية صغيرة وأرقام وشرطة، من :min إلى :max حرفًا، وليس اسمًا محجوزًا.', { min: K.Storefront.MIN, max: K.Storefront.MAX }) })
  const reserved = slug === null || slug === business.site_slug ? null : domains.reservedFor(slug)
  if (slug !== null && ((await row('select 1 from businesses where site_slug = $1 and id <> $2 limit 1', [slug, bid])) !== null || (reserved !== null && reserved !== bid))) refuse(c, { site_slug: t('هذا العنوان محجوز لمتجرٍ آخر — اختر غيره.') })
  const published = given('store_on') ? request.boolean('store_on') : site.store_on === '1'
  if (published && slug === null) refuse(c, { site_slug: t('اكتب عنوان متجرك قبل نشره — بلا عنوانٍ لا يُفتح من أيّ رابط.') })

  const configures =
    slug !== business.site_slug || published !== (site.store_on === '1') || (given('store_theme') && input('store_theme') !== site.store_theme) ||
    K.StoreSeo.KEYS.some((key: string) => Object.hasOwn(data, key) && (key === 'store_seo_index' ? (request.boolean(key) ? '1' : '0') : str(data[key] ?? '')) !== (site[key] ?? ''))
  if (configures && !may(c.user, CONFIGURE)) throw new Abort(403)

  if (slug !== business.site_slug) await exec(`update businesses set site_slug = $2, updated_at = ${NOW} where id = $1`, [bid, slug])
  await domains.sync(bid)
  for (const flag of FLAGS) if (Object.hasOwn(data, flag)) data[flag] = request.boolean(flag) ? '1' : '0'

  if (given(T.TEXT) || given(T.TEXT_EN)) {
    const now = await content.currentTerms(bid)
    await content.reviseTerms(bid, given(T.TEXT) ? input(T.TEXT) : (now?.body_ar ?? null), given(T.TEXT_EN) ? input(T.TEXT_EN) : (now?.body_en ?? null), c.user.id)
  }
  delete data[T.TEXT]; delete data[T.TEXT_EN]
  const seo: Row = {}
  for (const key of K.StoreSeo.KEYS) if (Object.hasOwn(data, key)) { seo[key] = data[key]; delete data[key] }
  await content.saveSeo(bid, seo)

  if (await content.usesDrafts(bid)) {
    const versioned = content.only(data)
    await content.saveDraft(bid, versioned, c.user.id)
    await saveGroup(bid, 'website', Object.fromEntries(Object.entries(data).filter(([k]) => !Object.hasOwn(versioned, k))))
    await log(c, 'updated', 'حفظ مسودة متجره الإلكتروني')
    return back({ msg: t('حُفظت مسودتك — انشرها لتظهر لزبائنك'), type: 'success' })
  }
  await saveGroup(bid, 'website', data)
  await log(c, 'updated', 'حدّث متجره الإلكتروني')
  return back({ msg: t('حُفظ متجرك الإلكتروني'), type: 'success' })
}

/** الاستقبالُ ورسالةُ الإغلاق والشروطُ وجدولُ التسليم: ما فُعِّل منها يلزمه نصُّه وجدولُه */
async function orderDesk(c: Ctx, request: LaravelRequest, data: Row, saved: Settings): Promise<void> {
  const { t } = c, given = (key: string) => request.all.has(key), on = (key: string) => (given(key) ? request.boolean(key) : saved[key] === '1'), input = (key: string) => str(request.input(key))
  const effective = (key: string): string => str(data[key] ?? saved[key] ?? '')
  if (given(W.KEY)) data[W.KEY] = sched.windowValidated(c, request.input(W.KEY))
  if (on(W.ON) && !sched.hasWindows(effective(W.KEY))) refuse(c, { [W.KEY]: t('أضف فترة استقبالٍ واحدةً على الأقل، أو أطفئ الجدولة.') })

  for (const key of [W.MESSAGE, W.MESSAGE_EN]) if (given(key)) { data[key] = content.cleanTerms(input(key)); sched.assertMessage(c, key, data[key]) }
  const missing = (list: [string, boolean, string][]) => { const out = Object.fromEntries(list.filter(([, empty]) => empty).map(([key, , why]) => [key, t(why)])); if (Object.keys(out).length) refuse(c, out) }
  if (on(W.MESSAGE_ON)) missing([[W.MESSAGE, trim(effective(W.MESSAGE)) === '', 'اكتب رسالة الإغلاق بالعربية.'], [W.MESSAGE_EN, trim(effective(W.MESSAGE_EN)) === '', 'اكتب رسالة الإغلاق بالإنجليزية.']])

  if (on(T.ON)) {
    const now = await content.currentTerms(c.bid), text = (key: string, old: string | undefined) => content.cleanTerms(given(key) ? input(key) : old)
    missing([[T.TEXT, text(T.TEXT, now?.body_ar) === '', 'اكتب الشروط والأحكام بالعربية قبل اشتراط الموافقة عليها.'], [T.TEXT_EN, text(T.TEXT_EN, now?.body_en) === '', 'اكتب الشروط والأحكام بالإنجليزية قبل اشتراط الموافقة عليها.']])
  }
  if (given(D.KEY)) data[D.KEY] = sched.deliveryValidated(c, request.input(D.KEY))
  for (const key of [D.UNAVAILABLE, D.UNAVAILABLE_EN]) if (given(key)) data[key] = content.cleanTerms(input(key))
  if (on(D.ON)) sched.assertUsable(c, effective(D.KEY), data.store_fulfil != null ? fulfilled(data.store_fulfil) : fulfilments(saved))
}

// ───── النشر ─────
const drafting = async (c: Ctx): Promise<content.Business> => {
  const b = await businessRow(c.bid)
  if (!b || theme(b) === null || !(await content.usesDrafts(c.bid))) throw new Abort(404)
  return b as content.Business
}
const toast = (msg: string, type: string): Reply => back({ msg, type })
export const publish: Handler = async (c, request) => {
  const b = await drafting(c)
  let v: { number: number } | null
  try {
    v = await content.publish(b, c.user.id, str(request.input('note')), request.filled('revision') ? toInt(request.input('revision')) : null)
  } catch (e) {
    if (e instanceof content.StaleDraft) return { back: true, errors: { publish: c.t('تبدّلت المسودة بعد أن فتحت الشاشة — راجعها ثم انشر.') }, input: false }
    throw e
  }
  if (v === null) return toast(c.t('الموقع محدّث'), 'info')
  await log(c, 'updated', `نشر متجره الإلكتروني — نشرة ${v.number}`)
  return toast(c.t('نُشر متجرك — نشرة :n', { n: v.number }), 'success')
}
export const discard: Handler = async (c) => {
  await drafting(c)
  if (!(await content.discard(c.bid, c.user.id))) return toast(c.t('لا تعديلات غير منشورة'), 'info')
  await log(c, 'updated', 'تراجع عن تعديلات متجره غير المنشورة')
  return toast(c.t('عادت صفحتك إلى ما يراه زبائنك الآن'), 'success')
}
export const restore: Handler = async (c) => {
  const id = c.http.params.version
  const [v] = await rows('select * from website_versions where business_id = $1 and kind = $2 and id = $3', [c.bid, K.WebsiteVersion.THEME, idParam(id)])
  if (!v) throw modelNotFound('WebsiteVersion', id)
  await content.restore(c.bid, v, c.user.id)
  await log(c, 'updated', `استرجع نشرة ${v.number} إلى مسودة متجره`)
  return toast(c.t('رجعت نشرة :n إلى مسودتك — راجعها ثم انشر', { n: v.number }), 'success')
}
