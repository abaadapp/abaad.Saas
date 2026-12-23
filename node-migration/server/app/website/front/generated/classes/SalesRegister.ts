// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SalesRegister {
  static fqcn = "App\\Support\\Lists\\SalesRegister"
  static get PAID(): any { return R.once(this, 'PAID', () => "مدفوع") }
  static get VOID(): any { return R.once(this, 'VOID', () => "ملغى") }
  static get PARTIAL(): any { return R.once(this, 'PARTIAL', () => "مدفوع جزئيًا") }
  static get UNPAID(): any { return R.once(this, 'UNPAID', () => "غير مدفوع") }
}
R.register(SalesRegister)
