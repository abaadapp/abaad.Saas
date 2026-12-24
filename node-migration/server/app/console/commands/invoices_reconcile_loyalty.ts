import { command, OK } from '../define.js'
import { reconcile } from '../support/loyalty.js'

export default command({
  name: 'customer-invoices:reconcile-loyalty',
  description: 'حسمُ نقاط الولاء لروابط دفعٍ سُدّدت ولم تُحسم نقاطُها',
  async run(x) { x.info('كُتبت نقاطٌ لـ: ' + (await reconcile(x))); return OK },
})
