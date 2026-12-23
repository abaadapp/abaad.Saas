// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Crm {
  static fqcn = 'App\\Support\\Crm'
  static get ACTIVE(): any {
    return R.once(this, 'ACTIVE', () => 'active')
  }
}
R.register(Crm)
