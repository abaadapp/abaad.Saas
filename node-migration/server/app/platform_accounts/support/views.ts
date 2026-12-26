/** C12 — ما تعرضه الصفحات: AddonViews · DocumentController::row/forCompany · SignupFile::forBusiness · قوائمُ المنصّة (SelfSignupsList، PlatformInvoicesList، InMemory) */
import { platformCurrency } from '../../t12/shared.js'
import { logoUrl } from '../../t12/dashboard.js'
import { buildQuery, scalarOf, type Ent } from '../../t12/query.js'
import { strOf } from '../../t12/businesses.js'
import { money as moneyText } from '../../t5/product_view.js'
import { phpInt, resolvePage } from '../../t5/php.js'
import { K } from '../constants.js'
import { modeFor, offeredTo } from './addon_orders.js'
import { DomainException, int, json, now, num, parse, routeUrl, truthy, type P, type Row } from './ctx.js'
import * as Docs from './documents.js'
import { round3 } from './money.js'
import { NUMERIC } from './quote.js'
import { blockers, checks, counted, enabled, planPriceFor, policyOf, isAddons, shopOf, unitPrice } from './pricing.js'
import { attachments, requestView } from './signup.js'
const C = K.Catalog, PP = K.PricingPolicy, B = K.Billing, DOC = K.PlatformDocument
const nullable = (v: any): number | null => (v === null || v === undefined ? null : num(v))
const day = (v: any): string | null => (v === null || v === undefined ? null : String(v).slice(0, 10)), minute = (v: any): string | null => (v === null || v === undefined ? null : String(v).slice(0, 16))
const today = () => now().toFormat('yyyy-MM-dd')
export const PAID = 'مدفوعة', UNPAID = 'غير مدفوعة'
const BLOCKED = "('معطل', 'معطّل')"
export const REAL = 'b.is_demo = false', HAS_PAID = `exists (select 1 from invoices i where i.business_id = b.id and i.status = '${PAID}')`
export const live = () => `${REAL} and b.status not in ${BLOCKED} and (b.ends_at is null or b.ends_at >= '${today()}')`
/** Demo::money بعملة المنصّة */
export async function money(x: P): Promise<(v: number) => string> { const cur = await platformCurrency(); return (v) => moneyText(x.locale, cur as any, v) }
/** سعرٌ أو null حيث يرمي PricingPolicy سببًا */
export async function quiet<T>(work: () => Promise<T>): Promise<T | null> { try { return await work() } catch (e) { if (e instanceof DomainException) return null; throw e } }
export const cyclePrices = async (of: (cycle: string) => Promise<number>) => ({ monthly: await of('monthly'), semiannual: await of('semiannual'), yearly: await of('yearly') })
const unitPrices = (a: Row) => ({ monthly: unitPrice(a, 'monthly'), semiannual: unitPrice(a, 'semiannual'), yearly: unitPrice(a, 'yearly') })

