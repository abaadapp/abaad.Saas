// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppQuota } from './WhatsAppQuota.js'
import { WhatsAppPacks } from './WhatsAppPacks.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppClientLinks } from './WhatsAppClientLinks.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { R, F } from '../../runtime/index.js'

export class Http_Controllers_SuperAdmin_WhatsAppController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\WhatsAppController"
  static sig: Record<string, string[]> = {"connectShared":["*request"],"disconnectShared":[],"connectSales":["*request"],"disconnectSales":[],"supportInbox":["*request"],"updateBusiness":["*request","#id"],"approvePack":["#id"],"cancelPack":["#id"],"checkBusinessLink":["*request","#id"],"confirmBilling":["*request","#id"],"checkAppWebhook":[]}

  static async businessView($business: any): Promise<any> {
let $own: any; 
$own = (await WhatsAppConnections.forBusiness(R.prop($business, "id")));
return R.m(["enabled", R.t(R.prop($business, "whatsapp_enabled"))], ["mode", R.prop($business, "whatsapp_mode")], ["effective_mode", (await WhatsAppFeature.effectiveMode($business))], ["own_allowed", R.t(R.prop($business, "whatsapp_own_allowed"))], ["shared_allowed", WhatsAppFeature.canUseShared($business)], ["limit_override", R.prop($business, "whatsapp_monthly_limit")], ["platform_default", (await WhatsAppQuota.platformDefault())], ["usage", (await WhatsAppQuota.snapshot($business))], ["packs", (await WhatsAppPacks.forPlatform($business))], ["pack_offer", R.m(["size", (await WhatsAppPacks.size())], ["price", (await WhatsAppPacks.price())])], ["own_connection", (await WhatsAppConnections.publicView($own, true))], ["own_health", (R.t($own) ? R.m(["last_webhook_at", R.call(F.optional(R.prop($own, "last_webhook_at")), "format", ["Y-m-d H:i"])], ["last_error", (F.filled(R.prop($own, "last_error_message")) ? F.mb_strimwidth(R.s(R.prop($own, "last_error_message")), 0, 200, "…") : null)], ["last_error_at", R.call(F.optional(R.prop($own, "last_error_at")), "format", ["Y-m-d H:i"])], ["link", (await WhatsAppLinkHealth.view($own))], ["can_check", (F.filled(R.prop($own, "phone_number_id")) && F.filled(R.prop($own, "access_token")))], ["own_app", ((R.t(WhatsAppOwnApp.is($own)) || (!R.t((await WhatsAppBillingLock.applies($own))) && R.t(WhatsAppOwnApp.mayConfirm($own)))) ? (await WhatsAppOwnApp.reviewView($own)) : null)]) : null)], ["billing", (await WhatsAppBillingLock.brief($own))], ["billing_review", (await WhatsAppBillingLock.platformView($own))], ["billing_reviews", ((R.cmp((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "count", [])), 1) > 0) ? R.call(R.call((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "map", [(async ($c: any) => R.m(["kind", R.call($c, "kind", [])], ["review", (await WhatsAppBillingLock.platformView($c))]))])), "values", []), "all", []) : R.l())], ["own_eligible", (await WhatsAppFeature.canUseOwnNumber($business))], ["own_needs_addon", (await WhatsAppFeature.needsOwnNumberAddon($business))], ["inbox_available", (await WhatsAppInbox.available($business))], ["client_link", (await WhatsAppClientLinks.view($business))], ["sender", (await WhatsAppSender.view($business))]);
  }
}
R.register(Http_Controllers_SuperAdmin_WhatsAppController)
