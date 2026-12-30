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
import { log, type Row } from '../website/base.js'
import { Invalid, salvage } from './document.js'
import { HandleRefused } from './handles.js'
import { CONFIGURE } from './launch.js'
import * as pages from './pages.js'
import { draw, urlOf } from './public.js'

const shown = (p: Row | null) => p && {
  id: Number(p.id), handle: p.handle, url: urlOf(p.handle), draft: p.draft, revision: Number(p.draft_revision),
  published_revision: p.published_revision === null ? null : Number(p.published_revision), published_at: p.published_at, paused: p.paused,
}
/** الجسمُ كما أُرسل: مدخلاتُ النظام العامّةُ تقلب النصَّ الفارغَ ‎null‎ والكائنَ الفارغَ قائمةً، والوثيقةُ تفرّق بينها */
const bodyOf = (c: Ctx): Record<string, unknown> => {
  try { const v = JSON.parse(c.http.request.raw() ?? ''); return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} }
}
const writes = (work: (c: Ctx, body: Record<string, unknown>) => Promise<Row>, draws = false): Handler => async (c) => {
  if (!may(c.user, CONFIGURE)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
  try { const p = await work(c, bodyOf(c)), d = draws ? await drawn(c, p) : null; return { json: { page: shown(p), ...(d ? { html: d.html, empty: d.empty } : {}) } } } catch (e) {
    const refuse = (field: string, message: string) => ValidationException.withMessages({ [field]: c.t(message) }, c.locale)
    if (e instanceof Invalid) throw refuse(e.path, e.message)
    if (e instanceof HandleRefused) throw refuse('handle', e.message)
    if (e instanceof pages.AlreadyStarted) return { json: { message: c.t('لمتجرك صفحة روابط بالفعل.') }, status: 409 }
    if (e instanceof pages.NotStarted) throw new Abort(404)
    if (e instanceof pages.Stale) return { json: { message: c.t('حُفظت الصفحة من مكان آخر بعد أن فتحتها. حدّثها ثم أعد تعديلك.'), page: shown(await pages.pageOf(c.bid)) }, status: 409 }
    throw e
  }
}
/** بعد كلّ حفظ: رسمُ المسودة كما حُفظت، وما فيها من عناصرَ فارغة. والرسمُ رسمُ الصفحة العامّة نفسُه */
const drawn = async (c: Ctx, p: Row) => { const d = await draw(c.bid, p.handle, salvage(p.draft), { preview: true }); return { html: d.html, policy: d.policy, empty: d.empty } }
const door = (handler: Handler) => (ctx: HttpContext) => merchant(ctx, handler).catch((e) => { if (!(e instanceof Sent)) throw e })

export default class BioController {
  index = door(async (c) => {
    const p = await pages.pageOf(c.bid)
    return { page: 'Admin/Bio/Editor', props: { page: shown(p), empty: p ? (await drawn(c, p)).empty : [], mayConfigure: may(c.user, CONFIGURE), choices: choices(), categories: await categories(c.bid, c.locale) } }
  })
  /** ما يُفتح في إطار المعاينة: المسودةُ المحفوظة */
  preview = door(async (c) => {
    const p = await pages.pageOf(c.bid)
    if (!p) throw new Abort(404)
    const { html, policy } = await drawn(c, p)
    c.http.response.header('content-type', 'text/html; charset=utf-8').header('content-security-policy', policy).send(html)
    throw new Sent()
  })
  products = door(async (c) => {
    const { q, ids } = c.http.request.qs(), list = ids !== undefined ? String(ids).split(',') /* قارئُ الاستعلام يقسم «1,2» قائمةً بنفسه، والواحدُ يبقى نصًّا */.filter((v) => /^\d{1,15}$/.test(v)).map(Number).slice(0, 24) : null
    return { json: await products(c.bid, c.locale, typeof q === 'string' ? q.slice(0, 80) : '', list) }
  })
  start = door(writes(async (c, body) => {
    const p = await pages.start(c.bid, body.handle)
    await log(c, 'bio', `أنشأ صفحة الروابط: ${p.handle}`)
    return p
  }))
  draft = door(writes((c, body) => pages.saveDraft(c.bid, body.draft, body.revision), true))
  handle = door(writes(async (c, body) => {
    const { from, page } = await pages.changeHandle(c.bid, body.handle)
    if (from !== page.handle) await log(c, 'bio', `بدّل رابط صفحة الروابط: ${from} ← ${page.handle}`)
    return page
  }))
}
