// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingFree): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppBillingFree } from './WhatsAppBillingFree.js'
import { Business } from './Business.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppInboundMessage } from './WhatsAppInboundMessage.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Search } from './Search.js'
import { Customer } from './Customer.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { Contention } from './Contention.js'
import { WhatsAppOptOuts } from './WhatsAppOptOuts.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { Branch } from './Branch.js'
import { Setting } from './Setting.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { R, F, DB, Log } from '../../runtime/index.js'

export class WhatsAppAutoReply {
  static fqcn = "App\\Support\\WhatsAppAutoReply"
  static get MAX_TEXT(): any { return R.once(this, 'MAX_TEXT', () => 900) }
  static get ENABLED(): any { return R.once(this, 'ENABLED', () => "whatsapp_autoreply_enabled") }
  static get TEXT_AR(): any { return R.once(this, 'TEXT_AR', () => "whatsapp_autoreply_ar") }
  static get TEXT_EN(): any { return R.once(this, 'TEXT_EN', () => "whatsapp_autoreply_en") }
  static get BRANCH(): any { return R.once(this, 'BRANCH', () => "whatsapp_autoreply_branch_id") }
  static get DEFAULT_COOLDOWN(): any { return R.once(this, 'DEFAULT_COOLDOWN', () => 12) }
  static get COOLDOWN(): any { return R.once(this, 'COOLDOWN', () => "whatsapp_autoreply_cooldown_hours") }
  static get KEYS(): any { return R.once(this, 'KEYS', () => R.l(WhatsAppAutoReply.ENABLED, WhatsAppAutoReply.TEXT_AR, WhatsAppAutoReply.TEXT_EN, WhatsAppAutoReply.BRANCH, WhatsAppAutoReply.COOLDOWN)) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get WORKING(): any { return R.once(this, 'WORKING', () => "working") }
  static get WAITING(): any { return R.once(this, 'WAITING', () => "waiting") }
  static get WINDOW_HOURS(): any { return R.once(this, 'WINDOW_HOURS', () => 24) }
  static get NOT_A_MESSAGE(): any { return R.once(this, 'NOT_A_MESSAGE', () => R.l("reaction", "system", "unsupported", "request_welcome", "ephemeral", "unknown")) }

  /** ‎$reply‎: يُسأل لردٍّ حرّ لا لقالبٍ ولا لحملة */
  static async blocked($connection: any, $row: any = null, $reply: any = false): Promise<any> {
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
if ($reply && (await WhatsAppBillingFree.using($connection))) {
return (await WhatsAppBillingFree.spent($connection)) ? WhatsAppBillingFree.SPENT : null;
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

  static async claim($connection: any, $row: any): Promise<any> {
let $hours: any; 
$hours = R.at((await WhatsAppAutoReply.settings(R.int(R.prop($connection, "business_id")))), "cooldown_hours");
return (await DB.transaction((async () => { let $taken: any; (await R.call(R.call(Business.query().whereKey(R.prop($connection, "business_id")), "lockForUpdate", []), "first", []));
$taken = (await R.call(R.call(R.call(R.call(R.call(WhatsAppInboundMessage.query().where("business_id", R.prop($connection, "business_id")), "where", ["from_phone", R.prop($row, "from_phone")]), "whereKeyNot", [R.prop($row, "id")]), "whereNotNull", ["replied_at"]), "where", ["replied_at", ">", R.call(F.now(), "subHours", [$hours])]), "exists", []));
if (R.t($taken)) {
return false;
}
(await R.call(R.call($row, "forceFill", [R.m(["replied_at", F.now()])]), "save", []));
return true; })));
  }

  static async decide($connection: any, $from: any, $row: any = null, $type: any = ""): Promise<any> {
let $settings: any, $blocked: any, $recent: any; $from = R.s($from); $type = R.s($type); 
$settings = (await WhatsAppAutoReply.settings(R.int(R.prop($connection, "business_id"))));
if (!R.t(R.at($settings, "enabled"))) {
return "disabled";
}
if (F.in_array(F.strtolower($type), WhatsAppAutoReply.NOT_A_MESSAGE, true)) {
return "not_a_message";
}
if ((($blocked = (await WhatsAppAutoReply.blocked($connection, $row, true))) != null)) {
return $blocked;
}
if (((await WhatsAppAutoReply.text($connection, $settings, $from)) === "")) {
return "empty_text";
}
if (R.t((await WhatsAppCoexistence.repliedFromPhone(R.int(R.prop($connection, "business_id")), $from, R.int(R.at($settings, "cooldown_hours")))))) {
return "replied_from_phone";
}
$recent = (await R.call(R.call(R.call(R.call(WhatsAppInboundMessage.query().where("business_id", R.prop($connection, "business_id")), "where", ["from_phone", $from]), "whereNotNull", ["replied_at"]), "where", ["replied_at", ">", R.call(F.now(), "subHours", [R.at($settings, "cooldown_hours")])]), "exists", []));
return (R.t($recent) ? "cooldown" : null);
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

  static async languageOf($businessId: any, $phone: any): Promise<any> {
let $tail: any; $businessId = R.int($businessId); if ($phone != null) $phone = R.s($phone); 
if (F.blank($phone)) {
return null;
}
$tail = F.mb_substr($phone, (-4));
return R.prop((await R.call((await R.call(R.call(R.call(Customer.query().where("business_id", $businessId), "whereNotNull", ["phone"]), "where", ["phone", Search.like(), ("%" + R.s($tail))]), "get", [R.l("id", "phone", "language")])), "first", [(($c: any): any => R.same(WhatsAppPhone.normalize(R.prop($c, "phone")), $phone))])), "language");
  }

  static async receive($connection: any, $message: any): Promise<any> {
let $wamid: any, $from: any, $row: any, $decision: any; 
if ((!R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS) || F.blank(R.prop($connection, "business_id")))) {
return null;
}
$wamid = R.s((R.at($message, "id") ?? ""));
$from = WhatsAppPhone.normalize((R.at($message, "from") ?? null));
if ((($wamid === "") || F.blank($from))) {
return null;
}
$row = (await Contention.attempt((async () => (await WhatsAppInboundMessage.query().create(R.m(["business_id", R.prop($connection, "business_id")], ["whatsapp_connection_id", R.prop($connection, "id")], ["wamid", $wamid], ["from_phone", $from], ["message_type", F.mb_substr(R.s((R.at($message, "type") ?? "unknown")), 0, 20)], ["received_at", ((R.at($message, "timestamp") != null) ? R.call(F.now(), "setTimestamp", [R.int(R.at($message, "timestamp"))]) : F.now())]))))));
if (!R.isA($row, "App\\Models\\WhatsAppInboundMessage")) {
return null;
}
if (R.t((await WhatsAppOptOuts.receive($connection, $message, $row)))) {
return null;
}
if (R.t((await WhatsAppOrders.receive($connection, $message, $row)))) {
(await R.call(R.call($row, "forceFill", [R.m(["reply_status", WhatsAppInboundMessage.SKIPPED], ["reply_reason", WhatsAppOrders.SKIP_REASON])]), "save", []));
return null;
}
if (R.t((await ChannelAutomations.receive($connection, $message, $row)))) {
return null;
}
$decision = (await WhatsAppAutoReply.decide($connection, $from, $row, R.s((R.at($message, "type") ?? ""))));
if ((($decision == null) && !R.t((await WhatsAppAutoReply.claim($connection, $row))))) {
$decision = "cooldown";
}
if (($decision != null)) {
(await R.call(R.call($row, "forceFill", [R.m(["reply_status", WhatsAppInboundMessage.SKIPPED], ["reply_reason", $decision])]), "save", []));
return null;
}
(await WhatsAppAutoReply.send($connection, $row));
  }

  static async save($businessId: any, $data: any): Promise<any> {
let $branch: any, $values: any, $key: any, $value: any; $businessId = R.int($businessId); 
$branch = ((F.filled((R.at($data, "branch_id") ?? null)) && R.t((await R.call(R.call(Branch.query().where("business_id", $businessId), "whereKey", [R.at($data, "branch_id")]), "exists", [])))) ? R.s(R.at($data, "branch_id")) : null);
$values = R.m([WhatsAppAutoReply.ENABLED, (!!R.t(R.at($data, "enabled")) ? "1" : "0")], [WhatsAppAutoReply.TEXT_AR, F.mb_substr(R.s((R.at($data, "ar") ?? "")), 0, WhatsAppAutoReply.MAX_TEXT)], [WhatsAppAutoReply.TEXT_EN, F.mb_substr(R.s((R.at($data, "en") ?? "")), 0, WhatsAppAutoReply.MAX_TEXT)], [WhatsAppAutoReply.BRANCH, $branch], [WhatsAppAutoReply.COOLDOWN, R.s(F.max(1, R.int((R.at($data, "cooldown_hours") ?? WhatsAppAutoReply.DEFAULT_COOLDOWN))))]);
L1: for (const [k1, v1] of R.each($values)) {
$key = k1;
$value = v1;
(await Setting.query().updateOrCreate(R.m(["business_id", $businessId], ["key", $key]), R.m(["value", $value])));
}
  }

  static async send($connection: any, $row: any): Promise<any> {
let $settings: any, $text: any, $welcome: any, $result: any; 
$settings = (await WhatsAppAutoReply.settings(R.int(R.prop($connection, "business_id"))));
$text = (await WhatsAppAutoReply.text($connection, $settings, R.prop($row, "from_phone")));
$welcome = (await WhatsAppOrders.welcome((await Business.query().find(R.prop($connection, "business_id"))), $text, ((await WhatsAppAutoReply.languageOf(R.int(R.prop($connection, "business_id")), R.prop($row, "from_phone"))) ?? "ar")));
$result = (($welcome != null) ? (await MetaWhatsAppClient.sendInteractive($connection, R.prop($row, "from_phone"), $welcome)) : (await MetaWhatsAppClient.sendText($connection, R.prop($row, "from_phone"), $text)));
if (R.t(R.at($result, "ok"))) {
(await R.call(R.call($row, "forceFill", [R.m(["reply_status", WhatsAppInboundMessage.SENT], ["reply_reason", null])]), "save", []));
return null;
}
(await R.call(R.call($row, "forceFill", [R.m(["reply_status", WhatsAppInboundMessage.FAILED], ["reply_reason", F.mb_substr(R.s(R.at($result, "code")), 0, 60)], ["replied_at", null])]), "save", []));
Log.warning("whatsapp.autoreply_failed", R.m(["business_id", R.prop($connection, "business_id")], ["meta_code", R.at($result, "code")], ["meta_message", F.mb_substr(R.s(R.at($result, "message")), 0, 200)]));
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
$reason = ((((await WhatsAppFeature.blockReason($business)) != null)) ? F.__("واتساب غير متاح لحسابك الآن — يعمل الرد حين يُفتح.") : (!R.t((await WhatsAppFeature.canUseOwnNumber($business)))) ? F.__("يعمل الرد من رقم متجرك الخاص وحده — باقتك لا تتيح الرقم الخاص بعد.") : ((($connection == null) || !R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS))) ? F.__("بانتظار ربط رقم متجرك — يعمل الرد فور اكتماله.") : (R.t(WhatsAppOwnApp.awaitsBilling($connection))) ? F.__("بانتظار إثبات فوترة ميتا — يعمل الرد فور مراجعة الدليل.") : ((await WhatsAppBillingFree.using($connection))) ? ((await WhatsAppBillingFree.spent($connection)) ? R.at(WhatsAppBillingLock.says(WhatsAppBillingFree.SPENT), "text") : null) : (((await WhatsAppBillingLock.stop($connection)) != null)) ? R.at(WhatsAppBillingLock.says(R.s((await WhatsAppBillingLock.stop($connection)))), "text") : (!R.t((await R.call($connection, "isUsable", [])))) ? F.__("بانتظار اكتمال ربط رقمك — يعمل الرد فور عودته.") : ((R.at((await WhatsAppOwnApp.sendAccount($connection)), "problem") != null)) ? WhatsAppOwnApp.say(R.s(R.at((await WhatsAppOwnApp.sendAccount($connection)), "problem"))) : null);
return R.m(["state", (($reason == null) ? WhatsAppAutoReply.WORKING : WhatsAppAutoReply.WAITING)], ["reason", $reason]);
  }

  static async text($connection: any, $settings: any, $phone: any = null): Promise<any> {
let $language: any, _t1: any, _t2: any, $body: any, $branch: any; if ($phone != null) $phone = R.s($phone); 
$language = (await WhatsAppAutoReply.languageOf(R.int(R.prop($connection, "business_id")), $phone));
$body = F.trim((($language === "en") ? (R.t(_t1 = R.at($settings, "en")) ? _t1 : R.at($settings, "ar")) : (R.t(_t2 = R.at($settings, "ar")) ? _t2 : R.at($settings, "en"))));
if (($body === "")) {
$body = (await WhatsAppAutoReply.defaultText(R.int(R.prop($connection, "business_id")), (($language === "en") ? "en" : "ar")));
}
if ((($body === "") || F.blank((R.at($settings, "branch_id") ?? null)))) {
return $body;
}
$branch = (await R.call(R.call(Branch.query().where("business_id", R.prop($connection, "business_id")), "whereKey", [R.at($settings, "branch_id")]), "value", ["name"]));
return (F.filled($branch) ? ((R.s($body) + "\n") + R.s($branch)) : $body);
  }
}
R.register(WhatsAppAutoReply)
