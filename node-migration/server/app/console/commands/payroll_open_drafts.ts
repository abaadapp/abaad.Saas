import { command, OK } from '../define.js'
import { chunkById } from '../support/eloquent.js'
import { autoDraft, openDraft, periodOption } from '../support/payroll.js'

/** OpenPayrollDrafts — لمن شغّل «فتح المسودّة تلقائيًّا». السياسةُ غيرُ متاحةٍ في الكود اليوم، فلا يفتح شيئًا في الإنتاج */
export default command({
  name: 'payroll:open-drafts',
  description: 'فتحُ مسودّة مسيرة الشهر للمتاجر التي فعّلت الفتحَ التلقائيّ',
  options: [{ name: 'dry', description: 'اعرض ولا تكتب' }, { name: 'period', value: true, description: 'شهرٌ بصيغة YYYY-MM (الافتراضي: الجاري)' }],
  async run(x, input) {
    const period = periodOption(input.value('period')), dry = input.flag('dry')
    let opened = 0
    await chunkById(x, 'businesses', `status = 'نشط'`, [], 200, async (b) => {
      const bid = Number(b.id)
      if (!(await autoDraft(x, bid))) return
      if (dry) { x.line(`  ${b.name} — تُفتح مسودّة ${period.toFormat('yyyy-MM')}`); return }
      if (await openDraft(x, bid, period, null)) { x.line(`  ${b.name} — فُتحت مسودّة ${period.toFormat('yyyy-MM')}`); opened++ }
    })
    x.info(dry ? 'انتهى العرض.' : `فُتحت ${opened} مسودّة.`)
    return OK
  },
})
