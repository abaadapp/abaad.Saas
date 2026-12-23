// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SupplierBillNature {
  static fqcn = 'App\\Support\\SupplierBillNature'
  static get SUPPORTED(): any {
    return R.once(this, 'SUPPORTED', () =>
      R.l(
        SupplierBillNature.STOCK,
        SupplierBillNature.OPERATING,
        SupplierBillNature.DIRECT_NONSTOCK
      )
    )
  }
  static get STOCK(): any {
    return R.once(this, 'STOCK', () => 'stock')
  }
  static get OPERATING(): any {
    return R.once(this, 'OPERATING', () => 'operating')
  }
  static get DIRECT_NONSTOCK(): any {
    return R.once(this, 'DIRECT_NONSTOCK', () => 'direct_nonstock')
  }
}
R.register(SupplierBillNature)