// ───── AddonViews ─────
const ACTIVE = `cancelled_at is null and starts_at <= $1 and (ends_at is null or ends_at >= $1)`
export async function addonCatalog(x: P) {
  const subscribers = new Map((await x.q(`select subscription_addon_id id, count(distinct business_id) n from business_addons where ${ACTIVE} group by subscription_addon_id`, [today()])).map((r) => [Number(r.id), Number(r.n)]))
  const modes = await x.q('select subscription_addon_id, plan_id, mode from subscription_addon_plans')
  return (await x.q('select * from subscription_addons order by sort asc, id asc')).map((a) => {
    const plans = modes.filter((m) => Number(m.subscription_addon_id) === Number(a.id))
    return {
      id: a.id, code: a.code, name: a.name, name_en: a.name_en, description: a.description, description_en: a.description_en, capability: a.capability, pricing: a.pricing, unit: a.unit,
      monthly_price: nullable(a.monthly_price), semiannual_price: a.monthly_price === null ? null : round3(num(a.monthly_price) * 6), yearly_price: nullable(a.yearly_price), for_sale: Boolean(a.for_sale), for_new_merchants: Boolean(a.for_new_merchants), sort: Number(a.sort),
      plans: plans.length ? Object.fromEntries(plans.map((m) => [String(m.plan_id), m.mode])) : [], subscribers: subscribers.get(Number(a.id)) ?? 0,
    }
  })
}
const cycles = (monthly: number, yearly: number) => ({ monthly, semiannual: round3(monthly * 6), yearly })
export async function addonPlans(x: P) {
  const prices = new Map((await x.q('select * from plan_policy_prices where policy = $1', [PP.ADDONS])).map((r) => [Number(r.plan_id), r])), used = await x.q('select plan_id, pricing_policy, count(*) n from businesses where plan_id is not null group by plan_id, pricing_policy')
  const count = (plan: Row, policy: string) => Number(used.find((u) => Number(u.plan_id) === Number(plan.id) && u.pricing_policy === policy)?.n ?? 0)
  return (await x.q('select * from plans order by id asc')).map((p) => {
    const own = prices.get(Number(p.id))
    return { id: p.id, name: p.name, code: p.code, legacy: cycles(num(p.monthly_price), num(p.yearly_price)), addons: own ? cycles(num(own.monthly_price), num(own.yearly_price)) : null, capabilities_set: json(p.capabilities) !== null, businesses: { legacy: count(p, PP.LEGACY), addons: count(p, PP.ADDONS) } }
  })
}
const ORDERS = `select o.*, a.name as addon_name, i.number as invoice_number, i.status as invoice_status, b.name as business_name from addon_orders o left join subscription_addons a on a.id = o.subscription_addon_id left join invoices i on i.id = o.invoice_id left join businesses b on b.id = o.business_id`
const orderRow = (o: Row) => ({
  id: o.id, addon: { id: o.subscription_addon_id, name: o.addon_name, pricing: o.pricing }, kind: o.kind, cycle: o.cycle, quantity: Number(o.quantity), unit_price: nullable(o.unit_price), amount: nullable(o.amount), status: o.status,
  invoice: o.invoice_number !== null ? { id: o.invoice_id, number: o.invoice_number, paid: o.invoice_status === B.PAID } : null, requested_by: o.requested_by_name, created_at: day(o.created_at),
})
const HELD = `select e.*, a.name as addon_name, a.code as addon_code, b.name as business_name from business_addons e left join subscription_addons a on a.id = e.subscription_addon_id left join businesses b on b.id = e.business_id`
const entitlementRow = (e: Row) => ({
  id: e.id, addon: { id: e.subscription_addon_id, name: e.addon_name, code: e.addon_code }, quantity: Number(e.quantity), source: e.source, cycle: e.cycle, unit_price: num(e.unit_price), starts_at: day(e.starts_at), ends_at: day(e.ends_at), renews: Boolean(e.renews),
  cancelled_at: day(e.cancelled_at), active: e.cancelled_at === null && (e.starts_at === null || day(e.starts_at)! <= today()) && (e.ends_at === null || day(e.ends_at)! >= today()),
})
const of = (r: Row) => ({ business: { id: r.business_id, name: r.business_name } })
export const openOrders = async (x: P) => (await x.q(`${ORDERS} where o.status = any($1) order by o.id asc limit 200`, [K.AddonOrders.OPEN])).map((o) => ({ ...orderRow(o), ...of(o) }))
export const subscribers = async (x: P) => (await x.q(`${HELD} where e.${ACTIVE.replaceAll(' and starts_at', ' and e.starts_at').replaceAll('ends_at', 'e.ends_at')} order by e.ends_at asc, e.id asc limit 500`, [today()])).map((e) => ({ ...entitlementRow(e), ...of(e) }))
export async function launch(x: P) {
  const list = await checks(x), count = async (policy: string) => Number(await x.value('select count(*) from businesses where pricing_policy = $1', [policy]))
  return { enabled: await enabled(x), checks: list, blockers: await blockers(x, list), counts: { legacy: await count(PP.LEGACY), addons: await count(PP.ADDONS) } }
}
/** AddonViews::forBusiness */
export async function addonsOf(x: P, b: Row) {
  const shop = await shopOf(x, b.id), orderable = []
  if (isAddons(b) && truthy(b.plan_id)) for (const a of await x.q('select * from subscription_addons where for_sale = true order by sort asc')) {
    if ((await modeFor(x, b, a)) === C.ELIGIBLE && offeredTo(shop, a)) orderable.push({ id: a.id, name: a.name, pricing: a.pricing, counted: counted(a.unit), prices: a.pricing === C.PAID ? unitPrices(a) : null })
  }
  return {
    policy: policyOf(b), entitlements: (await x.q(`${HELD} where e.business_id = $1 order by e.id desc limit 100`, [b.id])).map((e) => ({ ...entitlementRow(e), reason: e.reason })), orders: (await x.q(`${ORDERS} where o.business_id = $1 order by o.id desc limit 50`, [b.id])).map(orderRow),
    grantable: (await x.q('select id, name, unit from subscription_addons order by sort asc')).map((a) => ({ id: a.id, name: a.name, counted: counted(a.unit) })), orderable,
  }
}
/** NewMerchantSubscription::options */
export async function subscriptionOptions(x: P, policy: string, trialDays: number) {
  const probe = { pricing_policy: policy, plan_id: null } as Row
  const addons = policy === PP.ADDONS ? await x.q('select * from subscription_addons where for_sale = true and for_new_merchants = true and (capability is null or capability <> $1) order by sort asc', [C.OWN_NUMBER]) : []
  const modes = addons.length ? await x.q('select subscription_addon_id, plan_id, mode from subscription_addon_plans') : [], plans = []
  for (const p of await x.q('select * from plans order by monthly_price asc')) {
    const having = (mode: string) => addons.filter((a) => modes.some((m) => Number(m.subscription_addon_id) === Number(a.id) && Number(m.plan_id) === Number(p.id) && m.mode === mode))
    plans.push({
      id: p.id, name: p.name, prices: await quiet(() => cyclePrices((c) => planPriceFor(x, probe, p, c))), included: having(C.INCLUDED).map((a) => ({ id: a.id, name: a.name })),
      eligible: having(C.ELIGIBLE).map((a) => ({ id: a.id, name: a.name, pricing: a.pricing, counted: counted(a.unit), prices: a.pricing === C.PAID ? unitPrices(a) : null })),
    })
  }
  return { policy, trial_days: trialDays, basic_plan_id: await x.value(`select id from plans where code = 'basic' limit 1`), cycles: [{ value: 'monthly', label: 'شهري' }, { value: 'semiannual', label: 'نصف سنوي' }, { value: 'yearly', label: 'سنوي' }], plans }
}

