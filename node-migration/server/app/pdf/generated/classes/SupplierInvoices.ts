// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SupplierInvoices {
  static fqcn = 'App\\Support\\SupplierInvoices'
  static get APPROVED(): any {
    return R.once(this, 'APPROVED', () => 'معتمد')
  }
}
