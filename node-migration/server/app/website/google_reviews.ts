/** C9 — app/Support/GoogleReviews.php وBranchGoogle.php: مفتاحُ التاجر، وربطُ الفروع بأماكنها، وسحبُ التقييمات إلى ذاكرةٍ بستّ ساعات */
import { createHash } from 'node:crypto'
import { decrypt, encrypt } from '../console/laravel_queue.js'
import { trim } from '../core/validation/php.js'
import type { Ctx } from '../settings/http.js'
import { cacheForget, cacheGet, cachePut, falsy, group, insert, iso, log, nowText, row, rows, save, saveGroup, type Row } from './base.js'
import { K } from './constants.js'
import { details, verify, type Place } from './google_places.js'

const FLOATS = { floats: ['rating'] }
const sha1 = (s: string) => createHash('sha1').update(s).digest('hex')
export function placeId(input: string | null | undefined): string | null {
  const s = trim(input ?? '')
  if (s === '') return null
  if (/^[A-Za-z0-9_-]{20,}$/.test(s)) return s
  return (/place_id[:=]([A-Za-z0-9_-]{20,})/.exec(s) ?? /placeid=([A-Za-z0-9_-]{20,})/i.exec(s))?.[1] ?? null
}
export const reviewUrl = (id: string | null | undefined) => { const p = placeId(id); return p === null ? null : `https://search.google.com/local/writereview?placeid=${p}` }
export const placeUrl = (id: string | null | undefined) => { const p = placeId(id); return p === null ? null : `https://www.google.com/maps/place/?q=place_id:${p}` }

// ───── BranchGoogle ─────
export const linkedPlace = (branchId: number) => row('select * from branch_google_places where unlinked_at is null and branch_id = $1 limit 1', [branchId])
export const primaryFor = (bid: number) =>
  row('select p.* from branch_google_places p join branches b on b.id = p.branch_id where p.unlinked_at is null and b.business_id = $1 and b.deleted_at is null order by b.id limit 1', [bid])
export async function link(c: Ctx, branch: Row, given: string): Promise<string | null> {
  const id = placeId(given)
  if (id === null) return c.t('معرّف المكان غير مقروء.')
  const key = await apiKey(c.bid)
  if (key === null) return c.t('اربط Google Maps بمفتاحك لتفعيل هذه الميزة.')
  const got = await details(c.t, id, key)
  if (!got.ok) return got.error
  const place = got.place!
  if (trim(place.name) === '') return c.t('لم تُعِد Google اسمًا لهذا المكان.')
  const data = { place_id: id, place_name: place.name, maps_url: place.maps_url, rating: place.rating, review_count: place.count, synced_at: nowText(), linked_by: c.user.id, linked_at: nowText(), unlinked_at: null }
  const old = await row('select * from branch_google_places where branch_id = $1 limit 1', [branch.id])
  if (old) await save('branch_google_places', old, data, FLOATS)
  else await insert('branch_google_places', { branch_id: branch.id, ...data })
  await forget(c.bid)
  await log(c, 'updated', `ربط فرع «${branch.name}» بـ${place.name} على خرائط Google`, { subject_id: branch.id, subject_type: 'branch' })
  return null
}
export async function unlink(c: Ctx, branch: Row): Promise<void> {
  const p = await linkedPlace(branch.id)
  if (!p) return
  await forget(c.bid)
  await save('branch_google_places', p, { unlinked_at: nowText() })
  await log(c, 'updated', `فكّ ربط فرع «${branch.name}» عن خرائط Google`, { subject_id: branch.id, subject_type: 'branch' })
}
const isStale = (p: Row) => p.synced_at === null || p.synced_at < nowText(-K.BranchGoogle.STALE_HOURS * 3600)
/** يعيد رسالةَ العطب أو null */
export async function sync(c: Pick<Ctx, 'bid' | 't'>, place: Row, force = false): Promise<string | null> {
  if (!force && !isStale(place)) return null
  const key = await apiKey(c.bid)
  if (key === null) return c.t('اربط Google Maps بمفتاحك لتفعيل هذه الميزة.')
  const got = await details(c.t, place.place_id, key)
  if (!got.ok) return got.error
  await stamp(place, got.place!)
  return null
}
export const stamp = (p: Row, shaped: Place) =>
  save('branch_google_places', p, { place_name: falsy(shaped.name) ? p.place_name : shaped.name, maps_url: shaped.maps_url ?? p.maps_url, rating: shaped.rating, review_count: shaped.count, synced_at: nowText() }, FLOATS)
