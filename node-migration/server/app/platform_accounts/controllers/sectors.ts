/** C12 — SectorController (الكتابة). القراءةُ في T12 ‏(sectors.index وsectors.show) */
import type { HttpContext } from '@adonisjs/core/http'
import * as Rules from '../../core/validation/generated/super_admin_sector_controller.js'
import { back, platform } from '../http.js'
import { filled, int, intId, invalid, routeUrl, trim, type Casts } from '../support/ctx.js'

const SECTOR: Casts = { active: 'bool' }
const english = (v: any): string | null => (filled(v) ? trim(v) : null)

export default class SectorsController {
  store(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(Rules.store())
      const s = await x.create('sectors', { code: d.code, name: trim(d.name), name_en: english(d.name_en), icon: d.icon, sort: int(d.sort ?? 0), active: r.all.has('active') ? r.boolean('active') : true, system: 'abaad' })
      await x.log('created', 'أضاف قطاعًا: ' + s.name, { business_id: null, subject_id: s.id })
      return { to: routeUrl('super-admin.sectors.show', { id: s.id }), toast: { msg: x.__('أُضيف القطاع'), type: 'success' } }
    })
  }
  update(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const s = await x.findOrFail('sectors', intId(ctx.params.id)), d = await r.validateSet(Rules.update({ code: s.code, id: s.id })), active = r.all.has('active') ? r.boolean('active') : s.active
      if (s.active && !active && !(await x.exists('select 1 from sectors where active and id <> $1', [s.id]))) throw invalid(x, { active: x.__('لا يُطفأ آخرُ قطاعٍ نشط — إضافةُ الشركات تحتاجه.') })
      await x.save('sectors', s, { name: trim(d.name), name_en: english(d.name_en), icon: d.icon, sort: int(d.sort ?? s.sort), active }, SECTOR)
      await x.log('updated', 'عدّل القطاع: ' + s.name, { business_id: null, subject_id: s.id })
      return back(x.__('حُفظ القطاع'))
    })
  }
}
