/** C12 — صفحاتُ القراءة: PageController (الشركات والاشتراكات) · AddonController@index · SelfSignupController · SignupRequestController (القائمة والمعالج) · DocumentController · DocumentTemplateController */
import type { HttpContext } from '@adonisjs/core/http'
import { planOptions, CITIES } from '../../t12/business_options.js'
import { NotPortedData } from '../../t12/panel_props.js'
import { BUSINESS_TYPES, purgeEnabled, STATUSES, strOf } from '../../t12/businesses.js'
import { grantAsked, subscriptions } from '../../t12/dashboard.js'
import { paginateBag, queryBag } from '../../t12/shared.js'
import { scalarOf, type Ent } from '../../t12/query.js'
import { K } from '../constants.js'
import { platform, type Handler, type Reply } from '../http.js'
import { recoveryOpen } from '../../settings/password_policy.js'
import { limitCap, limitUsed, type LimitKey } from '../../settings/business.js'
import { googleView } from '../support/connections.js'
import { round3 } from '../support/money.js'
import * as Agreements from '../support/agreements.js'
import { trialDays, ownerOf } from '../support/companies.js'
import { intId, json, NotFound, num, parse, routeUrl, stamp, str, truthy, type P, type Row } from '../support/ctx.js'
import { provider } from '../support/design.js'
import * as Docs from '../support/documents.js'
import * as Editor from '../support/editor.js'
import * as Forms from '../support/forms.js'
import * as Html from '../support/html.js'
import { capabilityOptions, counted, forNewMerchant, planPriceFor, shopOf, unitPrice } from '../support/pricing.js'
import { pendingRenewal, price } from '../support/billing.js'
import * as Purge from '../support/purge.js'
import * as Signup from '../support/signup.js'
import * as Templates from '../support/templates.js'
import { templateHtml } from '../support/archive.js'
import * as V from '../support/views.js'
import { whatsappView } from '../support/whatsapp.js'
const C = K.Catalog, DOC = K.PlatformDocument, PF = K.PlanFeatures, B = K.Billing
const NO_CACHE = { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow' }

export const bagOf = (ctx: HttpContext): Ent[] => { const b = queryBag(ctx); if (b === null) throw new NotPortedData('query string with unbalanced brackets'); return b }
const here = (ctx: HttpContext) => ctx.request.completeUrl(false)
/** صفحةٌ بعملة المنصّة (page()) أو بلا عملةٍ (Inertia::render) */
const page = (ctx: HttpContext, name: string, build: (x: P, bag: Ent[], session: Row) => Promise<Row>, currency = true) =>
  platform(ctx, (async (x, _r, c, session) => ({ page: name, props: await build(x, bagOf(c), session), ...(currency ? {} : { currency: false }) }) as Reply) as Handler)
const stat = (x: P, label: string, value: string, icon: string, color: string) => ({ label: x.__(label), value, icon, color })

export async function businessOptions(x: P) {
  const sectors = (await x.q('select id, name, name_en, icon from sectors where active = true order by sort asc, id asc'))
  return { types: BUSINESS_TYPES, cities: CITIES, statuses: STATUSES, plans: await planOptions(), sectors, subscription: await V.subscriptionOptions(x, await forNewMerchant(x), await trialDays(x)) }
}
const sectorAsked = (options: { sectors: Row[] }, bag: Ent[]) => options.sectors.find((s) => Number(s.id) === V.intOf(bag, 'sector'))?.id ?? null

async function subscriptionStats(x: P) {
  const n = async (where: string) => Number(await x.value(`select count(*) from businesses b where ${where}`)), live = V.live(), subscribed = `${live} and ${V.HAS_PAID}`
  const monthly = num(await x.value(`select sum(amount) from subscriptions where business_id in (select b.id from businesses b where ${subscribed}) and id in (select max(id) from subscriptions where status not in ('${B.SUB_PENDING}', '${B.SUB_CANCELLED}') group by business_id)`))
  return { active: await n(subscribed), trialing: await n(`${live} and not ${V.HAS_PAID}`), expired: (await n(V.REAL)) - (await n(live)), monthly }
}
const templateRow = (x: P, t: Row) => ({ id: t.id, problems: Templates.problems(x, t), version: t.version, hash: Templates.contentHash(t), preview_url: routeUrl('super-admin.documents.templates.preview', { id: t.id }), preview_pdf_url: routeUrl('super-admin.documents.templates.preview-pdf', { id: t.id }) })
const versionRow = (v: Row) => ({ version: v.version, hash: String(v.content_hash).slice(0, 12), saved_at: Docs.dateOf(v.created_at), saved_by: v.saved_by_name })
const DOCUMENTS = 'select * from platform_document_templates where service_code is null order by id asc'

export default class PagesController {
  // ───── الشركات ─────
  createBusiness(ctx: HttpContext) {
    return page(ctx, 'Platform/Businesses/Create', async (x, bag) => { const options = await businessOptions(x); return { options, sectorId: sectorAsked(options, bag) ?? (options.sectors.length === 1 ? options.sectors[0].id : null) } })
  }
  showBusiness(ctx: HttpContext) {
    return page(ctx, 'Platform/Businesses/Show', async (x) => {
      const found = await V.businessCard(x, ctx.params.id)
      if (!found) throw new NotFound('')
      const { row: b, card } = found, id = Number(b.id), owner = await ownerOf(x, id), money = await V.money(x), shop = (await shopOf(x, id))!, count = async (sql: string) => Number(await x.value(`select count(*) from ${sql}`, [id])), SOLD = `orders where business_id = $1 and is_held = false and status <> 'ملغي'`, STAFF = `users where business_id = $1 and role <> 'super_admin' and deleted_at is null`
      const orders = await count(SOLD), sales = num(await x.value(`select sum(total) from ${SOLD}`, [id])), staff = new Map((await x.q(`select branch, count(*) c from ${STAFF} and branch is not null group by branch`, [id])).map((r) => [r.branch, Number(r.c)])), purge = purgeEnabled()
      const pending = await pendingRenewal(x, id), invoice = pending ? await x.find('invoices', pending.invoice_id) : null, upgrades = [], usage = [], current = (cycle: string) => V.quiet(() => price(x, b, cycle))
      for (const p of await x.q('select * from plans where id <> $1 and sector_id is not distinct from $2 order by monthly_price asc', [Number(b.plan_id ?? 0), b.sector_id])) upgrades.push({ id: p.id, name: p.name, prices: await V.quiet(() => V.cyclePrices((c) => planPriceFor(x, b, p, c))) })
      for (const [key, meta] of Object.entries(K.PlanLimits.LIMITS as Record<string, Row>)) usage.push({ key, label: x.__(meta.label), used: await limitUsed(x.plain, id, key as LimitKey), cap: limitCap(shop, key as LimitKey) })
      return {
        business: { ...card, tier: b.tier, owner_email: owner?.email ?? null }, subscription: (await subscriptions()).find((s) => s.business_id === id && ![B.SUB_PENDING, B.SUB_CANCELLED].includes(s.status)) ?? null,
        purge, purgeRun: purge ? await x.one('select status, stage, error from business_purges where business_id = $1 limit 1', [id]) : null,
        stats: [stat(x, 'الفروع', str(b.branches_count), 'git-branch', 'primary'), stat(x, 'الموظفون', String(await count(STAFF)), 'users', 'info'), stat(x, 'المنتجات', String(await count('products where business_id = $1 and deleted_at is null')), 'package', 'secondary'), stat(x, 'الطلبات', String(orders), 'shopping-bag', 'success')],
        overview: { sales: money(sales), orders, average: money(orders > 0 ? round3(sales / orders) : 0) },
        branches: (await x.q('select * from branches where business_id = $1 and deleted_at is null order by id asc', [id])).map((r) => ({ id: r.id, name: r.name, phone: r.phone, address: r.address, employees: staff.get(r.name) ?? 0 })),
        orders: (await x.q(`select o.*, (select count(*) from order_items i where i.order_id = o.id) as items_count from ${SOLD.replace('orders where', 'orders o where')} order by o.ordered_at desc limit 8`, [id])).map((o) => ({
          id: o.number, customer: str(o.customer_name) === '' || o.customer_name === 'عميل نقدي' ? x.__('عميل نقدي') : o.customer_name, items_count: Number(o.items_count), total: num(o.total), payment: o.payment_method, status: o.status, date: V.minute(o.ordered_at) ?? '—' })),
        usage, addons: await V.addonsOf(x, b),
        renewal: {
          monthly: await current('monthly'), semiannual: await current('semiannual'), yearly: await current('yearly'), endsAt: V.day(b.ends_at), status: b.status, upgrades,
          pending: pending ? { invoice_id: pending.invoice_id, number: invoice?.number ?? null, cycle: pending.cycle, upgrade_to: truthy(pending.from_plan_id) ? ((await x.find('plans', pending.plan_id))?.name ?? null) : null, amount: num(pending.amount), issued: V.day(invoice?.issued_at) } : null,
          unpaid: (await x.q('select * from invoices where business_id = $1 and status = $2 order by id desc', [id, B.UNPAID])).map((i) => ({ id: i.id, number: i.number, amount: num(i.amount), date: V.day(i.issued_at), kind: i.kind })),
        },
        whatsapp: await whatsappView(x, b.id), recovery: !recoveryOpen() ? null : { has_owner: owner !== null, email: owner?.recovery_email ?? null, verified: (owner?.recovery_email_verified_at ?? null) !== null, verified_at: V.minute(owner?.recovery_email_verified_at), mail_ready: recoveryOpen() },
        google: await googleView(x, b), documents: await V.documentsOf(x, id), agreement: await Editor.state(x, b), file: await V.signupFile(x, b),
      }
    })
  }
  editBusiness(ctx: HttpContext) {
    return page(ctx, 'Platform/Businesses/Edit', async (x) => {
      const found = await V.businessCard(x, ctx.params.id)
      if (!found) throw new NotFound('')
      const { row: b, card } = found, flag = (k: string) => Boolean(b[k])
      return {
        business: {
          ...card, address: b.address, plan_id: b.plan_id, sector_id: b.sector_id, starts_at: V.day(b.starts_at), ends_at: V.day(b.ends_at), tier: b.tier, storefront_theme: b.storefront_theme, boutiques_enabled: flag('boutiques_enabled'), boutique_components_enabled: flag('boutique_components_enabled'),
          gift_orders_enabled: flag('gift_orders_enabled'), order_notes_and_edits_enabled: flag('order_notes_and_edits_enabled'), thermal_delivery_note_enabled: flag('thermal_delivery_note_enabled'), customer_invoice_preparation_enabled: flag('customer_invoice_preparation_enabled'),
          logo_url: card.logo, owner_email: (await ownerOf(x, b.id))?.email ?? null, grantable: grantAsked(b),
        },
        options: await businessOptions(x), documents: await V.documentsOf(x, Number(b.id)),
      }
    })
  }
  purges(ctx: HttpContext) {
    return page(ctx, 'Platform/Businesses/Purges', async (x) => {
      if (!purgeEnabled()) throw new NotFound('')
      const runs = await x.q('select * from business_purges order by id desc')
      await x.log('viewed', x.__('فتح أرشيفات الحذف النهائي (:n)', { n: runs.length }), { business_id: null, icon: 'archive', color: 'secondary' })
      return {
        same_server: Purge.onSameServer(),
        runs: runs.map((r) => ({
          id: r.id, business_id: r.business_id, business_name: r.business_name, by: r.requested_by_name, status: r.status, label: Purge.label(x, r), touched: Purge.touched(r), rows: r.rows_total, users: r.users_deleted, files: r.files_deleted,
          failures: Object.keys(json(r.failures) ?? []).length, verified: r.verified_at !== null, sha: r.archive_sha256 === null ? null : r.archive_sha256.slice(0, 16), bytes: r.archive_bytes, available: Purge.available(r), error: r.error, at: r.created_at?.slice(0, 16) ?? null })),
      }
    })
  }
  selfSignups(ctx: HttpContext) {
    return page(ctx, 'Platform/Businesses/SelfSignups', async (x, bag) => {
      const n = V.pageOf(bag), per = K.SelfSignupsList.PER_PAGE, list = await V.selfSignups(x, bag, per, n), self = `${V.REAL} and b.registration_source = 'self_signup'`, count = async (w: string) => Number(await x.value(`select count(*) from businesses b where ${self}${w}`)), live = V.live()
      return {
        rows: list.rows, pagination: paginateBag(list.total, per, n, list.rows.length, here(ctx), bag), filters: { q: list.q, state: list.state },
        stats: { total: await count(''), trialing: await count(` and ${live} and not ${V.HAS_PAID}`), expired: await count(` and b.ends_at < '${V.today()}' and not ${V.HAS_PAID}`), subscribed: await count(` and ${live} and ${V.HAS_PAID}`) },
      }
    }, false)
  }

  // ───── الاشتراكات والباقات والفواتير والإضافات ─────
  subscriptions(ctx: HttpContext) {
    return page(ctx, 'Platform/Subscriptions/Index', async (x) => {
      const s = await subscriptionStats(x), money = await V.money(x)
      return {
        stats: [stat(x, 'المشتركون', String(s.active), 'badge-check', 'success'), stat(x, 'في التجربة', String(s.trialing), 'hourglass', s.trialing > 0 ? 'warning' : 'secondary'), stat(x, 'منتهية', String(s.expired), 'badge-x', 'danger'), stat(x, 'الإيراد الشهري', money(s.monthly), 'wallet', 'primary')],
        subscriptions: await subscriptions(), planNames: await x.column('select name from plans order by id asc'), planOptions: await planOptions(),
      }
    })
  }
  plans(ctx: HttpContext) {
    return page(ctx, 'Platform/Subscriptions/Plans', async (x) => ({
      plans: (await x.q('select * from plans order by id asc')).map((p) => ({
        id: p.id, name: p.name, name_en: p.name_en, monthly: num(p.monthly_price), yearly: num(p.yearly_price), color: p.color, popular: Boolean(p.is_popular), features: json(p.features) ?? [], max_branches: p.max_branches, max_employees: p.max_employees, max_products: p.max_products, capabilities: json(p.capabilities), sector_id: p.sector_id })),
      capabilityOptions: Object.entries(PF.CAPABILITIES as Record<string, Row>).map(([key, c]) => ({ key, label: x.__(c.label), hint: x.__(c.hint) })),
      sectors: (await x.q('select id, name, active from sectors order by sort asc, id asc')).map((s) => ({ id: s.id, name: s.name, active: Boolean(s.active) })),
    }))
  }
  invoices(ctx: HttpContext) {
    return page(ctx, 'Platform/Subscriptions/Invoices', async (x, bag) => {
      const sum = async (status: string) => num(await x.value('select sum(amount) from invoices where status = $1', [status])), money = await V.money(x), list = await V.invoiceRows(x, bag), n = Math.max(1, scalarOf(bag, 'page') === null ? 1 : V.intOf(bag, 'page')), shown = list.rows.slice((n - 1) * 25, n * 25)
      return {
        stats: [stat(x, 'إجمالي المدفوع', money(await sum(V.PAID)), 'circle-check', 'success'), stat(x, 'إجمالي غير المدفوع', money(await sum(V.UNPAID)), 'circle-alert', 'danger'), stat(x, 'عدد الفواتير', String(await x.value('select count(*) from invoices')), 'file-text', 'primary')],
        invoices: shown, pagination: paginateBag(list.rows.length, 25, n, shown.length, here(ctx), bag), filters: { q: list.q, status: list.status, sort: list.sort, dir: list.dir }, sorts: K.PlatformInvoicesList.SORTS,
      }
    })
  }
  addons(ctx: HttpContext) {
    return page(ctx, 'Platform/Subscriptions/Addons', async (x) => ({
      catalog: await V.addonCatalog(x), plans: await V.addonPlans(x), orders: await V.openOrders(x), subscribers: await V.subscribers(x), launch: await V.launch(x), capabilityOptions: capabilityOptions(x), options: { pricing: C.PRICING, units: C.UNITS, modes: C.MODES },
    }))
  }

  // ───── طلباتُ التسجيل ─────
  signupRequests(ctx: HttpContext) {
    return page(ctx, 'Platform/SignupRequests/Index', async (x, bag) => {
      const params: any[] = [], where = ['true'], put = (v: any) => { params.push(v); return '$' + params.length }, q = V.term(bag), FILTERS = ['status', 'payment_status', 'document_status', 'approval_status']
      if (q !== '') {
        const like = put(`%${q}%`), digits = q.replace(/[^0-9]+/g, '')
        where.push(`(r.company_name ilike ${like} or r.owner_name ilike ${like}${digits !== '' ? ` or r.phone ilike ${put(`%${digits}%`)}` : ''})`)
      }
      for (const f of FILTERS) { const v = strOf(bag, f); if (truthy(v)) where.push(`r.${f} = ${put(v)}`) }
      const sort = V.only(bag, 'sort', ['updated_at', 'company_name', 'total', 'status']) ?? 'updated_at', n = V.pageOf(bag), from = `from signup_requests r left join plans p on p.id = r.plan_id left join users u on u.id = r.assigned_to and u.deleted_at is null where ${where.join(' and ')}`
      const total = Number(await x.value(`select count(*) ${from}`, params)), rows = await x.q(`select r.*, p.name as plan_name, u.name as assignee_name ${from} order by r.${sort} ${V.dirOf(bag)}, r.id desc limit 20 offset ${(n - 1) * 20}`, params)
      const data = rows.map((r) => ({
        id: r.id, ref: r.ref, company_name: r.company_name, owner_name: r.owner_name, phone: r.phone, plan: r.plan_name, total: r.total, status: r.status, approval_status: r.approval_status, payment_status: r.payment_status, document_status: r.document_status, send_status: r.send_status,
        assignee: r.assignee_name, updated_at: r.updated_at === null ? null : parse(r.updated_at).toFormat("yyyy-MM-dd'T'HH:mm:ssZZ"), business_id: r.business_id, settlement_status: r.settlement_status, settlement_amount: V.nullable(r.settlement_amount),
      }))
      const filters = Object.fromEntries(['q', ...FILTERS, 'sort', 'dir'].filter((k) => bag.some((e) => e[0] === k)).map((k) => [k, strOf(bag, k)]))
      return { requests: V.paginator(data, total, 20, n, here(ctx), bag), filters: Object.keys(filters).length ? filters : [], statuses: K.SignupRequests.STATUSES }
    })
  }
  wizard(ctx: HttpContext) {
    return page(ctx, 'Platform/SignupRequests/Wizard', async (x, bag) => {
      const signup = truthy(ctx.params.id) ? await x.findOrFail('signup_requests', ctx.params.id) : null, options = await businessOptions(x), links = await x.q('select subscription_addon_id a, plan_id p, mode from subscription_addon_plans order by plan_id asc')
      const linked = (a: Row, mode: string) => links.filter((l) => Number(l.a) === Number(a.id) && l.mode === mode).map((l) => l.p), LIMITS: Record<string, string> = { branches: 'الفروع', employees: 'المستخدمون', products: 'المنتجات' }
      const catalog = {
        features: Editor.customizable.map((key) => ({ key, label: x.__(PF.CAPABILITIES[key]?.label ?? C.CAPABILITIES[key] ?? key), hint: PF.CAPABILITIES[key] ? x.__(PF.CAPABILITIES[key].hint) : null, enterprise: PF.ENTERPRISE.includes(key) })),
        limits: K.Agreement.LIMIT_KEYS.map((key: string) => ({ key, label: x.__(LIMITS[key]) })),
        addons: (await x.q('select * from subscription_addons where for_sale = true or pricing = $1 order by sort asc', [C.QUOTE])).map((a) => ({
          id: a.id, name: a.name, capability: a.capability, pricing: a.pricing, for_sale: Boolean(a.for_sale), needs_price: !a.for_sale || a.pricing === C.QUOTE, plan_ids: linked(a, C.ELIGIBLE), included_plan_ids: linked(a, C.INCLUDED), counted: counted(a.unit),
          prices: a.pricing === C.PAID ? { monthly: unitPrice(a, 'monthly'), semiannual: unitPrice(a, 'semiannual'), yearly: unitPrice(a, 'yearly') } : null })),
      }
      return { sectorId: signup ? null : sectorAsked(options, bag), options, catalog, draft: signup ? await Signup.detail(x, signup) : null, clientKey: crypto.randomUUID() }
    })
  }
  /** معاينةُ الاتفاقية الموحّدة — JSON */
  agreement(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const request = await x.findOrFail('signup_requests', ctx.params.id), doc = await x.one('select * from signup_request_documents where signup_request_id = $1 and is_current = true order by revision desc limit 1', [request.id])
      return { json: {
        agreement: await Agreements.forRequest(x, request), blockers: doc ? await Agreements.blockers(x, doc, request) : [x.__('لم تصدر وثيقةٌ مبدئيّةٌ لهذا الطلب بعد.')], services: doc ? await Agreements.services(x, json(doc.snapshot)) : [],
        preview_html: doc ? Html.sections(await Agreements.composeFor(x, doc)) : null,
      } }
    })
  }

  // ───── المستندات ─────
  documents(ctx: HttpContext) {
    return page(ctx, 'Platform/Documents/Index', async (x, bag) => {
      const state = strOf(bag, 'state') ?? '', q = V.term(bag), has = (k: string) => scalarOf(bag, k) !== null, company = has('business') ? await x.find('businesses', V.intOf(bag, 'business')) : null
      const params: any[] = [], where = ['true'], put = (v: any) => { params.push(v); return '$' + params.length }, open = () => `d.status = '${DOC.SENT}' and (d.expires_at is null or d.expires_at >= ${put(stamp())})`
      if (company) where.push(`d.client_business_id = ${put(company.id)}`)
      if ([DOC.SIGNED, DOC.CANCELLED].includes(state)) where.push(`d.status = ${put(state)}`)
      if (state === DOC.SENT) where.push(open())
      if (state === 'expired') where.push(`d.status = '${DOC.SENT}' and d.expires_at < ${put(stamp())}`)
      if (state === 'renewal') where.push('d.renews_document_id is not null')
      if (q !== '') { const like = put(`%${q}%`); where.push(`(d.number ilike ${like} or d.client_label ilike ${like} or d.title ilike ${like})`) }
      const n = V.pageOf(bag), filter = where.join(' and '), total = Number(await x.value(`select count(*) from platform_documents d where ${filter}`, params)), rows = await x.q(`${V.DOCS} where ${filter} order by d.id desc limit 20 offset ${(n - 1) * 20}`, params)
      const renew = has('renew') ? await x.one(`select * from platform_documents where id = $1 and status = $2`, [V.intOf(bag, 'renew'), DOC.SIGNED]) : null, line = Templates.providerLine(await provider(x))
      const templates = (await x.q(DOCUMENTS)).map((t) => ({
        ...templateRow(x, t), name: t.name, service: t.service, title: t.title, terms: json(t.terms) ?? [], form: Forms.render(Forms.formOf(t.form), { fee: t.default_amount, provider: line }), includes_plan: Boolean(t.includes_plan), includes_amount: Boolean(t.includes_amount),
        default_amount: t.default_amount, default_amount_label: t.default_amount_label, amount_rule: t.amount_rule }))
      const counts = async (where: string, p: any[]) => Number(await x.value(`select count(*) from platform_documents where ${where}`, p)), had = json(renew?.plan ?? null)
      return {
        documents: rows.map(V.documentRow), pagination: paginateBag(total, 20, n, rows.length, here(ctx), bag), filters: { state, q, ...(company ? { business: String(company.id) } : {}) },
        company: company ? { id: company.id, name: company.name, url: routeUrl('super-admin.businesses.show', { id: company.id }) } : null, opening: company !== null && ['1', 'true', 'on', 'yes'].includes(str(strOf(bag, 'new')).toLowerCase()),
        counts: { sent: await counts(`status = $1 and (expires_at is null or expires_at >= $2)`, [DOC.SENT, stamp()]), signed: await counts('status = $1', [DOC.SIGNED]) }, templates,
        plans: (await x.q('select * from plans order by monthly_price asc')).map((p) => ({ id: p.id, name: p.name, prices: Object.fromEntries(['monthly', 'semiannual', 'yearly'].map((c) => [c, Templates.planSnapshot(p, c).price])) })),
        cycles: Object.entries(K.PlatformDocuments.CYCLES as Record<string, Row>).map(([value, c]) => ({ value, label: c.label, months: c.months, duration: c.duration })),
        businesses: (await x.q('select id, name, plan_id, owner_name, phone, ends_at from businesses order by name asc limit 1000')).map((b) => ({ id: b.id, name: b.name, plan_id: b.plan_id, owner: b.owner_name, phone: b.phone, starts_on: Docs.defaultStart(b).toFormat('yyyy-MM-dd') })),
        today: V.today(), days: K.PlatformDocuments.DEFAULT_DAYS,
        renew: renew ? {
          id: renew.id, number: renew.number, client: renew.client_label, phone: json(renew.client)?.phone ?? '', template_id: (templates.find((t) => Number(t.id) === Number(renew.template_id)) ?? templates.find((t) => t.includes_plan))?.id ?? null,
          plan_id: had?.plan_id ?? null, cycle: had?.cycle ?? 'monthly', starts_on: V.day(renew.term_ends_on) } : null,
      }
    }, false)
  }
  document(ctx: HttpContext) {
    return page(ctx, 'Platform/Documents/Show', async (x, _bag, session) => {
      const d = await x.one(`${V.DOCS} where d.id = $1`, [intId(ctx.params.id)])
      if (!d) throw new NotFound('platform_documents', ctx.params.id)
      const link = d.kind === null ? Docs.signUrl(d.token) : (session.agreement_link ?? null), b = await x.find('businesses', d.client_business_id), pending = b ? await pendingRenewal(x, b.id) : null, renewals = await Docs.renewalsOf(x, d), renews = await x.find('platform_documents', d.renews_document_id)
      const show = (r: Row) => ({ id: r.id, number: r.number, url: routeUrl('super-admin.documents.show', { id: r.id }) }), signed = d.status === DOC.SIGNED, plan = json(d.plan)
      return {
        document: {
          ...V.documentRow(d), title_en: d.title_en, template_version: d.template_version, terms: json(d.terms), form: json(d.form), team: json(d.team) ?? [], answers: json(d.answers) ?? [], plan, term_starts_on: Docs.dayOf(d.term_starts_on), term_ends_on: Docs.dayOf(d.term_ends_on), amount: d.amount, amount_label: d.amount_label,
          client: json(d.client) ?? [], client_phone: truthy(d.client_phone) ? '+' + d.client_phone : null, notes: d.notes, created_by: d.created_by_name, viewed_at: Docs.dateOf(d.viewed_at), cancelled_at: Docs.dateOf(d.cancelled_at), cancel_reason: d.cancel_reason, signer_ip: d.signer_ip, signer_agent: d.signer_agent,
          consent_text: d.consent_text, agreed_at: d.agreed_at ? Docs.dateOf(d.agreed_at) : null, content_hash: d.content_hash, pdf_hash: d.pdf_hash, intact: signed ? Docs.intact(d) : null, signature: Docs.signatureDataUri(d), link,
          whatsapp: truthy(link) ? `https://wa.me/${str(d.client_phone)}?text=` + encodeURIComponent(Docs.whatsappText(x, d, link)).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase()) : null, kind: d.kind,
          reissue_url: d.kind !== null && d.status === DOC.SENT ? routeUrl('super-admin.agreements.link', { id: d.id }) : null, renews: renews ? show(renews) : null, renewals: renewals.map((r) => ({ ...show(r), state_label: DOC.LABELS[Docs.stateOf(r)] ?? Docs.stateOf(r) })),
          can_renew: signed && plan !== null && !renewals.some((r) => r.status === DOC.SIGNED || Docs.signable(r)),
          subscription: b ? {
            plan: (await x.find('plans', b.plan_id))?.name ?? null, starts_at: Docs.dayOf(b.starts_at), ends_at: Docs.dayOf(b.ends_at), status: b.status, pending_invoice: pending?.invoice_number ?? null, pending_amount: pending ? num(pending.amount).toFixed(3) : null, pending_payment: pending?.payment_status ?? null } : null,
        },
        fields: K.PlatformDocuments.FIELDS,
      }
    }, false)
  }
  templates(ctx: HttpContext) {
    return page(ctx, 'Platform/Documents/Templates', async (x) => {
      const templates = [], serviceTerms = [], from = await provider(x)
      for (const t of await x.q(DOCUMENTS)) {
        templates.push({
          ...templateRow(x, t), name: t.name, service: t.service, title: t.title, title_en: t.title_en, terms: json(t.terms) ?? [], form: Forms.formOf(t.form), default_amount: t.default_amount, default_amount_label: t.default_amount_label, amount_rule: t.amount_rule, includes_plan: Boolean(t.includes_plan), includes_amount: Boolean(t.includes_amount),
          documents_count: Number(await x.value('select count(*) from platform_documents where template_id = $1', [t.id])), versions: (await Templates.versionsOf(x, t.id)).map(versionRow) })
      }
      for (const t of await x.q('select * from platform_document_templates where service_code is not null order by section_sort asc, id asc')) {
        serviceTerms.push({
          id: t.id, code: t.service_code, name: t.name, title: t.title, title_en: t.title_en, section_sort: Number(t.section_sort), version: Number(t.version), terms: json(t.terms) ?? [], terms_en: json(t.terms_en) ?? [], status: Agreements.legallyApproved(t) ? Templates.T.LEGAL_APPROVED : Templates.T.LEGAL_DRAFT,
          draft_marker: Templates.hasDraftMarker(t), approved_by: t.legal_approved_by_name, approved_at: t.legal_approved_at === null ? null : parse(t.legal_approved_at).toFormat("yyyy-MM-dd'T'HH:mm:ssZZ"), approved_version: t.legal_approved_version, preview_url: routeUrl('super-admin.service-terms.preview', { id: t.id }), versions: (await Templates.versionsOf(x, t.id)).map(versionRow) })
      }
      return { templates, serviceTerms, canApprove: x.user!.role === 'super_admin', provider: from, providerLine: Templates.providerLine(from), providerMissing: Templates.providerMissing(from) }
    }, false)
  }
  /** معاينةُ القالب كما يوقّعه العميل */
  templatePreview(ctx: HttpContext) {
    return platform(ctx, async (x, _r, _c, session) => {
      const html = await templateHtml(x, intId(ctx.params.id), session)
      if (html === null) throw new NotFound('platform_document_templates', ctx.params.id)
      return { html, headers: NO_CACHE }
    })
  }
  termsPreview(ctx: HttpContext) {
    return platform(ctx, async (x) => { const t = await Templates.findTerms(x, ctx.params.id); if (!t) throw new NotFound('platform_document_templates', ctx.params.id); return { html: Html.termsPreview(x, t), headers: NO_CACHE } })
  }
}
