import { command, OK } from '../define.js'
import { stamp } from '../clock.js'

/** ExpirePaymentLinks ← PaymentLinks::expireDue — تحديثٌ واحد؛ لا يمسّ تحصيلًا ولا يخاطب Paymob */
export default command({
  name: 'payment-links:expire',
  description: 'وسمُ روابط الدفع المنتهية',
  async run(x) {
    const { count } = await x.exec(`update customer_payment_links set status = 'expired', updated_at = $1 where status = 'pending' and expires_at is not null and expires_at < $1`, [stamp()])
    x.info('انتهى: ' + count)
    return OK
  },
})
