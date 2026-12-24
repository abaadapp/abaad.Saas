// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { PaymentMethods as Base } from '../../../invoices/generated/classes/PaymentMethods.js'
import { extend } from '../../render/extend.js'

export const PaymentMethods: any = extend(
  Base,
  class extends (Base as any) {
    static get KEYS(): any {
      return R.once(this, 'KEYS', () =>
        R.m(
          [PaymentMethods.CASH, 'pay_cash'],
          [PaymentMethods.CARD, 'pay_card'],
          [PaymentMethods.TRANSFER, 'pay_transfer']
        )
      )
    }
    static enabled($settings: any): any {
      let $on: any, $label: any, $key: any, _t1: any
      $on = R.l()
      L1: for (const [k1, v1] of R.each(PaymentMethods.KEYS)) {
        $label = k1
        $key = v1
        if ((R.at($settings, $key) ?? '1') !== '0') {
          $on = R.put($on, [R.NEXT], R.cp($label))
        }
      }
      return R.t((_t1 = $on)) ? _t1 : R.l(PaymentMethods.CASH)
    }
  }
)
