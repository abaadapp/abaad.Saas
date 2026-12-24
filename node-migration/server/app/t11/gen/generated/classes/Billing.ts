// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Invoice } from './Invoice.js'
import { R, F } from '../../runtime/index.js'

export class Billing {
  static fqcn = "App\\Support\\Billing"
  static get PAID(): any { return R.once(this, 'PAID', () => "مدفوعة") }
  static get UNPAID(): any { return R.once(this, 'UNPAID', () => "غير مدفوعة") }
  static get KIND_MESSAGES(): any { return R.once(this, 'KIND_MESSAGES', () => "رسائل") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغاة") }
  static get KIND_SUBSCRIPTION(): any { return R.once(this, 'KIND_SUBSCRIPTION', () => "اشتراك") }

  static async hasPaidSubscription($business: any): Promise<any> {

return (await R.call(R.call(R.call(Invoice.query().where("business_id", R.prop($business, "id")), "where", ["status", Billing.PAID]), "where", ["kind", Billing.KIND_SUBSCRIPTION]), "exists", []));
  }

  static async nextNumber(): Promise<any> {
let $last: any, $n: any; 
$last = (await R.call(R.call(Invoice.query().where("number", "like", "INV-P-%"), "orderByRaw", ["LENGTH(number) DESC, number DESC"]), "value", ["number"]));
$n = (R.t($last) ? (R.int(F.substr($last, 6)) + 1) : 1);
return ("INV-P-" + R.s(F.str_pad(R.s($n), 4, "0", 0)));
  }
}
R.register(Billing)
