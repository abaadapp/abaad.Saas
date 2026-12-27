// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { R } from '../../runtime/index.js'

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

  static async visible($business: any): Promise<any> {
let $line: any; 
$line = (await WhatsAppBusinessApp.line($business));
return (R.t((await WhatsAppBusinessApp.available($business))) || (($line != null) && !R.same(R.prop($line, "status"), WhatsAppConnection.INACTIVE)));
  }
}
R.register(WhatsAppBusinessApp)
