// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppLink {
  static fqcn = "App\\Support\\WhatsAppLink"
  static get CONNECTED(): any { return R.once(this, 'CONNECTED', () => "connected") }
  static get BILLING_UNPROVEN(): any { return R.once(this, 'BILLING_UNPROVEN', () => "billing_unproven") }
  static get CONNECTING(): any { return R.once(this, 'CONNECTING', () => "connecting") }
  static get NEEDS_REGISTRATION(): any { return R.once(this, 'NEEDS_REGISTRATION', () => "needs_registration") }
  static get EXPIRED(): any { return R.once(this, 'EXPIRED', () => "expired") }
  static get REAUTH(): any { return R.once(this, 'REAUTH', () => "reauthorization_required") }
  static get ERROR(): any { return R.once(this, 'ERROR', () => "error") }
  static get DISCONNECTED(): any { return R.once(this, 'DISCONNECTED', () => "disconnected") }
  static get ALERT_DAYS(): any { return R.once(this, 'ALERT_DAYS', () => R.l(14, 7, 3)) }

  static alert($c: any): any {
let $left: any, $threshold: any; 
$left = WhatsAppLink.daysLeft($c);
if ((($left == null) || (R.cmp($left, 0) < 0))) {
return null;
}
L1: for (const [, v1] of R.each(F.array_reverse(WhatsAppLink.ALERT_DAYS))) {
$threshold = v1;
if ((R.cmp($left, $threshold) <= 0)) {
return $threshold;
}
}
return null;
  }

  static daysLeft($c: any): any {

if ((!R.t($c) || (R.prop($c, "token_expires_at") == null))) {
return null;
}
return R.int(F.floor(R.call(F.now(), "diffInDays", [R.prop($c, "token_expires_at"), false])));
  }

  static label($state: any): any {
let _t1: any; $state = R.s($state); 
return (_t1 = $state, (R.same(_t1, WhatsAppLink.CONNECTED)) ? F.__("متصل") : (R.same(_t1, WhatsAppLink.CONNECTING)) ? F.__("جاري الربط") : (R.same(_t1, WhatsAppLink.NEEDS_REGISTRATION)) ? F.__("بقي تفعيل الرقم") : (R.same(_t1, WhatsAppLink.BILLING_UNPROVEN)) ? F.__("بانتظار إثبات الفوترة") : (R.same(_t1, WhatsAppLink.REAUTH)) ? F.__("يحتاج إعادة تفويض") : (R.same(_t1, WhatsAppLink.EXPIRED)) ? F.__("انتهت صلاحية التفويض") : (R.same(_t1, WhatsAppLink.ERROR)) ? F.__("حدث خطأ") : F.__("غير متصل"));
  }

  static async state($c: any): Promise<any> {

if ((!R.t($c) || R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))) {
return WhatsAppLink.DISCONNECTED;
}
if ((R.same(R.prop($c, "status"), WhatsAppConnection.EXPIRED) || ((R.prop($c, "token_expires_at") != null) && R.t(R.call(R.prop($c, "token_expires_at"), "isPast", []))))) {
return WhatsAppLink.EXPIRED;
}
if (R.same(R.prop($c, "status"), WhatsAppConnection.REVOKED)) {
return WhatsAppLink.REAUTH;
}
if (R.t(WhatsAppOwnApp.awaitsBilling($c))) {
return WhatsAppLink.BILLING_UNPROVEN;
}
if (R.t(WhatsAppOnboarding.awaitsRegistration($c))) {
return WhatsAppLink.NEEDS_REGISTRATION;
}
if (R.same(R.prop($c, "status"), WhatsAppConnection.PENDING)) {
return WhatsAppLink.CONNECTING;
}
if (R.same(R.prop($c, "status"), WhatsAppConnection.ERROR)) {
return WhatsAppLink.ERROR;
}
if ((F.filled(R.prop($c, "phone_number_id")) && ((await WhatsAppBillingLock.stop($c)) != null))) {
return WhatsAppLink.BILLING_UNPROVEN;
}
if ((R.same(R.prop($c, "status"), WhatsAppConnection.REAUTH) || ((WhatsAppLink.daysLeft($c) != null) && (R.cmp(WhatsAppLink.daysLeft($c), R.at(WhatsAppLink.ALERT_DAYS, 0)) <= 0)))) {
return WhatsAppLink.REAUTH;
}
if (F.blank(R.prop($c, "phone_number_id"))) {
return WhatsAppLink.CONNECTING;
}
return (R.same(R.prop($c, "status"), WhatsAppConnection.ACTIVE) ? WhatsAppLink.CONNECTED : WhatsAppLink.ERROR);
  }

  static async view($c: any): Promise<any> {
let $state: any; 
$state = (await WhatsAppLink.state($c));
return R.m(["state", $state], ["label", WhatsAppLink.label($state)], ["waba_id", R.prop($c, "waba_id")], ["meta_business_id", R.prop($c, "meta_business_id")], ["phone_number_id", R.prop($c, "phone_number_id")], ["display_phone_number", R.prop($c, "display_phone_number")], ["coexistence", R.t(R.prop($c, "coexistence"))], ["sync", (await WhatsAppCoexistence.view($c))], ["connected_at", R.call(F.optional(R.prop($c, "connected_at")), "format", ["Y-m-d H:i"])], ["connected_by", R.prop((await R.prop($c, "connectedBy")), "name")], ["last_webhook_at", R.call(F.optional(R.prop($c, "last_webhook_at")), "format", ["Y-m-d H:i"])], ["expires_at", R.call(F.optional(R.prop($c, "token_expires_at")), "format", ["Y-m-d"])], ["days_left", WhatsAppLink.daysLeft($c)], ["alert_days", WhatsAppLink.alert($c)], ["error_code", R.prop($c, "last_error_code")], ["error_message", R.prop($c, "last_error_message")]);
  }
}
R.register(WhatsAppLink)
