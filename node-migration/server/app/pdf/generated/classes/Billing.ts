// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Billing {
  static fqcn = 'App\\Support\\Billing'
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'مدفوعة')
  }
  static get KIND_SUBSCRIPTION(): any {
    return R.once(this, 'KIND_SUBSCRIPTION', () => 'اشتراك')
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغاة')
  }

  static extend($from: any, $cycle: any): any {
    let _t1: any
    if ($cycle != null) $cycle = R.s($cycle)
    return (
      (_t1 = $cycle),
      _t1 === 'yearly'
        ? R.call(R.call($from, 'copy', []), 'addYearsNoOverflow', [1])
        : _t1 === 'semiannual'
          ? R.call(R.call($from, 'copy', []), 'addMonthsNoOverflow', [6])
          : R.call(R.call($from, 'copy', []), 'addMonthsNoOverflow', [1])
    )
  }
}
R.register(Billing)