export async function branchesView(c: Pick<Ctx, 'bid' | 't'>, syncing = true) {
  const out = []
  for (const b of await rows('select * from branches where business_id = $1 and deleted_at is null order by id', [c.bid])) {
    const place = await linkedPlace(b.id)
    if (place && syncing) await sync(c, place)
    out.push({
      id: b.id, name: b.name, linked: place !== null, placeName: place?.place_name ?? null, rating: place?.rating == null ? null : Number(place.rating), reviewCount: place?.review_count ?? null,
      mapsUrl: falsy(place?.maps_url) ? placeUrl(place?.place_id) : place!.maps_url, reviewUrl: place ? reviewUrl(place.place_id) : null, syncedAt: iso(place?.synced_at),
    })
  }
  return out
}

// ───── GoogleReviews ─────
export async function forBusiness(bid: number) {
  const place = await primaryFor(bid), id = place?.place_id ?? null
  return {
    place_id: id, place_name: place?.place_name ?? null, branch_id: place?.branch_id ?? null, on_receipt: (await group(bid, 'google')).google_review_on_receipt === '1',
    review_url: reviewUrl(id), place_url: falsy(place?.maps_url) ? placeUrl(id) : place!.maps_url,
  }
}
/** رمزُ التقييم على الإيصال: لفرعه، أو لأوّل فرعٍ مربوط */
export async function onReceipt(bid: number, branchId: number | null = null): Promise<string | null> {
  if ((await group(bid, 'google')).google_review_on_receipt !== '1') return null
  if (branchId === null) return reviewUrl((await primaryFor(bid))?.place_id)
  const branch = await row('select id from branches where business_id = $1 and id = $2', [bid, branchId])
  return branch ? reviewUrl((await linkedPlace(branch.id))?.place_id) : null
}
function open(stored: string): string | null {
  const s = trim(stored)
  if (s === '') return null
  try { const key = trim(decrypt(s)); return key === '' ? null : key } catch { return null }
}
const ownKey = async (bid: number) => open((await group(bid, 'google')).google_api_key)
export async function enabled(bid: number): Promise<boolean> {
  const g = await group(bid, 'google')
  return g.google_enabled === '' ? open(g.google_api_key) !== null : g.google_enabled === '1'
}
export const apiKey = async (bid: number): Promise<string | null> => ((await enabled(bid)) ? ownKey(bid) : null)
export async function keyHint(bid: number): Promise<string | null> { const key = await ownKey(bid); return key === null ? null : '••••' + Buffer.from(key).subarray(-4).toString() }
export async function setEnabled(bid: number, on: boolean): Promise<boolean> {
  if (on && (await ownKey(bid)) === null) return false
  await saveGroup(bid, 'google', { google_enabled: on ? '1' : '0' })
  await forget(bid)
  return true
}
export async function storeKey(bid: number, given: string | null): Promise<void> {
  const plain = trim(given ?? '')
  await saveGroup(bid, 'google', { google_api_key: plain === '' ? '' : encrypt(plain), google_enabled: plain === '' ? '0' : '1' })
  await forget(bid)
}
export async function testKey(c: Ctx, submitted: string): Promise<{ ok: boolean; error: string | null }> {
  const key = trim(submitted) !== '' ? trim(submitted) : await ownKey(c.bid)
  return key === null ? { ok: false, error: c.t('الصق مفتاحك من Google Cloud أوّلًا.') } : verify(c.t, key)
}
const slotOf = async (bid: number, id: string) => `google-reviews:${bid}:${sha1(id)}:${sha1((await apiKey(bid)) ?? '').slice(0, 8)}`
export async function forget(bid: number): Promise<void> {
  const id = (await primaryFor(bid))?.place_id ?? null
  if (id !== null) await cacheForget(await slotOf(bid, id))
}
export type Pulled = { state: string; error: string | null; fetched_at: string | null; place: Place | null }
const state = (s: string, more: Partial<Pulled> = {}): Pulled => ({ state: s, error: null, fetched_at: null, place: null, ...more })
export async function pull(c: Pick<Ctx, 'bid' | 't'>, refresh = false): Promise<Pulled> {
  const place = await primaryFor(c.bid)
  if (!place) return state('unlinked')
  const key = await apiKey(c.bid)
  if (key === null) return state('nokey')
  const slot = await slotOf(c.bid, place.place_id)
  if (refresh) await cacheForget(slot)
  const cached = await cacheGet(slot)
  if (cached !== null && typeof cached === 'object') return cached
  const got = await details(c.t, place.place_id, key)
  if (!got.ok) return state('error', { error: got.error })
  await stamp(place, got.place!)
  const payload = state('ok', { place: got.place, fetched_at: iso(nowText()) })
  await cachePut(slot, payload, K.GoogleReviews.CACHE_MINUTES * 60)
  return payload
}
type Step = { key: string; label: string; done: boolean; detail: string | null; fix: string | null; theirs: boolean }
/** ‎Integration::step‎ */
export const step = (t: Ctx['t'], key: string, label: string, done: boolean, o: { detail?: string | null; fix?: string | null; theirs?: boolean } = {}): Step =>
  ({ key, label: t(label), done, detail: done ? (o.detail ?? null) : null, fix: done || o.fix == null ? null : t(o.fix), theirs: o.theirs ?? false })
