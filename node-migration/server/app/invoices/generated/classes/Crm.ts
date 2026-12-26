// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Crm {
  static fqcn = 'App\\Support\\Crm'
  static get ACTIVE(): any {
    return R.once(this, 'ACTIVE', () => 'active')
  }
}
R.register(Crm)
