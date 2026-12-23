// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BusinessTypes } from './BusinessTypes.js'
import { R, F } from '../../render/runtime.js'

export class Quotations {
  static fqcn = 'App\\Support\\Quotations'

  static hosted($business: any): any {
    return $business != null && F.in_array(R.prop($business, 'type'), BusinessTypes.B2B, true)
  }
}
R.register(Quotations)
