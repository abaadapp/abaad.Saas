// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Recipe } from './Recipe.js'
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

  static units($consumed: any): any {
    let $out: any, $pid: any, $q: any, $u: any
    $out = R.l()
    L1: for (const [k1, v1] of R.each($consumed)) {
      $pid = k1
      $q = v1
      $u = Recipe.units($q)
      if ($u !== 0) {
        $out = R.put($out, [R.int($pid)], R.cp($u))
      }
    }
    return $out
  }
}
R.register(AddonStock)
