// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Invoice } from './Invoice.js'
import { Business } from './Business.js'
import { R, F, DB } from '../../runtime/index.js'

export class Billing {
  static fqcn = "App\\Support\\Billing"
  static get PAID(): any { return R.once(this, 'PAID', () => "مدفوعة") }
  static get UNPAID(): any { return R.once(this, 'UNPAID', () => "غير مدفوعة") }
  static get KIND_MESSAGES(): any { return R.once(this, 'KIND_MESSAGES', () => "رسائل") }
  static get KIND_SUBSCRIPTION(): any { return R.once(this, 'KIND_SUBSCRIPTION', () => "اشتراك") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغاة") }

  static async hasPaidSubscription($business: any): Promise<any> {

return (await R.call(R.call(R.call(Invoice.query().where("business_id", R.prop($business, "id")), "where", ["status", Billing.PAID]), "where", ["kind", Billing.KIND_SUBSCRIPTION]), "exists", []));
  }

  static async nextNumber($businessId: any = null): Promise<any> {
let $last: any, $n: any; if ($businessId != null) $businessId = R.int($businessId); 
if (($businessId != null)) {
(await R.call(R.call(Business.query().whereKey($businessId), "lockForUpdate", []), "value", ["id"]));
}
if ((R.call(DB.connection(), "getDriverName", []) === "pgsql")) {
(await DB.select("select pg_advisory_xact_lock(hashtext('platform-invoice-number'))"));
}
$last = (await R.call(R.call(Invoice.query().where("number", "like", "INV-P-%"), "orderByRaw", ["LENGTH(number) DESC, number DESC"]), "value", ["number"]));
$n = (R.t($last) ? (R.int(F.substr($last, 6)) + 1) : 1);
return ("INV-P-" + R.s(F.str_pad(R.s($n), 4, "0", 0)));
  }
}
R.register(Billing)
