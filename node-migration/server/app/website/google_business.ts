/** C9 — app/Support/GoogleBusiness.php: إذنُ التاجر لملفّ أعماله، ومواقعُه، وسحبُ تقييماته والردُّ عليها */
import { acquireLock, decrypt, encrypt, releaseLock } from '../console/laravel_queue.js'
import { strLimit } from '../console/support/str.js'
import { carbonParse, formatTime } from '../core/validation/timelib.js'
import { trim } from '../core/validation/php.js'
import { randomToken } from '../settings/activity.js'
import type { Ctx } from '../settings/http.js'
import { db } from '../t4/env.js'
import { blank, config, count, exec, falsy, insert, log, NOW, nowText, row, rows, save, type Row } from './base.js'
import { K } from './constants.js'
import { call as http, formQuery, type Reply } from './outbound.js'

const G = K.GoogleBusiness, TZ = K.APP_TZ as unknown as string
const TOKENS = ['access_token', 'refresh_token']
const encode = (k: string, v: unknown) => (v !== null && TOKENS.includes(k) ? encrypt(String(v)) : v)
const settle = (a: Row, changes: Row) => save('google_business_accounts', a, changes, { encode })
type T = Ctx['t']

const oauth = () => ({ client_id: config('GOOGLE_BUSINESS_CLIENT_ID'), client_secret: config('GOOGLE_BUSINESS_CLIENT_SECRET'), redirect: config('GOOGLE_BUSINESS_REDIRECT') })
export const configured = () => Object.values(oauth()).every((v) => !blank(v))
/** الصفُّ ورمزاه مفكوكان */
export async function accountOf(bid: number): Promise<Row | null> {
  const a = await row('select * from google_business_accounts where business_id = $1 limit 1', [bid])
  if (a) for (const k of TOKENS) if (a[k] !== null) a[k] = decrypt(a[k])
  return a
}
const isLive = (a: Row) => a.revoked_at === null && !blank(a.refresh_token)
export async function live(bid: number): Promise<Row | null> { const a = await accountOf(bid); return a && isLive(a) ? a : null }
const reconnects = (a: Row | null) => a !== null && a.revoked_at === null && blank(a.refresh_token)
export const needsReconnect = async (bid: number) => reconnects(await accountOf(bid))
export async function state(bid: number) {
  const a = await accountOf(bid)
  const branches = (await rows('select id from branches where business_id = $1 and deleted_at is null', [bid])).map((b) => b.id)
  const locations = await count('select count(*) from branch_google_places where gbp_location is not null and branch_id = any($1)', [branches])
  return {
    state: !configured() ? G.UNAVAILABLE : reconnects(a) ? G.RECONNECT : a === null || !isLive(a) ? G.OFF : a.api_blocked_at !== null ? G.API_BLOCKED : locations === 0 ? G.LINK_BRANCHES : G.READY,
    maps: (await count("select count(*) from branch_google_places where unlinked_at is null and branch_id = any($1) and place_id <> ''", [branches])) > 0,
    locations,
    branches: branches.length,
  }
}
export function granted(tokens: any): boolean {
  const scope = trim(String(tokens?.scope ?? ''))
  return scope === '' || scope.split(/\s+/).includes(G.SCOPE)
}
export const authUrl = (s: string) =>
  `${G.AUTH_URL}?${formQuery({ client_id: oauth().client_id, redirect_uri: oauth().redirect, response_type: 'code', scope: G.SCOPE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state: s })}`
export const newState = () => randomToken(40)

