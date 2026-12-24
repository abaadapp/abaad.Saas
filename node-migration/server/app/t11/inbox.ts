/**
 * T11 — صندوق محادثات واتساب (Laravel: App\Support\WhatsAppInbox وما يلزمه من WhatsAppFeature/WhatsAppConnections).
 * ما لا يُنقل يرمي NotPorted بسببه قبل أيّ كتابة؛ والمنقول مقارَنٌ بـLaravel صفًّا صفًّا (t11/run.mjs).
 * حدود النقل المقصودة (كلّها 501 لا تخمين): سياسة التسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts)، قفل فوترة ميتا (وصلة API غير معفاة)،
 * وصلة تطبيق التاجر own_app، أكثر من وصلة لمتجرٍ بلا اختيار صريح، رسائل إشعارات بطلبٍ أو فاتورة أو فاشلة، صحّة التسليم خلال 24 ساعة، الطلب الآليّ.
 */
import { db, K } from '../t4/env.js'
import { pocRoot } from '../t4/env.js'
import { readFileSync } from 'node:fs'
import { resolve as pathResolve } from 'node:path'
import * as ENT from './entitlements.js'
import { tr } from '../t5/lang.js'
import { NotPorted, numeralsToAscii } from './php.js'
import { phpTrim } from '../t5/php.js'
import * as P from '../t4/permissions.js'

export const C = JSON.parse(readFileSync(pathResolve(pocRoot, 't11/data/constants.json'), 'utf8')) as {
  EVENT_LABELS: Record<string, string>; STATUS_LABELS: Record<string, string>; SKIP_REASONS: Record<string, string>; SHOWN: string[]; GUIDED_ORDERS_BUSINESSES: number[]; APPROVED: string
  INBOX: { PER_PAGE: number; THREAD_PAGE: number; NOTICES_PER_PAGE: number; WINDOW_HOURS: number; FOLLOW_UP_EVENT: string; MAX_BODY: number }
  LOCK_SAYS: Record<string, [string, string]>; LOCK_DEFAULT: { text: string; who: string }; OWNAPP_SAY: Record<string, string>
  MEDIA: { MAX_FILES: number; MAX_KB: number; EXTENSIONS: string[]; INBOUND_KINDS: Record<string, string> }
}
export const OWN = 'business_own', SHARED = 'abaad_shared'
type R = Record<string, any>
const TZ = K.APP_TZ
const NOW = `(now() at time zone '${TZ}')`
const f = (col: string, fmt = 'YYYY-MM-DD HH24:MI') => `to_char(${col}, '${fmt}')`
const sub = (s: string, repl: Record<string, string | number>) => Object.entries(repl).reduce((a, [k, v]) => a.replaceAll(':' + k, String(v)), s)

// ───────── الإذن والوضع ─────────
export async function platformFlag(key: string, def: boolean): Promise<boolean> {
  const raw = (await db.query('select value from settings where business_id is null and key = $1 limit 1', [key])).rows[0]?.value
  return raw === undefined || raw === null || raw === '' ? def : raw !== '0'
}
const settingOf = async (bid: number, key: string): Promise<string | null> => (await db.query('select value from settings where business_id = $1 and key = $2 limit 1', [bid, key])).rows[0]?.value ?? null

/** WhatsAppFeature::servicePurchased — مسار السياسة القديمة؛ الاتفاقيّة/الإضافات ترمي NotPorted من plan.ts */
export const servicePurchased = ENT.servicePurchased
export async function available(b: R | null): Promise<boolean> { return b !== null && (b.whatsapp_enabled ?? true) !== false && (await servicePurchased(b)) }
export const canUseShared = (b: R) => b.whatsapp_shared_allowed === null || b.whatsapp_shared_allowed === undefined || Boolean(b.whatsapp_shared_allowed)
const canUseOwnNumber = ENT.canUseOwnNumber
export async function effectiveMode(b: R): Promise<string> {
  if (!canUseShared(b)) return OWN
  if (b.whatsapp_mode === OWN && (await canUseOwnNumber(b))) return OWN
  return b.whatsapp_mode === OWN ? OWN : SHARED
}
export async function blockReason(b: R): Promise<string | null> {
  if (!(await platformFlag('whatsapp_enabled', false))) return 'automation_disabled'
  if (!b.whatsapp_enabled) return 'automation_disabled'
  if (!(await servicePurchased(b))) return 'plan_excluded'
  const mode = await effectiveMode(b)
  if (b.is_demo && mode !== OWN) return 'demo_shop'
  if (mode === OWN && !(await canUseOwnNumber(b))) return 'own_mode_not_entitled'
  if (mode === SHARED && !(await platformFlag('whatsapp_shared_enabled', true))) return 'automation_disabled'
  return null
}

// ───────── الوصلات ─────────
export const kindOf = (c: R) => (c.coexistence ? 'business_app' : 'api')
const platformConn = async (): Promise<R | null> => (await db.query("select *, to_char(connected_at, 'YYYY-MM-DD HH24:MI') as connected_at_s, to_char(disconnected_at, 'YYYY-MM-DD HH24:MI') as disconnected_at_s, to_char(token_expires_at, 'YYYY-MM-DD') as expires_at_s from whatsapp_connections where owner_type = 'platform' and purpose = 'notifications' and status = 'active' order by id desc limit 1")).rows[0] ?? null
export const allForBusiness = async (bid: number): Promise<R[]> => (await db.query("select *, to_char(connected_at, 'YYYY-MM-DD HH24:MI') as connected_at_s, to_char(disconnected_at, 'YYYY-MM-DD HH24:MI') as disconnected_at_s, to_char(token_expires_at, 'YYYY-MM-DD') as expires_at_s from whatsapp_connections where owner_type = 'business' and business_id = $1 order by id desc", [bid])).rows
export async function forBusiness(bid: number): Promise<R | null> {
  const kind = await settingOf(bid, 'whatsapp_number_notifications')
  if (kind === 'api' || kind === 'business_app') {
    const c = (await allForBusiness(bid)).find((x) => kindOf(x) === kind)
    if (c && c.status !== 'inactive') return c
  }
  const all = await allForBusiness(bid)
  if (all.length <= 1) return all[0] ?? null
  // ورقمٌ عليه تجربةُ فوترةٍ مفتوحة لا يصير افتراضيَّ الإشعارات ما دام للمحلّ رقمٌ آخر صالح
  const usable: R[] = []
  for (const c of all) if (await isUsable(c)) usable.push(c)
  for (const c of usable) if ((await trialOf(c)) === null) return c
  return usable[0] ?? all.find((c) => isConnected(c)) ?? all[0]
}

