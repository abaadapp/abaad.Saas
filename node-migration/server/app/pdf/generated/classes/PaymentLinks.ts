// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PaymobSettings } from './PaymobSettings.js'
import { R } from '../../runtime/index.js'

export class PaymentLinks {
  static fqcn = 'App\\Support\\PaymentLinks'

  static async gateway($businessId: any): Promise<any> {
    let $row: any
    $businessId = R.int($businessId)
    $row = await PaymobSettings.row($businessId)
    return R.call($row, 'linksReady', [], true) === true ? $row : null
  }

  static async ready($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return (await PaymentLinks.gateway($businessId)) != null
  }
}
R.register(PaymentLinks)
