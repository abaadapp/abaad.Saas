// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class InvoiceDeliveries {
  static fqcn = 'App\\Support\\InvoiceDeliveries'
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغى')
  }
}
R.register(InvoiceDeliveries)