// ───────── قفل الفوترة وتطبيق التاجر (WhatsAppBillingLock / WhatsAppOwnApp — قراءةٌ فقط) ─────────
const BILLING = { UNPROVEN: 'billing_unproven', REQUESTED: 'billing_requested', NO_ACCOUNT: 'billing_no_account', TRIAL_SPENT: 'billing_trial_spent', LINK_LOST: 'billing_link_lost', AMBIGUOUS: 'messaging_account_ambiguous' }
const LINK_BROKEN = ['invalid_token', 'wrong_app', 'missing_scopes', 'waba_not_granted']
const blank = (v: any) => v === null || v === undefined || String(v).trim() === ''
export const isOwnApp = (c: R | null) => c !== null && c.link_type === 'own_app'
const holdsOwnApp = (c: R | null) => isOwnApp(c) && c!.status !== 'inactive'
const billedOwnApp = (c: R | null) => isOwnApp(c) && c!.billing_state === 'confirmed'
export const lockApplies = (c: R | null) => c !== null && c.owner_type === 'business' && !isOwnApp(c) && !c.billing_exempt
const jsonOf = (v: any): R => (v === null || v === undefined ? {} : typeof v === 'string' ? JSON.parse(v) : v)
export async function billingRow(c: R): Promise<R | null> {
  if (blank(c.waba_id) || blank(c.business_id)) return null
  return (await db.query('select * from whatsapp_billings where business_id = $1 and waba_id = $2 limit 1', [c.business_id, String(c.waba_id)])).rows[0] ?? null
}
async function trialOf(c: R): Promise<R | null> {
  if (blank(c.waba_id) || blank(c.phone_number_id) || blank(c.business_id)) return null
  return (await db.query(`select * from whatsapp_billing_trials where state = 'open' and expires_at > ${NOW} and business_id = $1 and waba_id = $2 and phone_number_id = $3 limit 1`, [c.business_id, String(c.waba_id), String(c.phone_number_id)])).rows[0] ?? null
}
export async function lockStop(c: R | null): Promise<string | null> {
  if (!lockApplies(c)) return null
  if (blank(c!.waba_id)) return BILLING.NO_ACCOUNT
  if (LINK_BROKEN.includes(c!.link_problem)) return BILLING.LINK_LOST
  const row = await billingRow(c!)
  if (row?.state === 'proven') return null
  if (row && ['problem', 'recheck'].includes(row.state)) return blank(row.code) ? BILLING.UNPROVEN : String(row.code)
  const trial = await trialOf(c!)
  if (trial !== null) return Number(trial.messages_used) < Number(trial.message_limit) ? null : BILLING.TRIAL_SPENT
  return row?.state === 'pending' ? BILLING.REQUESTED : BILLING.UNPROVEN
}
/** WhatsAppOwnApp::namesAccount */
function namesAccount(): boolean {
  const vers = (v: string) => v.replace(/^v+/, '')
  const version = vers(process.env.META_WHATSAPP_API_VERSION || process.env.META_GRAPH_API_VERSION || 'v26.0'), since = vers('v22.0')
  const raw = process.env.WHATSAPP_MESSAGING_ACCOUNT_PARAM
  const flag = raw === undefined ? true : /^\(?true\)?$/i.test(raw) ? true : /^\(?(false|null|empty)\)?$/i.test(raw) ? false : !(raw === '' || raw === '0')
  if (!flag || !/^\d+(\.\d+)?$/.test(version)) return false
  const [a1, a2 = 0] = version.split('.').map(Number), [b1, b2 = 0] = since.split('.').map(Number)
  return a1 > b1 || (a1 === b1 && a2 >= b2)
}
/** WhatsAppOwnApp::sendAccount (ويفوّض إلى WhatsAppBillingLock::sendAccount لغير own_app) */
export async function sendAccountProblem(c: R): Promise<string | null> {
  if (!isOwnApp(c)) {
    if (!lockApplies(c)) return null
    const stop = await lockStop(c)
    if (stop !== null) return stop
    if (namesAccount()) return null
    const reach = jsonOf((await billingRow(c))?.facts).reach ?? null
    return reach === 1 ? null : BILLING.AMBIGUOUS
  }
  const reviewed = String(jsonOf(c.billing_evidence).waba_id ?? '')
  if (!billedOwnApp(c) || blank(c.waba_id) || reviewed !== String(c.waba_id)) return BILLING.UNPROVEN
  if (namesAccount()) return null
  return jsonOf(jsonOf(c.metadata).billing_facts).reach === 1 ? null : BILLING.AMBIGUOUS
}
export const lockSays = (code: string): [string, string] => C.LOCK_SAYS[code] ?? [C.LOCK_DEFAULT.text, C.LOCK_DEFAULT.who]
export const isConnected = (c: R) => ['active', 'reauthorization_required'].includes(c.status) && !!c.phone_number_id && !!c.access_token && (c.token_expires_at === null || new Date(String(c.token_expires_at).replace(' ', 'T') + 'Z').getTime() > Date.now())
export async function isUsable(c: R) { return isConnected(c) && (await sendAccountProblem(c)) === null }
async function validated(b: R, c: R | null): Promise<R | null> {
  if (!c || !(await isUsable(c))) return null
  const platform = c.owner_type === 'platform'
  if (platform && !canUseShared(b)) return null
  if (!platform && Number(c.business_id) !== Number(b.id)) return null
  return c
}
export async function resolve(b: R): Promise<R | null> { return validated(b, (await effectiveMode(b)) === OWN ? await forBusiness(Number(b.id)) : await platformConn()) }
async function resolveConnection(b: R, c: R) { return (await effectiveMode(b)) !== OWN ? null : validated(b, c) }
const lineView = async (c: R | null, locale: string) => c && ({
  kind: kindOf(c), kind_label: tr(locale, c.coexistence ? 'رقم تطبيق واتساب للأعمال' : 'رقم API'), status: c.status, usable: await isUsable(c),
  display_phone_number: c.display_phone_number, connected_at: c.connected_at_s ?? null, disconnected_at: c.disconnected_at_s ?? null, expires_at: c.expires_at_s ?? null,
})
export async function line(b: R, locale: string) {
  const mode = await effectiveMode(b)
  const own = mode === OWN
  const connection = own ? await forBusiness(Number(b.id)) : await platformConn()
  const view = await lineView(connection, locale)
  const lines = own ? await Promise.all((await allForBusiness(Number(b.id))).map(async (c) => ({ ...(await lineView(c, locale)), sends: (await resolveConnection(b, c)) !== null }))) : []
  return { lines, mode, number: own ? (view?.display_phone_number ?? null) : null, usable: (await resolve(b)) !== null, status: view?.status ?? null, expires_at: view?.expires_at ?? null }
}

