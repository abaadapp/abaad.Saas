import { command, OK } from '../define.js'
import { type Ctx, type Row, type Casts, env, num } from '../ctx.js'
import { now, parse, stamp } from '../clock.js'
import { chunkById } from '../support/eloquent.js'
import { TRIAL_OVER } from '../../settings/open_trial.js'
import { allows } from '../support/features.js'
import { strLimit } from '../support/str.js'
import { acquireLock, decrypt, encrypt, releaseLock } from '../laravel_queue.js'
import { json, type Reply, request } from '../http.js'

const TOKEN_URL = 'https://oauth2.googleapis.com/token', REVIEWS_URL = 'https://mybusiness.googleapis.com/v4/'
const MAX_PAGES = 400
const ACCOUNT: Casts = { token_expires_at: 'datetime', synced_at: 'datetime', api_blocked_at: 'datetime' }
const REVIEW: Casts = { rating: 'int', reviewed_at: 'datetime', updated_google_at: 'datetime', replied_at: 'datetime', gone_at: 'datetime' }
const blank = (v: unknown) => v === null || v === undefined || String(v).trim() === ''
const configured = () => ['GOOGLE_BUSINESS_CLIENT_ID', 'GOOGLE_BUSINESS_CLIENT_SECRET', 'GOOGLE_BUSINESS_REDIRECT'].every((k) => !blank(env(k)))
const secret = (v: string | null) => (v === null ? null : decrypt(v))
const isLive = (a: Row) => a.revoked_at === null && !blank(secret(a.refresh_token))

/** GoogleBusiness::readable */
function readable(x: Ctx, status: number, detail: string): string {
  const said = detail.trim() === '' ? '' : ` (${strLimit(detail, 160)})`
  if (status === 401) return x.__('انتهت صلاحية الإذن — أعِد ربط حساب Google.')
  if (status === 403) return x.__('رفضت Google الطلب. تأكّد من أنّ حساب Google المربوط يملك هذا الموقع أو يديره.') + said
  if (status === 404) return x.__('لم تجد Google هذا الموقع أو التقييم.')
  if (status === 429) return x.__('تجاوزتَ حصّة Google لهذه الفترة. حاول لاحقًا.')
  if (status >= 500) return x.__('عطلٌ عند Google. حاول بعد قليل.')
  return x.__('لم تُتِمّ Google الطلب (:code).', { code: status }) + said
}
const ok2xx = (r: Reply) => r.status >= 200 && r.status < 300
const saveAccount = (x: Ctx, a: Row, v: Row) => x.update('google_business_accounts', a, v, ACCOUNT)

