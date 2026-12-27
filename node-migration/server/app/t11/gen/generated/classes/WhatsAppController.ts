// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { Permissions } from './Permissions.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { Activity } from './Activity.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppLog } from './WhatsAppLog.js'
import { Search } from './Search.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { Pagination } from './Pagination.js'
import { WhatsAppNumberChoice } from './WhatsAppNumberChoice.js'
import { WhatsAppPacks } from './WhatsAppPacks.js'
import { WhatsAppHealth } from './WhatsAppHealth.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { ChannelAutomation } from './ChannelAutomation.js'
import { WhatsAppCampaigns } from './WhatsAppCampaigns.js'
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { Customer } from './Customer.js'
import { Branch } from './Branch.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { WhatsAppQuota } from './WhatsAppQuota.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { R, F, Inertia, Rule } from '../../runtime/index.js'

export class WhatsAppController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppController"
  static sig: Record<string, string[]> = {"log":["*request"],"mode":["*request"],"requestPack":[],"connect":["*request"],"disconnect":["*request"],"numbers":["*request"]}

  async bid(): Promise<any> {

return (R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()));
  }

  async business(): Promise<any> {

return (await Business.query().findOrFail((await this.bid())));
  }

  async connect($request: any): Promise<any> {
let $business: any, $data: any, $result: any, $existing: any, $token: any, $check: any, $field: any, $number: any, $kind: any, $why: any, $hook: any, $refusal: any, $attributes: any, $connection: any; 
$business = (await this.business());
if (!R.t((await WhatsAppFeature.apiPurchased($business)))) {
return R.call(F.back(), "withErrors", [R.m(["access_token", F.__("ربط رقم المتجر ميزة غير مفعّلة لحسابك — راجع أبعاد.")])]);
}
if (R.t((await WhatsAppOwnApp.onOwnApp(R.int(R.prop($business, "id")))))) {
if (!R.t(Permissions.isOwner(R.call($request, "user", [])))) {
return R.call(F.back(), "withErrors", [R.m(["app_id", F.__("ربط واتساب لصاحب الحساب وحده.")])]);
}
$data = (await R.call($request, "validate", [R.m(["app_id", R.l("required", "string", "regex:/^[0-9]{5,25}$/")], ["app_secret", R.l("nullable", "string", "min:16", "max:200")], ["waba_id", R.l("required", "string", "regex:/^[0-9]{5,25}$/")], ["phone_number_id", R.l("required", "string", "regex:/^[0-9]{5,25}$/")], ["access_token", R.l("nullable", "string", "min:20", "max:1000")], ["billing_ack", R.l("accepted")])]));
$result = (await WhatsAppOwnApp.link($business, R.call($request, "user", []), $data));
if (!R.t(R.at($result, "ok"))) {
return R.call(F.back(), "withErrors", [R.m([R.s(R.at($result, "field")), R.at($result, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", R.at($result, "message")], ["type", (R.t(R.at($result, "pending")) ? "info" : "success")])]);
}
$data = (await R.call($request, "validate", [R.m(["phone_number_id", R.l("required", "string", "max:100")], ["waba_id", R.l("nullable", "string", "max:100")], ["display_phone_number", R.l("nullable", "string", "max:32")], ["access_token", R.l("required", "string", "min:20", "max:1000")])]));
$existing = (await WhatsAppConnections.forLinking(R.int(R.prop($business, "id")), WhatsAppConnection.KIND_API, R.s(R.at($data, "phone_number_id"))));
$token = R.s(R.at($data, "access_token"));
$check = (await WhatsAppLinkCheck.token($token, (R.at($data, "waba_id") ?? null)));
if (!R.t(R.at($check, "ok"))) {
WhatsAppLinkCheck.log("manual_link_refused", R.prop($business, "id"), R.add(R.at($check, "meta"), R.m(["code", R.at($check, "problem")])));
$field = (R.same(R.at($check, "problem"), WhatsAppLinkCheck.WABA_NOT_GRANTED) ? "waba_id" : "access_token");
return R.call(F.back(), "withErrors", [R.m([$field, R.s(R.at($check, "message"))])]);
}
$number = (await WhatsAppLinkCheck.number(R.s(R.at($check, "waba")), $token, R.s(R.at($data, "phone_number_id")), R.prop($existing, "id")));
if (!R.t(R.at($number, "ok"))) {
WhatsAppLinkCheck.log("manual_link_refused", R.prop($business, "id"), R.add(R.at($number, "meta"), R.m(["code", R.at($number, "problem")])));
return R.call(F.back(), "withErrors", [R.m(["phone_number_id", R.s(R.at($number, "message"))])]);
}
$kind = (await WhatsAppLinkCheck.numberType(R.arr(R.at($number, "number")), $token, false));
if (R.t(R.at($kind, "problem"))) {
WhatsAppLinkCheck.log("manual_link_refused", R.prop($business, "id"), R.m(["code", R.at($kind, "problem")], ["message", null]));
return R.call(F.back(), "withErrors", [R.m(["phone_number_id", WhatsAppLinkCheck.say(R.at($kind, "problem"))])]);
}
if (R.t(($why = (await WhatsAppOnboarding.wouldSilence($business, $existing, R.s(R.at($check, "waba")), R.s(R.at($data, "phone_number_id"))))))) {
WhatsAppLinkCheck.log("manual_link_refused", R.prop($business, "id"), R.m(["code", WhatsAppBillingLock.UNPROVEN], ["message", null]));
return R.call(F.back(), "withErrors", [R.m(["phone_number_id", $why])]);
}
$hook = (await WhatsAppLinkCheck.subscribe(R.s(R.at($check, "waba")), $token));
if (R.t(($refusal = WhatsAppLinkCheck.subscriptionRefusal($hook, $existing)))) {
WhatsAppLinkCheck.log("manual_link_refused", R.prop($business, "id"), R.add(R.at($hook, "meta"), R.m(["code", $refusal])));
return R.call(F.back(), "withErrors", [R.m(["access_token", WhatsAppLinkCheck.say($refusal)])]);
}
$attributes = R.add(R.add(R.add(R.m(["owner_type", WhatsAppMode.OWNER_BUSINESS], ["business_id", R.prop($business, "id")], ["provider", "meta_cloud"], ["waba_id", R.at($check, "waba")], ["phone_number_id", R.at($data, "phone_number_id")], ["display_phone_number", (R.at($data, "display_phone_number") ?? (R.at(R.at($number, "number"), "display_phone_number") ?? null))], ["coexistence", false], ["access_token", $token], ["token_expires_at", R.at($check, "expires_at")], ["status", WhatsAppConnection.ACTIVE], ["connected_at", F.now()], ["connected_by_user_id", R.prop(R.call($request, "user", []), "id")], ["disconnected_at", null], ["last_error_code", null], ["last_error_message", null], ["last_error_at", null], ["billing_exempt", (await WhatsAppBillingLock.staysExempt($existing, R.s(R.at($check, "waba")), R.s(R.at($data, "phone_number_id"))))]), WhatsAppLinkCheck.stamp(R.at($check, "app_id"), R.at($hook, "state"), R.at((await WhatsAppLinkCheck.routing(R.s(R.at($data, "phone_number_id")), $token)), "state"))), ((R.t($existing) && !R.same(R.prop($existing, "phone_number_id"), R.at($data, "phone_number_id"))) ? WhatsAppLinkHealth.UNHEARD : R.l())), WhatsAppOwnApp.leave($existing));
$connection = (R.t($existing) ? (await R.call(F.tap($existing), "update", [$attributes])) : (await WhatsAppConnection.query().create($attributes)));
(await WhatsAppTemplates.seedBusinessDefaults(R.prop($business, "id")));
(await Activity.log("settings", (("واتساب — ربط رقم المتجر (" + R.s((R.at($attributes, "display_phone_number") ?? R.at($data, "phone_number_id")))) + ")")));
(await WhatsAppBillingLock.linked((await R.call($connection, "refresh", []))));
(await WhatsAppSender.linked($connection, WhatsAppSender.VIA_MANUAL, R.call($request, "user", [])));
return R.call(F.back(), "with", ["toast", R.m(["msg", (await WhatsAppOnboarding.withSender($business, WhatsAppOnboarding.linkedMessage(R.at($hook, "state"))))], ["type", (R.same(R.at($hook, "state"), WhatsAppLinkCheck.SUBSCRIBED) ? "success" : "warning")])]);
  }

  async disconnect($request: any): Promise<any> {
let $business: any, $kind: any, $connection: any, $otherLinked: any; 
$business = (await this.business());
$kind = R.call($request, "input", ["kind"]);
$connection = (await WhatsAppConnections.forKindOrDefault(R.prop($business, "id"), (F.is_string($kind) ? $kind : null)));
if (R.t($connection)) {
(await R.call($connection, "update", [R.m(["status", WhatsAppConnection.INACTIVE], ["disconnected_at", F.now()])]));
}
$otherLinked = R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "contains", [(($c: any): any => R.call($c, "isConnected", []))]);
if (!R.t($otherLinked)) {
(await WhatsAppSender.unlinked(R.int(R.prop($business, "id"))));
}
(await Activity.log("settings", ("واتساب — فصل رقم المتجر" + R.s((R.t($connection) ? ((" (" + R.s(R.call($connection, "kind", []))) + ")") : "")))));
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t($otherLinked) ? F.__("فُصل هذا الرقم — ويعمل رقمك الآخر كما هو.") : F.__("فُصل رقم المتجر — لا تخرج رسائل واتساب حتى تربطه من جديد أو تختار رقم أبعاد."))], ["type", "success"])]);
  }

  async log($request: any): Promise<any> {
let $business: any, $filter: any, $source: any, $kind: any, $q: any, $opens: any, $page: any; 
$business = (await this.business());
$filter = R.s(R.call($request, "query", ["filter", "all"]));
if (!F.array_key_exists($filter, WhatsAppStatus.BUCKETS)) {
$filter = "all";
}
$source = R.s(R.call($request, "query", ["source", "all"]));
if (!F.array_key_exists($source, WhatsAppLog.SOURCES)) {
$source = "all";
}
$kind = R.s(R.call($request, "query", ["kind", "all"]));
if (!F.in_array($kind, WhatsAppLog.KINDS, true)) {
$kind = "all";
}
$q = Search.term($request);
$opens = (await WhatsAppInbox.canView(R.call($request, "user", [])));
$page = (await WhatsAppLog.page(R.prop($business, "id"), (($filter === "all") ? null : $filter), $q, (($source === "all") ? null : $source), $opens, (($kind === "all") ? null : $kind)));
return Inertia.render("Admin/Marketing/WhatsappLog", R.m(["readiness", (await WhatsAppFeature.readiness($business))], ["home", (await WhatsAppBusinessApp.home($business))], ["hasHistory", (await WhatsAppLog.hasHistory(R.prop($business, "id")))], ["rows", R.call($page, "items", [])], ["pagination", Pagination.meta($page)], ["summary", (await WhatsAppLog.summary(R.prop($business, "id")))], ["summaryDays", WhatsAppLog.SUMMARY_DAYS], ["buckets", WhatsAppLog.filters()], ["sources", WhatsAppLog.sources()], ["kinds", WhatsAppLog.kinds()], ["params", R.m(["filter", $filter], ["source", $source], ["kind", $kind], ["q", $q])]));
  }

  async mode($request: any): Promise<any> {
let $business: any, $data: any, $own: any, $stop: any, $from: any; 
$business = (await this.business());
$data = (await R.call($request, "validate", [R.m(["mode", R.l("required", Rule.in(WhatsAppMode.ALL))])]));
if ((R.same(R.at($data, "mode"), WhatsAppMode.ABAAD_SHARED) && !R.t(WhatsAppFeature.canUseShared($business)))) {
return R.call(F.back(), "withErrors", [R.m(["mode", F.__("الإرسال عبر رقم أبعاد غير متاحٍ لحسابك — اربط رقم متجرك.")])]);
}
if (R.same(R.at($data, "mode"), WhatsAppMode.BUSINESS_OWN)) {
if (!R.t((await WhatsAppFeature.canUseOwnNumber($business)))) {
return R.call(F.back(), "withErrors", [R.m(["mode", F.__("ربط رقم المتجر ميزة غير مفعّلة لحسابك — راجع أبعاد.")])]);
}
$own = (await WhatsAppConnections.forBusiness(R.prop($business, "id")));
if ((!R.t($own) || !R.t(R.call($own, "isConnected", [])))) {
return R.call(F.back(), "withErrors", [R.m(["mode", F.__("اربط رقم متجرك أولًا — لا وصلة صالحة بعد.")])]);
}
if ((($stop = (await WhatsAppBillingLock.stop($own))) != null)) {
return R.call(F.back(), "withErrors", [R.m(["mode", R.at(WhatsAppBillingLock.says($stop), "text")])]);
}
if (!R.t((await R.call($own, "isUsable", [])))) {
return R.call(F.back(), "withErrors", [R.m(["mode", F.__("اربط رقم متجرك أولًا — لا وصلة صالحة بعد.")])]);
}
if (!R.t((await WhatsAppSender.mayOwn($own)))) {
return R.call(F.back(), "withErrors", [R.m(["mode", (R.t((await WhatsAppSender.checking(R.int(R.prop($business, "id"))))) ? F.__("رقمك قيد التحقّق — يصير رقم إرسال متجرك تلقائيًّا حين تكتمل مراحله، ويبقى إرسالك كما هو حتى ذلك.") : F.__("لا يُحوَّل الإرسال إلى رقم متجرك قبل أن يُراجَع دليل فوترته ويُعرف حساب رسائله — ويبقى إرسالك كما هو حتى ذلك."))])]);
}
}
$from = R.prop($business, "whatsapp_mode");
(await R.call($business, "update", [R.m(["whatsapp_mode", R.at($data, "mode")])]));
(await WhatsAppSender.chosen(R.int(R.prop($business, "id")), R.at($data, "mode")));
(await Activity.log("settings", ((("واتساب — بدّل وضع الإرسال: " + R.s(WhatsAppMode.label($from))) + " ← ") + R.s(WhatsAppMode.label(R.at($data, "mode"))))));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظ وضع الإرسال")], ["type", "success"])]);
  }

  async numbers($request: any): Promise<any> {
let $business: any, $data: any, $purpose: any, $kind: any, $c: any; 
$business = (await this.business());
$data = (await R.call($request, "validate", [R.m(["notifications", R.l("nullable", Rule.in(WhatsAppNumberChoice.KINDS))], ["campaigns", R.l("nullable", Rule.in(WhatsAppNumberChoice.KINDS))])]));
L1: for (const [, v1] of R.each(WhatsAppNumberChoice.PURPOSES)) {
$purpose = v1;
if (!F.array_key_exists($purpose, $data)) {
continue L1;
}
$kind = R.at($data, $purpose);
if (($kind != null)) {
$c = (await WhatsAppConnections.forBusinessKind(R.prop($business, "id"), $kind));
if ((($c == null) || R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))) {
return R.call(F.back(), "withErrors", [R.m([$purpose, F.__("اربط هذا الرقم أولًا — لا وصلة له الآن.")])]);
}
}
(await WhatsAppNumberChoice.set(R.prop($business, "id"), $purpose, $kind));
}
(await Activity.log("settings", "واتساب — اختيار رقم الإشعارات والحملات"));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظ اختيارك.")], ["type", "success"])]);
  }

  async requestPack(): Promise<any> {
let $business: any, $result: any; 
$business = (await this.business());
if (!R.t(R.call(R.call(F.auth(), "user", []), "isAdmin", [], true))) {
return R.call(F.back(), "withErrors", [R.m(["pack", F.__("طلب الرسائل الإضافيّة لصاحب الحساب أو مديره.")])]);
}
if (!R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.ABAAD_SHARED)) {
return R.call(F.back(), "withErrors", [R.m(["pack", F.__("متجرك يُرسل من رقمه الخاص — رسائلُه على حسابه، ولا حصّة تُشترى.")])]);
}
$result = (await WhatsAppPacks.request($business, R.prop(R.call(F.auth(), "user", []), "name")));
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($result, "created")) ? F.__("وصلنا طلبُك — تصلك فاتورة :n رسالة، ويُضاف الرصيد فور تسجيل السداد.", R.m(["n", (await R.prop(R.at($result, "pack"), "messages"))])) : F.__("لك طلبٌ قائمٌ لم يُحسم بعد — لا نُصدر له فاتورةً ثانية."))], ["type", (R.t(R.at($result, "created")) ? "success" : "warning")])]);
  }

  static async view($business: any): Promise<any> {
let $mode: any, $ownAllowed: any, $own: any; 
$mode = (await WhatsAppFeature.effectiveMode($business));
$ownAllowed = (await WhatsAppFeature.apiPurchased($business));
$own = (R.t($ownAllowed) ? (await WhatsAppConnections.forBusinessKind(R.prop($business, "id"), WhatsAppConnection.KIND_API)) : null);
return R.m(["readiness", (await WhatsAppFeature.readiness($business))], ["home", (await WhatsAppBusinessApp.home($business))], ["delivery", (await WhatsAppHealth.view(R.prop($business, "id"), R.call(F.auth(), "user", [])))], ["global_enabled", (await WhatsAppFeature.globallyEnabled())], ["enabled", R.t(R.prop($business, "whatsapp_enabled"))], ["mode", R.prop($business, "whatsapp_mode")], ["effective_mode", $mode], ["sending_via", WhatsAppMode.label($mode)], ["own_allowed", $ownAllowed], ["own_connection", (await WhatsAppConnections.publicView($own, true))], ["shared_allowed", WhatsAppFeature.canUseShared($business)], ["shared_active", (R.t(WhatsAppFeature.canUseShared($business)) && ((await WhatsAppConnections.platform()) != null))], ["embedded", (await WhatsAppEmbeddedSignup.publicConfig())], ["link", (await WhatsAppLink.view($own))], ["numbers", R.m(["lines", (R.t($ownAllowed) ? R.call(R.call((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "map", [(async ($c: any) => R.add((await WhatsAppConnections.publicView($c)), R.m(["sends", ((await WhatsAppConnections.resolveConnection($business, $c)) != null)])))])), "values", []), "all", []) : R.l())], ["notifications", (await WhatsAppNumberChoice.kind(R.prop($business, "id"), WhatsAppNumberChoice.NOTIFICATIONS))], ["campaigns", (await WhatsAppNumberChoice.kind(R.prop($business, "id"), WhatsAppNumberChoice.CAMPAIGNS))])], ["health", (R.t($own) ? (await WhatsAppLinkHealth.view($own)) : null)], ["own_app", (await WhatsAppOwnApp.view($own, Permissions.isOwner(R.call(F.auth(), "user", [])), R.int(R.prop($business, "id"))))], ["sender", (R.t($ownAllowed) ? (await WhatsAppSender.view($business)) : null)], ["auto_reply", (R.t($ownAllowed) ? (await WhatsAppAutoReply.settings(R.prop($business, "id"))) : null)], ["auto_reply_state", (R.t($ownAllowed) ? (await WhatsAppAutoReply.state($business, $own)) : null)], ["keyword_automations", (R.t((await ChannelAutomations.available($business))) ? R.m(["published", (await R.call(R.call(R.call(ChannelAutomation.query().where("business_id", R.prop($business, "id")), "where", ["channel", ChannelAutomations.WHATSAPP]), "where", ["status", ChannelAutomation.PUBLISHED]), "count", []))], ["total", (await R.call(R.call(ChannelAutomation.query().where("business_id", R.prop($business, "id")), "where", ["channel", ChannelAutomations.WHATSAPP]), "count", []))]) : null)], ["campaigns", (await WhatsAppCampaigns.available($business))], ["first_campaign", (R.t((await WhatsAppCampaigns.available($business))) ? R.m(["connected", (($own != null) && R.same((await WhatsAppLink.state($own)), WhatsAppLink.CONNECTED))], ["awaiting_billing", (($own != null) && R.same((await WhatsAppLink.state($own)), WhatsAppLink.BILLING_UNPROVEN))], ["template", (await R.call(R.call(WhatsAppCampaignTemplate.query().where("business_id", R.prop($business, "id")), "where", ["status", WhatsAppCampaignTemplate.APPROVED]), "exists", []))], ["customers", (await R.call(R.call(R.call(Customer.query().where("business_id", R.prop($business, "id")), "whereNotNull", ["phone"]), "where", ["phone", "!=", ""]), "exists", []))]) : null)], ["auto_reply_defaults", (R.t($ownAllowed) ? R.m(["ar", (await WhatsAppAutoReply.defaultText(R.prop($business, "id"), "ar"))], ["en", (await WhatsAppAutoReply.defaultText(R.prop($business, "id"), "en"))]) : null)], ["branches", (R.t($ownAllowed) ? R.call((await R.call(R.call(Branch.query().where("business_id", R.prop($business, "id")), "orderBy", ["name"]), "get", [R.l("id", "name")])), "all", []) : R.l())], ["guided_orders", (await WhatsAppOrders.view($business))], ["may_manage", R.t(R.call(R.call(F.auth(), "user", []), "isAdmin", [], true))], ["usage", (R.same($mode, WhatsAppMode.ABAAD_SHARED) ? (await WhatsAppQuota.snapshot($business)) : null)], ["pack", (R.same($mode, WhatsAppMode.ABAAD_SHARED) ? (await WhatsAppPacks.view($business)) : null)], ["events", F.array_map((($e: any): any => R.m(["key", $e], ["setting", R.at(WhatsAppEvent.SETTING_KEYS, $e)], ["label", WhatsAppEvent.label($e)])), WhatsAppEvent.eventsForBusiness(R.int(R.prop($business, "id"))))]);
  }
}
R.register(WhatsAppController)