// ───────── WhatsAppHealth::delivery (قراءة فقط) ─────────
const OURS = ['0', '1', '2', '3', '10', '200', '299', '131031', '133010', '131042']
export const isOurs = (code: string | null) => code !== null && OURS.includes(phpTrim(String(code)))
const digitsOf = (p: string | null) => String(p ?? '').replace(/\D/g, '')
const ms = (v: any): number => (v instanceof Date ? v.getTime() : Date.parse(String(v).replace(' ', 'T') + 'Z'))
/** متى انتهى أمر الرسالة: فشلها أو وصولها أو خروجها */
function at(m: R): number {
  if (m.status === 'failed') return ms(m.failed_at ?? m.created_at)
  if (m.status === 'delivered' || m.status === 'read') return ms(m.delivered_at ?? m.read_at ?? m.sent_at ?? m.created_at)
  return ms(m.sent_at ?? m.created_at)
}
export async function delivery(bid: number) {
  const rows: R[] = (await db.query(`select id, event_type, template_name, recipient_phone, status, error_code, error_message, sent_at, delivered_at, read_at, failed_at, created_at from whatsapp_messages where business_id = $1 and direction = 'outbound' and created_at >= ${NOW} - interval '24 hours' and status in ('sent','delivered','read','failed') order by id`, [bid])).rows
  const arrived = rows.filter((r) => r.status === 'delivered' || r.status === 'read')
  const failed = rows.filter((r) => r.status === 'failed').sort((a, b) => at(a) - at(b) || Number(a.id) - Number(b.id))
  const last = failed.length ? failed[failed.length - 1] : null
  const recovered = last !== null && arrived.some((r) => at(r) > at(last))
  const byPhone = new Map<string, R[]>()
  for (const r of failed) { const k = 'p' + digitsOf(r.recipient_phone); byPhone.set(k, [...(byPhone.get(k) ?? []), r]) }
  const groups = [...byPhone.entries()].filter(([k, list]) => !arrived.some((r) => 'p' + digitsOf(r.recipient_phone) === k && at(r) > at(list[list.length - 1])))
  const state = rows.length === 0 ? 'untested'
    : failed.length === 0 && arrived.length === 0 ? 'unconfirmed'
      : failed.length > 0 && (arrived.length === 0 || (!recovered && isOurs(last!.error_code))) ? 'failing'
        : groups.length > 0 ? 'partial' : 'ok'
  return { state, attempts: rows.length, delivered: arrived.length, failed: failed.length, customers: groups.length, last_error: last?.error_message ?? null, last_error_code: last?.error_code ?? null }
}
const limit = (v: string, n: number) => { const a = [...v]; return a.length <= n ? v : a.slice(0, n).join('').trimEnd() + '...' }
/** WhatsAppHealth::alertFor */
export function alertFor(d: Awaited<ReturnType<typeof delivery>>, locale: string) {
  if (d.state !== 'failing') return null
  const ours = isOurs(d.last_error_code)
  const e = limit(String(d.last_error ?? '—'), 90)
  const f = (t: string) => tr(locale, t).replaceAll(':n', String(d.failed)).replaceAll(':e', e)
  return { level: 'danger', ours, count: d.failed, text: ours ? f('لم تصل :n رسالة إلى زبائنك — العطب عند أبعاد لا عندك، ونحن نعالجه. (:e)') : d.delivered === 0 ? f('لم تصل أيٌّ من :n رسالة إلى زبائنك — قد يكون الربط بواتساب قائمًا والتسليمُ لا ينجح. راجع أرقام الزبائن. (:e)') : f('لم تصل :n رسالة إلى زبائنك — راجع أرقام الزبائن. (:e)') }
}

// ───────── الجاهزيّة (WhatsAppFeature::readiness) ─────────
const step = (locale: string, key: string, label: string, done: boolean, o: { detail?: string | null; fix?: string | null; fixRaw?: string | null; theirs?: boolean } = {}) =>
  ({ key, label: tr(locale, label), done, detail: done ? (o.detail ?? null) : null, fix: done ? null : o.fixRaw !== undefined ? o.fixRaw : o.fix == null ? null : tr(locale, o.fix), theirs: o.theirs ?? false })