// ───── الرموز ─────
type Token = { ok: boolean; error: string | null; data: any; revoked?: boolean }
async function token(t: T, payload: Row): Promise<Token> {
  const { client_id, client_secret } = oauth()
  let r: Reply
  try {
    r = await http('POST', G.TOKEN_URL, { form: { ...payload, client_id, client_secret }, timeout: 15, accept: 'application/json' })
  } catch {
    return { ok: false, error: t('تعذّر الوصول إلى Google. حاول بعد قليل.'), data: null }
  }
  if (r.ok && !blank(r.json('access_token'))) return { ok: true, error: null, data: r.json() }
  return { ok: false, error: readable(t, r.status, String(r.json('error_description') ?? r.json('error') ?? '')), data: null, revoked: r.json('error') === 'invalid_grant' }
}
export const exchange = (t: T, code: string) => token(t, { code, grant_type: 'authorization_code', redirect_uri: oauth().redirect })
export async function store(c: Ctx, tokens: any): Promise<void> {
  const old = await accountOf(c.bid)
  const data: Row = {
    access_token: tokens.access_token ?? null, refresh_token: blank(tokens.refresh_token) ? (old?.refresh_token ?? null) : tokens.refresh_token,
    token_expires_at: tokens.expires_in == null ? null : nowText(Math.trunc(Number(tokens.expires_in))), scopes: tokens.scope ?? null, linked_by: c.user.id, linked_at: nowText(),
    revoked_at: null, last_error: null, api_blocked_at: null, ...(falsy(tokens.email) ? {} : { account_email: tokens.email }),
  }
  if (old) await settle(old, data)
  else await insert('google_business_accounts', { business_id: c.bid, ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(k, v)])) })
  await log(c, 'settings', 'ربط ملفّ Google Business Profile')
}
export async function revoke(c: Ctx, a: Row): Promise<void> {
  const tk = falsy(a.refresh_token) ? a.access_token : a.refresh_token
  if (!blank(tk)) await http('POST', G.REVOKE_URL, { form: { token: tk }, timeout: 10 }).catch(() => null) // الفصلُ عندنا يتمّ ولو غابت Google
  await settle(a, { access_token: null, refresh_token: null, token_expires_at: null, revoked_at: nowText(), api_blocked_at: null })
  await log(c, 'settings', 'فصل ملفّ Google Business Profile')
}
export async function accessToken(t: T, a: Row): Promise<string | null> {
  if (!isLive(a)) return null
  if (a.token_expires_at !== null && a.token_expires_at >= nowText(60)) return a.access_token
  const r = await token(t, { refresh_token: a.refresh_token, grant_type: 'refresh_token' })
  if (!r.ok) {
    await settle(a, r.revoked ? { access_token: null, refresh_token: null, token_expires_at: null, last_error: t('انتهت صلاحية الإذن — أعِد ربط حساب Google.') } : { last_error: r.error })
    return null
  }
  await settle(a, { access_token: r.data.access_token ?? null, token_expires_at: r.data.expires_in == null ? null : nowText(Math.trunc(Number(r.data.expires_in))), last_error: null })
  return a.access_token
}

