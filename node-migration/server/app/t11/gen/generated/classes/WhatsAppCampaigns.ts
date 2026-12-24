// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { WhatsAppOptOut } from './WhatsAppOptOut.js'
import { WhatsAppOptOuts } from './WhatsAppOptOuts.js'
import { WhatsAppCampaignsSwitch } from './WhatsAppCampaignsSwitch.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppCampaigns {
  static fqcn = "App\\Support\\WhatsAppCampaigns"
  static get META_OPTED_OUT(): any { return R.once(this, 'META_OPTED_OUT', () => "131050") }

  static async applyStatus($connection: any, $wamid: any, $status: any): Promise<any> {
let $row: any, $stamp: any, $rank: any, $state: any, $code: any; $wamid = R.s($wamid); 
$row = (await R.call(R.call(WhatsAppCampaignRecipient.query().where("wamid", $wamid), "whereHas", ["campaign", (($q: any): any => R.call($q, "where", ["whatsapp_connection_id", R.prop($connection, "id")]))]), "first", []));
if (($row == null)) {
return false;
}
$stamp = ((R.at($status, "timestamp") != null) ? R.call(F.now(), "setTimestamp", [R.int(R.at($status, "timestamp"))]) : F.now());
$rank = R.m([WhatsAppCampaignRecipient.SENT, 1], [WhatsAppCampaignRecipient.DELIVERED, 2], [WhatsAppCampaignRecipient.READ, 3]);
$state = R.s((R.at($status, "status") ?? ""));
if (($state === "failed")) {
$code = R.s((R.at(R.at(R.at($status, "errors"), 0), "code") ?? "provider_failed"));
(await R.call(R.call($row, "forceFill", [R.m(["status", WhatsAppCampaignRecipient.FAILED], ["error_code", F.mb_substr($code, 0, 60)])]), "save", []));
if (R.same($code, WhatsAppCampaigns.META_OPTED_OUT)) {
(await WhatsAppOptOuts.add(R.int(R.prop($row, "business_id")), R.prop($row, "phone"), WhatsAppOptOut.META));
}
} else if ((R.at($rank, $state) != null)) {
(await R.call(R.call($row, "forceFill", [F.array_filter(R.m(["status", ((R.cmp(R.at($rank, $state), (R.at($rank, R.prop($row, "status")) ?? 99)) > 0) ? $state : null)], ["delivered_at", (($state === "delivered") ? (R.prop($row, "delivered_at") ?? $stamp) : null)], ["read_at", (($state === "read") ? (R.prop($row, "read_at") ?? $stamp) : null)]))]), "save", []));
}
return true;
  }

  static async available($business: any): Promise<any> {

return (($business != null) && R.t((await WhatsAppCampaignsSwitch.allows(R.int(R.prop($business, "id"))))));
  }
}
R.register(WhatsAppCampaigns)
