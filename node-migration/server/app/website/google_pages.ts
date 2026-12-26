/** C9 — شاشتا «Google Maps» و«تقييمات Google»: Admin\IntegrationsController (google*) وAdmin\GoogleBusinessController */
import { type LaravelRequest } from '../core/validation/index.js'
import { str, trim } from '../core/validation/php.js'
import * as biz from '../core/validation/generated/admin_google_business_controller.js'
import * as rules from '../core/validation/generated/admin_integrations_controller.js'
import { allowedBranches } from '../reports/costs.js'
import { Abort, back, modelNotFound, routeUrl, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { amendSession } from '../settings/session.js'
import { idParam } from '../settings/rows.js'
import { blank, config, count, falsy, group, iso, log, meta, pageOf, reportCtx, row, rows, saveGroup, toInt, type Row } from './base.js'
import { K } from './constants.js'
import * as B from './google_business.js'
import { search } from './google_places.js'
import * as G from './google_reviews.js'

const { MIN_QUERY } = K.GooglePlaces
const refuse = (errors: Record<string, string>): Reply => ({ back: true, errors, input: false })
const done = (msg: string, type = 'success') => back({ msg, type })

// ───── Google Maps ─────
export const maps: Handler = async (c) => {
  const { bid } = c, { google_api_key: _, ...settings } = await group(bid, 'google')
  const pulled = await G.pull(c)
  return {
    page: 'Admin/Integrations/Google',
    props: {
      settings, link: await G.forBusiness(bid), keyHint: await G.keyHint(bid), enabled: await G.enabled(bid), serverIp: falsy(config('OUTBOUND_IP')) ? null : config('OUTBOUND_IP'), google: pulled,
      readiness: await G.readiness(c, pulled), internal: await count('select count(*) from reviews where business_id = $1', [bid]), branches: await G.branchesView(c), searchMin: MIN_QUERY,
      reviewsManagement: await B.state(bid),
    },
  }
}
export const searchPlaces: Handler = async (c, request) => {
  const data = await request.validateSet(rules.searchPlaces())
  const key = await G.apiKey(c.bid)
  return { json: key === null ? { ok: false, error: c.t('اربط Google Maps بمفتاحك لتفعيل هذه الميزة.'), results: [] } : await search(c.t, data.q, key) }
}
async function branchOf(c: Ctx): Promise<Row> {
  const id = c.http.params.branch
  const b = await row('select * from branches where business_id = $1 and deleted_at is null and id = $2', [c.bid, idParam(id)])
  if (!b) throw modelNotFound('Branch', id)
  return b
}
export const linkBranch: Handler = async (c, request) => {
  const data = await request.validateSet(rules.linkBranch())
  const error = await G.link(c, await branchOf(c), data.place_id)
  return error === null ? done(c.t('تم ربط المتجر بنجاح')) : refuse({ place_id: error })
}
export const unlinkBranch: Handler = async (c) => { await G.unlink(c, await branchOf(c)); return done(c.t('أُلغي الربط'), 'warning') }
export const refreshBranch: Handler = async (c) => {
  const place = await G.linkedPlace((await branchOf(c)).id)
  if (!place) return refuse({ branch: c.t('هذا الفرع غير مربوط.') })
  const error = await G.sync(c, place, true)
  return error === null ? done(c.t('حُدِّثت التقييمات')) : done(error, 'danger')
}
export const saveKey: Handler = async (c, request) => {
  await request.validateSet(rules.saveGoogleKey())
  const key = trim(str(request.input('google_api_key')))
  if (key === '') return refuse({ google_api_key: c.t('الصق المفتاح، أو اضغط «حذف المفتاح» لإزالته.') })
  await G.storeKey(c.bid, key)
  await log(c, 'updated', 'حدّث مفتاح Google Places')
  return done(c.t('حُفظ المفتاح'))
}
export const setEnabled: Handler = async (c, request) => {
  await request.validateSet(rules.setGoogleEnabled())
  const on = request.boolean('enabled')
  if (!(await G.setEnabled(c.bid, on))) return refuse({ google_api_key: c.t('الصق مفتاحك من Google Cloud أوّلًا ثمّ فعّل الخرائط.') })
  await log(c, 'updated', on ? 'فعّل خرائط Google' : 'أطفأ خرائط Google')
  return done(on ? c.t('فُعّلت خرائط Google') : c.t('أُطفئت خرائط Google'), on ? 'success' : 'warning')
}
export const testKey: Handler = async (c, request) => {
  await request.validateSet(rules.testGoogleKey())
  const r = await G.testKey(c, str(request.input('google_api_key')))
  return { json: { ok: r.ok, message: r.ok ? c.t('المفتاح يعمل — Places API (New) تقبله.') : r.error } }
}
export const forgetKey: Handler = async (c) => { await G.storeKey(c.bid, null); await log(c, 'updated', 'حذف مفتاح Google Places'); return done(c.t('حُذف المفتاح'), 'warning') }
export const refresh: Handler = async (c) => {
  const r = await G.pull(c, true)
  return r.state === 'ok' ? done(c.t('حُدِّثت التقييمات')) : done(r.error ?? c.t('لم تُسحب التقييمات'), 'danger')
}
export const saveMaps: Handler = async (c, request) => {
  await request.validateSet(rules.saveGoogle())
  const on = request.boolean('google_review_on_receipt')
  await saveGroup(c.bid, 'google', { google_review_on_receipt: on, google_show_on_site: request.boolean('google_show_on_site') })
  await log(c, 'updated', on ? 'شغّل رمز تقييم Google على الإيصال' : 'أطفأ رمز تقييم Google على الإيصال')
  return done(c.t('حُفظت الإعدادات'))
}

// ───── تقييمات Google (ملفّ الأعمال) ─────
const STATE_KEY = 'google_business_state', PER_PAGE = 25, STATE_SECONDS = 600
/** ‎GoogleBusinessController::middleware‎: لصاحب المتجر وحدَه لا للداخل باسمه */
const owned = (handler: Handler): Handler => async (c, request) => {
  if (Object.hasOwn(c.session, 'impersonator_id')) throw new Abort(403, c.t('تقييمات Google يديرها صاحب المتجر — لا تُفتح أثناء الدخول باسمه.'))
  return handler(c, request)
}
const allowed = (c: Ctx) => allowedBranches(reportCtx(c))
async function branchIds(c: Ctx): Promise<number[]> {
  const only = await allowed(c)
  const ids = (await rows('select id from branches where business_id = $1 and deleted_at is null order by id', [c.bid])).map((b) => b.id as number)
  return only === null ? ids : ids.filter((id) => only.includes(id))
}
const wholeShopOnly = async (c: Ctx) => { if ((await allowed(c)) !== null) throw new Abort(403) }
function filtersOf(request: LaravelRequest) {
  const int = (key: string) => { const v = request.input(key); return v === null ? 0 : typeof v === 'object' ? 1 : toInt(v) }
  const stars = int('stars')
  return { branch: int('branch') || null, stars: stars >= 1 && stars <= 5 ? stars : null, unanswered: request.boolean('unanswered') }
}
export const business = owned(async (c, request) => {
  const { bid } = c, a = await B.live(bid), saved = await B.accountOf(bid), settings = await group(bid, 'google'), ids = await branchIds(c), filters = filtersOf(request)
  const params: unknown[] = [filters.branch ? ids.filter((id) => id === filters.branch) : ids]
  let where = 'gone_at is null and branch_id = any($1)'
  if (filters.stars) where += ` and rating = $${params.push(filters.stars)}`
  if (filters.unanswered) where += ' and reply is null'
  const p = pageOf(request, PER_PAGE), total = await count(`select count(*) from google_business_reviews where ${where}`, params)
  const found = await rows(`select r.*, b.name as branch_name from (select * from google_business_reviews where ${where} order by reviewed_at desc, id desc limit ${p.size} offset ${p.offset}) r left join branches b on b.id = r.branch_id and b.deleted_at is null order by r.reviewed_at desc, r.id desc`, params)
  const branches = []
  for (const b of await rows('select * from branches where id = any($1) and deleted_at is null order by id', [ids])) {
    const place = await row('select * from branch_google_places where branch_id = $1 limit 1', [b.id])
    branches.push({
      id: b.id, name: b.name, location: place?.gbp_location ?? null, linked: !blank(place?.gbp_location), reviews: await count('select count(*) from google_business_reviews where branch_id = $1 and gone_at is null', [b.id]),
      placeId: place && place.unlinked_at === null && !blank(place.place_id) ? place.place_id : null, syncedAt: iso(place?.gbp_synced_at), syncError: place?.gbp_sync_error ?? null,
    })
  }
  return {
    page: 'Admin/Integrations/GoogleBusiness',
    props: {
      configured: B.configured(), state: (await B.state(bid)).state, connected: a !== null, reconnect: a === null && (await B.needsReconnect(bid)), lastError: a === null ? (saved?.last_error ?? null) : null,
      account: a ? { email: a.account_email, accountName: a.account_name, linkedAt: iso(a.linked_at), syncedAt: iso(a.synced_at), error: a.last_error } : null,
      branches,
      reviews: found.map((r) => ({ id: r.id, branch: r.branch_name, rating: r.rating, comment: r.comment, author: r.author, photo: r.author_photo, at: iso(r.reviewed_at), reply: r.reply, repliedAt: iso(r.replied_at) })),
      pagination: meta(c, request, p, total, found.length), filters, alerts: { enabled: settings.gbp_alerts_enabled === '1', threshold: toInt(settings.gbp_low_rating) },
    },
  }
})
const unix = () => Math.floor(Date.now() / 1000)
export const connect = owned(async (c) => {
  await wholeShopOnly(c)
  if (!B.configured()) return done(c.t('إدارة تقييمات Google غير متاحة على المنصّة بعد.'), 'danger')
  const state = B.newState()
  await amendSession(c.sid, { put: { [STATE_KEY]: { state, business: c.bid, user: c.user.id, at: unix() } } })
  return { to: B.authUrl(state) }
})
export const callback = owned(async (c, request) => {
  const pending = c.session[STATE_KEY]
  if (Object.hasOwn(c.session, STATE_KEY)) await amendSession(c.sid, { forget: [STATE_KEY] })
  const to = (msg: string, type: string): Reply => ({ to: routeUrl('admin.integrations.googleBusiness'), toast: { msg, type } })
  const given = str(request.input('state')), expected = String(pending?.state ?? '')
  const ok = pending !== null && typeof pending === 'object' && expected !== '' && expected === given && toInt(pending.business) === c.bid && (pending.user ?? null) === c.user.id && unix() - toInt(pending.at) <= STATE_SECONDS
  if (!ok) return to(c.t('طلبُ الربط غير صالح — أعد المحاولة.'), 'danger')
  const code = str(request.input('code'))
  if (!blank(request.input('error')) || code === '') return to(c.t('لم يكتمل الربط — لم يُمنح الإذن.'), 'warning')
  const r = await B.exchange(c.t, code)
  if (!r.ok) return to(r.error!, 'danger')
  if (!B.granted(r.data)) return to(c.t('لم تمنح إذن إدارة ملفّ الأعمال — أعد الربط واترك خانته مفعّلة.'), 'warning')
  await B.store(c, r.data)
  return to(c.t('تم ربط حساب Google بنجاح'), 'success')
})
export const disconnect = owned(async (c) => {
  await wholeShopOnly(c)
  const a = await B.live(c.bid)
  if (a) await B.revoke(c, a)
  return done(c.t('أُلغي الربط'), 'warning')
})
export const locations = owned(async (c) => {
  const no = (error: string | null): Reply => ({ json: { ok: false, error, locations: [] } })
  const a = await B.live(c.bid)
  if (!a) return no(c.t('اربط حساب Google أوّلًا.'))
  const accounts = await B.accounts(c.t, a)
  if (!accounts.ok) return no(accounts.error)
  const out = []
  for (const one of accounts.accounts) {
    const found = await B.locations(c.t, a, one.name)
    if (!found.ok) return no(found.error)
    for (const l of found.locations) out.push({ ...l, account: one.name, accountTitle: one.title })
  }
  return { json: { ok: true, error: null, locations: out } }
})
async function mine(c: Ctx): Promise<Row> {
  const id = c.http.params.branch
  const b = await row('select * from branches where id = any($1) and deleted_at is null and id = $2', [await branchIds(c), idParam(id)])
  if (!b) throw modelNotFound('Branch', id)
  return b
}
export const linkLocation = owned(async (c, request) => {
  const data = await request.validateSet(biz.linkLocation())
  const branch = await mine(c), a = await B.live(c.bid)
  if (!a) return refuse({ location: c.t('اربط حساب Google أوّلًا.') })
  if (await row('select 1 from branch_google_places where gbp_location = $1 and branch_id <> $2 limit 1', [data.location, branch.id])) return refuse({ location: c.t('هذا الموقع مربوطٌ بفرعٍ آخر.') })
  const own = await B.ownedLocation(c.t, a, data.account, data.location)
  if (own.location === null) return refuse({ location: own.error! })
  const ofBranch = (await G.linkedPlace(branch.id))?.place_id ?? '', ofLocation = own.location.placeId
  if (ofBranch !== '' && ofLocation !== '' && ofBranch !== ofLocation && !request.boolean('confirmed')) return refuse({ location: c.t('هذا الموقع ليس مكان هذا الفرع على الخرائط. تأكّد منه قبل ربطه.') })
  await B.linkLocation(c, branch, data.location, data.account)
  return done(c.t('تم ربط الفرع بموقعه'))
})
export const syncBranch = owned(async (c) => {
  const r = await B.syncReviews(c, await mine(c))
  return r.ok ? done(c.t('حُدِّثت التقييمات — :n جديد من :total', { n: r.new, total: r.total })) : done(r.error!, 'danger')
})
export const reply = owned(async (c, request) => {
  const data = await request.validateSet(biz.reply()), id = c.http.params.review
  const review = await row('select * from google_business_reviews where gone_at is null and branch_id = any($1) and id = $2', [await branchIds(c), idParam(id)])
  if (!review) throw modelNotFound('GoogleBusinessReview', id)
  const error = await B.reply(c, review, data.comment)
  return error === null ? done(c.t('نُشر الردّ على Google')) : refuse({ comment: error })
})
export const alerts = owned(async (c, request) => {
  await wholeShopOnly(c)
  const data = await request.validateSet(biz.alerts())
  await saveGroup(c.bid, 'google', { gbp_alerts_enabled: request.boolean('gbp_alerts_enabled'), gbp_low_rating: data.gbp_low_rating })
  return done(c.t('حُفظت الإعدادات'))
})
