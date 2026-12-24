import { FAILED, OK, command } from '../define.js'
import { generated, has } from '../generated.js'

/** FulfilPaidIntents — مالٌ وصل ولم يُكتب طلبُه. المنطقُ كلُّه (PaidIntents وWebCheckout::place وPaymob::refund) عند C9؛ والقفلُ على صفّ النيّة، فلا طلبان ولو شغّله طرفان معًا */
export default command({
  name: 'store:fulfil-paid-intents',
  description: 'يُعيد إنشاء طلبات دفعات الموقع المقبوضة التي سقط إنشاؤها بعطبٍ في القاعدة',
  async run(x) {
    if (!has('website', 'PaidIntents')) { x.report(new Error('store:fulfil-paid-intents: PaidIntents (C9) is not in this tree — left to Laravel')); return FAILED }
    let made = 0, left = 0
    await generated('website', x, async ({ classOf, R }) => {
      const P = classOf('App\\Support\\Store\\PaidIntents')
      for (const [, intent] of R.each(await R.call(R.call(P.retryable(), 'orderBy', ['id']), 'get', []))) if (await P.fulfil(intent)) made++; else left++
    })
    x.info(`أُنشئ ${made}، وبقي ${left}`)
    return OK
  },
})