/** GoogleBusiness::accessToken — المحفوظُ ما دام فيه دقيقة، وإلّا يُجدَّد؛ وإذنٌ سُحب يُمحى ليُطلب الربطُ من جديد */
async function accessToken(x: Ctx, a: Row): Promise<string | null> {
  if (!isLive(a)) return null
  if (a.token_expires_at !== null && parse(a.token_expires_at) >= now().plus({ minutes: 1 })) return secret(a.access_token)
  let r: Reply
  try {
    r = await request('POST', TOKEN_URL, { timeout: 15, form: { refresh_token: secret(a.refresh_token)!, grant_type: 'refresh_token', client_id: env('GOOGLE_BUSINESS_CLIENT_ID')!, client_secret: env('GOOGLE_BUSINESS_CLIENT_SECRET')! } })
  } catch { await saveAccount(x, a, { last_error: x.__('تعذّر الوصول إلى Google. حاول بعد قليل.') }); return null }
  const d = json(r)
  if (!(ok2xx(r) && !blank(d?.access_token))) {
    await saveAccount(x, a, d?.error === 'invalid_grant'
      ? { access_token: null, refresh_token: null, token_expires_at: null, last_error: x.__('انتهت صلاحية الإذن — أعِد ربط حساب Google.') }
      : { last_error: readable(x, r.status, String(d?.error_description ?? d?.error ?? '')) })
    return null
  }
  await saveAccount(x, a, { access_token: encrypt(String(d.access_token)), token_expires_at: d.expires_in === undefined || d.expires_in === null ? null : stamp(now().plus({ seconds: Math.trunc(num(d.expires_in)) })), last_error: null })
  return String(d.access_token)
}
/** GoogleBusiness::notApproved — مشروعُ أبعاد لم تعتمده Google بعد: ليس عطلَ التاجر */
function notApproved(r: Reply): boolean {
  const e = json(r)?.error, info = Object.values(e?.details ?? {}).find((d: any) => d !== null && typeof d === 'object' && String(d['@type'] ?? '').endsWith('google.rpc.ErrorInfo')) as any, message = String(e?.message ?? '')
  if (r.status === 403) return ['SERVICE_DISABLED', 'API_DISABLED'].includes(String(info?.reason ?? '')) || message.includes('has not been used') || message.includes('is disabled')
  return r.status === 429 && String(info?.metadata?.quota_limit_value ?? '') === '0'
}
/** GoogleBusiness::call — 401 يُجدَّد له الإذنُ مرّةً ويُعاد */
async function get(x: Ctx, a: Row, url: string): Promise<{ data: any; error: null } | { data: null; error: string }> {
  let r: Reply | null = null
  for (let attempt = 1; attempt <= 2; attempt++) {
    const token = await accessToken(x, a)
    if (token === null) return { data: null, error: !blank(a.last_error) && a.last_error !== '0' ? a.last_error : x.__('انتهت صلاحية الإذن — أعِد ربط حساب Google.') }
    try { r = await request('GET', url, { bearer: token, timeout: 20 }) } catch { return { data: null, error: x.__('تعذّر الوصول إلى Google. حاول بعد قليل.') } }
    if (r.status !== 401) break
    if (attempt === 1) await saveAccount(x, a, { token_expires_at: null })
  }
  if (ok2xx(r!)) {
    if (a.api_blocked_at !== null) await saveAccount(x, a, { api_blocked_at: null, last_error: null })
    return { data: json(r!) ?? {}, error: null }
  }
  if (notApproved(r!)) {
    const error = x.__('لم تعتمد Google بعدُ وصول أبعاد إلى «Business Profile APIs» — ليس عليك شيء، ويعود العمل تلقائيًّا بعد اعتمادها.')
    await saveAccount(x, a, { api_blocked_at: stamp(), last_error: strLimit(error, 290) })
    return { data: null, error }
  }
  return { data: null, error: readable(x, r!.status, String(json(r!)?.error?.message ?? '')) }
}
/** GoogleBusiness::time — الوقتُ كما كُتب في النصّ بلا تحويل منطقة: هكذا يحفظه Eloquent من Carbon بمنطقة UTC (LARAVEL-DIFFERENCES C3-8) */
function written(v: unknown): string | null {
  const m = typeof v === 'string' ? /^\s*(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\s*$/.exec(v) : null
  return m && parse(`${m[1]} ${m[2]}`) ? `${m[1]} ${m[2]}` : null
}
const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }
const said = (v: unknown) => { const s = String(v ?? ''); return s === '' || s === '0' ? null : s }

