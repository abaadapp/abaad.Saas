import { command, OK } from '../define.js'
import { ORDER, SALE, recordSale } from '../support/books.js'
import { trialTotals } from '../support/ledger.js'
import { strLimit } from '../support/str.js'
import { amount3 } from '../../t3/money.js'


/** PostMissingSales — بيعاتٌ لا قيدَ لها البتّة تُرحَّل واحدةً واحدة؛ ومتجرٌ مبيعاتُه مرحَّلةٌ ملخَّصةً يُتخطّى ما لم يُجبَر */
export default command({
  name: 'finance:post-missing-sales',
  description: 'ترحيل قيود المبيعات الغائبة عن دفتر الأستاذ',
  options: [{ name: 'business', value: true, description: 'متجرٌ بعينه' }, { name: 'dry-run', description: 'عدٌّ بلا كتابة' }, { name: 'force', description: 'رحّل ولو كانت مبيعاتُه ملخَّصةً شهريًّا' }],
  async run(x, input) {
    const dry = input.flag('dry-run'), only = input.value('business')
    const businesses = only !== null && only !== '' && only !== '0' ? await x.q('select id, name from businesses where id = $1 order by id', [only]) : await x.q('select id, name from businesses order by id')
    let posted = 0
    for (const b of businesses) {
      const orders = await x.q(`select * from orders where business_id = $1 and is_held = false and status <> 'ملغي'
        and not exists (select 1 from journal_entries where journal_entries.sourceable_id = orders.id and journal_entries.sourceable_type = $2) order by id`, [b.id, ORDER])
      if (!orders.length) continue
      const summarised = await x.one('select 1 from journal_entries where business_id = $1 and source = $2 and sourceable_id is null limit 1', [b.id, SALE])
      if (summarised && !input.flag('force')) { x.warn(`  تُخُطّي ${b.name}: مبيعاتُه مرحَّلةٌ ملخَّصًا شهريًّا — استعمل --force إن كنت متأكّدًا`); continue }
      x.line(`${b.name}: ${orders.length} فاتورة بلا قيد`)
      if (dry) continue
      const refused: { number: string; at: string; why: string }[] = []
      for (const o of orders) {
        try { await recordSale(x, o); posted++ } catch (e: any) {
          x.warn(`  ${o.number}: ${e.message}`)
          refused.push({ number: String(o.number), at: String(o.ordered_at ?? ''), why: strLimit(e.message, 200) })
        }
      }
      if (refused.length) {
        const why = Object.entries(refused.reduce<Record<string, number>>((m, r) => { m[r.why] = (m[r.why] ?? 0) + 1; return m }, {})).sort((p, q) => q[1] - p[1])
        x.report('finance:post-missing-sales: بيعاتٌ ما زالت بلا قيد', { business: Number(b.id), failed: refused.length, oldest: refused.map((r) => r.at).sort()[0], orders: refused.slice(0, 10).map((r) => r.number), why: Object.fromEntries(why.slice(0, 5)) })
      }
    }
    x.info(dry ? 'عدٌّ بلا كتابة — لم يُكتب شيء' : `رُحّلت ${posted} فاتورة`)
    for (const b of businesses) {
      const t = await trialTotals(x, Number(b.id))
      x.line(`${b.name} — مدين ${amount3(t.debit)} / دائن ${amount3(t.credit)}${t.balanced ? ' ✓' : ' ✗ غير متوازن'}`)
    }
    return OK
  },
})
