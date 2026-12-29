// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class PurchaseOrders {
  static fqcn = 'App\\Support\\PurchaseOrders'

  static methodLabel($method: any): any {
    if ($method != null) $method = R.s($method)
    return $method == null || $method === '' ? '' : F.__($method)
  }
}
R.register(PurchaseOrders)
