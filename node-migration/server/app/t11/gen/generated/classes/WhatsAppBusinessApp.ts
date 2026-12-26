// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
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
import { R, F } from '../../runtime/index.js'

export class WhatsAppBusinessApp {
  static fqcn = "App\\Support\\WhatsAppBusinessApp"

  static async available($business: any): Promise<any> {

return (((R.t((await WhatsAppFeature.businessAppPurchased($business))) && R.t((await WhatsAppEmbeddedSignup.configured()))) && R.t((await WhatsAppOnboarding.coexistenceOpen()))) && !R.t((await WhatsAppMerchantLink.ownAppFor(R.int(R.prop($business, "id"))))));
  }

  static async home($business: any): Promise<any> {
let $api: any, $hasApi: any; 
$api = (await WhatsAppConnections.forBusinessKind(R.int(R.prop($business, "id")), WhatsAppConnection.KIND_API));
$hasApi = (($api != null) && !R.same(R.prop($api, "status"), WhatsAppConnection.INACTIVE));
return ((!R.t($hasApi) && R.t((await WhatsAppBusinessApp.visible($business)))) ? "business" : "api");
  }

  static async line($business: any): Promise<any> {

return (await WhatsAppConnections.forBusinessKind(R.int(R.prop($business, "id")), WhatsAppConnection.KIND_BUSINESS_APP));
  }

  static async view($business: any, $mayManage: any): Promise<any> {
let $line: any; $mayManage = R.t($mayManage); 
$line = (await WhatsAppBusinessApp.line($business));
return R.m(["embedded", (await WhatsAppEmbeddedSignup.publicConfig())], ["link", (await WhatsAppLink.view($line))], ["health", (($line != null) ? (await WhatsAppLinkHealth.view($line)) : null)], ["billing", (await WhatsAppBillingLock.merchantLine($line))], ["sends", (($line != null) && ((await WhatsAppConnections.resolveConnection($business, $line)) != null))], ["available", (await WhatsAppBusinessApp.available($business))], ["may_manage", $mayManage], ["api_url", F.route("admin.integrations.whatsapp")], ["campaigns", (await WhatsAppCampaigns.available($business))], ["automations", (await ChannelAutomations.available($business))]);
  }

  static async visible($business: any): Promise<any> {
let $line: any; 
$line = (await WhatsAppBusinessApp.line($business));
return (R.t((await WhatsAppBusinessApp.available($business))) || (($line != null) && !R.same(R.prop($line, "status"), WhatsAppConnection.INACTIVE)));
  }
}
R.register(WhatsAppBusinessApp)
