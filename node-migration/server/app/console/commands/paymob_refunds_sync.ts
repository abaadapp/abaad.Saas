import { command, FAILED, OK } from '../define.js'
import { follow } from '../../finance/support/paymob_entries.js'
import { enabled, ENTRY, LOG, register, SPOKEN, told } from '../../finance/support/paymob_refunds.js'

/** يبني سجلّ استرجاعات Paymob ممّا حُفظ من إشعاراتها قبل أن يوجد. بيدٍ لا في الجدول، ولا يكتب في غير السجلّ، ولا يخاطب Paymob */
export default command({
  name: 'paymob:refunds-sync',
  description: 'بناءُ سجلّ استرجاعات Paymob من الإشعارات المحفوظة',
  options: [{ name: 'business', value: true, description: 'متجرٌ بعينه' }, { name: 'dry', description: 'اعرض ولا تكتب' }],
  async run(x, input) {
    const only = input.value('business'), dry = input.flag('dry')
    let found = 0, wrote = 0, failed = 0
    for (const [of, table] of [['intent', 'store_payment_intents'], ['link', 'customer_payment_links']] as const) {
      for (const p of await x.q(`select * from ${table} p where ${SPOKEN[of]}${only ? ' and p.business_id = $1' : ''} order by p.id`, only ? [only] : [])) {
        // العرضُ يعدّ كلَّ المتاجر، والكتابةُ لمن فُتح له المفتاحُ وحدَه
        if (!dry && !enabled(LOG, Number(p.business_id))) continue
        try { found += told(of, p).length; if (!dry) wrote += await register(x, of, Number(p.id), 'backfill') } catch (e: any) { failed++; x.error(`  ${of}:${p.id}: ${e.message}`) }
      }
    }
    // وما لم يُثبت بعد ممّا وصل: يُثبت. وما بُني الآن من القديم لا يُكتب له قيد
    if (!dry) for (const b of await x.q('select distinct business_id as id from paymob_refunds')) if ((!only || Number(only) === Number(b.id)) && enabled(ENTRY, Number(b.id))) await follow({ x, bid: Number(b.id) })
    x.info(dry ? `${found} استرجاعًا في الإشعارات المحفوظة. لم يُكتب شيء.` : `${found} استرجاعًا، كُتب منها أو صُحّح ${wrote}، وتعذّر ${failed}.`)
    return failed ? FAILED : OK
  },
})