/** GoogleBusiness::syncReviews ← pull — كلُّ الصفحات، ثمّ ما غاب عن Google يُختم «ذهب» إن قُرئت القائمةُ كاملة */
async function sync(x: Ctx, branch: Row): Promise<{ ok: boolean; fresh: number; total: number }> {
  const none = { ok: false, fresh: 0, total: 0 }
  const a = await x.one('select * from google_business_accounts where business_id = $1 limit 1', [branch.business_id]), live = a !== null && isLive(a)
  const place = await x.one('select * from branch_google_places where branch_id = $1 limit 1', [branch.id])
  const owner = live && place ? said(place.gbp_account) ?? a.account_name : null
  if (!live || !place || blank(place.gbp_location) || blank(owner)) return none
  const q = { query: async (t: string, v?: any[]) => { const r = await x.exec(t, v ?? []); return { rows: r.rows, rowCount: r.count } } }, key = 'gbp-sync:' + branch.id
  const lock = await acquireLock(q, key, 600)
  if (lock === null) return none
  try {
    const first = place.gbp_synced_at === null, seen: string[] = []; let fresh = 0, listed = 0, reported: number | null = null, token: string | null = null
    const fail = async (error: string) => {
      await x.update('branch_google_places', place, { gbp_sync_error: strLimit(error, 290) }); await saveAccount(x, a, { last_error: strLimit(error, 290) })
      return { ok: false, fresh, total: 0 }
    }
    const partial = () => fail(x.__('لم تكتمل قراءة التقييمات من Google. حاول بعد قليل.'))
    for (let page = 1; ; page++) {
      if (page > MAX_PAGES) return await partial()
      const r = await get(x, a, `${REVIEWS_URL}${owner}/${place.gbp_location}/reviews?pageSize=50${token ? '&pageToken=' + encodeURIComponent(token) : ''}`)
      if (r.error !== null) return await fail(r.error)
      if (r.data.totalReviewCount !== undefined && r.data.totalReviewCount !== null) reported = Math.trunc(num(r.data.totalReviewCount))
      for (const v of Object.values(r.data.reviews ?? []) as any[]) {
        listed++
        const id = String(v.reviewId ?? v.name ?? '')
        if (id === '') continue
        const old = await x.one('select * from google_business_reviews where review_id = $1 limit 1', [id])
        if (old && Number(old.branch_id) !== Number(branch.id) && !(await x.one('select 1 from branches where business_id = $1 and id = $2 limit 1', [branch.business_id, old.branch_id]))) continue
        seen.push(id)
        const fields: Row = {
          branch_id: Number(branch.id), rating: STARS[v.starRating] ?? 0, comment: said(v.comment), author: said(v.reviewer?.displayName), author_photo: v.reviewer?.profilePhotoUrl ?? null,
          reviewed_at: written(v.createTime), updated_google_at: written(v.updateTime), reply: said(v.reviewReply?.comment), replied_at: written(v.reviewReply?.updateTime), gone_at: null,
        }
        if (old) await x.update('google_business_reviews', old, fields, REVIEW)
        else { await x.insert('google_business_reviews', { ...fields, review_id: id, first_seen_at: first ? (fields.reviewed_at ?? stamp()) : stamp() }); fresh++ }
      }
      const next = String(r.data.nextPageToken ?? '')
      if (next === '') break
      if (next === token) return await partial()
      token = next
    }
    if (reported === null || listed >= reported) await x.q('update google_business_reviews set gone_at = $2, updated_at = $2 where branch_id = $1 and gone_at is null and not (review_id = any($3))', [branch.id, stamp(), seen])
    else x.report(new Error('google.reviews_short'), { branch: Number(branch.id), listed, reported })
    await x.update('branch_google_places', place, { gbp_synced_at: stamp(), gbp_sync_error: null }, { gbp_synced_at: 'datetime' })
    await saveAccount(x, a, { synced_at: stamp(), last_error: null })
    return { ok: true, fresh, total: seen.length }
  } finally { await releaseLock(q, key, lock) }
}

/** SyncGoogleReviews — قراءةٌ لا غير. حسابٌ سُحب إذنُه أو لم تعتمده Google يوقف بقيّةَ فروع متجره لا بقيّةَ المتاجر */
export default command({
  name: 'google:sync-reviews', description: 'سحب تقييمات Google للفروع المربوطة — قراءةً لا غير',
  options: [{ name: 'business', value: true, description: 'متجرٌ واحدٌ بمعرّفه' }],
  async run(x, input) {
    if (!configured()) { x.line('عميل OAuth لملفّ الأعمال غير مهيّأ — لا شيء يُسأل عنه.'); return OK }
    const only = input.value('business'), one = only !== null && only !== '' && only !== '0'
    await chunkById(x, 'google_business_accounts', `revoked_at is null and refresh_token is not null and (api_blocked_at is null or api_blocked_at < $1)${one ? ' and business_id = $2' : ''}`, [stamp(now().minus({ hours: 6 })), ...(one ? [Math.trunc(num(only))] : [])], 50, async (account) => {
      const b = await x.one(`select b.* from businesses b where b.id = $1 and not ${TRIAL_OVER}`, [account.business_id])
      if (!b || b.status !== 'نشط' || !(await allows(x, b, 'integrations'))) return
      for (const branch of await x.q('select * from branches where business_id = $1 and deleted_at is null and exists (select 1 from branch_google_places p where p.branch_id = branches.id and p.gbp_location is not null) order by id', [b.id])) {
        let r
        try { r = await sync(x, branch) } catch (e) { x.report(e); x.warn(`تعثّر سحب الفرع #${branch.id}`); continue }
        if (r.ok) { x.line(`الفرع #${branch.id}: ${r.fresh} جديد من ${r.total}`); continue }
        x.warn(`لم يكتمل سحب الفرع #${branch.id}`)
        const a = await x.one('select * from google_business_accounts where business_id = $1 limit 1', [b.id])
        if (a && a.revoked_at === null && (blank(secret(a.refresh_token)) || a.api_blocked_at !== null)) return
      }
    })
    return OK
  },
})