export async function readiness(b: R, locale: string) {
  const bid = Number(b.id)
  const mode = await effectiveMode(b), own = mode === OWN
  const ownAllowed = await canUseOwnNumber(b)
  const connected = (await resolve(b)) !== null && (ownAllowed || !own)
  const steps: R[] = [
    step(locale, 'platform', 'واتساب مفعَّل في المنصّة', await platformFlag('whatsapp_enabled', false), { fix: 'هذا إعدادُ أبعاد لا إعدادُك — راجعنا لتفعيله.', theirs: true }),
    step(locale, 'account', 'واتساب مفعَّل لحسابك', Boolean(b.whatsapp_enabled), { fix: 'التفعيل يفتحه أبعاد لحسابك — راجعنا.', theirs: true }),
    step(locale, 'plan', 'باقتك تشمل إشعارات واتساب', await servicePurchased(b), { fix: 'x', theirs: true }),
    step(locale, own ? 'own' : 'shared', own ? 'رقم متجرك مربوطٌ ويعمل' : 'الرقم المشترك جاهز', connected, {
      detail: own ? null : tr(locale, 'تخرج الرسائل من رقم أبعاد المعتمَد.'),
      fix: own && !ownAllowed && !canUseShared(b) ? 'ربطُ رقم المتجر غير مفعّلٍ لحسابك — راجعنا لتفعيله.'
        : own && !canUseShared(b) ? 'اربط رقم متجرك أدناه — تخرج الرسائل منه وحده.'
          : own && !ownAllowed && b.whatsapp_own_allowed ? 'ربطُ رقم متجرك إضافةٌ لم تُفعَّل لحسابك بعد — اطلبها من أبعاد، أو بدّل الإرسال إلى رقم أبعاد أدناه.'
            : own && !ownAllowed ? 'ميزةُ رقم المتجر سُحبت من حسابك — بدّل الإرسال إلى رقم أبعاد أدناه، أو راجعنا لإعادتها.'
              : own ? 'اربط رقم متجرك أدناه — أو بدّل الإرسال إلى رقم أبعاد.' : 'الرقم المشترك غير متاح الآن — راجع أبعاد.',
      theirs: !own,
    }),
  ]
  const link = own ? await forBusiness(bid) : null
  if (lockApplies(link) && link!.status !== 'inactive') {
    const stop = await lockStop(link)
    const row = await billingRow(link!)
    const proven = row?.state === 'proven'
    steps.push(step(locale, 'billing', 'رسوم ميتا على حسابك أنت', stop === null, {
      detail: proven && !blank(row?.owner_name) ? tr(locale, 'راجع فريق أبعاد دليلها — تُحتسب على: :owner').replace(':owner', row!.owner_name) : null,
      fixRaw: stop !== null ? tr(locale, lockSays(stop)[0]) : null,
      theirs: stop !== null && lockSays(stop)[1] === 'abaad',
    }))
  }
  if (holdsOwnApp(link)) {
    const account = await sendAccountProblem(link!)
    const billed = billedOwnApp(link)
    steps.push(step(locale, 'billing', 'رسوم ميتا على حسابك أنت', billed && account === null, {
      detail: billed && !blank(link!.billing_owner_name) ? tr(locale, 'راجع فريق أبعاد دليلها — تُحتسب على: :owner').replace(':owner', link!.billing_owner_name) : null,
      fixRaw: billed && account !== null ? tr(locale, C.OWNAPP_SAY[account]) : tr(locale, 'لم يُراجَع بعدُ دليلٌ من ميتا على أنّ رسائل حسابك تُحتسب عليك — أرسل لفريق أبعاد فاتورة ميتا لهذا الحساب أو صفحة «الفوترة والمدفوعات» تُظهر وسيلة دفعك عليه. ولا يُرسل الربط قبل مراجعته.'),
    }))
    const heard = link!.webhook_verified_at !== null || link!.last_webhook_at !== null
    steps.push(step(locale, 'webhook', 'إشعارات تطبيقك تصل أبعاد', heard, { fix: 'الصق عنوان الإشعارات ورمز التحقّق في لوحة تطبيقك (WhatsApp ‹ Configuration)، واشترك في حقل messages.' }))
  }
  if (connected) {
    const rows = (await db.query("select meta_status from whatsapp_template_mappings where scope_type = $1 and ($2::bigint is null and business_id is null or business_id = $2) and enabled = true and event_type <> $3", [own ? 'business' : 'platform', own ? bid : null, C.INBOX.FOLLOW_UP_EVENT])).rows
    const approved: boolean | null = !rows.length || rows.every((r: R) => !r.meta_status || String(r.meta_status).trim() === '') ? null : rows.every((r: R) => r.meta_status === C.APPROVED)
    steps.push(step(locale, 'templates', 'قوالب رسائلك معتمَدةٌ لدى واتساب', approved === true, {
      detail: approved === true ? tr(locale, 'تقبلها واتساب، فتخرج الرسالة.') : null,
      fix: approved === false ? (own ? 'واتساب لم يعتمد قوالبك بعد — تُراجَع من حساب أعمالك، ولا تخرج رسالةٌ قبل اعتمادها.' : 'قوالب أبعاد قيد المراجعة لدى واتساب — لا تخرج رسالةٌ قبل اعتمادها، ونحن نتابعها.') : 'لم نقرأ حال القوالب من واتساب بعد — تُقرأ تلقائيًّا كلّ ساعة.',
      theirs: !own,
    }))
  }
  // WhatsAppHealth::delivery — «رسائلك تصل زبائنك»: تظهر متى وُجدت محاولة خروج خلال 24 ساعة
  const d = await delivery(bid)
  if (d.state !== 'untested') {
    const alert = alertFor(d, locale)
    const sub = (t: string, m: Record<string, string | number>) => Object.entries(m).reduce((a, [k, v]) => a.replaceAll(':' + k, String(v)), tr(locale, t))
    steps.push(step(locale, 'delivery', 'رسائلك تصل زبائنك', d.state === 'ok' || d.state === 'partial', {
      detail: d.state === 'partial' ? sub('واتساب يعمل — وصلت :n رسالة، ولم تصل :f رسالة إلى :c عميل. التفاصيل أدناه.', { n: d.delivered, f: d.failed, c: d.customers }) : sub('تأكّد وصول :n من :t في آخر يوم.', { n: d.delivered, t: d.attempts }),
      fixRaw: d.state === 'unconfirmed' ? sub('خرجت :n رسالة ولم يؤكّد واتساب تسليم أيٍّ منها بعد — لا تُعدّ واصلةً قبل تأكيده.', { n: d.attempts }) : (alert?.text ?? null),
      theirs: d.state === 'unconfirmed' || Boolean(alert?.ours),
    }))
  }
  const blocked = await blockReason(b)
  const started = (await settingOf(bid, 'wa_setup_started')) ?? '0'
  return { connected: started === '1' || (blocked === null && connected) || (await forBusiness(bid)) !== null, ready: blocked === null && steps.every((s) => s.done === true), steps }
}

// ───────── القراءة ─────────
export const findChat = async (bid: number, id: number): Promise<R | null> => (await db.query('select * from whatsapp_chats where business_id = $1 and id = $2', [bid, id])).rows[0] ?? null

/** unread مستعلمٌ جزئيّ: رسائل واردة غير «history» بمعرّفٍ أكبر من آخر ما قرأه هذا المستخدم */
const unreadPred = (alias: string, _chatCol: string, userParam: string) => `${alias}.direction = 'in' and ${alias}.status <> 'history' and ${alias}.id > coalesce((select r.last_read_message_id from whatsapp_chat_reads r where r.chat_id = ${alias}.chat_id and r.user_id = ${userParam}), 0)`
export async function unreadTotal(user: R): Promise<number> {
  if (user.business_id === null) return 0
  return Number((await db.query(`select count(*) c from whatsapp_chat_messages m where m.business_id = $1 and ${unreadPred('m', 'm.chat_id', '$2')}`, [user.business_id, user.id])).rows[0].c)
}
export async function unreadChats(bid: number, user: R): Promise<number> {
  return Number((await db.query(`select count(*) c from whatsapp_chats c where c.business_id = $1 and exists (select 1 from whatsapp_chat_messages u where u.chat_id = c.id and ${unreadPred('u', 'c.id', '$2')})`, [bid, user.id])).rows[0].c)
}
export async function stamp(bid: number): Promise<string> {
  const a = (await db.query('select max(id) id, max(updated_at)::text at from whatsapp_chat_messages where business_id = $1', [bid])).rows[0]
  const n = (await db.query('select max(id) id, max(updated_at)::text at from whatsapp_messages where business_id = $1', [bid])).rows[0]
  return `${Number(a.id ?? 0)}|${a.at ?? ''}|${Number(n.id ?? 0)}|${n.at ?? ''}`
}
/** markRead: updateOrCreate — لا يكتب إن لم يتغيّر شيء */
export async function markRead(chat: R, user: R) {
  const last = Number((await db.query('select coalesce(max(id), 0) m from whatsapp_chat_messages where chat_id = $1', [chat.id])).rows[0].m)
  const cur = (await db.query('select id, business_id, last_read_message_id from whatsapp_chat_reads where chat_id = $1 and user_id = $2', [chat.id, user.id])).rows[0]
  if (!cur) {
    await db.query(`insert into whatsapp_chat_reads (business_id, chat_id, user_id, last_read_message_id, created_at, updated_at) values ($1,$2,$3,$4,date_trunc('second', ${NOW}),date_trunc('second', ${NOW})) on conflict (chat_id, user_id) do nothing`, [chat.business_id, chat.id, user.id, last])
    return
  }
  if (Number(cur.last_read_message_id) !== last || Number(cur.business_id) !== Number(chat.business_id)) {
    await db.query(`update whatsapp_chat_reads set business_id = $1, last_read_message_id = $2, updated_at = date_trunc('second', ${NOW}) where id = $3`, [chat.business_id, last, cur.id])
  }
}