// ───── النداء ─────
type Got = { ok: boolean; error: string | null; data: any }
async function call(t: T, a: Row, method: 'GET' | 'PUT', url: string, data: Row): Promise<Got> {
  const expired = t('انتهت صلاحية الإذن — أعِد ربط حساب Google.')
  let r!: Reply
  for (let attempt = 1; attempt <= 2; attempt++) {
    const tk = await accessToken(t, a)
    if (tk === null) return { ok: false, error: falsy(a.last_error) ? expired : a.last_error, data: {} }
    try {
      r = await http(method, url, { headers: { Authorization: `Bearer ${tk}` }, timeout: 20, accept: 'application/json', ...(method === 'GET' ? { query: data } : { json: data }) })
    } catch {
      return { ok: false, error: t('تعذّر الوصول إلى Google. حاول بعد قليل.'), data: {} }
    }
    if (r.status !== 401) break
    if (attempt === 1) await settle(a, { token_expires_at: null })
  }
  if (r.ok) {
    if (a.api_blocked_at !== null) await settle(a, { api_blocked_at: null, last_error: null })
    return { ok: true, error: null, data: r.json() ?? {} }
  }
  if (notApproved(r)) {
    const error = t('لم تعتمد Google بعدُ وصول أبعاد إلى «Business Profile APIs» — ليس عليك شيء، ويعود العمل تلقائيًّا بعد اعتمادها.')
    await settle(a, { api_blocked_at: nowText(), last_error: strLimit(error, 290) })
    return { ok: false, error, data: {} }
  }
  return { ok: false, error: readable(t, r.status, String(r.json('error.message') ?? '')), data: {} }
}
function notApproved(r: Reply): boolean {
  const info = Object.values((r.json('error.details') ?? {}) as Row).find((d) => d !== null && typeof d === 'object' && String(d['@type'] ?? '').endsWith('google.rpc.ErrorInfo'))
  const why = String(info?.reason ?? ''), message = String(r.json('error.message') ?? '')
  if (r.status === 403) return why === 'SERVICE_DISABLED' || why === 'API_DISABLED' || message.includes('has not been used') || message.includes('is disabled')
  return r.status === 429 && String(info?.metadata?.quota_limit_value ?? '') === '0'
}
function readable(t: T, status: number, detail: string): string {
  const quoted = trim(detail) === '' ? '' : ` (${strLimit(detail, 160)})`
  if (status === 401) return t('انتهت صلاحية الإذن — أعِد ربط حساب Google.')
  if (status === 403) return t('رفضت Google الطلب. تأكّد من أنّ حساب Google المربوط يملك هذا الموقع أو يديره.') + quoted
  if (status === 404) return t('لم تجد Google هذا الموقع أو التقييم.')
  if (status === 429) return t('تجاوزتَ حصّة Google لهذه الفترة. حاول لاحقًا.')
  if (status >= 500) return t('عطلٌ عند Google. حاول بعد قليل.')
  return t('لم تُتِمّ Google الطلب (:code).', { code: status }) + quoted
}
/** قائمةٌ مقسومةٌ صفحاتٍ كلُّها، أو لا شيء */
async function all(t: T, a: Row, url: string, key: string, query: Row): Promise<{ ok: boolean; error: string | null; rows: any[] }> {
  const out: any[] = []
  let tk: string | null = null
  for (let page = 1; page <= G.MAX_LIST_PAGES; page++) {
    const r = await call(t, a, 'GET', url, falsy(tk) ? query : { ...query, pageToken: tk })
    if (!r.ok) return { ok: false, error: r.error, rows: [] }
    out.push(...Object.values((r.data[key] ?? {}) as Row))
    const next = String(r.data.nextPageToken ?? '')
    if (next === '') return { ok: true, error: null, rows: out }
    if (next === tk) break
    tk = next
  }
  return { ok: false, error: t('لم تكتمل قراءة القائمة من Google. حاول بعد قليل.'), rows: [] }
}
export async function accounts(t: T, a: Row) {
  const r = await all(t, a, G.ACCOUNTS_URL, 'accounts', { pageSize: G.ACCOUNTS_PAGE })
  return { ok: r.ok, error: r.error, accounts: r.rows.filter((x) => !blank(x.name)).map((x) => ({ name: String(x.name), title: String(x.accountName ?? x.name) })) }
}
export type Location = { name: string; title: string; address: string; placeId: string }
export async function locations(t: T, a: Row, accountName: string): Promise<{ ok: boolean; error: string | null; locations: Location[] }> {
  const r = await all(t, a, `${G.INFO_URL}${accountName}/locations`, 'locations', { readMask: 'name,title,storefrontAddress,metadata', pageSize: G.LOCATIONS_PAGE })
  return {
    ok: r.ok, error: r.error,
    locations: r.rows.filter((x) => !blank(x.name)).map((x) => {
      const lines = Object.values((x.storefrontAddress?.addressLines ?? {}) as Row)
      // ‎$lines + [$city]‎ في PHP: المدينةُ لا تُضاف إلّا بلا سطرٍ أوّل
      const parts = lines.length ? lines : [String(x.storefrontAddress?.locality ?? '')]
      return { name: String(x.name), title: String(x.title ?? x.name), address: trim(parts.filter((p) => !falsy(p)).join('، ')), placeId: String(x.metadata?.placeId ?? '') }
    }),
  }
}
export async function ownedLocation(t: T, a: Row, accountName: string, location: string): Promise<{ error: string | null; location: Location | null }> {
  const mine = await accounts(t, a)
  if (!mine.ok) return { error: mine.error, location: null }
  if (!mine.accounts.some((x) => x.name === accountName)) return { error: t('هذا الموقع ليس من مواقع حساب Google المربوط.'), location: null }
  const found = await locations(t, a, accountName)
  if (!found.ok) return { error: found.error, location: null }
  const hit = found.locations.find((l) => l.name === location)
  return hit ? { error: null, location: hit } : { error: t('هذا الموقع ليس من مواقع حساب Google المربوط.'), location: null }
}
export async function linkLocation(c: Ctx, branch: Row, location: string, accountName: string): Promise<void> {
  const p = await row('select * from branch_google_places where branch_id = $1 limit 1', [branch.id])
  const data = {
    place_id: falsy(p?.place_id) ? '' : p!.place_id, place_name: falsy(p?.place_name) ? '' : p!.place_name, gbp_location: location, gbp_account: accountName, gbp_linked_at: nowText(),
    gbp_synced_at: p?.gbp_location === location ? p!.gbp_synced_at : null, gbp_sync_error: null, unlinked_at: p ? p.unlinked_at : nowText(),
  }
  if (p) await save('branch_google_places', p, data)
  else await insert('branch_google_places', { branch_id: branch.id, ...data })
  await exec(`update google_business_accounts set account_name = $2, updated_at = ${NOW} where business_id = $1 and account_name is null`, [c.bid, accountName])
  await log(c, 'updated', `ربط فرع «${branch.name}» بموقعه في ملفّ Google Business`, { subject_id: branch.id, subject_type: 'branch' })
}
/** الفرعُ وموقعُه وحسابُه — أو null لغير المربوط */
async function linked(bid: number, branchId: number): Promise<{ a: Row; place: Row; base: string } | null> {
  const a = await live(bid)
  const place = await row('select * from branch_google_places where branch_id = $1 limit 1', [branchId])
  const owner = a && place ? (falsy(place.gbp_account) ? a.account_name : place.gbp_account) : null
  return !a || !place || blank(place.gbp_location) || blank(owner) ? null : { a, place, base: `${G.REVIEWS_URL}${owner}/${place.gbp_location}/reviews` }
}

