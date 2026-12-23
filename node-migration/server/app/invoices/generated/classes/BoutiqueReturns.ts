// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueReturns {
  static fqcn = 'App\\Support\\BoutiqueReturns'
  static get SOURCE(): any {
    return R.once(this, 'SOURCE', () => 'مرتجع بوتيك')
  }
}
R.register(BoutiqueReturns)