// ───── المستندات ─────
export const DOCS = 'select d.*, b.name as business_name from platform_documents d left join businesses b on b.id = d.client_business_id'
export function documentRow(d: Row) {
  const state = Docs.stateOf(d), client = json(d.client) ?? {}, plan = json(d.plan)
  return {
    id: d.id, url: routeUrl('super-admin.documents.show', { id: d.id }), pdf_url: routeUrl('super-admin.documents.pdf', { id: d.id }), number: d.number, issued_on: parse(d.created_at).toFormat('yyyy/MM/dd'), title: d.title, service: d.service,
    client_name: client.name ?? null, client_biz: client.biz ?? null, business: truthy(d.client_business_id) ? { id: d.client_business_id, name: d.business_name } : null, plan_name: plan?.name ?? null, cycle_label: plan?.cycle_label ?? null,
    value: plan ? plan.price : d.amount === null ? null : num(d.amount).toFixed(3), value_unit: plan?.unit ?? null, renewal: d.renews_document_id !== null, shared: truthy(d.shared_via) ? (DOC.SHARED[d.shared_via] ?? d.shared_via) : null, shared_at: d.shared_at ? Docs.dateOf(d.shared_at) : null,
    state, state_label: DOC.LABELS[state] ?? state, created_at: Docs.dateOf(d.created_at), expires_at: Docs.dateOf(d.expires_at), signed_at: Docs.dateOf(d.signed_at),
  }
}
export const documentsOf = async (x: P, id: number) => ({
  rows: (await x.q(`${DOCS} where d.client_business_id = $1 order by d.id desc limit 50`, [id])).map(documentRow), count: Number(await x.value('select count(*) from platform_documents where client_business_id = $1', [id])),
  new_url: routeUrl('super-admin.documents.index', {}, { business: id, new: 1 }), all_url: routeUrl('super-admin.documents.index', {}, { business: id }), addendum_url: routeUrl('super-admin.businesses.addendum', { business: id }),
})
/** SignupFile::forBusiness */
export async function signupFile(x: P, b: Row) {
  const request = await x.one('select * from signup_requests where business_id = $1 limit 1', [b.id]), subs = new Map((await x.q('select * from subscriptions where business_id = $1 and invoice_id is not null', [b.id])).map((s) => [Number(s.invoice_id), s]))
  const invoices = []
  for (const i of await x.q('select * from invoices where business_id = $1 order by id desc limit 200', [b.id])) {
    const doc = truthy(i.signup_document_id) ? await x.find('signup_request_documents', i.signup_document_id) : null, sub = subs.get(Number(i.id))
    invoices.push({
      id: i.id, number: i.number, amount: num(i.amount), status: i.status, kind: i.kind, note: i.note, date: day(i.issued_at), paid_at: i.status === B.PAID ? day(i.updated_at) : null, cycle: sub?.cycle ?? null,
      period: sub?.starts_at ? day(sub.starts_at) + ' → ' + (day(sub.ends_at) ?? '') : null, free: sub?.payment_status === 'بلا مقابل', document: doc ? { id: doc.id, number: doc.number, revision: doc.revision } : null, pdf: routeUrl('super-admin.invoices.pdf', { number: i.number }),
    })
  }
  const payments: Row[] = []
  if (request?.paid_at) {
    const current = await x.value('select number from signup_request_documents where signup_request_id = $1 and is_current = true order by revision desc limit 1', [request.id])
    payments.push({ date: day(request.paid_at), amount: num(request.paid_amount), method: request.payment_method, reference: request.payment_reference, for: x.__('طلب التسجيل') + ' ' + (current ?? ''), overpaid: nullable(request.overpaid_amount), settlement: request.settlement_status !== 'none' ? request.settlement_status : null })
  }
  for (const i of invoices) if (i.status === B.PAID && i.amount > 0 && !(i.document && request?.paid_at)) payments.push({ date: i.paid_at, amount: i.amount, method: null, reference: null, for: i.number, overpaid: null, settlement: null })
  const activity = await x.q(`select * from activity_logs where (business_id = $1 or (business_id is null and subject_id = $1 and (subject_type is null or subject_type = 'business')) or (subject_type = 'signup_request' and subject_id = $2)) order by id desc limit 100`, [b.id, request?.id ?? null])
  return { request: request ? await requestView(x, request) : null, invoices, payments, attachments: await attachments(x, 'business_id', b.id), activity: activity.map((a) => ({ id: a.id, action: a.action, text: a.description, by: a.user_name, at: minute(a.created_at) })) }
}

