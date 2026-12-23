// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Cheques {
  static fqcn = 'App\\Support\\Cheques'
  static get BOUNCED(): any {
    return R.once(this, 'BOUNCED', () => 'مرتجع')
  }
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'تحت التحصيل')
  }
}
R.register(Cheques)
