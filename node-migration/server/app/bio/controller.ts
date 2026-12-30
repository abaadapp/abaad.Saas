/**
 * صفحة الروابط — الأبواب. قراءةُ المسودة لمن له القسم، وكلُّ كتابةٍ لمن له ‎bio.configure‎.
 * والمتجرُ الذي لم تُطلق له يجيبه البابُ العامّ 404 قبل أن يصل إلى هنا (settings/http.ts). الأجوبةُ JSON: لا شاشةَ في هذه الدفعة.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { ValidationException } from '../core/validation/index.js'
import { Abort, merchant, type Ctx, type Handler } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { laravelBase } from '../t4/env.js'
import { log, type Row } from '../website/base.js'
import { Invalid } from './document.js'
import { HandleRefused } from './handles.js'
import { CONFIGURE } from './launch.js'
import * as pages from './pages.js'

const shown = (p: Row | null) => p && {
  handle: p.handle, url: `${laravelBase}/l/${p.handle}`, draft: p.draft, revision: Number(p.draft_revision),
  published_revision: p.published_revision === null ? null : Number(p.published_revision), published_at: p.published_at, paused: p.paused,
}
/** الجسمُ كما أُرسل: مدخلاتُ النظام العامّةُ تقلب النصَّ الفارغَ ‎null‎ والكائنَ الفارغَ قائمةً، والوثيقةُ تفرّق بينها */
const bodyOf = (c: Ctx): Record<string, unknown> => {
  try { const v = JSON.parse(c.http.request.raw() ?? ''); return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} }
}
const writes = (work: (c: Ctx, body: Record<string, unknown>) => Promise<Row>): Handler => async (c) => {
  if (!may(c.user, CONFIGURE)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
  try { return { json: { page: shown(await work(c, bodyOf(c))) } } } catch (e) {
    const refuse = (field: string, message: string) => ValidationException.withMessages({ [field]: c.t(message) }, c.locale)
    if (e instanceof Invalid) throw refuse(e.path, e.message)
    if (e instanceof HandleRefused) throw refuse('handle', e.message)
    if (e instanceof pages.AlreadyStarted) return { json: { message: c.t('لمتجرك صفحة روابط بالفعل.') }, status: 409 }
    if (e instanceof pages.NotStarted) throw new Abort(404)
    if (e instanceof pages.Stale) return { json: { message: c.t('حُفظت الصفحة من مكان آخر بعد أن فتحتها. حدّثها ثم أعد تعديلك.'), revision: e.revision }, status: 409 }
    throw e
  }
}
const door = (handler: Handler) => (ctx: HttpContext) => merchant(ctx, handler)

export default class BioController {
  index = door(async (c) => ({ json: { page: shown(await pages.pageOf(c.bid)), may_configure: may(c.user, CONFIGURE) } }))
  start = door(writes(async (c, body) => {
    const p = await pages.start(c.bid, body.handle)
    await log(c, 'bio', `أنشأ صفحة الروابط: ${p.handle}`)
    return p
  }))
  draft = door(writes((c, body) => pages.saveDraft(c.bid, body.draft, body.revision)))
  handle = door(writes(async (c, body) => {
    const { from, page } = await pages.changeHandle(c.bid, body.handle)
    if (from !== page.handle) await log(c, 'bio', `بدّل رابط صفحة الروابط: ${from} ← ${page.handle}`)
    return page
  }))
}
