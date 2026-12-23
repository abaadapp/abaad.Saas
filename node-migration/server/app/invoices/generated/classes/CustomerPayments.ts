// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerPayments {
  static fqcn = 'App\\Support\\CustomerPayments'
  static get METHODS(): any {
    return R.once(this, 'METHODS', () => R.l('نقدي', 'بطاقة', 'تحويل', 'شيك'))
  }
  static get PAYMOB(): any {
    return R.once(this, 'PAYMOB', () => 'Paymob')
  }

  static sideFor($method: any): any {
    let _t1: any
    $method = R.s($method)
    return (
      (_t1 = $method),
      _t1 === 'نقدي' ? 'cash' : R.same(_t1, CustomerPayments.PAYMOB) ? 'paymob_clearing' : 'bank'
    )
  }
}
R.register(CustomerPayments)
