// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppLog } from './WhatsAppLog.js'
import { Search } from './Search.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { Pagination } from './Pagination.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppHealth } from './WhatsAppHealth.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { WhatsAppNumberChoice } from './WhatsAppNumberChoice.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { Permissions } from './Permissions.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { ChannelAutomation } from './ChannelAutomation.js'
import { WhatsAppCampaigns } from './WhatsAppCampaigns.js'
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { Customer } from './Customer.js'
import { Branch } from './Branch.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { WhatsAppQuota } from './WhatsAppQuota.js'
import { WhatsAppPacks } from './WhatsAppPacks.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class WhatsAppController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppController"
  static sig: Record<string, string[]> = {"log":["*request"],"mode":["*request"],"requestPack":[],"connect":["*request"],"disconnect":["*request"],"numbers":["*request"]}

  async bid(): Promise<any> {

return (R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()));
  }

  async business(): Promise<any> {

return (await Business.query().findOrFail((await this.bid())));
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

  static async view($business: any): Promise<any> {
let $mode: any, $ownAllowed: any, $own: any; 
$mode = (await WhatsAppFeature.effectiveMode($business));
$ownAllowed = (await WhatsAppFeature.apiPurchased($business));
$own = (R.t($ownAllowed) ? (await WhatsAppConnections.forBusinessKind(R.prop($business, "id"), WhatsAppConnection.KIND_API)) : null);
return R.m(["readiness", (await WhatsAppFeature.readiness($business))], ["home", (await WhatsAppBusinessApp.home($business))], ["delivery", (await WhatsAppHealth.view(R.prop($business, "id"), R.call(F.auth(), "user", [])))], ["global_enabled", (await WhatsAppFeature.globallyEnabled())], ["enabled", R.t(R.prop($business, "whatsapp_enabled"))], ["mode", R.prop($business, "whatsapp_mode")], ["effective_mode", $mode], ["sending_via", WhatsAppMode.label($mode)], ["own_allowed", $ownAllowed], ["own_connection", (await WhatsAppConnections.publicView($own, true))], ["shared_allowed", WhatsAppFeature.canUseShared($business)], ["shared_active", (R.t(WhatsAppFeature.canUseShared($business)) && ((await WhatsAppConnections.platform()) != null))], ["embedded", (await WhatsAppEmbeddedSignup.publicConfig())], ["link", (await WhatsAppLink.view($own))], ["numbers", R.m(["lines", (R.t($ownAllowed) ? R.call(R.call((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "map", [(async ($c: any) => R.add((await WhatsAppConnections.publicView($c)), R.m(["sends", ((await WhatsAppConnections.resolveConnection($business, $c)) != null)])))])), "values", []), "all", []) : R.l())], ["notifications", (await WhatsAppNumberChoice.kind(R.prop($business, "id"), WhatsAppNumberChoice.NOTIFICATIONS))], ["campaigns", (await WhatsAppNumberChoice.kind(R.prop($business, "id"), WhatsAppNumberChoice.CAMPAIGNS))])], ["health", (R.t($own) ? (await WhatsAppLinkHealth.view($own)) : null)], ["own_app", (await WhatsAppOwnApp.view($own, Permissions.isOwner(R.call(F.auth(), "user", [])), R.int(R.prop($business, "id"))))], ["sender", (R.t($ownAllowed) ? (await WhatsAppSender.view($business)) : null)], ["auto_reply", (R.t($ownAllowed) ? (await WhatsAppAutoReply.settings(R.prop($business, "id"))) : null)], ["auto_reply_state", (R.t($ownAllowed) ? (await WhatsAppAutoReply.state($business, $own)) : null)], ["keyword_automations", (R.t((await ChannelAutomations.available($business))) ? R.m(["published", (await R.call(R.call(R.call(ChannelAutomation.query().where("business_id", R.prop($business, "id")), "where", ["channel", ChannelAutomations.WHATSAPP]), "where", ["status", ChannelAutomation.PUBLISHED]), "count", []))], ["total", (await R.call(R.call(ChannelAutomation.query().where("business_id", R.prop($business, "id")), "where", ["channel", ChannelAutomations.WHATSAPP]), "count", []))]) : null)], ["campaigns", (await WhatsAppCampaigns.available($business))], ["first_campaign", (R.t((await WhatsAppCampaigns.available($business))) ? R.m(["connected", (($own != null) && R.same((await WhatsAppLink.state($own)), WhatsAppLink.CONNECTED))], ["awaiting_billing", (($own != null) && R.same((await WhatsAppLink.state($own)), WhatsAppLink.BILLING_UNPROVEN))], ["template", (await R.call(R.call(WhatsAppCampaignTemplate.query().where("business_id", R.prop($business, "id")), "where", ["status", WhatsAppCampaignTemplate.APPROVED]), "exists", []))], ["customers", (await R.call(R.call(R.call(Customer.query().where("business_id", R.prop($business, "id")), "whereNotNull", ["phone"]), "where", ["phone", "!=", ""]), "exists", []))]) : null)], ["auto_reply_defaults", (R.t($ownAllowed) ? R.m(["ar", (await WhatsAppAutoReply.defaultText(R.prop($business, "id"), "ar"))], ["en", (await WhatsAppAutoReply.defaultText(R.prop($business, "id"), "en"))]) : null)], ["branches", (R.t($ownAllowed) ? R.call((await R.call(R.call(Branch.query().where("business_id", R.prop($business, "id")), "orderBy", ["name"]), "get", [R.l("id", "name")])), "all", []) : R.l())], ["guided_orders", (await WhatsAppOrders.view($business))], ["may_manage", R.t(R.call(R.call(F.auth(), "user", []), "isAdmin", [], true))], ["usage", (R.same($mode, WhatsAppMode.ABAAD_SHARED) ? (await WhatsAppQuota.snapshot($business)) : null)], ["pack", (R.same($mode, WhatsAppMode.ABAAD_SHARED) ? (await WhatsAppPacks.view($business)) : null)], ["events", F.array_map((($e: any): any => R.m(["key", $e], ["setting", R.at(WhatsAppEvent.SETTING_KEYS, $e)], ["label", WhatsAppEvent.label($e)])), WhatsAppEvent.eventsForBusiness(R.int(R.prop($business, "id"))))]);
  }
}
R.register(WhatsAppController)
