// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SupplierInvoices {
  static fqcn = 'App\\Support\\SupplierInvoices'
  static get APPROVED(): any {
    return R.once(this, 'APPROVED', () => 'معتمد')
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغاة')
  }
  static get REJECTED(): any {
    return R.once(this, 'REJECTED', () => 'مرفوض')
  }
}
R.register(SupplierInvoices)
