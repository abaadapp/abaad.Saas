// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PaymentGateway } from './PaymentGateway.js'
import { R } from '../../render/runtime.js'

export class PaymobSettings {
  static fqcn = 'App\\Support\\Store\\PaymobSettings'

  static async row($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await R.call(
      R.call(PaymentGateway.query().where('business_id', $businessId), 'where', [
        'provider',
        PaymentGateway.PAYMOB,
      ]),
      'first',
      []
    )
  }
}
R.register(PaymobSettings)
