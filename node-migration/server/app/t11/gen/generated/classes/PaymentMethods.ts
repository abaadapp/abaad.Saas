// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PaymentMethods {
  static fqcn = "App\\Support\\PaymentMethods"
  static get TRANSFER(): any { return R.once(this, 'TRANSFER', () => "تحويل بنكي") }
  static get CASH(): any { return R.once(this, 'CASH', () => "نقدي") }
  static get CARD(): any { return R.once(this, 'CARD', () => "بطاقة") }
  static get BANK_METHODS(): any { return R.once(this, 'BANK_METHODS', () => R.l(PaymentMethods.CARD, PaymentMethods.TRANSFER, "تحويل", "شيك", "بنك")) }

  static isBank($method: any): any {
if ($method != null) $method = R.s($method); 
return F.in_array(F.trim(R.s($method)), PaymentMethods.BANK_METHODS, true);
  }
}
R.register(PaymentMethods)