const preview = (text: string | null) => { const t = phpTrim(String(text ?? '').replace(/\s+/gu, ' ')); return [...t].length > 190 ? [...t].slice(0, 189).join('') + '…' : t }
const noticeLabel = (locale: string, e: string) => tr(locale, C.EVENT_LABELS[e] ?? e)
const filled = (v: any) => v !== null && v !== undefined && String(v).trim() !== ''
/** WhatsAppHealth::explain */
function explain(locale: string, code: string | null): string | null {
  if (code === null) return null
  if (phpTrim(code) === '131026') return tr(locale, 'تعذّر تسليم الرسالة إلى هذا الرقم. قد يكون الرقم لا يستخدم واتساب أو لا يستطيع استقبال الرسائل حاليًا. تحقّق من الرقم أو تواصل مع العميل بطريقة أخرى.')
  if (isOurs(code)) return tr(locale, 'عطبٌ في ربط واتساب لدى أبعاد لا في رقم العميل — ونحن نعالجه.')
  return null
}
/** WhatsAppLog::subject — الطلب أو الفاتورة (الرابط مطلق كما route()) */
async function subjectOf(m: R, origin: string): Promise<{ label: string; url: string; kind: 'order' | 'invoice' } | null> {
  if (m.order_id !== null && m.order_id !== undefined) {
    const o = (await db.query('select number from orders where id = $1', [m.order_id])).rows[0]
    if (o) return { label: '#' + o.number, url: `${origin}/admin/orders/${encodeURIComponent(String(o.number))}`, kind: 'order' }
  }
  if (m.customer_invoice_id !== null && m.customer_invoice_id !== undefined) {
    const i = (await db.query('select id, number from customer_invoices where id = $1', [m.customer_invoice_id])).rows[0]
    if (i) return { label: 'فاتورة ' + i.number, url: `${origin}/admin/customer-invoices/${i.id}`, kind: 'invoice' }
  }
  return null
}
/** WhatsAppLog::row (ما تحتاجه فقّاعة الإشعار في الصندوق) */
async function noticeRow(m: R, locale: string, origin: string) {
  const failed = m.status === 'failed'
  const sub = await subjectOf(m, origin)
  const event = noticeLabel(locale, m.event_type)
  const label = sub ? (m.order_id !== null && sub.kind === 'order' ? sub.label : tr(locale, 'فاتورة') + ' ' + String(sub.label).replace(/^فاتورة /, '')) : null
  const skip = m.error_code !== null && m.error_code !== undefined && C.SKIP_REASONS[phpTrim(String(m.error_code))] !== undefined ? tr(locale, C.SKIP_REASONS[phpTrim(String(m.error_code))]) : null
  const hasBody = filled(m.body_snapshot)
  return {
    event, status: m.status, status_label: tr(locale, C.STATUS_LABELS[m.status] ?? m.status),
    reason: skip ?? (failed && !isOurs(m.error_code ?? null) ? explain(locale, m.error_code ?? null) : null),
    error: failed ? m.error_message : null, ours: failed ? isOurs(m.error_code ?? null) : null,
    subject: sub ? { label: label!, url: sub.url } : null, subject_kind: sub ? sub.kind : null,
    body: hasBody ? String(m.body_snapshot) : null, summary: hasBody ? null : (label ? `${event} — ${label}` : event),
  }
}
const noticePreview = async (locale: string, m: R) => { const r = await noticeRow(m, locale, ''); return preview(r.body ?? r.summary) }

