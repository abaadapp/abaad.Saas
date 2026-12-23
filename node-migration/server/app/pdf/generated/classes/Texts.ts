// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Texts {
  static fqcn = 'App\\Support\\RibbonPortal\\Texts'
  static get LANGS(): any {
    return R.once(this, 'LANGS', () => R.l('ar', 'en'))
  }
}
R.register(Texts)
