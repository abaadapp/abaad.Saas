/** C12 — DocumentController · DocumentTemplateController (الكتابة): مستنداتُ المنصّة وقوالبُها وشروطُ الخدمات */
import { failed as databaseFailed } from '../../invoices/kit.js'
import type { HttpContext } from '@adonisjs/core/http'
import * as DocRules from '../../core/validation/generated/super_admin_document_controller.js'
import * as TemplateRules from '../../core/validation/generated/super_admin_document_template_controller.js'
import { back, missing, platform, type Req } from '../http.js'
import { Forbidden, int, invalid, NotFound, routeUrl, RuntimeException, stamp, str, trim, truthy, type P, type Row } from '../support/ctx.js'
import * as Docs from '../support/documents.js'
import * as Forms from '../support/forms.js'
import * as Templates from '../support/templates.js'
const { T, TEMPLATE } = Templates
const absent = (id: any) => new NotFound('platform_document_templates', id)
const about = (t: Row) => ({ business_id: null, subject_id: t.id, subject_type: TEMPLATE })
const clauses = (v: any) => Object.values((v ?? {}) as Record<string, any>).map((i) => ({ h: trim(i.h ?? ''), b: trim(i.b) }))

async function validated(x: P, r: Req, isForm: boolean): Promise<Row> {
  const d: Row = await r.validateSet(TemplateRules.validated({ context: isForm ? 'form' : 'terms' }))
  if ((d.amount_rule ?? null) !== null && (d.default_amount ?? null) === null) throw invalid(x, { default_amount: x.__('اكتب الرسوم — قاعدة المبلغ تحتاجها.') })
  if (!isForm) { const { form: _f, ...rest } = d; return { ...rest, terms: clauses(d.terms) } }
  const form = Forms.normalize(d.form), problems = Forms.problems(x, form)
  if (problems.length) throw invalid(x, { form: problems.join('\n') })
  return { ...d, form, terms: [] }
}
function refuseProblems(x: P, t: Row): void {
  if (Templates.needsFee(t) && (t.default_amount ?? null) === null) throw invalid(x, { default_amount: x.__('اكتب رسوم القالب — نصّه يذكرها.') })
  const problems = Templates.problems(x, t)
  if (problems.length) throw invalid(x, { [Forms.formOf(t.form) ? 'form' : 'terms']: problems.join('\n') })
}