// ───── القوائم ─────
export const term = (bag: Ent[]): string => (strOf(bag, 'q') ?? '').replaceAll('%', '').trim()
export const pageOf = (bag: Ent[]): number => { const v = scalarOf(bag, 'page'); return resolvePage(v === 'array' || v === null ? undefined : v) }
export const only = (bag: Ent[], key: string, list: readonly string[]): string | null => { const v = scalarOf(bag, key); return v !== null && list.includes(v) ? v : null }
export const intOf = (bag: Ent[], key: string): number => { const v = scalarOf(bag, key); return v === 'array' ? 1 : v === null ? 0 : phpInt(v) }
export const dirOf = (bag: Ent[]): 'asc' | 'desc' => (scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc')
/** LengthAwarePaginator::toArray — بنافذة UrlWindow (ثلاثُ صفحاتٍ على كلّ جانب)؛ ولا ملفَّ pagination عربيًّا فالعنوانان إنجليزيّان في اللغتين */
export function paginator(data: any[], total: number, perPage: number, page: number, path: string, bag: Ent[]) {
  const last = Math.max(Math.ceil(total / perPage), 1), base = buildQuery(bag, null, ['page']), url = (p: number) => path + '?' + (base ? base + '&' : '') + 'page=' + p, prev = page > 1 ? url(page - 1) : null, next = page < last ? url(page + 1) : null
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i), side = 3, near = side + 4
  const window: (number | null)[] = last < side * 2 + 8 ? range(1, last) : page <= near ? [...range(1, near + side), null, last - 1, last] : page > last - near ? [1, 2, null, ...range(last - (near + side - 1), last)] : [1, 2, null, ...range(page - side, page + side), null, last - 1, last]
  const first = data.length ? (page - 1) * perPage + 1 : null
  return {
    current_page: page, data, first_page_url: url(1), from: first, last_page: last, last_page_url: url(last),
    links: [{ url: prev, label: '&laquo; Previous', page: page > 1 ? page - 1 : null, active: false }, ...window.map((p) => (p === null ? { url: null, label: '...', active: false } : { url: url(p), label: String(p), page: p, active: p === page })), { url: next, label: 'Next &raquo;', page: page < last ? page + 1 : null, active: false }],
    next_page_url: next, path, per_page: perPage, prev_page_url: prev, to: first === null ? null : first + data.length - 1, total,
  }
}
/** SelfSignupsList::query + rows */
export async function selfSignups(x: P, bag: Ent[], perPage: number, page: number) {
  const params: any[] = [], where = [REAL, `b.registration_source = 'self_signup'`], q = term(bag), state = only(bag, 'state', K.SelfSignupsList.STATES), owner = (c: string) => `(select u.${c} from users u where u.business_id = b.id and u.deleted_at is null and u.role = 'admin' order by u.id limit 1)`
  if (truthy(q)) { params.push(`%${q}%`); where.push(`(${['name', 'owner_name', 'email', 'phone'].map((c) => `b.${c} ilike $1`).join(' or ')} or exists (select 1 from users u where u.business_id = b.id and u.deleted_at is null and u.role = 'admin' and u.email ilike $1))`) }
  if (state === K.SelfSignupsList.TRIALING) where.push(`${live()} and not ${HAS_PAID}`)
  if (state === K.SelfSignupsList.SUBSCRIBED) where.push(`${live()} and ${HAS_PAID}`)
  if (state === K.SelfSignupsList.EXPIRED) where.push(`b.ends_at < '${today()}' and not ${HAS_PAID}`)
  const total = Number(await x.value(`select count(*) from businesses b where ${where.join(' and ')}`, params)), sold = `from orders o where o.business_id = b.id and o.is_held = false and o.status <> 'ملغي'`
  const rows = await x.q(`select b.*, p.name as plan_name, ${owner('email')} as owner_email, ${owner('last_login_at')} as owner_last_login, (select s.value from settings s where s.business_id = b.id and s.key = 'team_size' limit 1) as team_size, (select min(o.ordered_at) ${sold}) as first_sale, (select max(o.ordered_at) ${sold}) as last_sale,
    (select count(*) from products t where t.business_id = b.id and t.deleted_at is null) as products_count, ${HAS_PAID} as paid, (${live()}) as is_live from businesses b left join plans p on p.id = b.plan_id where ${where.join(' and ')} order by b.created_at desc, b.id desc limit ${perPage} offset ${(page - 1) * perPage}`, params)
  return {
    total, q, state, rows: rows.map((b) => ({
      id: b.id, name: b.name, owner: b.owner_name, type: b.type, phone: b.phone, contactEmail: b.email, loginEmail: b.owner_email, teamSize: b.team_size, address: b.address, city: b.city, registeredAt: minute(b.created_at), plan: b.plan_name, trialStarts: day(b.starts_at), trialEnds: day(b.ends_at),
      daysLeft: b.ends_at === null ? null : Math.round(parse(b.ends_at).startOf('day').diff(now().startOf('day'), 'days').days), state: b.is_live && b.paid ? 'subscribed' : b.is_live ? 'trialing' : !b.paid && b.ends_at !== null && day(b.ends_at)! < today() ? 'expired' : null, status: b.status,
      setupConfirmedAt: minute(b.identity_confirmed_at), lastLogin: minute(b.owner_last_login), products: Number(b.products_count), firstSale: day(b.first_sale), lastSale: day(b.last_sale),
    })),
  }
}
/** PlatformInvoicesList::rows — بحثٌ وفرزٌ في الذاكرة كما في InMemory */
export async function invoiceRows(x: P, bag: Ent[]) {
  const L = K.PlatformInvoicesList, all = (await x.q('select i.*, b.name as business_name, p.name as plan_name from invoices i left join businesses b on b.id = i.business_id left join plans p on p.id = i.plan_id order by i.id desc')).map((i) => ({
    id: i.id, number: i.number, business: i.business_name ?? '—', plan: i.plan_name ?? (truthy(i.note) ? i.note : '—'), amount: num(i.amount), date: day(i.issued_at) ?? '—', status: i.status }))
  const q = term(bag), needle = q.toLowerCase(), asked = strOf(bag, 'status') ?? '', status = L.STATUSES.includes(asked) ? asked : null, sort = strOf(bag, 'sort') ?? '', dir = dirOf(bag), sign = dir === 'asc' ? 1 : -1, collator = new Intl.Collator('ar')
  const rows = all.filter((i) => (needle === '' || (i.number + ' ' + i.business).toLowerCase().includes(needle)) && (status === null || i.status === status))
  if (L.SORTS.includes(sort)) rows.sort((a: Row, b: Row) => sign * (typeof a[sort] === 'number' ? Math.sign(a[sort] - b[sort]) : collator.compare(a[sort], b[sort])))
  return { rows, q, status, sort: only(bag, 'sort', L.SORTS), dir }
}

// ───── الشركة ─────
/** Demo::business + businessRow */
export async function businessCard(x: P, id: any): Promise<{ row: Row; card: Row } | null> {
  const b = NUMERIC.test(String(id)) ? await x.find('businesses', int(id)) : null
  if (!b) return null
  const plan = await x.find('plans', b.plan_id)
  return { row: b, card: { id: b.id, name: b.name, name_en: b.name_en, type: b.type, owner: b.owner_name, phone: b.phone, email: b.email, plan: plan?.name ?? '—', status: b.status, registered: day(b.starts_at) ?? '—', branches: b.branches_count, logo: logoUrl(b.logo), city: b.city, country: b.country } }
}
export { day, minute, nullable, today }
