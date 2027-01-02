/** أتمتةُ أحداث واتساب — الأبواب. القراءةُ لمن له قسمُ التكاملات، والكتابةُ لصاحب الحساب كسائر أتمتة واتساب. والمتجرُ الذي لم تُفتح له: 404 */
import type { HttpContext } from '@adonisjs/core/http'
import { ValidationException } from '../core/validation/index.js'
import { Abort, back, merchant, type Ctx, type Handler } from '../settings/http.js'
import { isOwner } from '../settings/permissions.js'
import { log as activity, planned } from '../website/base.js'
import { throttled } from '../website/throttle.js'
import { type Engine, withEngine } from './engine.js'
import * as flows from './flows.js'

const door = (work: (c: Ctx, e: Engine) => ReturnType<Handler>, writes = false) => (ctx: HttpContext) =>
  throttled(ctx, () => merchant(ctx, planned(async (c) => withEngine(c.locale, async (e) => {
    if (!(await e.allows(c.bid))) throw new Abort(404)
    if (writes && !isOwner(c.user)) throw ValidationException.withMessages({ publish: c.t('هذا الإعداد لصاحب الحساب.') }, c.locale)
    try { return await work(c, e) } catch (err) {
      if (!(err instanceof flows.Refused)) throw err
      if (err.message === 'gone') throw new Abort(404)
      throw ValidationException.withMessages({ [err.field]: c.t(err.message, { ...err.replace, ...(err.replace.label ? { label: c.t(String(err.replace.label)) } : {}) }) }, c.locale)
    }
  }))))
/** الجسمُ كما أُرسل: الشروطُ كائنٌ وقوائم، والمدخلاتُ العامّةُ تقلب الفارغَ منها */
const bodyOf = (c: Ctx): Record<string, unknown> => { try { const v = JSON.parse(c.http.request.raw() ?? ''); return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} } }
const note = (c: Ctx, name: string, did: string) => activity(c, 'settings', `واتساب — أتمتة الأحداث «${name}»: ${did}`)
const kept = (work: (c: Ctx, e: Engine) => Promise<{ flow: Record<string, any>; published: boolean }>) => door(async (c, e) => {
  const { flow, published } = await work(c, e)
  await note(c, flow.name, published ? 'نُشرت' : 'حُفظت مسوّدة')
  return back({ msg: c.t(published ? 'نُشرت الأتمتة.' : 'حُفظت مسوّدة.'), type: 'success' })
}, true)

export default class FlowsController {
  index = door(async (c, e) => ({ page: 'Admin/Integrations/WhatsappFlows', props: { view: await flows.view(e, c.bid, isOwner(c.user), c.t), ...(await e.tabs(c.bid, c.http.request.qs().app)) } }))
  runs = door(async (c, e) => ({ json: await flows.log(e, c.bid, c.http.request.qs(), isOwner(c.user), c.t) }))
  store = kept((c, e) => flows.save(e, c.bid, c.user.id, bodyOf(c), null))
  update = kept((c, e) => flows.save(e, c.bid, c.user.id, bodyOf(c), String(c.http.params.flow)))
  status = door(async (c, e) => {
    const f = await flows.setStatus(e, c.bid, String(c.http.params.flow), bodyOf(c).status), on = f.status === 'published'
    await note(c, f.name, on ? 'شُغّلت' : 'أُوقفت')
    return back({ msg: c.t(on ? 'تعمل الأتمتة.' : 'أُوقفت الأتمتة.'), type: 'success' })
  }, true)
  destroy = door(async (c) => {
    const f = await flows.remove(c.bid, String(c.http.params.flow)); if (!f) throw new Abort(404)
    await note(c, f.name, 'حُذفت')
    return back({ msg: c.t('حُذفت الأتمتة.'), type: 'success' })
  }, true)
  sync = door(async (c, e) => {
    const mine = await flows.refresh(e, c.bid), ok = (await e.syncNotices(c.bid)) !== false && mine.ok
    return back({ msg: c.t(ok ? 'حُدّثت حال القوالب من واتساب.' : 'تعذّر الاتصال بواتساب — حاول بعد قليل.'), type: ok ? 'success' : 'warning' })
  }, true)
}
