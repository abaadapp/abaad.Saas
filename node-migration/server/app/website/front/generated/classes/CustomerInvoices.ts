// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CustomerInvoices {
  static fqcn = "App\\Support\\CustomerInvoices"
  static get NOTE_MANUAL(): any { return R.once(this, 'NOTE_MANUAL', () => "يدوي") }
}
R.register(CustomerInvoices)
