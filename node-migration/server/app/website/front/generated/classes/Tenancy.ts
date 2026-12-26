// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Billing } from './Billing.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class Tenancy {
  static fqcn = "App\\Support\\Tenancy"

  static expired($business: any): any {

return ((R.prop($business, "ends_at") != null) && R.t(R.call(R.call(R.prop($business, "ends_at"), "endOfDay", []), "isPast", [])));
  }

  static async graceDays(): Promise<any> {

return F.max(0, R.int((await Tenancy.platform("grace_days", 7))));
  }

  static async graceDaysFor($business: any): Promise<any> {

return (R.t((await Tenancy.isUnpaidSelfSignup($business))) ? 0 : (await Tenancy.graceDays()));
  }

  static async isUnpaidSelfSignup($business: any): Promise<any> {

return (((($business != null) && R.same(R.prop($business, "registration_source"), Business.SOURCE_SELF_SIGNUP)) && !R.t(R.prop($business, "is_demo"))) && !R.t((await Billing.hasPaidSubscription($business))));
  }

  static async locked($business: any): Promise<any> {

if (!R.t(Tenancy.expired($business))) {
return false;
}
if (R.t((await Tenancy.isUnpaidSelfSignup($business)))) {
return true;
}
if ((R.s((await Tenancy.platform("auto_suspend", "1"))) === "0")) {
return false;
}
return (R.call((await Tenancy.locksAt($business)), "isPast", [], true) ?? false);
  }

  static async locksAt($business: any): Promise<any> {

return R.call(R.call(R.prop($business, "ends_at"), "endOfDay", [], true), "addDays", [(await Tenancy.graceDaysFor($business))], true);
  }

  static async platform($key: any, $default: any = null): Promise<any> {
let $value: any; $key = R.s($key); 
$value = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "value", ["value"]));
return ((($value == null) || ($value === "")) ? $default : $value);
  }
}
R.register(Tenancy)