export async function page(b: R, user: R, qRaw: string, filter: string | null, pageNo: number, locale: string, origin = '') {
  const bid = Number(b.id)
  const q = phpTrim(qRaw.replaceAll('%', ''))
  const digits = q === '' ? '' : numeralsToAscii(q).replace(/\D+/gu, '')
  const customers: number[] = q === '' ? [] : (await db.query('select id from customers where business_id = $1 and deleted_at is null and name ilike $2', [bid, `%${q}%`])).rows.map((r: R) => Number(r.id))
  const unreadOnly = filter === 'unread'
  const args: any[] = [bid]
  const a = (v: any, t = 'text') => (args.push(v), `$${args.length}::${t}`)
  let qCond = ''
  if (q !== '') {
    const parts = [`profile_name ilike ${a('%' + q + '%')}`]
    if (digits !== '') parts.push(`customer_phone ilike ${a('%' + digits + '%')}`)
    if (customers.length) parts.push(`customer_id = any(${a(customers, 'bigint[]')})`)
    qCond = ` and (${parts.join(' or ')})`
  }
  const uid = unreadOnly ? a(user.id, 'bigint') : ''
  const shown = C.SHOWN.map((s) => `'${s}'`).join(',')
  const chats = `select id as chat_id, null::bigint as message_id, coalesce(last_message_at, (select max(n.created_at) from whatsapp_messages n where n.business_id = whatsapp_chats.business_id and n.direction = 'outbound' and n.recipient_phone = whatsapp_chats.customer_phone and n.sender_phone_number_id = whatsapp_chats.phone_number_id and n.status in (${shown}))) as last_at from whatsapp_chats where business_id = $1${qCond}${unreadOnly ? ` and exists (select 1 from whatsapp_chat_messages u where u.chat_id = whatsapp_chats.id and ${unreadPred('u', 'whatsapp_chats.id', uid)})` : ''}`
  let quietQ = ''
  if (q !== '' && !unreadOnly) {
    const parts = ['1 = 0']
    if (digits !== '') parts.push(`m.recipient_phone ilike ${a('%' + digits + '%')}`)
    if (customers.length) parts.push(`m.customer_id = any(${a(customers, 'bigint[]')})`)
    quietQ = ` and (${parts.join(' or ')})`
  }
  const quiet = `select null::bigint as chat_id, max(m.id) as message_id, max(m.created_at) as last_at from whatsapp_messages m where m.business_id = $1 and m.direction = 'outbound' and m.recipient_phone is not null and m.sender_phone_number_id is not null and m.status in (${shown}) and not exists (select 1 from whatsapp_chats c where c.business_id = m.business_id and c.customer_phone = m.recipient_phone and c.phone_number_id = m.sender_phone_number_id)${quietQ} group by m.recipient_phone, m.sender_phone_number_id, m.source_mode`
  const inner = unreadOnly ? chats : `${chats} union all ${quiet}`
  const total = Number((await db.query(`select count(*) c from (${inner}) inbox`, args)).rows[0].c)
  const per = C.INBOX.PER_PAGE
  const last = Math.max(Math.ceil(total / per), 1)
  const rows = (await db.query(`select * from (${inner}) inbox order by case when last_at is null then 1 else 0 end, last_at desc, chat_id desc, message_id desc limit ${per} offset ${(pageNo - 1) * per}`, args)).rows
  const chatIds = rows.map((r: R) => r.chat_id).filter((x: any) => x !== null).map(Number)
  const messageIds = rows.map((r: R) => r.message_id).filter((x: any) => x !== null).map(Number)
  const found = new Map<number, R>((await db.query(`select c.*, (select count(*) from whatsapp_chat_messages m where m.chat_id = c.id and ${unreadPred('m', 'c.id', '$3')}) as unread from whatsapp_chats c where c.business_id = $1 and c.id = any($2::bigint[])`, [bid, chatIds, user.id])).rows.map((c: R) => [Number(c.id), c]))
  const notices = new Map<number, R>((await db.query('select * from whatsapp_messages where business_id = $1 and id = any($2::bigint[])', [bid, messageIds])).rows.map((m: R) => [Number(m.id), m]))
  const custIds = [...found.values(), ...notices.values()].map((x) => x.customer_id).filter((x) => x !== null).map(Number)
  const names = new Map<number, string>((await db.query('select id, name from customers where business_id = $1 and deleted_at is null and id = any($2::bigint[])', [bid, custIds])).rows.map((r: R) => [Number(r.id), r.name]))
  const conns = new Map<number, R>((await db.query('select * from whatsapp_connections where id = any($1::bigint[])', [[...found.values()].map((c) => c.whatsapp_connection_id).filter((x) => x !== null).map(Number)])).rows.map((c: R) => [Number(c.id), c]))
  const base = origin
  const items: R[] = []
  for (const row of rows) {
    const c = row.chat_id !== null ? found.get(Number(row.chat_id)) : undefined
    if (row.chat_id !== null && c) {
      const at = row.last_at ? await db.query(`select ${f('$1::timestamp')} t`, [row.last_at instanceof Date ? row.last_at.toISOString().slice(0, 19).replace('T', ' ') : row.last_at]) : null
      items.push({ id: Number(c.id), key: 'c' + c.id, url: null, name: (c.customer_id !== null ? names.get(Number(c.customer_id)) : undefined) ?? c.profile_name, phone: String(c.customer_phone), at: at ? at.rows[0].t : null, preview: String(c.last_preview ?? ''), direction: c.last_direction, unread: Number(c.unread), source: c.source_mode, line_kind: c.whatsapp_connection_id !== null && conns.get(Number(c.whatsapp_connection_id)) ? kindOf(conns.get(Number(c.whatsapp_connection_id))!) : null })
      continue
    }
    const m = notices.get(Number(row.message_id))
    if (!m) continue
    const at = (await db.query(`select ${f('$1::timestamp')} t`, [m.created_at instanceof Date ? m.created_at.toISOString().slice(0, 19).replace('T', ' ') : m.created_at])).rows[0].t
    items.push({ id: null, key: 'm' + m.id, url: `${base}/admin/whatsapp-inbox/from/${m.id}`, name: (m.customer_id !== null ? names.get(Number(m.customer_id)) : undefined) ?? null, phone: String(m.recipient_phone), at, preview: await noticePreview(locale, m), direction: 'out', unread: 0, source: m.source_mode })
  }
  return { items, total, per, last, pageNo }
}

/** WhatsAppInbox::open — محادثةٌ من رسالةِ إشعارٍ خرجت (firstOrCreate) */
export async function openFromNotice(b: R, messageId: number, locale: string): Promise<R | null> {
  const shown = C.SHOWN.map((s) => `'${s}'`).join(',')
  const m = (await db.query(`select * from whatsapp_messages where business_id = $1 and direction = 'outbound' and recipient_phone is not null and sender_phone_number_id is not null and status in (${shown}) and id = $2`, [b.id, messageId])).rows[0]
  if (!m) return null
  // WhatsAppPhone::normalize: أرقام فقط (بدون + ولا صفر بادئ للمحليّة) — الرقم المخزَّن أصلًا مطبَّع في بيانات الاختبار؛ غيره غير منقول
  const phone = String(m.recipient_phone)
  if (!/^\d{8,15}$/.test(phone)) throw new NotPorted('WhatsAppPhone::normalize of a non-canonical recipient phone')
  const existing = (await db.query('select * from whatsapp_chats where business_id = $1 and phone_number_id = $2 and customer_phone = $3 limit 1', [b.id, String(m.sender_phone_number_id), phone])).rows[0]
  if (existing) return existing
  const customer = m.customer_id ?? (await customerFor(Number(b.id), phone))
  const r = await db.query(`insert into whatsapp_chats (business_id, phone_number_id, customer_phone, whatsapp_connection_id, source_mode, last_preview, last_direction, customer_id, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,'out',$7, date_trunc('second', ${NOW}), date_trunc('second', ${NOW})) on conflict do nothing returning *`, [b.id, String(m.sender_phone_number_id), phone, m.whatsapp_connection_id, m.source_mode, await noticePreview(locale, m), customer])
  return r.rows[0] ?? (await db.query('select * from whatsapp_chats where business_id = $1 and phone_number_id = $2 and customer_phone = $3 limit 1', [b.id, String(m.sender_phone_number_id), phone])).rows[0]
}
/** WhatsAppInbox::customerFor — عميلٌ واحد بالرقم المطبَّع نفسه (آخر 4 أرقام ثمّ تطبيع كامل) */
async function customerFor(bid: number, phone: string): Promise<number | null> {
  const rows = (await db.query("select id, phone from customers where business_id = $1 and deleted_at is null and phone is not null and phone ilike $2", [bid, '%' + [...phone].slice(-4).join('')])).rows
  if (rows.some((r: R) => !/^\d+$/.test(String(r.phone)))) throw new NotPorted('WhatsAppPhone::normalize of customer phones')
  const m = rows.filter((r: R) => String(r.phone) === phone)
  return m.length === 1 ? Number(m[0].id) : null
}

