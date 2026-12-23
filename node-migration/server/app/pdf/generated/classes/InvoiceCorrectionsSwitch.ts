// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class InvoiceCorrectionsSwitch {
  static fqcn = 'App\\Support\\InvoiceCorrectionsSwitch'
  static get KEY(): any {
    return R.once(this, 'KEY', () => 'customer_invoice_corrections')
  }
}
R.register(InvoiceCorrectionsSwitch)
