// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BusinessTypes {
  static fqcn = 'App\\Support\\BusinessTypes'
  static get B2B(): any {
    return R.once(this, 'B2B', () => R.l(BusinessTypes.CHEMICALS))
  }
  static get CHEMICALS(): any {
    return R.once(this, 'CHEMICALS', () => 'مواد كيميائية')
  }
}
R.register(BusinessTypes)