export async function attachmentOf(bid: number, id: number): Promise<R | null> { return (await db.query('select * from whatsapp_chat_attachments where business_id = $1 and id = $2', [bid, id])).rows[0] ?? null }

const baseMime = (m: string | null) => String(m ?? '').split(';')[0].trim().toLowerCase()
export const displayKind = (mediaType: string | null, mime: string | null) => (mediaType === 'sticker' ? 'sticker' : baseMime(mime).startsWith('image/') ? 'image' : baseMime(mime).startsWith('audio/') ? 'audio' : baseMime(mime).startsWith('video/') ? 'video' : 'document')

export async function thread(chat: R, before: number | null, locale: string, origin: string) {
  const cursor = before !== null ? (await db.query('select created_at::text c from whatsapp_chat_messages where chat_id = $1 and id = $2', [chat.id, before])).rows[0]?.c ?? null : null
  const args: any[] = [chat.business_id, chat.id]
  let cond = ''
  if (before !== null) {
    if (cursor === null) { args.push(before); cond = ` and m.id < $${args.length}` }
    else { args.push(cursor, before); cond = ` and (m.created_at < $${args.length - 1} or (m.created_at = $${args.length - 1} and m.id < $${args.length}))` }
  }
  const raw = (await db.query(`select m.*, extract(epoch from m.created_at at time zone '${TZ}')::bigint as ts, ${f('coalesce(m.received_at, m.created_at)')} as at_f, ${f('coalesce(m.received_at, m.created_at)', 'HH24:MI')} as time_f, m.created_at::text as created_txt from whatsapp_chat_messages m where m.business_id = $1 and m.chat_id = $2${cond} order by m.created_at desc, m.id desc limit ${C.INBOX.THREAD_PAGE + 1}`, args)).rows
  const more = raw.length > C.INBOX.THREAD_PAGE
  const rows = raw.slice(0, C.INBOX.THREAD_PAGE)
  const upper = cursor
  const lower = more ? rows[rows.length - 1].created_txt : null
  const wamids = rows.filter((r: R) => r.direction === 'in' && r.wamid).map((r: R) => r.wamid)
  const auto = new Set<string>((await db.query("select wamid from whatsapp_inbound_messages where business_id = $1 and wamid = any($2::text[]) and reply_status = 'sent'", [chat.business_id, wamids])).rows.map((r: R) => r.wamid))
  const atts = (await db.query('select * from whatsapp_chat_attachments where message_id = any($1::bigint[]) order by id', [rows.map((r: R) => r.id)])).rows
  const bubble = (m: R) => ({
    kind: m.direction === 'in' ? 'in' : 'out', key: 'm' + m.id, id: Number(m.id), ts: Number(m.ts), order: 1, at: m.at_f, time: m.time_f, body: m.body, media_type: m.media_type,
    sender: m.direction === 'out' ? m.sender_name : null, status: m.status, status_label: m.direction === 'out' ? tr(locale, C.STATUS_LABELS[m.status] ?? m.status) : null,
    error: m.status === 'failed' ? m.error_message : null, auto_replied: auto.has(String(m.wamid)),
    attachments: atts.filter((a: R) => Number(a.message_id) === Number(m.id)).map((a: R) => ({ id: Number(a.id), name: String(a.name), size: Number(a.size), image: String(a.mime ?? '').startsWith('image/'), kind: displayKind(m.media_type, a.mime), url: `${origin}/admin/whatsapp-inbox/attachments/${a.id}` })),
  })
  // الإشعارات التي خرجت لهذا الرقم (بين حدّي الصفحة)
  const nargs: any[] = [chat.business_id, chat.customer_phone, chat.source_mode === OWN ? chat.phone_number_id : chat.whatsapp_connection_id]
  const shown = C.SHOWN.map((s) => `'${s}'`).join(',')
  let ncond = ''
  if (lower !== null) { nargs.push(lower); ncond += ` and created_at >= $${nargs.length}` }
  if (upper !== null) { nargs.push(upper); ncond += ` and created_at < $${nargs.length}` }
  const nrows = (await db.query(`select n.*, extract(epoch from n.created_at at time zone '${TZ}')::bigint as ts, ${f('n.created_at')} as at_f, ${f('n.created_at', 'HH24:MI')} as time_f from whatsapp_messages n where business_id = $1 and direction = 'outbound' and recipient_phone = $2 and status in (${shown}) and ${chat.source_mode === OWN ? "source_mode = 'business_own' and sender_phone_number_id = $3" : "source_mode = 'abaad_shared' and whatsapp_connection_id = $3"}${ncond} order by id desc limit ${C.INBOX.NOTICES_PER_PAGE}`, nargs)).rows
  const notices: R[] = []
  for (const m of nrows) {
    const r = await noticeRow(m, locale, origin)
    notices.push({ kind: 'notice', key: 'n' + m.id, ts: Number(m.ts), order: 0, id: Number(m.id), at: m.at_f, time: m.time_f, event: r.event, status: r.status, status_label: r.status_label, reason: r.reason, error: r.error, ours: r.ours, subject: r.subject, subject_kind: r.subject_kind, body: r.body, summary: r.summary })
  }
  const items = [...rows.map(bubble), ...notices].sort((a: R, b: R) => a.ts - b.ts || a.order - b.order || a.id - b.id)
  return { messages: items, has_more: more, before: more ? Number(rows[rows.length - 1].id) : null }
}

