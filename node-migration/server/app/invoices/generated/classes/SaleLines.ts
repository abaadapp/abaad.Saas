// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SaleLines {
  static fqcn = 'App\\Support\\SaleLines'
  static get SETTLING(): any {
    return R.once(this, 'SETTLING', () => 'settling')
  }
  static get POS(): any {
    return R.once(this, 'POS', () => 'pos')
  }
  static get WEBSITE(): any {
    return R.once(this, 'WEBSITE', () => 'website')
  }
  businessId: any
  pinnedBoutiquePrices: any = null
}
R.register(SaleLines)
