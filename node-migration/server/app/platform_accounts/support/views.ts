/** C12 — ما تعرضه الصفحات: DocumentController::row · قوائمُ المنصّة (SelfSignupsList، PlatformInvoicesList، InMemory) */
import { platformCurrency } from '../../t12/shared.js'
import { scalarOf, type Ent } from '../../t12/query.js'
import { strOf } from '../../t12/businesses.js'
import { money as moneyText } from '../../t5/product_view.js'
import { phpInt, resolvePage } from '../../t5/php.js'
import { K } from '../constants.js'
import { json, now, num, parse, routeUrl, truthy, type P, type Row } from './ctx.js'
import * as Docs from './documents.js'
const DOC = K.PlatformDocument
const nullable = (v: any): number | null => (v === null || v === undefined ? null : num(v))
const day = (v: any): string | null => (v === null || v === undefined ? null : String(v).slice(0, 10)), minute = (v: any): string | null => (v === null || v === undefined ? null : String(v).slice(0, 16))
const today = () => now().toFormat('yyyy-MM-dd')
export const PAID = 'مدفوعة', UNPAID = 'غير مدفوعة'
const BLOCKED = "('معطل', 'معطّل')"
export const REAL = 'b.is_demo = false', HAS_PAID = `exists (select 1 from invoices i where i.business_id = b.id and i.status = '${PAID}')`
export const live = () => `${REAL} and b.status not in ${BLOCKED} and (b.ends_at is null or b.ends_at >= '${today()}')`
/** Demo::money بعملة المنصّة */
export async function money(x: P): Promise<(v: number) => string> { const cur = await platformCurrency(); return (v) => moneyText(x.locale, cur as any, v) }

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

// ───── القوائم ─────
export const term = (bag: Ent[]): string => (strOf(bag, 'q') ?? '').replaceAll('%', '').trim()
export const pageOf = (bag: Ent[]): number => { const v = scalarOf(bag, 'page'); return resolvePage(v === 'array' || v === null ? undefined : v) }
const only = (bag: Ent[], key: string, list: readonly string[]): string | null => { const v = scalarOf(bag, key); return v !== null && list.includes(v) ? v : null }
export const intOf = (bag: Ent[], key: string): number => { const v = scalarOf(bag, key); return v === 'array' ? 1 : v === null ? 0 : phpInt(v) }
const dirOf = (bag: Ent[]): 'asc' | 'desc' => (scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc')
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

export { day, minute, nullable, today }
