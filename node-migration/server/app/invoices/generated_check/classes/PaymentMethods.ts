// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { SalesChannel } from './SalesChannel.js'
import { R, F } from '../../render/runtime.js'

export class PaymentMethods {
  static fqcn = 'App\\Support\\PaymentMethods'
  static get CARD(): any {
    return R.once(this, 'CARD', () => 'بطاقة')
  }
  static get TRANSFER(): any {
    return R.once(this, 'TRANSFER', () => 'تحويل بنكي')
  }
  static get CASH(): any {
    return R.once(this, 'CASH', () => 'نقدي')
  }

  static awaitsCashOnDelivery($order: any): any {
    return (
      R.same(R.s(R.prop($order, 'payment_method')), PaymentMethods.CASH) &&
      R.same(R.prop($order, 'channel'), SalesChannel.WEBSITE) &&
      R.s(R.prop($order, 'payment_status')) === 'غير مدفوع'
    )
  }

  static onReceipt($order: any): any {
    let $method: any
    $method = R.s(R.prop($order, 'payment_method'))
    if (R.same($method, PaymentMethods.CARD)) {
      return F.__('فيزا')
    }
    if (R.t(PaymentMethods.awaitsCashOnDelivery($order))) {
      return F.__('الدفع عند الاستلام')
    }
    return F.__($method)
  }
}
R.register(PaymentMethods)
