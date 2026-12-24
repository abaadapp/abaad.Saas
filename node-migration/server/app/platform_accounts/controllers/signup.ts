/** C12 — SignupRequestController (عدا الصفحتين وPDF) */
import type { HttpContext } from '@adonisjs/core/http'
import * as Rules from '../../core/validation/generated/super_admin_signup_request_controller.js'
import { toJs } from '../../core/validation/php.js'
import { K } from '../constants.js'
import { platform, type Reply } from '../http.js'
import * as Agreements from '../support/agreements.js'
import { DomainException, int, NotFound, num, routeUrl, str, truthy, type P, type Row } from '../support/ctx.js'
import { build } from '../support/quote.js'
import { archiveDocument, paperHtml } from '../support/archive.js'
import { paperLanguage } from '../support/design.js'
import * as Signup from '../support/signup.js'
import { jsonGuard, storeAttachment } from './files.js'
const find = (x: P, ctx: HttpContext): Promise<Row> => x.findOrFail('signup_requests', ctx.params.id)
const fresh = async (x: P, r: Row) => Signup.detail(x, (await x.find('signup_requests', r.id))!)
const documentOf = async (x: P, requestId: any, id: any): Promise<Row> => {
  const d = /^\d{1,18}$/.test(String(id)) && /^\d{1,18}$/.test(String(requestId)) ? await x.one('select * from signup_request_documents where signup_request_id = $1 and id = $2', [requestId, id]) : null
  if (!d) throw new NotFound('signup_request_documents', id)
  return d
}
const issueFirst = (x: P) => new DomainException(x.__('أصدر الوثيقة أوّلًا.'))
export default class SignupController {
  save(ctx: HttpContext) {
    return platform(ctx, async (x, r): Promise<Reply> => {
      const existing = ctx.params.id !== undefined ? await find(x, ctx) : null, key = r.input('client_key') as any
      return jsonGuard(async () => Signup.detail(x, await Signup.save(x, r.input('payload'), x.user!, existing, key === null ? null : str(key))))
    })
  }
  quote(ctx: HttpContext) {
    return platform(ctx, (x, r) => jsonGuard(async () => { const payload = await Signup.clean(x, r.input('payload')); Signup.assertAgreement(x, payload); return { quote: await build(x, payload) } }))
  }
  issue(ctx: HttpContext) {
    return platform(ctx, (x, r) => jsonGuard(async () => { const s = await find(x, ctx), reason = r.input('reason') as any; await Signup.issue(x, s, x.user!, reason === null ? null : str(reason)); return fresh(x, s) }))
  }
  archive(ctx: HttpContext) {
    return platform(ctx, (x) => jsonGuard(async () => {
      const doc = await archiveDocument(x, (await documentOf(x, ctx.params.id, ctx.params.docId)).id)
      if (doc.pdf_status !== K.SignupDocuments.PDF_ARCHIVED) throw new DomainException(x.__('تعذّرت الأرشفة: :e', { e: truthy(doc.pdf_error) ? doc.pdf_error : '—' }))
      return Signup.detail(x, await find(x, ctx))
    }))
  }
  /** SignupDocuments::preview — ورقةُ ما كُتب في المعالج قبل حفظه */
  previewPaper(ctx: HttpContext) {
    return platform(ctx, (x, r) => jsonGuard(async () => {
      const payload = await Signup.clean(x, r.input('payload'))
      Signup.assertAgreement(x, payload)
      const asked = int(toJs(r.input('request_id'))), request = asked ? await x.find('signup_requests', asked) : null, language = (await paperLanguage(x)) === 'en' ? 'en' : 'ar'
      const quote = await Signup.quoteFor(x, payload, language), current = request ? await Agreements.currentDocument(x, request.id) : null, snapshot = await Signup.snapshot(x, payload, quote, Number(current?.revision ?? 0) + 1, language)
      const html = await paperHtml(x, snapshot, {
        kind: 'preliminary', number: request ? await Signup.nextNumber(x) : x.__('معاينة'), language, issued_at: snapshot.issued_at, due_at: snapshot.valid_until, status: num(quote.total) <= 0 ? 'waived' : 'unpaid', paid: 0, remaining: num(quote.total), agreement_number: null, request_ref: request?.ref ?? null })
      return { html, size: 'A4', totals: { subtotal: quote.subtotal, discount: quote.discount.amount, tax: quote.tax.amount, total: quote.total, renewal: quote.renewal, currency: quote.currency } }
    }))
  }
  approve(ctx: HttpContext) { return platform(ctx, (x) => jsonGuard(async () => fresh(x, await Signup.approve(x, await find(x, ctx), x.user!)))) }
  payment(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.payment()); return jsonGuard(async () => fresh(x, await Signup.recordPayment(x, await find(x, ctx), num(d.amount), d.method, d.reference ?? null, x.user!, truthy(d.accept_overpayment ?? false)))) })
  }
  cancel(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.cancel()); return jsonGuard(async () => fresh(x, await Signup.cancel(x, await find(x, ctx), d.reason))) })
  }
  settle(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.settle()); return jsonGuard(async () => fresh(x, await Signup.settle(x, await find(x, ctx), d.method, d.reference ?? null, d.note ?? null, x.user!))) })
  }
  send(ctx: HttpContext) {
    return platform(ctx, (x, r) => jsonGuard(async () => {
      const s = await find(x, ctx), doc = r.filled('document_id') ? await documentOf(x, s.id, int(toJs(r.input('document_id')))) : await Agreements.currentDocument(x, s.id)
      if (!doc) throw issueFirst(x)
      const raw = r.all.has('kinds') ? toJs(r.input('kinds')) : [toJs(r.input('kind', K.SignupQuoteWhatsApp.LINK))], list = raw === null ? [] : typeof raw === 'object' ? Object.values(raw) : [raw]
      const kinds = [...new Set(list.filter((k): k is string => typeof k === 'string'))], results = []
      for (const kind of (kinds.length ? kinds : [K.SignupQuoteWhatsApp.LINK]).slice(0, 3)) results.push(await Signup.send(x, (await x.find('signup_request_documents', doc.id))!, x.user!, str(toJs(r.input('language', 'ar'))), kind))
      const { kind: _k, ...first } = results[0]
      return { send: first, sends_made: results, ...(await fresh(x, s)) }
    }))
  }
  link(ctx: HttpContext) {
    return platform(ctx, (x, r) => jsonGuard(async () => {
      const s = await find(x, ctx), doc = await Agreements.currentDocument(x, s.id)
      if (!doc) throw issueFirst(x)
      if (r.boolean('revoke')) await Signup.revokeLink(x, doc); else await Signup.reissueLink(x, doc)
      return fresh(x, s)
    }))
  }
  createAccount(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(Rules.createAccount())
      return jsonGuard(async () => { const out = await Signup.create(x, await find(x, ctx), d.login_username, d.login_password, x.user!); return { business_id: out.business.id, invoice: out.invoice?.number ?? null, redirect: routeUrl('super-admin.businesses.show', { id: out.business.id }) } })
    })
  }
  attach(ctx: HttpContext) { return platform(ctx, async (x, r) => { const s = await find(x, ctx); await storeAttachment(x, r, null, s); return { json: await fresh(x, s) } }) }
}

