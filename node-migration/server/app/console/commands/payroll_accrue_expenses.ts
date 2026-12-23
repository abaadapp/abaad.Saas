import { command, OK } from '../define.js'
import { day, parse } from '../clock.js'
import { chunkById } from '../support/eloquent.js'
import { mirrorOn, periodOption, syncMonth } from '../support/payroll.js'

/** AccruePayrollExpenses — الشهرُ الجاري لكلّ متجرٍ نشط، ثمّ ما بقي مفتوحًا من مسيرات شهورٍ أخرى؛ ومتجرٌ يسقط لا يُسقط البقيّة */
export default command({
  name: 'payroll:accrue-expenses',
  description: 'مستحقّ رواتب الموظفين في مصروفات الشهر (غير مدفوع حتى الصرف)',
  options: [{ name: 'dry', description: 'اعرض ولا تكتب' }, { name: 'period', value: true, description: 'شهرٌ بصيغة YYYY-MM (الافتراضي: الجاري)' }],
  async run(x, input) {
    const period = periodOption(input.value('period')), dry = input.flag('dry')
    let created = 0
    if (!(await mirrorOn(x))) { x.warn('الرواتب في المصاريف الشهرية موقوفةٌ من مدير المنصّة — لم يُكتب شيء.'); return OK }
    await chunkById(x, 'businesses', `status = 'نشط'`, [], 200, async (b) => {
      if (dry) { x.line(`  ${b.name} — يُوفَّق ${period.toFormat('yyyy-MM')}`); return }
      const bid = Number(b.id)
      try {
        created += await syncMonth(x, bid, period)
        for (const r of await x.q(`select period from payroll_runs where business_id = $1 and status in ('مسودة', 'معتمدة') and period <> $2`, [bid, day(period)])) await syncMonth(x, bid, parse(r.period))
      } catch (e: any) { x.report(e); x.warn(`  ${b.name} — تعذّر: ${e.message}`) }
    })
    x.info(dry ? 'انتهى العرض.' : `أُنشئ ${created} مصروف راتب.`)
    return OK
  },
})
