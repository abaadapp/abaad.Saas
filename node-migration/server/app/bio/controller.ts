/**
 * صفحة الروابط — الأبواب. قراءةُ المسودة لمن له القسم، وكلُّ كتابةٍ لمن له ‎bio.configure‎.
 * والمتجرُ الذي لم تُطلق له يجيبه البابُ العامّ 404 قبل أن يصل إلى هنا (settings/http.ts). الشاشةُ واحدة (Admin/Bio/Editor)، والكتابةُ جوابُها JSON.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { ValidationException } from '../core/validation/index.js'
import { choices, categories, products } from './editor.js'
import { Sent } from '../website/front/admin.js'
import { Abort, merchant, type Ctx, type Handler } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { iso, log, type Row } from '../website/base.js'
import { db } from '../t4/env.js'
import { isDesign } from './designs.js'
import { ImageRefused, upload, usage } from './media.js'
import { firstDraft, isKind, KINDS } from './templates.js'
import { qrPng } from './qr.js'
import { report } from './report.js'
import { Invalid, salvage } from './document.js'
import { available, HandleRefused } from './handles.js'
import { CONFIGURE } from './launch.js'
import { slug } from '../website/storefront.js'
import * as pages from './pages.js'
import { ownerCookie } from './owner.js'
import { draw, urlOf } from './public.js'

const shown = (p: Row | null) => p && {
  id: Number(p.id), handle: p.handle, url: urlOf(p.handle), draft: p.draft, revision: Number(p.draft_revision),
  published_revision: p.published_revision === null ? null : Number(p.published_revision), published_at: iso(p.published_at), paused: p.paused, changed: p.changed, stamp: Date.now(),
}
/** اسمٌ مقترحٌ من اسم المتجر بالإنجليزيّة أو اسمِ موقعه إن وُجد. والعربيُّ لا يُترجم: يكتبه صاحبُه */
const suggestion = (c: Ctx): string => slug(c.shop.business.site_slug) ?? slug(c.shop.business.name_en) ?? slug(c.shop.business.name) ?? ''
/** الجسمُ كما أُرسل: مدخلاتُ النظام العامّةُ تقلب النصَّ الفارغَ ‎null‎ والكائنَ الفارغَ قائمةً، والوثيقةُ تفرّق بينها */
const bodyOf = (c: Ctx): Record<string, unknown> => {
  try { const v = JSON.parse(c.http.request.raw() ?? ''); return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} }
}
const writes = (work: (c: Ctx, body: Record<string, unknown>) => Promise<Row>, draws = false): Handler => async (c) => {
  if (!may(c.user, CONFIGURE)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
  try { const body = bodyOf(c), p = await work(c, body), d = draws ? await drawn(c, p, body.lang) : null; return { json: { page: shown(p), ...(d ? { html: d.html, empty: d.empty } : {}) } } } catch (e) {
    const refuse = (field: string, message: string) => ValidationException.withMessages({ [field]: c.t(message) }, c.locale)
    if (e instanceof Invalid) throw refuse(e.path, e.message)
    if (e instanceof HandleRefused) throw refuse('handle', e.message)
    if (e instanceof pages.AlreadyStarted) return { json: { message: c.t('«صفحتي» منشأة لمتجرك بالفعل.') }, status: 409 }
    if (e instanceof pages.NotStarted) throw new Abort(404)
    if (e instanceof pages.NothingPublished) return { json: { message: c.t('لم تُنشر الصفحة بعد.') }, status: 422 }
    if (e instanceof pages.Stale) return { json: { message: c.t('حُفظت الصفحة من مكان آخر بعد أن فتحتها. حدّثها ثم أعد تعديلك.'), page: shown(await pages.pageOf(c.bid)) }, status: 409 }
    throw e
  }
}
/** بعد كلّ حفظ: رسمُ المسودة كما حُفظت، وما فيها من عناصرَ فارغة. والرسمُ رسمُ الصفحة العامّة نفسُه */
const tongue = (v: unknown) => (v === 'ar' || v === 'en' ? v : undefined)
const drawn = async (c: Ctx, p: Row, lang?: unknown) => { const d = await draw(c.bid, p.handle, salvage(p.draft), { preview: true, lang: tongue(lang), holes: true }); return { html: d.html, policy: d.policy, empty: d.empty } }
const door = (handler: Handler) => (ctx: HttpContext) => merchant(ctx, handler).catch((e) => { if (!(e instanceof Sent)) throw e })

export default class BioController {
  index = door(async (c) => {
    const p = await pages.pageOf(c.bid)
    // من فتح المحرّر لا تُعدّ زيارتُه لصفحته (owner.ts)
    c.http.response.append('set-cookie', ownerCookie(c.bid))
    return { page: 'Admin/Bio/Editor', props: { page: shown(p), kinds: p ? [] : Object.keys(KINDS), suggested: p ? null : suggestion(c), empty: p ? (await drawn(c, p)).empty : [], mayConfigure: may(c.user, CONFIGURE), choices: choices(), categories: await categories(c.bid, c.locale), images: await usage(c.bid) } }
  })
  /** ما يُفتح في إطار المعاينة: المسودةُ المحفوظة */
  preview = door(async (c) => {
    const p = await pages.pageOf(c.bid)
    if (!p) throw new Abort(404)
    const { html, policy } = await drawn(c, p, c.http.request.qs().lang)
    c.http.response.header('content-type', 'text/html; charset=utf-8').header('content-security-policy', policy).send(html)
    throw new Sent()
  })
  /** شاشةُ البداية: الصفحةُ التي ستُنشأ لهذا النوع، مرسومةً من بيانات المتجر، وأنواعُ ما بقي فارغًا فيها */
  template = door(async (c) => {
    const { kind, handle, design, lang } = c.http.request.qs()
    if (!isKind(kind) || (design !== undefined && !isDesign(design))) throw new Abort(404)
    const draft = await firstDraft(c.bid, kind, design as string | undefined), mine = await pages.pageOf(c.bid)
    const d = await draw(c.bid, mine?.handle ?? (await available(c.bid, handle, db)).handle ?? '…', draft, { preview: true, lang: tongue(lang) })
    // ومعه الوثيقةُ نفسُها: لمن يطبّق التصميم على صفحةٍ قائمة
    return { json: { html: d.html, empty: draft.blocks.filter((b) => d.empty.includes(b.id)).map((b) => b.type), draft } }
  })
  image = door(async (c, request) => {
    if (!may(c.user, CONFIGURE)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
    await request.validate({ image: ['required', 'file', 'max:4096'] }, { 'image.required': c.t('اختر صورة لترفعها.'), 'image.uploaded': c.t('تعذّر رفع الصورة.'), 'image.file': c.t('تعذّر رفع الصورة.'), 'image.max': c.t('أقصى حجمٍ للصورة ٤ ميغابايت') })
    try { return { json: await upload(c.bid, request.file('image')!, request.input('purpose')) } } catch (e) {
      if (e instanceof ImageRefused) throw ValidationException.withMessages({ image: c.t(e.message) }, c.locale)
      throw e
    }
  })
  available = door(async (c) => ({ json: await available(c.bid, c.http.request.qs().handle, db) }))
  qr = door(async (c) => {
    const p = await pages.pageOf(c.bid)
    if (!p) throw new Abort(404)
    c.http.response.header('content-type', 'image/png').header('cache-control', 'no-cache, private')
    if (c.http.request.qs().download !== undefined) c.http.response.header('content-disposition', `attachment; filename="abaad-${p.handle}-qr.png"`)
    // العلامةُ تفرّق المسحَ عن غيره في الإحصاءات. والمطبوعُ قبلها يفتح كما كان، ويُعدّ «مباشرًا»
    c.http.response.send(await qrPng(`${urlOf(p.handle)}?s=qr`))
    throw new Sent()
  })
  stats = door(async (c) => {
    const p = await pages.pageOf(c.bid)
    if (!p) throw new Abort(404)
    return { json: await report(c.bid, p, c.locale, c.t) }
  })
  versions = door(async (c) => ({ json: { items: (await pages.versions(c.bid)).map((v) => ({ id: Number(v.id), number: Number(v.number), published_at: iso(v.published_at), by: v.by, live: v.live })) } }))
  version = door(async (c) => {
    const v = await pages.versionOf(c.bid, String(c.http.params.version))
    if (!v) throw new Abort(404)
    return { json: v }
  })
  publish = door(writes(async (c, body) => {
    const { page, number } = await pages.publish(c.bid, c.user.id, body.revision)
    if (number !== null) await log(c, 'bio', `نشر «صفحتي»: النسخة ${number}`)
    return page
  }))
  pause = door(writes(async (c, body) => {
    const { page, done } = await pages.pause(c.bid, body.paused)
    if (done) await log(c, 'bio', page.paused ? 'أوقف «صفحتي»' : 'أعاد تشغيل «صفحتي»')
    return page
  }))
  products = door(async (c) => {
    const { q, ids } = c.http.request.qs(), list = ids !== undefined ? String(ids).split(',') /* قارئُ الاستعلام يقسم «1,2» قائمةً بنفسه، والواحدُ يبقى نصًّا */.filter((v) => /^\d{1,15}$/.test(v)).map(Number).slice(0, 24) : null
    return { json: await products(c.bid, c.locale, typeof q === 'string' ? q.slice(0, 80) : '', list) }
  })
  start = door(writes(async (c, body) => {
    const p = await pages.start(c.bid, body.handle, body.kind, body.design)
    await log(c, 'bio', `أنشأ «صفحتي»: ${p.handle}`)
    return p
  }))
  draft = door(writes((c, body) => pages.saveDraft(c.bid, body.draft, body.revision), true))
  handle = door(writes(async (c, body) => {
    const { from, page } = await pages.changeHandle(c.bid, body.handle)
    if (from !== page.handle) await log(c, 'bio', `بدّل رابط «صفحتي»: ${from} ← ${page.handle}`)
    return page
  }))
}
