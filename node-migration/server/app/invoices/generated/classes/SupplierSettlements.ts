// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F, Carbon } from '../../render/runtime.js'

export class SupplierSettlements {
  static fqcn = 'App\\Support\\SupplierSettlements'
  static get TZ(): any {
    return R.once(this, 'TZ', () => 'Asia/Muscat')
  }

  static isReady($s: any): any {
    return R.call(F.now(), 'gte', [SupplierSettlements.readyAt(R.prop($s, 'month'))])
  }

  static readyAt($month: any): any {
    $month = R.s($month)
    return R.call(
      Carbon.createFromFormat('Y-m-d H:i:s', R.s($month) + '-01 00:00:00', SupplierSettlements.TZ),
      'addMonth',
      []
    )
  }

  static today(): any {
    return Carbon.parse(R.call(F.now(SupplierSettlements.TZ), 'toDateString', []))
  }
}
R.register(SupplierSettlements)
