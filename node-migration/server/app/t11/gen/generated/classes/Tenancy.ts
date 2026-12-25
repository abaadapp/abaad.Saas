// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Billing } from './Billing.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class Tenancy {
  static fqcn = "App\\Support\\Tenancy"
  static get USER_REMOVED(): any { return R.once(this, 'USER_REMOVED', () => "user_removed") }
  static get BLOCKED_USER(): any { return R.once(this, 'BLOCKED_USER', () => R.l("موقوف", "معطل", "معطّل")) }
  static get USER_SUSPENDED(): any { return R.once(this, 'USER_SUSPENDED', () => "user_suspended") }
  static get BLOCKED_BUSINESS(): any { return R.once(this, 'BLOCKED_BUSINESS', () => R.l("معطل", "معطّل")) }
  static get BUSINESS_DISABLED(): any { return R.once(this, 'BUSINESS_DISABLED', () => "business_disabled") }
  static get AWAITING_PAYMENT(): any { return R.once(this, 'AWAITING_PAYMENT', () => "awaiting_payment") }
  static get SUBSCRIPTION_EXPIRED(): any { return R.once(this, 'SUBSCRIPTION_EXPIRED', () => "subscription_expired") }

  static async blockReason($user: any): Promise<any> {
let $business: any; 
if (($user == null)) {
return null;
}
if (R.t(R.call($user, "isSuperAdmin", []))) {
if ((F.method_exists($user, "trashed") && R.t(R.call($user, "trashed", [])))) {
return Tenancy.USER_REMOVED;
}
return (F.in_array(R.s(R.prop($user, "status")), Tenancy.BLOCKED_USER, true) ? Tenancy.USER_SUSPENDED : null);
}
if ((F.method_exists($user, "trashed") && R.t(R.call($user, "trashed", [])))) {
return Tenancy.USER_REMOVED;
}
if (F.in_array(R.s(R.prop($user, "status")), Tenancy.BLOCKED_USER, true)) {
return Tenancy.USER_SUSPENDED;
}
$business = (await R.prop($user, "business"));
if (!R.t($business)) {
return null;
}
if (F.in_array(R.s(R.prop($business, "status")), Tenancy.BLOCKED_BUSINESS, true)) {
return Tenancy.BUSINESS_DISABLED;
}
if (R.same(R.s(R.prop($business, "status")), Business.AWAITING_PAYMENT)) {
return Tenancy.AWAITING_PAYMENT;
}
if (R.t((await Tenancy.locked($business)))) {
return Tenancy.SUBSCRIPTION_EXPIRED;
}
return null;
  }

  static daysLeft($business: any): any {

if (!R.t(R.prop($business, "ends_at"))) {
return null;
}
return R.int(R.call(R.call(F.now(), "startOfDay", []), "diffInDays", [R.call(R.prop($business, "ends_at"), "startOfDay", []), false]));
  }

  static expired($business: any): any {

return ((R.prop($business, "ends_at") != null) && R.t(R.call(R.call(R.prop($business, "ends_at"), "endOfDay", []), "isPast", [])));
  }

  static async graceDays(): Promise<any> {

return F.max(0, R.int((await Tenancy.platform("grace_days", 7))));
  }

  static async graceDaysFor($business: any): Promise<any> {

return (R.t((await Tenancy.isUnpaidSelfSignup($business))) ? 0 : (await Tenancy.graceDays()));
  }

  static async graceLeft($business: any): Promise<any> {

if (!R.t(Tenancy.expired($business))) {
return null;
}
return F.max(0, R.int(R.call(R.call(F.now(), "startOfDay", []), "diffInDays", [(await Tenancy.locksAt($business)), false])));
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

  static async maintenance(): Promise<any> {

return (R.s((await Tenancy.platform("maintenance_mode", "0"))) === "1");
  }

  static async platform($key: any, $default: any = null): Promise<any> {
let $value: any; $key = R.s($key); 
$value = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "value", ["value"]));
return ((($value == null) || ($value === "")) ? $default : $value);
  }

  static async supportViewOnly($user: any): Promise<any> {
let _t1: any; 
if (($user == null)) {
return null;
}
if (R.t((await Tenancy.maintenance()))) {
return F.__("النظام في وضع الصيانة");
}
return (_t1 = (await Tenancy.blockReason($user)), (R.same(_t1, Tenancy.USER_SUSPENDED)) ? F.__("الحساب موقوف") : (R.same(_t1, Tenancy.USER_REMOVED)) ? F.__("الحساب محذوف") : (R.same(_t1, Tenancy.BUSINESS_DISABLED)) ? F.__("المتجر معطَّل") : (R.same(_t1, Tenancy.SUBSCRIPTION_EXPIRED)) ? F.__("اشتراك المتجر منتهٍ") : (R.same(_t1, Tenancy.AWAITING_PAYMENT)) ? F.__("اشتراك المتجر بانتظار السداد") : null);
  }
}
R.register(Tenancy)
