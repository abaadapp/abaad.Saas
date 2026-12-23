// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class AddonStock {
  static fqcn = 'App\\Support\\AddonStock'

  static each($addon: any): any {
    let $q: any
    if (!R.t(R.prop($addon, 'inventory_product_id'))) {
      return 0
    }
    $q = R.prop($addon, 'inventory_quantity')
    return $q == null ? 1 : F.max(0, R.num($q))
  }
}
R.register(AddonStock)
