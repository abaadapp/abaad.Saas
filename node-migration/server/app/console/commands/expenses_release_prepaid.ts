import { command, FAILED, OK } from '../define.js'
import { day, now } from '../clock.js'
import { releasePrepaid } from '../support/books.js'

/** ReleasePrepaidExpenses — إخفاقُ مصروفٍ لا يوقف بقيّتها، ويُخرج برمز فشل */
export default command({
  name: 'expenses:release-prepaid',
  description: 'تحريرُ حصص المصروفات المدفوعة مقدّمًا إلى مصروفها في شهرها',
  options: [{ name: 'dry', description: 'اعرض ولا تكتب' }],
  async run(x, input) {
    const dry = input.flag('dry')
    let released = 0, failed = 0
    const ids = (await x.q('select distinct expense_id from expense_prepaid_releases where journal_entry_id is null and month <= $1', [day(now().startOf('month'))])).map((r) => Number(r.expense_id))
    for (const id of ids) {
      const expense = await x.one('select * from expenses where id = $1', [id])
      if (!expense) continue
      if (dry) { x.line(`  مصروف #${id} — تُحرَّر حصصُه الحالّة`); continue }
      try { released += await releasePrepaid(x, expense) } catch (e: any) { failed++; x.error(`  مصروف #${id}: ${e.message}`) }
    }
    x.info(dry ? 'انتهى العرض.' : `حُرّرت ${released} حصّة، وتعذّر ${failed}.`)
    return failed > 0 ? FAILED : OK
  },
})
