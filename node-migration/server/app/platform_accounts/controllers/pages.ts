/** C12 — صفحاتُ القراءة: PageController (الشركات والاشتراكات) · AddonController@index · SelfSignupController · SignupRequestController (القائمة والمعالج) · DocumentController · DocumentTemplateController */
import type { HttpContext } from '@adonisjs/core/http'
import { NotPortedData } from '../../t12/panel_props.js'
import { purgeEnabled, strOf } from '../../t12/businesses.js'
import { paginateBag, queryBag } from '../../t12/shared.js'
import { scalarOf, type Ent } from '../../t12/query.js'
import { K } from '../constants.js'
import { platform, type Handler, type Reply } from '../http.js'
import * as Agreements from '../support/agreements.js'
import { intId, json, NotFound, num, parse, routeUrl, stamp, str, truthy, type P, type Row } from '../support/ctx.js'
import { provider } from '../support/design.js'
import * as Docs from '../support/documents.js'
import * as Forms from '../support/forms.js'
import * as Html from '../support/html.js'
import { pendingRenewal } from '../support/billing.js'
import * as Purge from '../support/purge.js'
import * as Templates from '../support/templates.js'
import { templateHtml } from '../support/archive.js'
import * as V from '../support/views.js'
const DOC = K.PlatformDocument
const NO_CACHE = { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow' }

export const bagOf = (ctx: HttpContext): Ent[] => { const b = queryBag(ctx); if (b === null) throw new NotPortedData('query string with unbalanced brackets'); return b }
const here = (ctx: HttpContext) => ctx.request.completeUrl(false)
/** صفحةٌ بعملة المنصّة (page()) أو بلا عملةٍ (Inertia::render) */
const page = (ctx: HttpContext, name: string, build: (x: P, bag: Ent[], session: Row) => Promise<Row>, currency = true) =>
  platform(ctx, (async (x, _r, c, session) => ({ page: name, props: await build(x, bagOf(c), session), ...(currency ? {} : { currency: false }) }) as Reply) as Handler)
const stat = (x: P, label: string, value: string, icon: string, color: string) => ({ label: x.__(label), value, icon, color })

const templateRow = (x: P, t: Row) => ({ id: t.id, problems: Templates.problems(x, t), version: t.version, hash: Templates.contentHash(t), preview_url: routeUrl('super-admin.documents.templates.preview', { id: t.id }), preview_pdf_url: routeUrl('super-admin.documents.templates.preview-pdf', { id: t.id }) })
const versionRow = (v: Row) => ({ version: v.version, hash: String(v.content_hash).slice(0, 12), saved_at: Docs.dateOf(v.created_at), saved_by: v.saved_by_name })
const DOCUMENTS = 'select * from platform_document_templates where service_code is null order by id asc'

export default class PagesController {
  // ───── الشركات ─────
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
  invoices(ctx: HttpContext) {
    return page(ctx, 'Platform/Subscriptions/Invoices', async (x, bag) => {
      const sum = async (status: string) => num(await x.value('select sum(amount) from invoices where status = $1', [status])), money = await V.money(x), list = await V.invoiceRows(x, bag), n = Math.max(1, scalarOf(bag, 'page') === null ? 1 : V.intOf(bag, 'page')), shown = list.rows.slice((n - 1) * 25, n * 25)
      return {
        stats: [stat(x, 'إجمالي المدفوع', money(await sum(V.PAID)), 'circle-check', 'success'), stat(x, 'إجمالي غير المدفوع', money(await sum(V.UNPAID)), 'circle-alert', 'danger'), stat(x, 'عدد الفواتير', String(await x.value('select count(*) from invoices')), 'file-text', 'primary')],
        invoices: shown, pagination: paginateBag(list.rows.length, 25, n, shown.length, here(ctx), bag), filters: { q: list.q, status: list.status, sort: list.sort, dir: list.dir }, sorts: K.PlatformInvoicesList.SORTS,
      }
    })
  }

  // ───── طلباتُ التسجيل ─────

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
