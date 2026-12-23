// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppAutoReply {
  static fqcn = "App\\Support\\WhatsAppAutoReply"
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
}
R.register(WhatsAppAutoReply)
