// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (31 ديسمبر 2026: أتمتةُ أحداث واتساب) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppCampaigns } from './WhatsAppCampaigns.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { Branch } from './Branch.js'
import { R, F } from '../../runtime/index.js'

import { flowsOpen } from '../../../../flows/open.js'

export class WhatsAppBusinessApp {
  static fqcn = "App\\Support\\WhatsAppBusinessApp"

  static async available($business: any): Promise<any> {

return (((R.t((await WhatsAppFeature.businessAppPurchased($business))) && R.t((await WhatsAppEmbeddedSignup.configured()))) && R.t((await WhatsAppOnboarding.coexistenceOpen()))) && !R.t((await WhatsAppMerchantLink.ownAppFor(R.int(R.prop($business, "id"))))));
  }

  static async home($business: any, $from: any = null): Promise<any> {
let $api: any, $hasApi: any; 
$api = (await WhatsAppConnections.forBusinessKind(R.int(R.prop($business, "id")), WhatsAppConnection.KIND_API));
$hasApi = (($api != null) && !R.same(R.prop($api, "status"), WhatsAppConnection.INACTIVE));
return (((!R.t($hasApi) || ($from === "business")) && R.t((await WhatsAppBusinessApp.visible($business)))) ? "business" : "api");
  }

  static async line($business: any): Promise<any> {

return (await WhatsAppConnections.forBusinessKind(R.int(R.prop($business, "id")), WhatsAppConnection.KIND_BUSINESS_APP));
  }

  static async lines($business: any): Promise<any> {

return R.call(R.call(R.call(R.call(R.call((await WhatsAppConnections.allForBusiness(R.int(R.prop($business, "id")))), "where", ["status", "!=", WhatsAppConnection.INACTIVE]), "unique", [(($c: any): any => R.call($c, "kind", []))]), "map", [(($c: any): any => R.m(["kind", R.call($c, "kind", [])], ["number", R.prop($c, "display_phone_number")]))]), "values", []), "all", []);
  }

  static urlFor($line: any): any {

return F.route((R.same(R.call($line, "kind", [], true), WhatsAppConnection.KIND_BUSINESS_APP) ? "admin.integrations.whatsapp.business" : "admin.integrations.whatsapp"));
  }

  static async view($business: any, $mayManage: any): Promise<any> {
let $line: any, $linked: any; $mayManage = R.t($mayManage); 
$line = (await WhatsAppBusinessApp.line($business));
$linked = (($line != null) && !R.same(R.prop($line, "status"), WhatsAppConnection.INACTIVE));
return R.m(["embedded", (await WhatsAppEmbeddedSignup.publicConfig())], ["link", (await WhatsAppLink.view($line))], ["health", (($line != null) ? (await WhatsAppLinkHealth.view($line)) : null)], ["billing", (await WhatsAppBillingLock.merchantLine($line))], ["sends", (($line != null) && ((await WhatsAppConnections.resolveConnection($business, $line)) != null))], ["available", (await WhatsAppBusinessApp.available($business))], ["may_manage", $mayManage], ["api_url", F.route("admin.integrations.whatsapp")], ["campaigns", (await WhatsAppCampaigns.available($business))], ["automations", (await ChannelAutomations.available($business))], ["flows", (await flowsOpen(Number(R.prop($business, "id"))))], ["auto_reply", (R.t($linked) ? (await WhatsAppAutoReply.settings(R.int(R.prop($business, "id")))) : null)], ["auto_reply_state", (R.t($linked) ? (await WhatsAppAutoReply.state($business, $line)) : null)], ["auto_reply_defaults", (R.t($linked) ? R.m(["ar", (await WhatsAppAutoReply.defaultText(R.int(R.prop($business, "id")), "ar"))], ["en", (await WhatsAppAutoReply.defaultText(R.int(R.prop($business, "id")), "en"))]) : null)], ["branches", (R.t($linked) ? R.call((await R.call(R.call(Branch.query().where("business_id", R.prop($business, "id")), "orderBy", ["name"]), "get", [R.l("id", "name")])), "all", []) : R.l())]);
  }

  static async visible($business: any): Promise<any> {
let $line: any; 
$line = (await WhatsAppBusinessApp.line($business));
return (R.t((await WhatsAppBusinessApp.available($business))) || (($line != null) && !R.same(R.prop($line, "status"), WhatsAppConnection.INACTIVE)));
  }
}
R.register(WhatsAppBusinessApp)
