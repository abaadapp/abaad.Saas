// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { Setting } from './Setting.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppAutoReply {
  static fqcn = "App\\Support\\WhatsAppAutoReply"
  static get KEYS(): any { return R.once(this, 'KEYS', () => R.l(WhatsAppAutoReply.ENABLED, WhatsAppAutoReply.TEXT_AR, WhatsAppAutoReply.TEXT_EN, WhatsAppAutoReply.BRANCH, WhatsAppAutoReply.COOLDOWN)) }
  static get COOLDOWN(): any { return R.once(this, 'COOLDOWN', () => "whatsapp_autoreply_cooldown_hours") }
  static get DEFAULT_COOLDOWN(): any { return R.once(this, 'DEFAULT_COOLDOWN', () => 12) }
  static get ENABLED(): any { return R.once(this, 'ENABLED', () => "whatsapp_autoreply_enabled") }
  static get TEXT_AR(): any { return R.once(this, 'TEXT_AR', () => "whatsapp_autoreply_ar") }
  static get TEXT_EN(): any { return R.once(this, 'TEXT_EN', () => "whatsapp_autoreply_en") }
  static get BRANCH(): any { return R.once(this, 'BRANCH', () => "whatsapp_autoreply_branch_id") }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get WORKING(): any { return R.once(this, 'WORKING', () => "working") }
  static get WAITING(): any { return R.once(this, 'WAITING', () => "waiting") }
  static get WINDOW_HOURS(): any { return R.once(this, 'WINDOW_HOURS', () => 24) }

  static async blocked($connection: any, $row: any = null): Promise<any> {
let $business: any, $blocked: any, $stop: any, $account: any; 
if (((($row != null) && (R.prop($row, "received_at") != null)) && R.t(R.call(R.prop($row, "received_at"), "lt", [R.call(F.now(), "subHours", [WhatsAppAutoReply.WINDOW_HOURS])])))) {
return "outside_window";
}
$business = (await Business.query().find(R.prop($connection, "business_id")));
if (($business == null)) {
return WhatsAppStatus.SKIP_AUTOMATION_OFF;
}
if ((($blocked = (await WhatsAppFeature.blockReason($business))) != null)) {
return $blocked;
}
if (!R.t((await WhatsAppFeature.canUseOwnNumber($business)))) {
return WhatsAppStatus.SKIP_OWN_NOT_ALLOWED;
}
if (R.t(WhatsAppOwnApp.awaitsBilling($connection))) {
return WhatsAppOwnApp.AWAITS_BILLING;
}
if ((($stop = (await WhatsAppBillingLock.stop($connection))) != null)) {
return $stop;
}
if (!R.t((await R.call($connection, "isUsable", [])))) {
return "connection_unusable";
}
if ((($account = R.at((await WhatsAppOwnApp.sendAccount($connection)), "problem")) != null)) {
return $account;
}
return null;
  }

  static async defaultText($businessId: any, $lang: any): Promise<any> {
let $business: any, _t1: any, $name: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$business = (await Business.query().find($businessId));
$name = F.trim(R.s((($lang === "en") ? (R.t(_t1 = R.prop($business, "name_en")) ? _t1 : R.prop($business, "name")) : R.prop($business, "name"))));
if (($lang === "en")) {
return (($name !== "") ? (("Welcome to " + R.s($name)) + "! Thank you for reaching out — we have received your message and will reply shortly.") : "Welcome! Thank you for reaching out — we have received your message and will reply shortly.");
}
return (($name !== "") ? (("أهلًا بك في " + R.s($name)) + "! شكرًا لتواصلك معنا — وصلتنا رسالتك وسنردّ عليك قريبًا.") : "أهلًا بك! شكرًا لتواصلك معنا — وصلتنا رسالتك وسنردّ عليك قريبًا.");
  }

  static async settings($businessId: any): Promise<any> {
let $rows: any, $cooldown: any, $explicit: any; $businessId = R.int($businessId); 
$rows = (await R.call(R.call(Setting.query().where("business_id", $businessId), "whereIn", ["key", WhatsAppAutoReply.KEYS]), "pluck", ["value", "key"]));
$cooldown = R.int((R.at($rows, WhatsAppAutoReply.COOLDOWN) ?? WhatsAppAutoReply.DEFAULT_COOLDOWN));
$explicit = ((R.t(R.call($rows, "has", [WhatsAppAutoReply.ENABLED])) && (R.at($rows, WhatsAppAutoReply.ENABLED) != null)) && (R.s(R.at($rows, WhatsAppAutoReply.ENABLED)) !== ""));
return R.m(["enabled", (R.t($explicit) ? (R.s(R.at($rows, WhatsAppAutoReply.ENABLED)) === "1") : true)], ["explicit", $explicit], ["ar", R.s((R.at($rows, WhatsAppAutoReply.TEXT_AR) ?? ""))], ["en", R.s((R.at($rows, WhatsAppAutoReply.TEXT_EN) ?? ""))], ["branch_id", (F.filled((R.at($rows, WhatsAppAutoReply.BRANCH) ?? null)) ? R.int(R.at($rows, WhatsAppAutoReply.BRANCH)) : null)], ["cooldown_hours", ((R.cmp($cooldown, 0) > 0) ? $cooldown : WhatsAppAutoReply.DEFAULT_COOLDOWN)]);
  }

  static async state($business: any, $line: any = null): Promise<any> {
let $connection: any, $reason: any; 
if (!R.t(R.at((await WhatsAppAutoReply.settings(R.int(R.prop($business, "id")))), "enabled"))) {
return R.m(["state", WhatsAppAutoReply.OFF], ["reason", null]);
}
$connection = ($line ?? (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id")))));
$reason = ((((await WhatsAppFeature.blockReason($business)) != null)) ? F.__("واتساب غير متاح لحسابك الآن — يعمل الرد حين يُفتح.") : (!R.t((await WhatsAppFeature.canUseOwnNumber($business)))) ? F.__("يعمل الرد من رقم متجرك الخاص وحده — باقتك لا تتيح الرقم الخاص بعد.") : ((($connection == null) || !R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS))) ? F.__("بانتظار ربط رقم متجرك — يعمل الرد فور اكتماله.") : (R.t(WhatsAppOwnApp.awaitsBilling($connection))) ? F.__("بانتظار إثبات فوترة ميتا — يعمل الرد فور مراجعة الدليل.") : (((await WhatsAppBillingLock.stop($connection)) != null)) ? R.at(WhatsAppBillingLock.says(R.s((await WhatsAppBillingLock.stop($connection)))), "text") : (!R.t((await R.call($connection, "isUsable", [])))) ? F.__("بانتظار اكتمال ربط رقمك — يعمل الرد فور عودته.") : ((R.at((await WhatsAppOwnApp.sendAccount($connection)), "problem") != null)) ? WhatsAppOwnApp.say(R.s(R.at((await WhatsAppOwnApp.sendAccount($connection)), "problem"))) : null);
return R.m(["state", (($reason == null) ? WhatsAppAutoReply.WORKING : WhatsAppAutoReply.WAITING)], ["reason", $reason]);
  }
}
R.register(WhatsAppAutoReply)