// ───── التقييمات ─────
type Synced = { ok: boolean; error: string | null; new: number; total: number }
export async function syncReviews(c: Pick<Ctx, 'bid' | 't'>, branch: Row): Promise<Synced> {
  const { t } = c
  const at = await linked(c.bid, branch.id)
  if (!at) return { ok: false, error: t('هذا الفرع غير مربوط بملفّ الأعمال.'), new: 0, total: 0 }
  const lock = `gbp-sync:${branch.id}`, owner = await acquireLock(db, lock, 600)
  if (owner === null) return { ok: false, error: t('تُحدَّث تقييمات هذا الفرع الآن — انتظر قليلًا.'), new: 0, total: 0 }
  try { return await pull(c, branch, at) } finally { await releaseLock(db, lock, owner) }
}
const text = (v: unknown) => { const s = String(v ?? ''); return falsy(s) ? null : s }
const STARS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE']
/** ‎Carbon::parse($value)‎ ثمّ حفظُه: يُكتب بساعة منطقته هو (Z) لا بتوقيت التطبيق — كما يفعل Eloquent */
export function time(v: unknown): string | null {
  if (blank(v)) return null
  const s = String(v), n = carbonParse(s)
  if (n === null) return null
  const zone = /([+-])(\d\d):?(\d\d)\s*$/.exec(s.replace(/^\d{4}-\d\d-\d\d/, ''))
  if (zone) return formatTime({ sse: n.sse + (zone[1] === '-' ? -60 : 60) * (Number(zone[2]) * 60 + Number(zone[3])), us: n.us }, 'Y-m-d H:i:s', 'UTC')
  return formatTime(n, 'Y-m-d H:i:s', /z\s*$/i.test(s) ? 'UTC' : TZ)
}
async function pull(c: Pick<Ctx, 'bid' | 't'>, branch: Row, { a, place, base }: { a: Row; place: Row; base: string }): Promise<Synced> {
  const { t } = c, first = place.gbp_synced_at === null, seen: string[] = []
  let fresh = 0, listed = 0, reported: number | null = null, tk: string | null = null
  const failed = async (error: string): Promise<Synced> => {
    await save('branch_google_places', place, { gbp_sync_error: strLimit(error, 290) })
    await settle(a, { last_error: strLimit(error, 290) })
    return { ok: false, error, new: fresh, total: 0 }
  }
  for (let page = 1; ; page++) {
    if (page > G.MAX_REVIEW_PAGES) return failed(t('لم تكتمل قراءة التقييمات من Google. حاول بعد قليل.'))
    const r = await call(t, a, 'GET', base, { pageSize: G.REVIEWS_PAGE, ...(falsy(tk) ? {} : { pageToken: tk }) })
    if (!r.ok) return failed(r.error!)
    if (r.data.totalReviewCount != null) reported = Math.trunc(Number(r.data.totalReviewCount))
    for (const v of Object.values((r.data.reviews ?? {}) as Row)) {
      listed++
      const id = String(v.reviewId ?? v.name ?? '')
      if (id === '') continue
      const old = await row('select * from google_business_reviews where review_id = $1 limit 1', [id])
      if (old && old.branch_id !== branch.id && !(await row('select 1 from branches where business_id = $1 and id = $2', [c.bid, old.branch_id]))) continue
      seen.push(id)
      const fields: Row = {
        branch_id: branch.id, rating: STARS.indexOf(v.starRating) + 1, comment: text(v.comment), author: text(v.reviewer?.displayName), author_photo: v.reviewer?.profilePhotoUrl ?? null,
        reviewed_at: time(v.createTime), updated_google_at: time(v.updateTime), reply: text(v.reviewReply?.comment), replied_at: time(v.reviewReply?.updateTime), gone_at: null,
      }
      if (old) await save('google_business_reviews', old, fields)
      else { await insert('google_business_reviews', { ...fields, review_id: id, first_seen_at: first ? (fields.reviewed_at ?? nowText()) : nowText() }); fresh++ }
    }
    const next = String(r.data.nextPageToken ?? '')
    if (next === '') break
    if (next === tk) return failed(t('لم تكتمل قراءة التقييمات من Google. حاول بعد قليل.'))
    tk = next
  }
  // ما أعلنت Google أكثرَ ممّا سردت لا يُحكم منه بالغياب
  if (reported === null || listed >= reported)
    await exec(`update google_business_reviews set gone_at = $2, updated_at = ${NOW} where branch_id = $1 and gone_at is null and not (review_id = any($3))`, [branch.id, nowText(), seen])
  await save('branch_google_places', place, { gbp_synced_at: nowText(), gbp_sync_error: null })
  await settle(a, { synced_at: nowText(), last_error: null })
  return { ok: true, error: null, new: fresh, total: seen.length }
}
/** يعيد رسالةَ العطب أو null */
export async function reply(c: Ctx, review: Row, comment: string): Promise<string | null> {
  const branch = await row('select * from branches where id = $1 and deleted_at is null', [review.branch_id])
  const at = branch ? await linked(branch.business_id, branch.id) : null
  if (!branch || !at) return c.t('هذا الفرع غير مربوط بملفّ الأعمال.')
  const r = await call(c.t, at.a, 'PUT', `${at.base}/${review.review_id}/reply`, { comment })
  if (!r.ok) return r.error
  await save('google_business_reviews', review, { reply: String(r.data.comment ?? comment), replied_at: time(r.data.updateTime) ?? nowText() })
  await log(c, 'updated', `نشر ردًّا على تقييم Google في فرع «${branch.name}»`, { subject_id: branch.id, subject_type: 'branch' })
  return null
}
