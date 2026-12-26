/** C9 — app/Support/GooglePlaces.php: البحثُ والتفاصيلُ وفحصُ المفتاح (Places API New) بمفتاح التاجر */
import { roundN } from '../t5/round.js'
import { strLimit } from '../console/support/str.js'
import { mbStrlen, trim } from '../core/validation/php.js'
import type { Ctx } from '../settings/http.js'
import { K } from './constants.js'
import { call, type Reply } from './outbound.js'

const G = K.GooglePlaces
type T = Ctx['t']
export type Place = { name: string; rating: number | null; count: number; maps_url: string | null; reviews: any[] }
const headers = (key: string, mask: string) => ({ 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': mask })
const list = (v: any): any[] => (v === null || v === undefined ? [] : typeof v === 'object' ? Object.values(v) : [v])
const int = (v: unknown) => Math.trunc(Number(v ?? 0)) || 0

export async function search(t: T, query: string, key: string, language = 'ar') {
  query = trim(query)
  if (mbStrlen(query) < G.MIN_QUERY) return { ok: true, error: null, results: [] }
  let r: Reply
  try {
    r = await call('POST', G.SEARCH_URL, { headers: headers(key, G.SEARCH_FIELDS), timeout: 12, accept: 'application/json', json: { textQuery: query, languageCode: language, regionCode: G.REGION, maxResultCount: G.LIMIT } })
  } catch {
    return { ok: false, error: t('تعذّر الوصول إلى Google. حاول بعد قليل.'), results: [] }
  }
  if (!r.ok) return { ok: false, error: failure(t, r, key), results: [] }
  return {
    ok: true, error: null,
    results: list(r.json('places')).filter((p) => String(p?.id ?? '') !== '').map((p) => ({
      place_id: String(p.id), name: String(p.displayName?.text ?? ''), address: String(p.formattedAddress ?? ''),
      rating: p.rating === undefined || p.rating === null ? null : roundN(Number(p.rating), 1), count: int(p.userRatingCount), maps_url: p.googleMapsUri ?? null,
    })),
  }
}
export async function details(t: T, placeId: string, key: string, language = 'ar'): Promise<{ ok: boolean; error: string | null; place: Place | null }> {
  let r: Reply
  try {
    r = await call('GET', G.URL + placeId, { headers: headers(key, G.FIELDS), timeout: 12, accept: 'application/json', query: { languageCode: language } })
  } catch {
    return { ok: false, error: t('تعذّر الوصول إلى Google. حاول بعد قليل.'), place: null }
  }
  return r.ok ? { ok: true, error: null, place: shape(t, r.json() ?? {}) } : { ok: false, error: failure(t, r, key), place: null }
}
export async function verify(t: T, key: string): Promise<{ ok: boolean; error: string | null }> {
  let r: Reply
  try {
    r = await call('POST', G.SEARCH_URL, { headers: headers(key, 'places.id'), timeout: 12, accept: 'application/json', json: { textQuery: 'Muscat', regionCode: G.REGION, maxResultCount: 1 } })
  } catch {
    return { ok: false, error: t('تعذّر الوصول إلى Google. حاول بعد قليل.') }
  }
  return r.ok ? { ok: true, error: null } : { ok: false, error: failure(t, r, key) }
}
const failure = (t: T, r: Reply, key: string) => message(t, r.status, said(r.json('error.message'), key), reason(r.json()))
/** المفتاحُ لا يخرج في رسالة العطب */
export const said = (detail: unknown, key: string) => { const d = String(detail ?? ''); return key === '' ? d : d.split(key).join('••••') }
const BLOCKED = ['API_KEY_IP_ADDRESS_BLOCKED', 'API_KEY_SERVICE_BLOCKED', 'API_KEY_HTTP_REFERRER_BLOCKED', 'API_KEY_ANDROID_APP_BLOCKED', 'API_KEY_IOS_APP_BLOCKED']
export function message(t: T, status: number, detail: string, why = ''): string {
  const quoted = trim(detail) === '' ? '' : ` (${strLimit(detail, 160)})`
  if (why === 'BILLING_DISABLED') return t('الفوترة غير مفعّلة في مشروعك على Google Cloud — اربط حساب فوترة بالمشروع ثمّ حاول.')
  if (why === 'SERVICE_DISABLED' || why === 'API_DISABLED') return t('واجهة Places API (New) غير مفعّلة في مشروعك على Google Cloud — فعّلها ثمّ حاول.')
  if (BLOCKED.includes(why)) return t('قيود مفتاح Google تمنع خادم أبعاد من استخدامه — اسمح بعنوان خادم أبعاد وبـ Places API (New) في قيود المفتاح.')
  if (why === 'API_KEY_INVALID' || why === 'API_KEY_EXPIRED' || (status === 400 && /API key/i.test(detail))) return t('مفتاح Google غير صالح أو أُلغي — أنشئ مفتاحًا جديدًا من مشروعك في Google Cloud والصقه هنا.')
  if (status === 400) return t('رفضت Google معرّف المكان — تأكّد أنّه معرّفُ محلّك.') + quoted
  if (status === 401 || status === 403) return t('تعذر استخدام مفتاح Google. تحقق من أن Places API (New) مفعّلة، وأن الفوترة مفعّلة، وأن قيود المفتاح تسمح لخادم أبعاد باستخدامه.') + quoted
  if (status === 404) return t('لم تجد Google مكانًا بهذا المعرّف.')
  if (status === 429) return t('تجاوزتَ حصّة Google لهذه الفترة. حاول لاحقًا.')
  if (status >= 500) return t('عطلٌ عند Google. حاول بعد قليل.')
  return t('لم تُتِمّ Google الطلب (:code).', { code: status }) + quoted
}
export function reason(body: any): string {
  for (const d of list(body?.error?.details)) if (d !== null && typeof d === 'object' && typeof d.reason === 'string' && d.reason !== '') return d.reason
  return ''
}
export function shape(t: T, body: any): Place {
  return {
    name: String(body.displayName?.text ?? ''),
    rating: body.rating === undefined || body.rating === null ? null : roundN(Number(body.rating), 1),
    count: int(body.userRatingCount),
    maps_url: body.googleMapsUri ?? null,
    reviews: list(body.reviews).map((r, i) => ({
      id: String(r.name ?? `r${i}`), author: String(r.authorAttribution?.displayName ?? t('زائر')), photo: r.authorAttribution?.photoUri ?? null, rating: int(r.rating),
      text: trim(String(r.text?.text ?? r.originalText?.text ?? '')), when: String(r.relativePublishTimeDescription ?? ''), at: String(r.publishTime ?? ''),
    })),
  }
}