export async function readiness(c: Ctx, pulled: Pulled) {
  const { bid, t } = c
  const placed = (await primaryFor(bid)) !== null, own = (await keyHint(bid)) !== null
  const branches = await rows('select id, name from branches where business_id = $1 and deleted_at is null order by id', [bid])
  const unlinked: Row[] = []
  for (const b of branches) if (!(await linkedPlace(b.id))) unlinked.push(b)
  const why: Record<string, string> = { error: pulled.error ?? 'لم تُقرأ التقييمات — راجع المعرّف والمفتاح.', nokey: 'لا مفتاح — أكمل الخطوة الأولى.', unlinked: 'حدّد محلّك أوّلًا.' }
  const steps = [
    step(t, 'key', 'مفتاحك من Google Cloud مفعّل', (await apiKey(bid)) !== null, {
      detail: own ? t('تُقرأ بمفتاحك أنت — والنداءات على حسابك في Google.') : null,
      fix: own ? 'مفتاحك محفوظ وخرائط Google مطفأة — فعّلها لتُقرأ.' : 'اربط Google Maps لتفعيل هذه الميزة — الصق مفتاحك من مشروعك في Google Cloud.',
    }),
    step(t, 'place', 'فروعك مربوطة على الخرائط', branches.length > 0 && !unlinked.length, {
      detail: branches.length > 1 ? t('الفروعُ :n كلُّها مربوطة.', { n: branches.length }) : null,
      fix: !branches.length ? 'لا فروعَ في متجرك بعد — أضِف فرعًا من «الإعدادات ‹ الفروع» ثمّ اربطه.' : t('بلا ربط: :names — وإيصالُ فرعٍ غير مربوطٍ يخرج بلا رمز تقييم.', { names: unlinked.map((b) => b.name).join('، ') }),
    }),
    step(t, 'reviews', 'تقييماتك تُقرأ هنا', pulled.state === 'ok', { fix: why[pulled.state] ?? null, theirs: pulled.state === 'nokey' }),
  ]
  return { connected: (await group(bid, 'connect')).google_setup_started === '1' || placed, ready: steps.every((s) => s.done), steps }
}
