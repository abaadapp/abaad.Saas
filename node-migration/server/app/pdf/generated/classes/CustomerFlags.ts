// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CustomerFlags {
  static fqcn = 'App\\Support\\CustomerFlags'
  static get OVERRIDE(): any {
    return R.once(this, 'OVERRIDE', () => 'customer.block_override')
  }
}
R.register(CustomerFlags)