export async function contact(chat: R, viewer: R, origin: string) {
  const customer = chat.customer_id !== null ? (await db.query('select id, name from customers where business_id = $1 and id = $2 and deleted_at is null', [chat.business_id, chat.customer_id])).rows[0] ?? null : null
  const sees = customer && P.allows(viewer as any, 'orders')
  const orders = sees ? (await db.query('select id, number, total, status from orders where business_id = $1 and customer_id = $2 order by id desc limit 3', [chat.business_id, customer.id])).rows.map((o: R) => ({ number: String(o.number), total: Number(o.total), status: String(o.status), url: `${origin}/admin/orders/${encodeURIComponent(String(o.number))}` })) : []
  const invoices = sees ? (await db.query('select id, number, total, status from customer_invoices where business_id = $1 and customer_id = $2 order by id desc limit 3', [chat.business_id, customer.id])).rows.map((o: R) => ({ number: String(o.number), total: Number(o.total), status: String(o.status), url: `${origin}/admin/customer-invoices/${o.id}` })) : []
  const conn = chat.whatsapp_connection_id !== null ? (await db.query('select phone_number_id, display_phone_number from whatsapp_connections where id = $1', [chat.whatsapp_connection_id])).rows[0] : null
  const ends = chat.last_inbound_at !== null ? (await db.query("select to_char($1::timestamp + interval '24 hours', 'YYYY-MM-DD HH24:MI') t", [chat.last_inbound_at instanceof Date ? chat.last_inbound_at.toISOString().slice(0, 19).replace('T', ' ') : chat.last_inbound_at])).rows[0].t : null
  return {
    id: Number(chat.id), name: customer?.name ?? chat.profile_name, phone: String(chat.customer_phone), profile_name: chat.profile_name,
    customer: customer ? { name: String(customer.name), url: P.allows(viewer as any, 'customers') ? `${origin}/admin/customers/${customer.id}` : null } : null,
    orders, invoices, source: chat.source_mode,
    line_number: conn && String(conn.phone_number_id) === String(chat.phone_number_id) ? conn.display_phone_number : null,
    window_ends_at: ends,
  }
}

/** WhatsAppInbox::check — سببُ المنع (أو null) واسم قالب المتابعة */
export async function check(chat: R, locale: string): Promise<{ reason: string | null; template: string | null }> {
  const b = (await db.query('select * from businesses where id = $1', [chat.business_id])).rows[0] ?? null
  const own = chat.source_mode === OWN
  const no = (reason: string, template: string | null = null) => ({ reason, template })
  if (!(await available(b))) return no(tr(locale, 'صندوق محادثات واتساب غير متاحٍ لهذا المتجر — باقته لا تشمل واتساب أو واتساب مطفأ لحسابه.'))
  if ((await blockReason(b)) !== null) return no(tr(locale, 'واتساب موقوفٌ لهذا المتجر الآن — لا يخرج منه ردّ.'))
  const mode = await effectiveMode(b)
  if (own && mode !== OWN) return no(tr(locale, 'هذه المحادثة على رقم متجرك، والإرسالُ الآن من رقم أبعاد — ولا يُردّ عليها من رقمٍ آخر.'))
  if (!own && mode !== SHARED) return no(tr(locale, 'هذه المحادثة على رقم أبعاد المشترك، والإرسالُ الآن من رقم متجرك — ولا يُردّ عليها من رقمٍ آخر.'))
  const chatLine = own && chat.whatsapp_connection_id !== null ? (await allForBusiness(Number(b.id))).find((c) => Number(c.id) === Number(chat.whatsapp_connection_id)) ?? null : null
  const lineC = chatLine !== null ? await resolveConnection(b, chatLine) : await resolve(b)
  if (lineC === null) {
    const connection = own ? (chatLine ?? (await forBusiness(Number(b.id)))) : await platformConn()
    const expired = connection?.token_expires_at != null && new Date(String(connection.token_expires_at).replace(' ', 'T') + 'Z').getTime() < Date.now()
    return no(own && expired ? tr(locale, 'انتهت صلاحية ربط رقم متجرك لدى ميتا — أعد الربط من «التطبيقات التكاملية ‹ واتساب». ولا يُرسَل الردّ من رقمٍ آخر.') : own ? tr(locale, 'رقم متجرك غير مربوطٍ الآن — ولا يُرسَل الردّ من رقمٍ آخر.') : tr(locale, 'رقم أبعاد المشترك متوقّفٌ الآن — ولا يُرسَل الردّ من رقمٍ آخر.'))
  }
  if (String(lineC.phone_number_id) !== String(chat.phone_number_id)) return no(tr(locale, 'هذه المحادثة على رقمٍ لم يعد مربوطًا — تُقرأ ولا يُردّ عليها من الرقم الجديد.'))
  if (!(await windowOpenDb(chat))) {
    const tpl = own ? (await db.query("select template_name from whatsapp_template_mappings where scope_type = 'business' and business_id = $1 and event_type = $2 and enabled = true and meta_status = $3 order by id limit 1", [chat.business_id, C.INBOX.FOLLOW_UP_EVENT, C.APPROVED])).rows[0] ?? null : null
    const h = C.INBOX.WINDOW_HOURS
    return no(tpl ? sub(tr(locale, 'نافذة الردّ مغلقة — مرّت أكثر من :h ساعة على آخر رسالةٍ من العميل. لا يخرج نصٌّ حرّ؛ أرسل قالب المتابعة المعتمَد ليردّ العميل فتُفتح النافذة.'), { h })
      : own ? sub(tr(locale, 'نافذة الردّ مغلقة — مرّت أكثر من :h ساعة على آخر رسالةٍ من العميل. لا يخرج بعدها إلّا قالبٌ معتمَد، ولا قالبَ متابعةٍ معتمَدٌ لرقم متجرك بعد (:name).'), { h, name: 'abaad_inbox_followup' })
        : sub(tr(locale, 'نافذة الردّ مغلقة — مرّت أكثر من :h ساعة على آخر رسالةٍ من العميل. ومن رقم أبعاد المشترك لا يخرج بعدها إلّا إشعاراتُ الطلبات.'), { h }), tpl ? String(tpl.template_name) : null)
  }
  return { reason: null, template: null }
}
const windowOpenDb = async (chat: R) => chat.last_inbound_at !== null && Boolean((await db.query(`select ($1::timestamp > ${NOW} - interval '${C.INBOX.WINDOW_HOURS} hours') ok`, [chat.last_inbound_at instanceof Date ? chat.last_inbound_at.toISOString().slice(0, 19).replace('T', ' ') : chat.last_inbound_at])).rows[0].ok)

export const canReply = (user: R, _b: R | null, avail: boolean) => avail && user.business_id !== null && P.may(user as any, K.INBOX_VIEW) && P.may(user as any, K.INBOX_REPLY)
export const guidedOrdersAllowed = (bid: number) => C.GUIDED_ORDERS_BUSINESSES.includes(bid)