export default class DocumentsController {
  store(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(DocRules.store())
      try {
        const doc = await Docs.issue(x, d)
        return { to: routeUrl('super-admin.documents.show', { id: doc.id }), toast: { msg: x.__('أُصدر المستند — انسخ الرابط أو أرسله عبر واتساب'), type: 'success' } }
      } catch (e) {
        // ModelNotFoundException ترث RuntimeException في Laravel: قالبٌ خارج النطاق (شروطُ خدمة) تعود رسالتُه خطأً لا 404
        if (e instanceof RuntimeException || e instanceof NotFound) return { back: true, input: true, errors: { document: e instanceof NotFound ? missing(e) : e.message } }
        // QueryException ترث RuntimeException كذلك: يعود الخطأُ إلى النموذج لا 500. ونصُّه كما في ‎Refusal::message‎ (#482)، وتفصيلُه في السجلّ وحده
        if ((e as any)?.severity) return { back: true, input: true, errors: { document: databaseFailed(e, (k) => x.__(k)) } }
        throw e
      }
    })
  }
  shared(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const { via } = await r.validateSet(DocRules.shared()); await Docs.share(x, await x.findOrFail('platform_documents', ctx.params.id), via); return back() })
  }
  cancel(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const reason = trim((await r.validateSet(DocRules.cancel())).reason), doc = await x.findOrFail('platform_documents', ctx.params.id)
      if (!(await Docs.cancel(x, doc, truthy(reason) ? reason : null))) return back(undefined, undefined, { document: x.__('لا يُلغى إلا مستندٌ لم يُوقَّع بعد.') })
      return back(x.__('أُلغي المستند — الرابط لم يعد يقبل التوقيع'))
    })
  }

  // ───── القوالب ─────
  storeTemplate(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const draft: Row = { service_code: null, version: 1, ...(await validated(x, r, r.input('form') !== null)) }
      refuseProblems(x, draft)
      const { service_code: _s, ...row } = draft, t: Row = { ...draft, id: (await x.create('platform_document_templates', row, Templates.CASTS)).id }
      await Templates.recordVersion(x, t)
      await x.log('created', 'أضاف قالب مستند: ' + t.name, about(t))
      return back(x.__('أُضيف القالب — يُصدر منه الآن'))
    })
  }
  updateTemplate(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const t = await Templates.find(x, ctx.params.id)
      if (!t) throw absent(ctx.params.id)
      const had = Forms.formOf(t.form), set = await validated(x, r, t.form !== null)
      if ('form' in set && Forms.same(had, set.form)) set.form = had
      const next = { ...t, ...set }, changed = Templates.contentHash(next) !== Templates.contentHash(t)
      refuseProblems(x, next)
      if (changed) set.version = next.version = Number(t.version) + 1
      await x.save('platform_document_templates', t, set, Templates.CASTS)
      if (changed) await Templates.recordVersion(x, t)
      await x.log('updated', (changed ? `عدّل نص قالب مستند — صار الإصدار ${t.version}: ` : 'عدّل قالب مستند: ') + t.name, about(t))
      return back(changed ? x.__('حُفظ الإصدار :v — يُصدر منه الآن. المستندات التي صدرت لا تتغيّر', { v: t.version }) : x.__('حُفظ القالب — المستندات التي صدرت منه لا تتغيّر'))
    })
  }

  // ───── شروطُ الخدمات ─────
  updateTerms(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const t = await Templates.findTerms(x, ctx.params.id)
      if (!t) throw absent(ctx.params.id)
      const d = await r.validateSet(TemplateRules.termsUpdate())
      const set: Row = { title: d.title, title_en: d.title_en ?? null, section_sort: int(d.section_sort), terms: clauses(d.terms), terms_en: clauses(d.terms_en) }, changed = Templates.contentHash({ ...t, ...set }) !== Templates.contentHash(t)
      if (changed) Object.assign(set, { version: Number(t.version) + 1, legal_status: T.LEGAL_DRAFT, legal_approved_by: null, legal_approved_by_name: null, legal_approved_at: null, legal_approved_version: null, legal_approved_hash: null })
      await x.save('platform_document_templates', t, set, Templates.CASTS)
      if (changed) await Templates.recordVersion(x, t)
      await x.log('updated', (changed ? `عدّل نص شروط خدمة — صار الإصدار ${t.version} مسوّدة: ` : 'عدّل ترتيب شروط خدمة: ') + t.name, about(t))
      return back(changed ? x.__('حُفظ الإصدار :v — مسوّدةٌ حتى يعتمدها المراجع القانوني', { v: t.version }) : x.__('حُفظ الترتيب'))
    })
  }
  approveTerms(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      if (x.user!.role !== 'super_admin') throw new Forbidden('')
      const t = await Templates.findTerms(x, ctx.params.id)
      if (!t) throw absent(ctx.params.id)
      const { version } = await r.validateSet(TemplateRules.termsApprove())
      if (int(version) !== Number(t.version)) throw invalid(x, { version: x.__('تغيّر النص منذ عاينته — راجع الإصدار الحاليّ ثمّ اعتمده.') })
      if (Templates.hasDraftMarker(t)) throw invalid(x, { version: x.__('ما زال في النص وسمُ «مسوّدة» — يحذفه المراجع القانوني أولًا ثمّ يُعتمد.') })
      if (!Templates.written(t.terms) || !Templates.written(t.terms_en)) throw invalid(x, { version: x.__('اكتب النص العربيّ والإنجليزيّ قبل الاعتماد.') })
      await x.save('platform_document_templates', t, { legal_status: T.LEGAL_APPROVED, legal_approved_by: x.user!.id, legal_approved_by_name: x.user!.name, legal_approved_at: stamp(), legal_approved_version: t.version, legal_approved_hash: Templates.contentHash(t) }, Templates.CASTS)
      await x.log('updated', `اعتمد قانونيًّا شروط الخدمة «${str(t.service_code)}» — الإصدار ${t.version}: ` + t.name, about(t))
      return back(x.__('اعتُمد الإصدار :v قانونيًّا', { v: t.version }))
    })
  }
}
